-- Личные ссылки на космическое письмо (galaxy-letter), пока тестовые.
-- Таблица закрыта полностью: читать и писать можно только через функции
-- ниже, и только зная случайный id. Перечислить чужие письма нельзя.
create table public.galaxy_letters (
  id text primary key,
  delete_key text not null,
  data jsonb not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days',
  constraint galaxy_letters_size check (octet_length(data::text) <= 3000000)
);
alter table public.galaxy_letters enable row level security;
revoke all on public.galaxy_letters from anon, authenticated;
create index galaxy_letters_created_idx on public.galaxy_letters (created_at);
create index galaxy_letters_expires_idx on public.galaxy_letters (expires_at);

create or replace function public.create_galaxy_letter(p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_id text := encode(extensions.gen_random_bytes(9), 'hex');
  v_key text := encode(extensions.gen_random_bytes(16), 'hex');
  v_exp timestamptz;
begin
  if p_data is null or jsonb_typeof(p_data) <> 'object'
     or coalesce(trim(p_data->>'recipientName'), '') = '' then
    raise exception 'bad_letter';
  end if;
  if octet_length(p_data::text) > 3000000 then raise exception 'too_big'; end if;
  delete from public.galaxy_letters where expires_at < now();
  -- вход не требуется, поэтому общий потолок защищает базу от заливки мусором
  if (select count(*) from public.galaxy_letters where created_at > now() - interval '1 day') >= 50 then
    raise exception 'daily_limit';
  end if;
  insert into public.galaxy_letters (id, delete_key, data) values (v_id, v_key, p_data)
  returning expires_at into v_exp;
  return jsonb_build_object('id', v_id, 'deleteKey', v_key, 'expiresAt', v_exp);
end $$;

create or replace function public.get_galaxy_letter(p_id text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select data from public.galaxy_letters where id = p_id and expires_at > now();
$$;

create or replace function public.delete_galaxy_letter(p_id text, p_key text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  delete from public.galaxy_letters where id = p_id and delete_key = p_key;
  return found;
end $$;

revoke all on function public.create_galaxy_letter(jsonb) from public;
revoke all on function public.get_galaxy_letter(text) from public;
revoke all on function public.delete_galaxy_letter(text, text) from public;
grant execute on function public.create_galaxy_letter(jsonb) to anon, authenticated;
grant execute on function public.get_galaxy_letter(text) to anon, authenticated;
grant execute on function public.delete_galaxy_letter(text, text) to anon, authenticated;
