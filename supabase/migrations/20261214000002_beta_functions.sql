-- Funções chamadas pelo app (RPC). Todas gravam apenas para auth.uid().

create or replace function public.record_life_signal()
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  update public.profiles set last_life_signal_at = now() where id = auth.uid();
end $$;
revoke execute on function public.record_life_signal() from public, anon;
grant execute on function public.record_life_signal() to authenticated;

create or replace function public.accept_terms(p_version text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  if p_version is null or char_length(p_version) > 40 then raise exception 'versão inválida'; end if;
  update public.profiles
     set terms_accepted_at = now(), terms_version = p_version
   where id = auth.uid();
end $$;
revoke execute on function public.accept_terms(text) from public, anon;
grant execute on function public.accept_terms(text) to authenticated;

-- Exclui a conta de quem está logado. Apaga o usuário em auth.users; o resto vai em cascata.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not authenticated'; end if;
  delete from public.messages where owner_id = uid;
  delete from auth.users where id = uid;
end $$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Validação de certidão: só o servidor (service role) executa.
create or replace function public.admin_validate_certificate(p_case_id uuid, p_is_valid boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_owner uuid;
  v_minutes int;
begin
  select owner_id into v_owner from public.cases where id = p_case_id for update;
  if v_owner is null then raise exception 'caso não encontrado'; end if;
  if p_is_valid then
    select value::int into v_minutes from public.config where key = 'safety_period_minutes';
    update public.cases
       set certificate_status = 'valid', status = 'safety_period',
           safety_deadline = now() + make_interval(mins => coalesce(v_minutes, 10080))
     where id = p_case_id;
    insert into public.events (owner_id, case_id, type) values (v_owner, p_case_id, 'certificate_valid');
  else
    update public.cases set certificate_status = 'invalid', status = 'certificate_pending' where id = p_case_id;
    insert into public.events (owner_id, case_id, type) values (v_owner, p_case_id, 'certificate_invalid');
  end if;
end $$;
revoke execute on function public.admin_validate_certificate(uuid, boolean) from public, anon, authenticated;
grant execute on function public.admin_validate_certificate(uuid, boolean) to service_role;

-- Usada pelo "mantenha acordado" (GitHub Actions) para o projeto grátis não pausar.
create or replace function public.keepalive()
returns timestamptz language sql stable set search_path = '' as $$ select now() $$;
grant execute on function public.keepalive() to anon, authenticated;

-- Funções de trigger não devem ser chamáveis pela API.
revoke execute on function public.set_updated_at() from public, anon, authenticated;
revoke execute on function public.lock_owner() from public, anon, authenticated;
