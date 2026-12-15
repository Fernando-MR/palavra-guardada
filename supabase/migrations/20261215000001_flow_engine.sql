-- 3C: motor do fluxo da Palavra Guardada.
-- Check-in, lembretes, verificação com o Guardião, pedido de certidão,
-- prazo de segurança, entrega e retenção. Tudo roda no banco (pg_cron);
-- os e-mails ficam em email_outbox e a Edge Function send-emails envia pelo Resend.
-- Nunca grave conteúdo de mensagens em events, email_outbox ou logs.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- ---------------------------------------------------------------- colunas
alter table public.profiles
  add column if not exists checkin_stage smallint not null default 0 check (checkin_stage between 0 and 3),
  add column if not exists checkin_sent_at timestamptz;

alter table public.cases
  add column if not exists last_contact_at timestamptz,
  add column if not exists contact_attempts smallint not null default 0,
  add column if not exists certificate_requested_at timestamptz,
  add column if not exists certificate_reminders smallint not null default 0,
  add column if not exists reporter_email text;

alter table public.action_tokens
  add column if not exists subject text check (subject in ('client', 'guardian'));

alter table public.email_outbox
  add column if not exists attempts smallint not null default 0;

create index if not exists cases_owner_idx on public.cases (owner_id);
create index if not exists action_tokens_case_idx on public.action_tokens (case_id);
create index if not exists deliveries_message_idx on public.deliveries (message_id);

-- Revisão de prazos (em minutos, para o modo teste poder encurtar tudo).
insert into public.config (key, value) values
  ('certificate_reminder_1_minutes', '10080'),   -- 7 dias
  ('certificate_reminder_2_minutes', '21600'),   -- 15 dias
  ('certificate_reminder_3_minutes', '43200'),   -- 30 dias
  ('certificate_pause_minutes', '53280'),        -- 37 dias: pausa o caso para revisão manual
  ('max_contact_attempts', '3'),
  ('client_token_valid_minutes', '86400'),       -- 60 dias
  ('guardian_token_valid_minutes', '43200'),     -- 30 dias
  ('site_url', 'https://fernando-mr.github.io/palavra-guardada'),
  ('email_from', 'Palavra Guardada <contato@beta.palavraguardada.app.br>'),
  ('reply_to_email', ''),
  ('cron_secret', encode(extensions.gen_random_bytes(32), 'hex'))
on conflict (key) do nothing;

-- ---------------------------------------------------------------- utilitários internos
create or replace function public._cfg(p_key text)
returns text language sql stable security definer set search_path = '' as $$
  select value from public.config where key = p_key
$$;

create or replace function public._cfg_min(p_key text)
returns interval language sql stable security definer set search_path = '' as $$
  select make_interval(mins => coalesce((select value from public.config where key = p_key)::int, 0))
$$;

create or replace function public._hash(p_token text)
returns text language sql immutable set search_path = '' as $$
  select encode(extensions.digest(p_token, 'sha256'), 'hex')
$$;

create or replace function public._random_token()
returns text language sql volatile set search_path = '' as $$
  select translate(encode(extensions.gen_random_bytes(32), 'base64'), E'+/=\n', '-_')
$$;

create or replace function public._new_action_token(
  p_purpose text, p_subject text, p_owner uuid, p_case uuid, p_valid interval)
returns text language plpgsql security definer set search_path = '' as $$
declare t text := public._random_token();
begin
  insert into public.action_tokens (purpose, subject, owner_id, case_id, token_hash, expires_at)
  values (p_purpose, p_subject, p_owner, p_case, public._hash(t), now() + p_valid);
  return t;
end $$;

