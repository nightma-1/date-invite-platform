-- © 2026 Senti. Все права защищены.
--
-- «Новогодняя шкатулка»: человек заводит шкатулку, шлёт ссылку друзьям, те
-- пишут письма. Письма открываются 1 января 2027 в 00:00 по Ташкенту.
--
-- * Регистрация не нужна: хозяина узнаём по секретному ключу (owner_key),
--   он лежит в его браузере и, если подключён бот, в кнопке из Telegram.
-- * Таблицы закрыты полностью, работают только функции ниже. До open_at текст
--   и имя автора не отдаёт ни одна из них — подсмотреть через API нельзя.

create table if not exists public.ny_boxes (
  slug text primary key check (slug ~ '^[a-z0-9]{8}$'),
  owner_key text not null check (length(owner_key) = 24),
  name text not null check (length(name) between 1 and 30),
  lang text not null default 'ru' check (lang in ('ru', 'uz')),
  letters integer not null default 0,
  open_at timestamptz not null default '2027-01-01 00:00:00+05',
  chat_id bigint,
  from_slug text,            -- из чьей шкатулки пришёл: так видно, растёт ли она сама
  visitor_id uuid,
  ip_hash text,
  opened_notified_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.ny_letters (
  id bigint generated always as identity primary key,
  box_slug text not null references public.ny_boxes(slug) on delete cascade,
  author text not null check (length(author) between 1 and 30),
  body text not null check (length(body) between 1 and 500),
  seal text not null default 'heart' check (seal in ('heart', 'snow', 'star', 'tree', 'mandarin', 'clover')),
  visitor_id uuid,
  ip_hash text,
  hidden_at timestamptz,
  reported_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists ny_letters_box_idx on public.ny_letters (box_slug, id);
create index if not exists ny_letters_ip_idx on public.ny_letters (ip_hash, created_at);
create index if not exists ny_boxes_ip_idx on public.ny_boxes (ip_hash, created_at);
create index if not exists ny_boxes_notify_idx on public.ny_boxes (open_at) where chat_id is not null and opened_notified_at is null;

alter table public.ny_boxes enable row level security;
alter table public.ny_letters enable row level security;
revoke all on public.ny_boxes, public.ny_letters from anon, authenticated;

-- Хэш IP только для защиты от спама; сам адрес не храним
create or replace function public.ny_ip_hash()
returns text language plpgsql stable security definer set search_path = public as $$
declare h json; ip text;
begin
  h := nullif(current_setting('request.headers', true), '')::json;
  ip := coalesce(h->>'cf-connecting-ip', split_part(coalesce(h->>'x-forwarded-for', ''), ',', 1));
  if coalesce(ip, '') = '' then return null; end if;
  return left(encode(sha256(convert_to(ip || coalesce((select value from app_secrets where key = 'notify_secret'), ''), 'utf8')), 'hex'), 24);
exception when others then return null;
end $$;
revoke all on function public.ny_ip_hash() from public, anon, authenticated;

create or replace function public.ny_random(n integer)
returns text language sql volatile set search_path = public as $$
  -- два uuid = 64 hex-символа из криптостойкого генератора
  select left(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), n);
$$;
revoke all on function public.ny_random(integer) from public, anon, authenticated;

create or replace function public.ny_clean(s text, n integer)
returns text language sql immutable set search_path = public as $$
  select left(btrim(regexp_replace(coalesce(s, ''), '[\u0001-\u0009\u000B-\u001F\u007F\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069]', '', 'g'), E' \n'), n);
$$;
revoke all on function public.ny_clean(text, integer) from public, anon, authenticated;

create or replace function public.ny_box_create(p_name text, p_lang text default 'ru', p_from text default null, p_visitor uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_name text := replace(ny_clean(p_name, 30), E'\n', ' '); v_ip text := ny_ip_hash(); v_slug text; v_key text := ny_random(24);
begin
  if v_name = '' then raise exception 'empty_name'; end if;
  if now() >= '2027-01-01 00:00:00+05'::timestamptz then raise exception 'closed'; end if;
  -- у мобильных операторов один IP на сотни людей, поэтому лимит по IP щедрый
  if v_ip is not null and (select count(*) from ny_boxes where ip_hash = v_ip and created_at > now() - interval '1 hour') >= 100 then raise exception 'too_many'; end if;
  if p_visitor is not null and (select count(*) from ny_boxes where visitor_id = p_visitor and created_at > now() - interval '1 day') >= 10 then raise exception 'too_many'; end if;
  loop
    v_slug := ny_random(8);
    exit when not exists (select 1 from ny_boxes where slug = v_slug);
  end loop;
  insert into ny_boxes (slug, owner_key, name, lang, from_slug, visitor_id, ip_hash)
  values (v_slug, v_key, v_name, case when p_lang = 'uz' then 'uz' else 'ru' end,
    (select slug from ny_boxes where slug = p_from), p_visitor, v_ip);
  return jsonb_build_object('slug', v_slug, 'key', v_key);
end $$;

create or replace function public.ny_box_get(p_slug text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', name, 'lang', lang, 'letters', letters, 'open_at', open_at, 'opened', now() >= open_at, 'now', now())
  from ny_boxes where slug = p_slug;
$$;

-- Уведомление хозяину через бота. Ошибка бота не должна мешать письму.
create or replace function public.ny_box_notify(p_slug text, p_kind text)
returns void language plpgsql security definer set search_path = public as $$
declare v_url text; v_secret text;
begin
  select value into v_url from app_secrets where key = 'notify_url';
  select value into v_secret from app_secrets where key = 'notify_secret';
  if v_url is null or v_secret is null then return; end if;
  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', v_secret),
    body := jsonb_build_object('event', 'ny_box', 'extra', jsonb_build_object('slug', p_slug, 'kind', p_kind)));
exception when others then raise warning 'ny_box_notify: %', sqlerrm;
end $$;
revoke all on function public.ny_box_notify(text, text) from public, anon, authenticated;

create or replace function public.ny_box_write(p_slug text, p_author text, p_body text, p_seal text default 'heart', p_visitor uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_author text := replace(ny_clean(p_author, 30), E'\n', ' '); v_body text := ny_clean(p_body, 500); v_ip text := ny_ip_hash(); b ny_boxes; n integer;
begin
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
  -- о первых трёх письмах сообщаем сразу, потом о 5-м, 10-м, 20-м…, чтобы бот не надоедал
  if b.chat_id is not null and (n <= 3 or n = 5 or n % 10 = 0) then perform ny_box_notify(p_slug, 'letter'); end if;
  return jsonb_build_object('letters', n);
end $$;

-- Вид хозяина. До открытия — только подсказки: первая буква, печать, число слов.
create or replace function public.ny_box_owner(p_slug text, p_key text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare b ny_boxes; o boolean;
begin
  select * into b from ny_boxes where slug = p_slug and owner_key = p_key;
  if not found then return null; end if;
  o := now() >= b.open_at;
  return jsonb_build_object('name', b.name, 'lang', b.lang, 'open_at', b.open_at, 'opened', o, 'now', now(), 'telegram', b.chat_id is not null,
    'letters', b.letters,
    'items', coalesce((select jsonb_agg(
      jsonb_build_object('id', l.id, 'seal', l.seal, 'initial', upper(left(l.author, 1)), 'words', array_length(regexp_split_to_array(l.body, '\s+'), 1))
      || case when o then jsonb_build_object('author', l.author, 'body', l.body) else '{}'::jsonb end
      order by l.id) from ny_letters l where l.box_slug = b.slug and l.hidden_at is null), '[]'::jsonb));
end $$;

-- Хозяин прячет обидное письмо; с p_report оно попадает в жалобы
create or replace function public.ny_box_hide(p_slug text, p_key text, p_id bigint, p_report boolean default false)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update ny_letters l set hidden_at = now(), reported_at = case when p_report then now() end
  from ny_boxes b where b.slug = p_slug and b.owner_key = p_key and l.box_slug = b.slug and l.id = p_id and l.hidden_at is null;
  if not found then return false; end if;
  update ny_boxes set letters = greatest(letters - 1, 0) where slug = p_slug;
  return true;
end $$;

revoke all on function public.ny_box_create(text, text, text, uuid), public.ny_box_get(text), public.ny_box_write(text, text, text, text, uuid),
  public.ny_box_owner(text, text), public.ny_box_hide(text, text, bigint, boolean) from public;
grant execute on function public.ny_box_create(text, text, text, uuid), public.ny_box_get(text), public.ny_box_write(text, text, text, text, uuid),
  public.ny_box_owner(text, text), public.ny_box_hide(text, text, bigint, boolean) to anon, authenticated;

-- В полночь бот зовёт хозяев открыть письма: пачками раз в минуту, чтобы не упереться в лимиты Telegram
create or replace function public.ny_box_send_opened()
returns integer language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0;
begin
  for r in
    update ny_boxes set opened_notified_at = now()
    where slug in (select slug from ny_boxes where chat_id is not null and opened_notified_at is null and letters > 0
      and open_at <= now() and open_at > now() - interval '2 days' order by created_at limit 600 for update skip locked)
    returning slug
  loop
    perform ny_box_notify(r.slug, 'opened');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.ny_box_send_opened() from public, anon, authenticated;

-- 00:00 по Ташкенту = 19:00 UTC 31 декабря
select cron.schedule('ny-box-opened-eve', '* 19-23 31 12 *', 'select public.ny_box_send_opened()');
select cron.schedule('ny-box-opened-day', '* * 1 1 *', 'select public.ny_box_send_opened()');
