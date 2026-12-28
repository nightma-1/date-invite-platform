-- © 2026 Senti. Все права защищены.
-- Один человек — одна шкатулка на праздник, на сайте и в Telegram.
--   ny_box_moves  — старый адрес соединённой шкатулки ведёт в главную: ссылки, уже отправленные друзьям, работают;
--   ny_devices    — браузеры, которые человек сам подтвердил в боте. Храним только отпечаток пропуска;
--   ny_boxes_merge — соединить шкатулки одного Telegram. Письма переезжают все, ключ хозяина меняется.
-- Таблицы и соединение доступны только серверу.

create table if not exists public.ny_box_moves (
  old_slug text primary key,
  slug text not null references public.ny_boxes(slug) on delete cascade,
  moved_at timestamptz not null default now()
);
create index if not exists ny_box_moves_slug_idx on public.ny_box_moves (slug);
create table if not exists public.ny_devices (
  token_hash text primary key check (length(token_hash) = 64),
  chat_id bigint not null,
  confirmed_at timestamptz not null default now()
);
create index if not exists ny_devices_chat_idx on public.ny_devices (chat_id);
create index if not exists ny_boxes_chat_idx on public.ny_boxes (chat_id) where chat_id is not null;
alter table public.ny_box_moves enable row level security;
alter table public.ny_devices enable row level security;
revoke all on public.ny_box_moves, public.ny_devices from anon, authenticated;

create or replace function public.ny_box_slug(p_slug text)
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select slug from ny_box_moves where old_slug = p_slug), p_slug);
$$;
revoke all on function public.ny_box_slug(text) from public, anon, authenticated;

-- Соединяем только свои, ещё закрытые, на одну и ту же полночь. Компании и сюрпризы не трогаем: там шкатулка на человека своя.
-- Ключ новый: если одну из шкатулок подсунул кто-то чужой, его старый ключ письма уже не откроет.
create or replace function public.ny_boxes_merge(p_chat bigint)
returns jsonb language plpgsql security definer set search_path = public as $$
declare g record; v_main text; v_old text[]; v_joined integer := 0; v_kit timestamptz; v_theme text;
begin
  if p_chat is null or p_chat <= 0 then return jsonb_build_object('joined', 0); end if;
  perform pg_advisory_xact_lock(hashtextextended('ny_boxes_merge:' || p_chat, 0));
  for g in select kind, open_at from ny_boxes where chat_id = p_chat and group_slug is null and host is null and open_at > now() group by kind, open_at having count(*) > 1 loop
    perform 1 from ny_boxes where chat_id = p_chat and group_slug is null and host is null and kind = g.kind and open_at = g.open_at order by slug for update;
    select slug into v_main from ny_boxes where chat_id = p_chat and group_slug is null and host is null and kind = g.kind and open_at = g.open_at
      order by letters desc, (kit_at is null), created_at limit 1;
    select array_agg(slug), min(kit_at), min(theme) into v_old, v_kit, v_theme from ny_boxes
      where chat_id = p_chat and group_slug is null and host is null and kind = g.kind and open_at = g.open_at and slug <> v_main;
    continue when v_old is null;
    update ny_letters set box_slug = v_main where box_slug = any (v_old);
    update ny_box_moves set slug = v_main where slug = any (v_old);
    insert into ny_box_moves (old_slug, slug) select unnest(v_old), v_main on conflict (old_slug) do update set slug = excluded.slug;
    delete from ny_boxes where slug = any (v_old);
    update ny_boxes set kit_at = coalesce(kit_at, v_kit), theme = coalesce(theme, v_theme), owner_key = ny_random(24),
      letters = (select count(*) from ny_letters where box_slug = v_main and hidden_at is null) where slug = v_main;
    v_joined := v_joined + array_length(v_old, 1);
  end loop;
  return jsonb_build_object('joined', v_joined);
end $$;
revoke all on function public.ny_boxes_merge(bigint) from public, anon, authenticated;
grant execute on function public.ny_boxes_merge(bigint) to service_role;

create or replace function public.ny_box_get(p_slug text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', b.name, 'lang', b.lang, 'letters', b.letters, 'open_at', b.open_at, 'opened', now() >= b.open_at, 'now', now(),
    'kind', b.kind, 'group', case when g.slug is not null then jsonb_build_object('slug', g.slug, 'name', g.name) end,
    'kit', b.kind = 'ny' or b.kit_at is not null, 'theme', b.theme, 'host', b.host)
    || case when b.slug <> p_slug then jsonb_build_object('moved', b.slug) else '{}'::jsonb end
  from ny_boxes b left join ny_groups g on g.slug = b.group_slug where b.slug = ny_box_slug(p_slug);
$$;

