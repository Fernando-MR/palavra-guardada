-- A checagem de limite só roda para o próprio dono; tentativas em nome de outro caem na RLS.
create or replace function public.enforce_message_limit()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and new.owner_id is distinct from auth.uid() then
    return new;
  end if;
  perform 1 from public.profiles where id = new.owner_id for update;
  if (select count(*) from public.messages where owner_id = new.owner_id) >= 3 then
    raise exception 'Limite de 3 mensagens do beta atingido.' using errcode = 'P0001', hint = 'message_limit';
  end if;
  return new;
end $$;
revoke execute on function public.enforce_message_limit() from public, anon, authenticated;
