-- © 2026 Senti. Все права защищены.
-- Шкатулки круглый год: день рождения и общие (класс, семья), ответы на
-- письма, фото и голос. Только добавления: старые функции работают как раньше.

create table if not exists public.ny_groups (
  slug text primary key check (slug ~ '^[a-z0-9]{8}$'),
  name text not null check (length(name) between 1 and 30),
  lang text not null default 'ru' check (lang in ('ru', 'uz')),
  open_at timestamptz not null,
  visitor_id uuid,
  ip_hash text,
  created_at timestamptz not null default now()
);
alter table public.ny_groups enable row level security;
revoke all on public.ny_groups from anon, authenticated;

-- ny — новогодняя, bday — день рождения, date — другая дата (бывает только у общих)
alter table public.ny_boxes add column if not exists kind text not null default 'ny' check (kind in ('ny', 'bday', 'date'));
alter table public.ny_boxes add column if not exists group_slug text references public.ny_groups(slug) on delete set null;
create index if not exists ny_boxes_group_idx on public.ny_boxes (group_slug) where group_slug is not null;

alter table public.ny_letters add column if not exists reply_key text;
alter table public.ny_letters add column if not exists reply text check (reply is null or length(reply) between 1 and 300);
alter table public.ny_letters add column if not exists replied_at timestamptz;
alter table public.ny_letters add column if not exists author_chat bigint;
alter table public.ny_letters add column if not exists photo text;
alter table public.ny_letters add column if not exists voice text;

-- Фото и голос: закрытое хранилище, ссылки на файлы выдаёт только сервер
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('box-media', 'box-media', false, 3145728, array['image/jpeg', 'audio/webm', 'audio/mp4']) on conflict (id) do nothing;

create or replace function public.ny_midnight(d date)
returns timestamptz language sql immutable set search_path = public as $$ select d::timestamp at time zone 'Asia/Tashkent' $$;
revoke all on function public.ny_midnight(date) from public, anon, authenticated;

-- Лимиты на создание: общие для шкатулок и групп
create or replace function public.ny_check_limits(p_ip text, p_visitor uuid)
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if p_ip is not null and (select count(*) from ny_boxes where ip_hash = p_ip and created_at > now() - interval '1 hour')
    + (select count(*) from ny_groups where ip_hash = p_ip and created_at > now() - interval '1 hour') >= 100 then raise exception 'too_many'; end if;
  if p_visitor is not null and (select count(*) from ny_boxes where visitor_id = p_visitor and created_at > now() - interval '1 day')
    + (select count(*) from ny_groups where visitor_id = p_visitor and created_at > now() - interval '1 day') >= 10 then raise exception 'too_many'; end if;
end $$;
revoke all on function public.ny_check_limits(text, uuid) from public, anon, authenticated;

