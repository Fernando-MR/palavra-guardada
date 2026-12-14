-- Palavra Guardada · beta · etapa 3A + ajustes do 3B (Parte 0)
-- Banco, login por link mágico e regras de acesso (RLS).

-- ===== Funções utilitárias =====
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ===== profiles =====
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text check (char_length(full_name) <= 120),
  phone text check (char_length(phone) <= 20),
  checkin_interval_months int not null default 6 check (checkin_interval_months in (3, 6, 12)),
  status text not null default 'active' check (status in ('active','in_process','delivered','paused')),
  last_life_signal_at timestamptz not null default now(),
  terms_accepted_at timestamptz,
  terms_version text,
  created_at timestamptz not null default now()
);
create index profiles_last_life_signal_idx on public.profiles (last_life_signal_at);
alter table public.profiles enable row level security;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- O usuário só lê e altera o próprio perfil, e apenas nome, telefone e intervalo de check-in.
revoke insert, update, delete on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, phone, checkin_interval_months) on public.profiles to authenticated;

create policy "profiles: ler o próprio" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profiles: alterar o próprio" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- ===== recipients =====
create table public.recipients (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 120),
  email text not null check (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text not null check (char_length(phone) <= 20),
  created_at timestamptz not null default now()
);
create index recipients_owner_idx on public.recipients (owner_id);
alter table public.recipients enable row level security;

-- ===== guardians (1 por usuário no beta) =====
create table public.guardians (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique default auth.uid() references public.profiles(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 120),
  email text not null check (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text not null check (char_length(phone) <= 20),
  created_at timestamptz not null default now()
);
alter table public.guardians enable row level security;

-- ===== messages =====
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.recipients(id) on delete no action,
  title text not null check (char_length(title) between 1 and 80),
  content_html text not null default '' check (char_length(content_html) <= 40000),
  testament_note text check (char_length(testament_note) <= 500),
  sensitive_ack_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index messages_owner_idx on public.messages (owner_id);
create index messages_recipient_idx on public.messages (recipient_id);
alter table public.messages enable row level security;

create trigger messages_set_updated_at
  before update on public.messages
  for each row execute function public.set_updated_at();

-- No máximo 3 mensagens por pessoa (trava a linha do perfil para evitar corrida).
create or replace function public.enforce_message_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.profiles where id = new.owner_id for update;
  if (select count(*) from public.messages where owner_id = new.owner_id) >= 3 then
    raise exception 'Limite de 3 mensagens do beta atingido.' using errcode = 'P0001', hint = 'message_limit';
  end if;
  return new;
end $$;
revoke execute on function public.enforce_message_limit() from public, anon, authenticated;

create trigger messages_limit
  before insert on public.messages
  for each row execute function public.enforce_message_limit();

-- Dono não pode ser trocado depois de criado.
create or replace function public.lock_owner()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.owner_id is distinct from old.owner_id then
    raise exception 'owner_id não pode ser alterado';
  end if;
  return new;
end $$;
create trigger recipients_lock_owner before update on public.recipients for each row execute function public.lock_owner();
create trigger guardians_lock_owner before update on public.guardians for each row execute function public.lock_owner();
create trigger messages_lock_owner before update on public.messages for each row execute function public.lock_owner();

-- ===== RLS das tabelas do usuário =====
revoke all on public.recipients, public.guardians, public.messages from anon;
grant select, insert, update, delete on public.recipients, public.guardians, public.messages to authenticated;

create policy "recipients: ler os próprios" on public.recipients for select to authenticated using (owner_id = (select auth.uid()));
create policy "recipients: criar os próprios" on public.recipients for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "recipients: alterar os próprios" on public.recipients for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "recipients: apagar os próprios" on public.recipients for delete to authenticated using (owner_id = (select auth.uid()));

create policy "guardians: ler o próprio" on public.guardians for select to authenticated using (owner_id = (select auth.uid()));
create policy "guardians: criar o próprio" on public.guardians for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "guardians: alterar o próprio" on public.guardians for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "guardians: apagar o próprio" on public.guardians for delete to authenticated using (owner_id = (select auth.uid()));

create policy "messages: ler as próprias" on public.messages for select to authenticated using (owner_id = (select auth.uid()));
create policy "messages: criar as próprias" on public.messages for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.recipients r where r.id = recipient_id and r.owner_id = (select auth.uid()))
  );
create policy "messages: alterar as próprias" on public.messages for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.recipients r where r.id = recipient_id and r.owner_id = (select auth.uid()))
  );
create policy "messages: apagar as próprias" on public.messages for delete to authenticated using (owner_id = (select auth.uid()));

-- ===== Tabelas do protocolo (só servidor, sem policies) =====
create table public.cases (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'verifying' check (status in ('verifying','death_reported','certificate_pending','certificate_review','safety_period','delivering','delivered','paused','cancelled')),
  reported_by text,
  opened_at timestamptz not null default now(),
  death_reported_at timestamptz,
  certificate_status text not null default 'none' check (certificate_status in ('none','received','valid','invalid')),
  safety_deadline timestamptz,
  delivered_at timestamptz,
  notes text
);
create index cases_status_idx on public.cases (status);
create index cases_owner_idx on public.cases (owner_id);

create table public.action_tokens (
  id uuid primary key default gen_random_uuid(),
  purpose text not null,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  case_id uuid references public.cases(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.deliveries (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  recipient_id uuid not null references public.recipients(id) on delete cascade,
  token_hash text not null unique,
  sent_at timestamptz,
  first_opened_at timestamptz,
  expires_at timestamptz,
  access_count int not null default 0
);

create table public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  to_email text not null,
  template text not null,
  payload jsonb not null default '{}'::jsonb,
  dedupe_key text unique,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  error text
);
create index email_outbox_status_idx on public.email_outbox (status);

-- Trilha de auditoria (nunca grave conteúdo de mensagens aqui).
create table public.events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete cascade,
  case_id uuid references public.cases(id) on delete cascade,
  type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.config (
  key text primary key,
  value text not null
);
insert into public.config (key, value) values
  ('checkin_reminder_1_minutes', '10080'),
  ('checkin_reminder_2_minutes', '20160'),
  ('alert_after_minutes', '30240'),
  ('guardian_retry_window_minutes', '20160'),
  ('safety_period_minutes', '10080'),
  ('delivery_retention_minutes', '129600'),
  ('deliveries_paused', 'false'),
  ('test_mode', 'false');

alter table public.cases enable row level security;
alter table public.action_tokens enable row level security;
alter table public.deliveries enable row level security;
alter table public.email_outbox enable row level security;
alter table public.events enable row level security;
alter table public.config enable row level security;
revoke all on public.cases, public.action_tokens, public.deliveries, public.email_outbox, public.events, public.config from anon, authenticated;

-- ===== Pedidos de convite do beta (só inserção anônima) =====
create table public.beta_requests (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  consent boolean not null check (consent),
  created_at timestamptz not null default now()
);
alter table public.beta_requests enable row level security;
revoke all on public.beta_requests from anon, authenticated;
grant insert (name, email, consent) on public.beta_requests to anon, authenticated;
create policy "beta_requests: qualquer um pode pedir convite" on public.beta_requests
  for insert to anon, authenticated with check (consent);
