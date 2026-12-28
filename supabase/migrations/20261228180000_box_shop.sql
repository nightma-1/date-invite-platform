-- © 2026 Senti. Все права защищены.
-- Платное в шкатулках: «Сюрприз от всех» (один собирает письма для именинника)
-- и праздничный набор (оформление, фото и голос, все письма одним файлом).
-- Покупка — строка gift_codes с product: Click и Payme уже умеют её оплачивать.
-- После оплаты триггер сам создаёт сюрприз или включает набор.

alter table public.gift_codes add column if not exists product text check (product in ('surprise', 'kit'));
alter table public.gift_codes add column if not exists box_slug text;
alter table public.gift_codes add column if not exists payload jsonb;

alter table public.ny_boxes add column if not exists kit_at timestamptz;
alter table public.ny_boxes add column if not exists theme text check (theme in ('plum', 'sea', 'forest', 'cherry'));
alter table public.ny_boxes add column if not exists host text check (host is null or length(host) between 1 and 30);
alter table public.ny_boxes add column if not exists user_id uuid references public.profiles(id) on delete set null;
create index if not exists ny_boxes_user_idx on public.ny_boxes (user_id) where user_id is not null;
-- Кто завёл шкатулку до появления набора, у того фото и голос остаются
update public.ny_boxes set kit_at = now() where kind <> 'ny' and kit_at is null;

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
    update ny_boxes set kit_at = coalesce(kit_at, now()) where slug = new.box_slug;
    if not found then raise exception 'box not found'; end if;
  end if;
  new.status := 'redeemed'; -- этим кодом нельзя оплатить ещё и приглашение
  new.redeemed_at := now(); new.redeemed_by := new.buyer_id;
  return new;
end $$;
revoke all on function public.gift_apply_product() from public, anon, authenticated;
create or replace trigger trg_gift_apply_product before update of status on public.gift_codes
  for each row when (new.status = 'active' and old.status = 'pending' and new.product is not null) execute function public.gift_apply_product();

create or replace function public.ny_box_get(p_slug text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', b.name, 'lang', b.lang, 'letters', b.letters, 'open_at', b.open_at, 'opened', now() >= b.open_at, 'now', now(),
    'kind', b.kind, 'group', case when g.slug is not null then jsonb_build_object('slug', g.slug, 'name', g.name) end,
    'kit', b.kind = 'ny' or b.kit_at is not null, 'theme', b.theme, 'host', b.host)
  from ny_boxes b left join ny_groups g on g.slug = b.group_slug where b.slug = p_slug;
$$;

create or replace function public.ny_box_theme(p_slug text, p_key text, p_theme text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update ny_boxes set theme = p_theme where slug = p_slug and owner_key = p_key and kit_at is not null and p_theme in ('plum', 'sea', 'forest', 'cherry');
  return found;
end $$;

-- Организатор видит, кто уже написал, но не сами письма: они для именинника
create or replace function public.ny_surprise_host(p_slug text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('slug', b.slug, 'key', b.owner_key, 'name', b.name, 'host', b.host, 'lang', b.lang, 'open_at', b.open_at, 'opened', now() >= b.open_at,
    'theme', b.theme, 'letters', b.letters, 'authors', coalesce((select jsonb_agg(l.author order by l.id) from ny_letters l where l.box_slug = b.slug and l.hidden_at is null), '[]'::jsonb))
  from ny_boxes b where b.slug = p_slug and b.host is not null and b.user_id = (select auth.uid());
$$;
create or replace function public.ny_my_surprises()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('slug', b.slug, 'name', b.name, 'open_at', b.open_at, 'letters', b.letters) order by b.created_at desc), '[]'::jsonb)
  from ny_boxes b where b.host is not null and b.user_id = (select auth.uid());
$$;

revoke all on function public.ny_box_theme(text, text, text), public.ny_surprise_host(text), public.ny_my_surprises() from public, anon;
grant execute on function public.ny_box_theme(text, text, text) to anon, authenticated;
grant execute on function public.ny_surprise_host(text), public.ny_my_surprises() to authenticated;

create or replace function public.ny_letter_write(p_slug text, p_author text, p_body text, p_seal text default 'heart', p_visitor uuid default null, p_photo text default null, p_voice text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_body text := ny_clean(p_body, 500); r jsonb; v_key text := ny_random(24); v_id bigint;
begin
  if (p_photo is not null or p_voice is not null) and not exists (select 1 from ny_boxes where slug = p_slug and (kind = 'ny' or kit_at is not null)) then raise exception 'bad_media'; end if;
  if p_photo is not null and p_photo !~ ('^' || p_slug || '/[a-z0-9-]{36}\.jpg$') then raise exception 'bad_media'; end if;
  if p_voice is not null and p_voice !~ ('^' || p_slug || '/[a-z0-9-]{36}\.(webm|m4a)$') then raise exception 'bad_media'; end if;
  -- письмо без слов: вместо текста значок, что внутри
  if v_body = '' and p_voice is not null then v_body := '🎤'; elsif v_body = '' and p_photo is not null then v_body := '📷'; end if;
  r := ny_box_write(p_slug, p_author, v_body, p_seal, p_visitor);
  -- строка шкатулки заблокирована внутри ny_box_write, значит последнее письмо — наше
  select max(id) into v_id from ny_letters where box_slug = p_slug;
  update ny_letters set reply_key = v_key, photo = p_photo, voice = p_voice where id = v_id;
  return r || jsonb_build_object('id', v_id, 'key', v_key);
end $$;

create or replace function public.ny_box_owner(p_slug text, p_key text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare b ny_boxes; o boolean;
begin
  select * into b from ny_boxes where slug = p_slug and owner_key = p_key;
  if not found then return null; end if;
  o := now() >= b.open_at;
  return jsonb_build_object('name', b.name, 'lang', b.lang, 'open_at', b.open_at, 'opened', o, 'now', now(), 'telegram', b.chat_id is not null,
    'letters', b.letters, 'kind', b.kind, 'kit', b.kind = 'ny' or b.kit_at is not null, 'theme', b.theme, 'host', b.host,
    'group', (select jsonb_build_object('slug', g.slug, 'name', g.name) from ny_groups g where g.slug = b.group_slug),
    'items', coalesce((select jsonb_agg(
      jsonb_build_object('id', l.id, 'seal', l.seal, 'initial', upper(left(l.author, 1)), 'words', l.words, 'part', l.part,
        'longest', l.total >= 3 and l.rn = 1, 'guess', l.guess, 'photo', l.photo is not null, 'voice', l.voice is not null)
      || case when now() >= b.open_at - interval '2 days' then jsonb_build_object('name_len', length(regexp_replace(l.author, '\s', '', 'g'))) else '{}'::jsonb end
      || case when now() >= b.open_at - interval '1 day' then jsonb_build_object('last', right(btrim(l.author), 1)) else '{}'::jsonb end
      || case when o then jsonb_build_object('author', l.author, 'body', l.body, 'reply', l.reply, 'can_reply', l.reply_key is not null) else '{}'::jsonb end
      order by l.id)
      from (select x.*, case when x.body in ('🎤', '📷') then 0 else array_length(regexp_split_to_array(x.body, '\s+'), 1) end as words,
          case when h < 6 then 'night' when h < 12 then 'morning' when h < 18 then 'day' else 'evening' end as part,
          count(*) over () as total, row_number() over (order by length(x.body) desc, x.id) as rn
        from (select y.*, extract(hour from y.created_at at time zone 'Asia/Tashkent') as h from ny_letters y where y.box_slug = b.slug and y.hidden_at is null) x) l), '[]'::jsonb));
end $$;