create or replace function public._enqueue(p_to text, p_template text, p_payload jsonb, p_dedupe text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_to is null or p_to = '' then return; end if;
  insert into public.email_outbox (to_email, template, payload, dedupe_key)
  values (p_to, p_template, p_payload, p_dedupe)
  on conflict (dedupe_key) do nothing;
end $$;

create or replace function public._log(p_owner uuid, p_case uuid, p_type text, p_payload jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = '' as $$
  insert into public.events (owner_id, case_id, type, payload) values (p_owner, p_case, p_type, p_payload)
$$;

-- Sinal de vida: a pessoa está bem. Cancela qualquer processo antes da entrega.
create or replace function public._alive(p_owner uuid, p_source text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare c record; v_status text;
begin
  select status into v_status from public.profiles where id = p_owner for update;
  if v_status is null or v_status = 'delivered' then return false; end if;

  for c in select id from public.cases
            where owner_id = p_owner
              and status not in ('delivering', 'delivered', 'cancelled')
            for update
  loop
    update public.cases set status = 'cancelled', notes = coalesce(notes || E'\n', '') || 'cancelado: ' || p_source
     where id = c.id;
    update public.action_tokens set used_at = now() where case_id = c.id and used_at is null;
    perform public._log(p_owner, c.id, 'case_cancelled', jsonb_build_object('source', p_source));
  end loop;

  update public.profiles
     set last_life_signal_at = now(), checkin_stage = 0, checkin_sent_at = null, status = 'active'
   where id = p_owner;
  return true;
end $$;

-- E-mails 5 (cliente) e 6 (Guardião) de uma tentativa de verificação.
create or replace function public._send_verification(p_case uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare c record; p record; g record; v_tok text;
begin
  select * into c from public.cases where id = p_case;
  select pr.id, pr.full_name, u.email into p
    from public.profiles pr join auth.users u on u.id = pr.id where pr.id = c.owner_id;

  v_tok := public._new_action_token('life_signal', 'client', p.id, c.id, public._cfg_min('client_token_valid_minutes'));
  perform public._enqueue(p.email, 'client_verification',
    jsonb_build_object('nome', p.full_name, 'token', v_tok),
    'verify-client:' || c.id || ':' || c.contact_attempts);

  select full_name as name, email into g from public.guardians where owner_id = p.id;
  if g.email is not null then
    v_tok := public._new_action_token('guardian_answer', 'guardian', p.id, c.id, public._cfg_min('guardian_token_valid_minutes'));
    perform public._enqueue(g.email, 'guardian_verification',
      jsonb_build_object('nome', p.full_name, 'guardiao', g.name, 'token', v_tok),
      'verify-guardian:' || c.id || ':' || c.contact_attempts);
  end if;
end $$;

create or replace function public._send_certificate_request(p_case uuid, p_round int)
returns void language plpgsql security definer set search_path = '' as $$
declare c record; v_nome text;
begin
  select * into c from public.cases where id = p_case;
  select full_name into v_nome from public.profiles where id = c.owner_id;
  perform public._enqueue(c.reporter_email, 'certificate_request',
    jsonb_build_object('nome', v_nome),
    'certificate:' || c.id || ':' || p_round);
end $$;

-- E-mail 8 (prazo de segurança) ao cliente e ao Guardião, com o botão "Estou vivo".
create or replace function public._send_safety_notice(p_case uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare c record; p record; g record; v_tok text; v_valid interval;
begin
  select * into c from public.cases where id = p_case;
  select pr.id, pr.full_name, u.email into p
    from public.profiles pr join auth.users u on u.id = pr.id where pr.id = c.owner_id;
  v_valid := (c.safety_deadline - now()) + interval '1 day';

  v_tok := public._new_action_token('life_signal', 'client', p.id, c.id, v_valid);
  perform public._enqueue(p.email, 'safety_notice',
    jsonb_build_object('nome', p.full_name, 'data', c.safety_deadline, 'token', v_tok),
    'safety-client:' || c.id);

  select full_name as name, email into g from public.guardians where owner_id = p.id;
  if g.email is not null then
    v_tok := public._new_action_token('life_signal', 'guardian', p.id, c.id, v_valid);
    perform public._enqueue(g.email, 'safety_notice',
      jsonb_build_object('nome', p.full_name, 'data', c.safety_deadline, 'token', v_tok),
      'safety-guardian:' || c.id);
  end if;
end $$;

-- E-mails 9 (a cada destinatário) e 10 (Guardião).
create or replace function public._deliver(p_case uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare c record; v_nome text; m record; g record; v_tok text; v_exp timestamptz;
begin
  select * into c from public.cases where id = p_case for update;
  select full_name into v_nome from public.profiles where id = c.owner_id;
  v_exp := now() + public._cfg_min('delivery_retention_minutes');

  update public.cases set status = 'delivering' where id = c.id;

  for m in select ms.id, r.id as recipient_id, r.full_name as name, r.email, r.care_of_name
             from public.messages ms join public.recipients r on r.id = ms.recipient_id
            where ms.owner_id = c.owner_id
  loop
    if exists (select 1 from public.deliveries where message_id = m.id) then continue; end if;
    v_tok := public._random_token();
    insert into public.deliveries (message_id, recipient_id, token_hash, sent_at, expires_at)
    values (m.id, m.recipient_id, public._hash(v_tok), now(), v_exp);
    perform public._enqueue(m.email, 'delivery',
      jsonb_build_object('nome', v_nome, 'destinatario', m.name, 'aos_cuidados_de', m.care_of_name, 'token', v_tok),
      'delivery:' || m.id);
  end loop;

  select full_name as name, email into g from public.guardians where owner_id = c.owner_id;
  perform public._enqueue(g.email, 'guardian_done', jsonb_build_object('nome', v_nome), 'done:' || c.id);

  update public.cases set status = 'delivered', delivered_at = now() where id = c.id;
  update public.profiles set status = 'delivered' where id = c.owner_id;
  update public.action_tokens set used_at = now() where case_id = c.id and used_at is null;
  perform public._log(c.owner_id, c.id, 'delivered');
end $$;

-- ---------------------------------------------------------------- o "relógio" do fluxo
create or replace function public.flow_tick()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  r record;
  v_test boolean := coalesce(public._cfg('test_mode'), 'false') = 'true';
  v_paused boolean := coalesce(public._cfg('deliveries_paused'), 'false') = 'true';
  v_max int := coalesce(public._cfg('max_contact_attempts')::int, 3);
  v_tok text; v_case uuid; v_period interval;
  n_checkin int := 0; n_cases int := 0; n_delivered int := 0;
begin
  -- A. Check-in e lembretes (só para quem aceitou os termos e guardou alguma mensagem).
  for r in
    select p.id, p.full_name, p.checkin_interval_months, p.checkin_stage, p.checkin_sent_at,
           p.last_life_signal_at, u.email
      from public.profiles p join auth.users u on u.id = p.id
     where p.status = 'active' and p.terms_accepted_at is not null
       and exists (select 1 from public.messages m where m.owner_id = p.id)
     for update of p skip locked
  loop
    v_period := case when v_test then make_interval(mins => r.checkin_interval_months)
                     else make_interval(months => r.checkin_interval_months) end;

    if r.checkin_stage = 0 and r.last_life_signal_at + v_period <= now() then
      v_tok := public._new_action_token('life_signal', 'client', r.id, null, public._cfg_min('client_token_valid_minutes'));
      update public.profiles set checkin_stage = 1, checkin_sent_at = now() where id = r.id;
      perform public._enqueue(r.email, 'checkin', jsonb_build_object('nome', r.full_name, 'token', v_tok),
        'checkin:' || r.id || ':' || extract(epoch from now())::bigint);
      perform public._log(r.id, null, 'checkin_sent');
      n_checkin := n_checkin + 1;

    elsif r.checkin_stage in (1, 2)
      and now() >= r.checkin_sent_at + public._cfg_min('checkin_reminder_' || r.checkin_stage || '_minutes') then
      v_tok := public._new_action_token('life_signal', 'client', r.id, null, public._cfg_min('client_token_valid_minutes'));
      update public.profiles set checkin_stage = r.checkin_stage + 1 where id = r.id;
      perform public._enqueue(r.email, 'checkin_reminder', jsonb_build_object('nome', r.full_name, 'token', v_tok),
        'checkin-reminder:' || r.id || ':' || r.checkin_stage || ':' || extract(epoch from r.checkin_sent_at)::bigint);
      perform public._log(r.id, null, 'checkin_reminder_sent', jsonb_build_object('round', r.checkin_stage));
      n_checkin := n_checkin + 1;

    elsif r.checkin_stage = 3 and now() >= r.checkin_sent_at + public._cfg_min('alert_after_minutes') then
      insert into public.cases (owner_id, status, last_contact_at, contact_attempts)
      values (r.id, 'verifying', now(), 1) returning id into v_case;
      update public.profiles set status = 'in_process' where id = r.id;
      perform public._log(r.id, v_case, 'case_opened');
      perform public._send_verification(v_case);
      n_cases := n_cases + 1;
    end if;
  end loop;

  -- B. Verificação sem resposta: tenta de novo; depois de v_max tentativas, pausa para revisão.
  for r in select * from public.cases
            where status = 'verifying'
              and last_contact_at + public._cfg_min('guardian_retry_window_minutes') <= now()
            for update skip locked
  loop
    if r.contact_attempts < v_max then
      update public.cases set contact_attempts = contact_attempts + 1, last_contact_at = now() where id = r.id;
      perform public._send_verification(r.id);
      perform public._log(r.owner_id, r.id, 'verification_retry', jsonb_build_object('attempt', r.contact_attempts + 1));
    else
      update public.cases set status = 'paused' where id = r.id;
      update public.profiles set status = 'paused' where id = r.owner_id;
      perform public._log(r.owner_id, r.id, 'case_paused_no_answer');
    end if;
  end loop;

  -- C. Certidão pendente: lembretes em 7, 15 e 30 dias; depois pausa para revisão.
  for r in select * from public.cases where status = 'certificate_pending' for update skip locked
  loop
    if r.certificate_reminders < 3
       and now() >= r.certificate_requested_at + public._cfg_min('certificate_reminder_' || (r.certificate_reminders + 1) || '_minutes') then
      update public.cases set certificate_reminders = certificate_reminders + 1 where id = r.id;
      perform public._send_certificate_request(r.id, r.certificate_reminders + 1);
      perform public._log(r.owner_id, r.id, 'certificate_reminder', jsonb_build_object('round', r.certificate_reminders + 1));
    elsif r.certificate_reminders >= 3
       and now() >= r.certificate_requested_at + public._cfg_min('certificate_pause_minutes') then
      update public.cases set status = 'paused' where id = r.id;
      update public.profiles set status = 'paused' where id = r.owner_id;
      perform public._log(r.owner_id, r.id, 'case_paused_no_certificate');
    end if;
  end loop;

  -- D. Fim do prazo de segurança: entrega (a não ser que as entregas estejam pausadas).
  if not v_paused then
    for r in select id from public.cases
              where status = 'safety_period' and safety_deadline <= now()
              for update skip locked
    loop
      perform public._deliver(r.id);
      n_delivered := n_delivered + 1;
    end loop;
  end if;

  -- E. Retenção: depois que todos os links vencem, as mensagens entregues são apagadas.
  delete from public.messages ms
   using public.profiles p
   where p.id = ms.owner_id and p.status = 'delivered'
     and exists (select 1 from public.deliveries d where d.message_id = ms.id)
     and not exists (select 1 from public.deliveries d where d.message_id = ms.id and d.expires_at > now());

  delete from public.action_tokens where expires_at < now() - interval '30 days';

  return jsonb_build_object('checkins', n_checkin, 'cases_opened', n_cases, 'delivered', n_delivered);
end $$;

-- ---------------------------------------------------------------- funções públicas (páginas de ação e entrega)
-- Mostra o que a página de ação precisa, sem agir.
create or replace function public.action_token_info(p_token text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare t record; v_nome text; v_case_status text;
begin
  if p_token is null or char_length(p_token) < 20 or char_length(p_token) > 100 then
    return jsonb_build_object('valid', false);
  end if;
  select * into t from public.action_tokens where token_hash = public._hash(p_token);
  if t.id is null or t.used_at is not null or t.expires_at <= now() then
    return jsonb_build_object('valid', false);
  end if;
  select full_name into v_nome from public.profiles where id = t.owner_id;
  select status into v_case_status from public.cases where id = t.case_id;
  if t.purpose = 'guardian_answer' and coalesce(v_case_status, '') <> 'verifying' then
    return jsonb_build_object('valid', false);
  end if;
  return jsonb_build_object('valid', true, 'purpose', t.purpose, 'subject', t.subject, 'nome', v_nome);
end $$;

-- Executa a ação depois que a pessoa aperta o botão de confirmação.
create or replace function public.use_action_token(p_token text, p_choice text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare t record; c record; g record;
begin
  if p_token is null or char_length(p_token) < 20 or char_length(p_token) > 100 then
    return jsonb_build_object('ok', false, 'result', 'invalid');
  end if;
  select * into t from public.action_tokens where token_hash = public._hash(p_token) for update;
  if t.id is null or t.used_at is not null or t.expires_at <= now() then
    return jsonb_build_object('ok', false, 'result', 'invalid');
  end if;

  if t.purpose = 'life_signal' then
    if p_choice <> 'alive' then return jsonb_build_object('ok', false, 'result', 'invalid'); end if;
    update public.action_tokens set used_at = now() where id = t.id;
    if public._alive(t.owner_id, 'email_' || coalesce(t.subject, 'client')) then
      perform public._log(t.owner_id, t.case_id, 'life_signal_by_email', jsonb_build_object('subject', t.subject));
      return jsonb_build_object('ok', true, 'result', 'alive');
    end if;
    return jsonb_build_object('ok', false, 'result', 'too_late');
  end if;

  if t.purpose = 'guardian_answer' then
    select * into c from public.cases where id = t.case_id for update;
    if c.id is null or c.status <> 'verifying' then
      return jsonb_build_object('ok', false, 'result', 'invalid');
    end if;

    if p_choice = 'ok' then
      update public.action_tokens set used_at = now() where id = t.id;
      perform public._alive(t.owner_id, 'guardian_ok');
      return jsonb_build_object('ok', true, 'result', 'ok');

    elsif p_choice = 'deceased' then
      select email into g from public.guardians where owner_id = t.owner_id;
      update public.cases
         set status = 'certificate_pending', reported_by = 'guardian', death_reported_at = now(),
             certificate_requested_at = now(), certificate_reminders = 0, reporter_email = g.email
       where id = c.id;
      update public.action_tokens set used_at = now() where case_id = c.id and used_at is null;
      perform public._log(t.owner_id, c.id, 'death_reported', jsonb_build_object('by', 'guardian'));
      perform public._send_certificate_request(c.id, 0);
      return jsonb_build_object('ok', true, 'result', 'deceased');

    elsif p_choice = 'unknown' then
      perform public._log(t.owner_id, c.id, 'guardian_unknown');
      return jsonb_build_object('ok', true, 'result', 'unknown');
    end if;
  end if;

  return jsonb_build_object('ok', false, 'result', 'invalid');
end $$;

-- Página de entrega: devolve a mensagem ao destinatário que tem o link.
create or replace function public.open_delivery(p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare d record; m record; v_nome text; v_dest text; v_care text;
begin
  if p_token is null or char_length(p_token) < 20 or char_length(p_token) > 100 then return null; end if;
  select * into d from public.deliveries where token_hash = public._hash(p_token) for update;
  if d.id is null or d.expires_at <= now() then return null; end if;
  select title, content_html, owner_id into m from public.messages where id = d.message_id;
  if m.owner_id is null then return null; end if;
  select full_name into v_nome from public.profiles where id = m.owner_id;
  select full_name, care_of_name into v_dest, v_care from public.recipients where id = d.recipient_id;
  update public.deliveries
     set access_count = access_count + 1, first_opened_at = coalesce(first_opened_at, now())
   where id = d.id;
  return jsonb_build_object('nome', v_nome, 'destinatario', v_dest, 'aos_cuidados_de', v_care, 'title', m.title,
                            'content_html', m.content_html, 'expires_at', d.expires_at);
end $$;

-- O login e o salvamento de mensagem também contam como sinal de vida.
create or replace function public.record_life_signal()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  perform public._alive(auth.uid(), 'login');
end $$;

-- ---------------------------------------------------------------- administração (só no SQL Editor / service role)
create or replace function public.admin_mark_certificate_received(p_case_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_owner uuid;
begin
  select owner_id into v_owner from public.cases
   where id = p_case_id and status in ('certificate_pending', 'paused') for update;
  if v_owner is null then raise exception 'caso não encontrado ou fora da etapa de certidão'; end if;
  update public.cases set status = 'certificate_review', certificate_status = 'received' where id = p_case_id;
  perform public._log(v_owner, p_case_id, 'certificate_received');
end $$;

create or replace function public.admin_validate_certificate(p_case_id uuid, p_is_valid boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare v_owner uuid;
begin
  select owner_id into v_owner from public.cases
   where id = p_case_id and status in ('certificate_pending', 'certificate_review', 'paused') for update;
  if v_owner is null then raise exception 'caso não encontrado ou fora da etapa de certidão'; end if;
  if p_is_valid then
    update public.cases
       set certificate_status = 'valid', status = 'safety_period',
           safety_deadline = now() + public._cfg_min('safety_period_minutes')
     where id = p_case_id;
    update public.profiles set status = 'in_process' where id = v_owner;
    perform public._log(v_owner, p_case_id, 'certificate_valid');
    perform public._send_safety_notice(p_case_id);
  else
    update public.cases set certificate_status = 'invalid', status = 'certificate_pending' where id = p_case_id;
    perform public._log(v_owner, p_case_id, 'certificate_invalid');
  end if;
end $$;

-- ---------------------------------------------------------------- fila de e-mails (só a Edge Function, com a service role)
create or replace function public.cron_secret_ok(p_secret text)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_secret is not null and p_secret = (select value from public.config where key = 'cron_secret')
$$;

create or replace function public.mail_config()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('site_url', public._cfg('site_url'), 'email_from', public._cfg('email_from'),
                            'reply_to', public._cfg('reply_to_email'))
$$;

create or replace function public.claim_outbox(p_limit int)
returns setof public.email_outbox language sql security definer set search_path = '' as $$
  update public.email_outbox o
     set status = 'sending', attempts = attempts + 1
   where o.id in (select id from public.email_outbox
                   where status = 'pending'
                      or (status = 'sending' and created_at < now() - interval '30 minutes')
                   order by created_at
                   limit least(greatest(p_limit, 1), 50)
                   for update skip locked)
  returning o.*
$$;

create or replace function public.mark_outbox(p_id uuid, p_ok boolean, p_error text, p_retry boolean default true)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_ok then
    update public.email_outbox
       set status = 'sent', sent_at = now(), error = null, payload = payload - 'token'
     where id = p_id;
  elsif not p_retry then
    -- Ainda não dá para enviar (falta configuração): volta para a fila sem gastar tentativa.
    update public.email_outbox set status = 'pending', attempts = greatest(attempts - 1, 0), error = left(p_error, 500)
     where id = p_id;
  else
    update public.email_outbox
       set status = case when attempts >= 5 then 'failed' else 'pending' end,
           error = left(p_error, 500),
           payload = case when attempts >= 5 then payload - 'token' else payload end
     where id = p_id;
  end if;
end $$;

-- ---------------------------------------------------------------- permissões
do $$
declare f text;
begin
  foreach f in array array[
    'public._cfg(text)', 'public._cfg_min(text)', 'public._hash(text)', 'public._random_token()',
    'public._new_action_token(text, text, uuid, uuid, interval)', 'public._enqueue(text, text, jsonb, text)',
    'public._log(uuid, uuid, text, jsonb)', 'public._alive(uuid, text)', 'public._send_verification(uuid)',
    'public._send_certificate_request(uuid, int)', 'public._send_safety_notice(uuid)', 'public._deliver(uuid)',
    'public.flow_tick()', 'public.admin_mark_certificate_received(uuid)',
    'public.admin_validate_certificate(uuid, boolean)', 'public.cron_secret_ok(text)', 'public.mail_config()',
    'public.claim_outbox(int)', 'public.mark_outbox(uuid, boolean, text, boolean)',
    'public.action_token_info(text)', 'public.use_action_token(text, text)', 'public.open_delivery(text)',
    'public.record_life_signal()']
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end $$;

grant execute on function public.action_token_info(text) to anon, authenticated;
grant execute on function public.use_action_token(text, text) to anon, authenticated;
grant execute on function public.open_delivery(text) to anon, authenticated;
grant execute on function public.record_life_signal() to authenticated;
grant execute on function public.admin_mark_certificate_received(uuid) to service_role;
grant execute on function public.admin_validate_certificate(uuid, boolean) to service_role;
grant execute on function public.cron_secret_ok(text) to service_role;
grant execute on function public.mail_config() to service_role;
grant execute on function public.claim_outbox(int) to service_role;
grant execute on function public.mark_outbox(uuid, boolean, text, boolean) to service_role;

-- ---------------------------------------------------------------- agendamentos
select cron.schedule('palavra-flow-tick', '*/10 * * * *', $job$select public.flow_tick()$job$);
select cron.schedule('palavra-send-emails', '*/5 * * * *', $job$
  select net.http_post(
    url := 'https://efntgovdsqqxhomhckxr.supabase.co/functions/v1/send-emails',
    headers := jsonb_build_object('Content-Type', 'application/json',
                                  'x-cron-secret', (select value from public.config where key = 'cron_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000)
  where exists (select 1 from public.email_outbox where status in ('pending', 'sending'))
$job$);