create or replace function public.ny_box_write(p_slug text, p_author text, p_body text, p_seal text default 'heart', p_visitor uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_author text := replace(ny_clean(p_author, 30), E'\n', ' '); v_body text := ny_clean(p_body, 500); v_ip text := ny_ip_hash(); b ny_boxes; n integer;
begin
  p_slug := ny_box_slug(p_slug);
  if v_author = '' then raise exception 'empty_name'; end if;
  if v_body = '' then raise exception 'empty_body'; end if;
  -- блокируем строку: счётчик и лимиты не разъедутся при одновременных письмах
  select * into b from ny_boxes where slug = p_slug for update;
  if not found then raise exception 'not_found'; end if;
  if now() >= b.open_at then raise exception 'closed'; end if;
  if b.letters >= 500 then raise exception 'too_many'; end if;
  if p_visitor is not null and (select count(*) from ny_letters where box_slug = p_slug and visitor_id = p_visitor) >= 10 then raise exception 'too_many'; end if;
  if v_ip is not null and (select count(*) from ny_letters where ip_hash = v_ip and created_at > now() - interval '1 hour') >= 300 then raise exception 'too_many'; end if;
  insert into ny_letters (box_slug, author, body, seal, visitor_id, ip_hash)
  values (p_slug, v_author, v_body, case when p_seal in ('heart', 'snow', 'star', 'tree', 'mandarin', 'clover') then p_seal else 'heart' end, p_visitor, v_ip);
  update ny_boxes set letters = letters + 1 where slug = p_slug returning letters into n;
  -- чтобы бот не надоедал, после десятого письма пишет реже
  if b.chat_id is not null and (n <= 10 or n % 5 = 0) then perform ny_box_notify(p_slug, 'letter'); end if;
  return jsonb_build_object('letters', n);
end $$;

create or replace function public.ny_letter_write(p_slug text, p_author text, p_body text, p_seal text default 'heart', p_visitor uuid default null, p_photo text default null, p_voice text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_body text := ny_clean(p_body, 500); r jsonb; v_key text := ny_random(24); v_id bigint; v_asked text := p_slug;
begin
  if p_slug !~ '^[a-z0-9]{8}$' then raise exception 'not_found'; end if;
  p_slug := ny_box_slug(p_slug);
  if (p_photo is not null or p_voice is not null) and not exists (select 1 from ny_boxes where slug = p_slug and (kind = 'ny' or kit_at is not null)) then raise exception 'bad_media'; end if;
  if p_photo is not null and p_photo !~ ('^(' || p_slug || '|' || v_asked || ')/[a-z0-9-]{36}\.jpg$') then raise exception 'bad_media'; end if;
  if p_voice is not null and p_voice !~ ('^(' || p_slug || '|' || v_asked || ')/[a-z0-9-]{36}\.(webm|m4a)$') then raise exception 'bad_media'; end if;
  -- письмо без слов: вместо текста значок, что внутри
  if v_body = '' and p_voice is not null then v_body := '🎤'; elsif v_body = '' and p_photo is not null then v_body := '📷'; end if;
  r := ny_box_write(p_slug, p_author, v_body, p_seal, p_visitor);
  -- строка шкатулки заблокирована внутри ny_box_write, значит последнее письмо — наше
  select max(id) into v_id from ny_letters where box_slug = p_slug;
  update ny_letters set reply_key = v_key, photo = p_photo, voice = p_voice where id = v_id;
  return r || jsonb_build_object('id', v_id, 'key', v_key);
end $$;

create or replace function public.gift_apply_product()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_slug text; v_open timestamptz;
begin
  if new.product = 'surprise' then
    if new.box_slug is null then
      loop v_slug := ny_random(8); exit when not exists (select 1 from ny_boxes where slug = v_slug); end loop;
      v_open := ny_midnight((new.payload->>'date')::date);
      -- оплата дошла уже после выбранной полуночи: сдвигаем на ближайшую следующую, иначе письма не собрать
      if v_open <= now() + interval '1 hour' then v_open := ny_midnight((now() at time zone 'Asia/Tashkent')::date + 2); end if;
      insert into ny_boxes (slug, owner_key, name, lang, kind, open_at, host, user_id, kit_at)
      values (v_slug, ny_random(24), new.payload->>'name', case when new.payload->>'lang' = 'uz' then 'uz' else 'ru' end, 'bday', v_open, new.payload->>'host', new.buyer_id, now());
      new.box_slug := v_slug;
    end if;
  elsif new.product = 'kit' then
    update ny_boxes set kit_at = coalesce(kit_at, now()) where slug = ny_box_slug(new.box_slug);
    if not found then raise exception 'box not found'; end if;
  end if;
  new.status := 'redeemed'; -- этим кодом нельзя оплатить ещё и приглашение
  new.redeemed_at := now(); new.redeemed_by := new.buyer_id;
  return new;
end $$;