create or replace function public.ny_box_new(p_name text, p_lang text default 'ru', p_kind text default 'ny', p_date date default null, p_group text default null, p_from text default null, p_visitor uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_name text := replace(ny_clean(p_name, 30), E'\n', ' '); v_ip text := ny_ip_hash(); v_slug text; v_key text := ny_random(24);
  v_ny timestamptz := '2027-01-01 00:00:00+05'; v_open timestamptz; v_kind text; g ny_groups;
begin
  if v_name = '' then raise exception 'empty_name'; end if;
  if p_group is not null then
    select * into g from ny_groups where slug = p_group for update;
    if not found then raise exception 'not_found'; end if;
    if (select count(*) from ny_boxes where group_slug = g.slug) >= 100 then raise exception 'too_many'; end if;
    v_open := g.open_at; v_kind := case when v_open = v_ny then 'ny' else 'date' end;
  elsif p_kind = 'bday' then
    if p_date is null then raise exception 'bad_date'; end if;
    v_kind := 'bday'; v_open := ny_midnight(p_date);
    if v_open <= now() or v_open > now() + interval '370 days' then raise exception 'bad_date'; end if;
  else
    v_kind := 'ny'; v_open := v_ny;
  end if;
  if now() >= v_open then raise exception 'closed'; end if;
  perform ny_check_limits(v_ip, p_visitor);
  loop v_slug := ny_random(8); exit when not exists (select 1 from ny_boxes where slug = v_slug); end loop;
  insert into ny_boxes (slug, owner_key, name, lang, kind, open_at, group_slug, from_slug, visitor_id, ip_hash)
  values (v_slug, v_key, v_name, case when p_lang = 'uz' then 'uz' else 'ru' end, v_kind, v_open, g.slug, (select slug from ny_boxes where slug = p_from), p_visitor, v_ip);
  return jsonb_build_object('slug', v_slug, 'key', v_key);
end $$;

create or replace function public.ny_group_new(p_name text, p_lang text default 'ru', p_date date default null, p_visitor uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_name text := replace(ny_clean(p_name, 30), E'\n', ' '); v_ip text := ny_ip_hash(); v_slug text; v_open timestamptz := ny_midnight(p_date);
begin
  if v_name = '' then raise exception 'empty_name'; end if;
  if v_open is null or v_open <= now() or v_open > now() + interval '370 days' then raise exception 'bad_date'; end if;
  perform ny_check_limits(v_ip, p_visitor);
  loop v_slug := ny_random(8); exit when not exists (select 1 from ny_groups where slug = v_slug); end loop;
  insert into ny_groups (slug, name, lang, open_at, visitor_id, ip_hash) values (v_slug, v_name, case when p_lang = 'uz' then 'uz' else 'ru' end, v_open, p_visitor, v_ip);
  return jsonb_build_object('slug', v_slug);
end $$;

-- Без числа писем у каждого: чтобы никто не сравнивал, видно лишь, у кого ещё пусто
create or replace function public.ny_group_get(p_slug text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('slug', g.slug, 'name', g.name, 'lang', g.lang, 'open_at', g.open_at, 'opened', now() >= g.open_at, 'now', now(),
    'kind', case when g.open_at = '2027-01-01 00:00:00+05'::timestamptz then 'ny' else 'date' end,
    'members', coalesce((select jsonb_agg(jsonb_build_object('slug', b.slug, 'name', b.name, 'empty', b.letters = 0) order by b.created_at) from ny_boxes b where b.group_slug = g.slug), '[]'::jsonb))
  from ny_groups g where g.slug = p_slug;
$$;

create or replace function public.ny_box_get(p_slug text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', b.name, 'lang', b.lang, 'letters', b.letters, 'open_at', b.open_at, 'opened', now() >= b.open_at, 'now', now(),
    'kind', b.kind, 'group', case when g.slug is not null then jsonb_build_object('slug', g.slug, 'name', g.name) end)
  from ny_boxes b left join ny_groups g on g.slug = b.group_slug where b.slug = p_slug;
$$;

create or replace function public.ny_letter_write(p_slug text, p_author text, p_body text, p_seal text default 'heart', p_visitor uuid default null, p_photo text default null, p_voice text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_body text := ny_clean(p_body, 500); r jsonb; v_key text := ny_random(24); v_id bigint;
begin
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
    'letters', b.letters, 'kind', b.kind,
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

create or replace function public.ny_letter_notify(p_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare v_url text; v_secret text;
begin
  select value into v_url from app_secrets where key = 'notify_url';
  select value into v_secret from app_secrets where key = 'notify_secret';
  if v_url is null or v_secret is null then return; end if;
  perform net.http_post(url := v_url, headers := jsonb_build_object('Content-Type', 'application/json', 'x-notify-secret', v_secret),
    body := jsonb_build_object('event', 'ny_box', 'extra', jsonb_build_object('kind', 'reply', 'letter', p_id)));
exception when others then raise warning 'ny_letter_notify: %', sqlerrm;
end $$;
revoke all on function public.ny_letter_notify(bigint) from public, anon, authenticated;

-- Ответ хозяина: один на письмо и только после открытия
create or replace function public.ny_box_reply(p_slug text, p_key text, p_id bigint, p_text text)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_text text := ny_clean(p_text, 300); v_chat bigint;
begin
  if v_text = '' then raise exception 'empty_body'; end if;
  update ny_letters l set reply = v_text, replied_at = now()
  from ny_boxes b where b.slug = p_slug and b.owner_key = p_key and l.box_slug = b.slug and l.id = p_id
    and l.hidden_at is null and l.reply is null and l.reply_key is not null and now() >= b.open_at
  returning l.author_chat into v_chat;
  if not found then return false; end if;
  if v_chat is not null then perform ny_letter_notify(p_id); end if;
  return true;
end $$;

-- Автор по ключу своего письма видит, открыли ли его и что ответили
create or replace function public.ny_letter_status(p_id bigint, p_key text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', l.id, 'name', b.name, 'opened', now() >= b.open_at, 'reply', l.reply, 'telegram', l.author_chat is not null)
  from ny_letters l join ny_boxes b on b.slug = l.box_slug where l.id = p_id and l.reply_key = p_key;
$$;

revoke all on function public.ny_box_new(text, text, text, date, text, text, uuid), public.ny_group_new(text, text, date, uuid), public.ny_group_get(text),
  public.ny_letter_write(text, text, text, text, uuid, text, text), public.ny_box_reply(text, text, bigint, text), public.ny_letter_status(bigint, text) from public;
grant execute on function public.ny_box_new(text, text, text, date, text, text, uuid), public.ny_group_new(text, text, date, uuid), public.ny_group_get(text),
  public.ny_letter_write(text, text, text, text, uuid, text, text), public.ny_box_reply(text, text, bigint, text), public.ny_letter_status(bigint, text) to anon, authenticated;

-- Каждую полночь по Ташкенту (19:00 UTC) бот зовёт хозяев шкатулок, у которых наступил их день
select cron.schedule('ny-box-opened-daily', '* 19 * * *', 'select public.ny_box_send_opened()');
