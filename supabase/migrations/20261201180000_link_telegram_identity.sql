-- Один аккаунт на человека: привязка входа через Telegram к аккаунту с почтой.
--
-- Раньше вход по почте и вход через Telegram создавали два разных аккаунта.
-- Приглашение, созданное в одном, не видно из другого (например, в Mini App
-- бота, где человек вошёл иначе, — «Приглашение не найдено»).
--
-- /api/account/claim (action = link_telegram) проверяет токены обоих
-- аккаунтов, переносит приглашения и оплаты с Telegram-аккаунта на аккаунт
-- с почтой и вызывает эту функцию: она перевешивает Telegram-identity, чтобы
-- следующий вход через Telegram открывал уже аккаунт с почтой. После этого
-- пустой Telegram-аккаунт удаляется.
--
-- Только для service_role: смена владельца входа — после проверки на сервере.

create or replace function public.move_telegram_identity(p_source uuid, p_target uuid)
returns integer
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_moved integer;
begin
  if p_source is null or p_target is null or p_source = p_target then
    raise exception 'bad arguments' using errcode = '22023';
  end if;

  if exists (select 1 from auth.identities where user_id = p_target and provider = 'custom:telegram') then
    raise exception 'target already has telegram' using errcode = '23505';
  end if;

  -- Переносим только аккаунт «чистый Telegram»: у него нет почты и других
  -- способов входа, поэтому после переноса он никому не нужен.
  if exists (select 1 from auth.users where id = p_source and email is not null and email <> '')
     or exists (select 1 from auth.identities where user_id = p_source and provider <> 'custom:telegram')
  then
    raise exception 'source is not a telegram-only account' using errcode = '42501';
  end if;

  update auth.identities
     set user_id = p_target, updated_at = now()
   where user_id = p_source and provider = 'custom:telegram';
  get diagnostics v_moved = row_count;

  if v_moved > 0 then
    update auth.users
       set raw_app_meta_data = jsonb_set(
             coalesce(raw_app_meta_data, '{}'::jsonb),
             '{providers}',
             (select coalesce(jsonb_agg(distinct p), '[]'::jsonb)
                from jsonb_array_elements_text(
                       coalesce(raw_app_meta_data->'providers', '[]'::jsonb) || '["custom:telegram"]'::jsonb
                     ) as p)
           ),
           updated_at = now()
     where id = p_target;
  end if;

  return v_moved;
end;
$$;

revoke all on function public.move_telegram_identity(uuid, uuid) from public, anon, authenticated;
grant execute on function public.move_telegram_identity(uuid, uuid) to service_role;
