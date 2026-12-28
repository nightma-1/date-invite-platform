-- Каждое письмо — игрушка на ёлке шкатулки. spot — номер ветки (0..19, см. src/app-box/treeArt.js),
-- null — веток не осталось, письмо лежит подарком под ёлкой.
alter table public.ny_letters add column if not exists spot smallint;

create or replace function public.ny_free_spot(p_box text, p_id bigint, p_want integer)
returns integer language sql volatile security definer set search_path to 'public' as $$
  select n from generate_series(0, 19) n
  where not exists (select 1 from ny_letters l where l.box_slug = p_box and l.spot = n and l.hidden_at is null and l.id <> p_id)
  order by (n = p_want) desc nulls last, n limit 1;
$$;

-- Новое письмо или переезд при объединении шкатулок: своя ветка, а если занята — свободная
create or replace function public.ny_letter_spot() returns trigger
language plpgsql security definer set search_path to 'public' as $$
begin
  new.spot := ny_free_spot(new.box_slug, new.id, new.spot);
  return new;
end $$;
drop trigger if exists ny_letters_spot on public.ny_letters;
create trigger ny_letters_spot before insert or update of box_slug on public.ny_letters
  for each row execute function public.ny_letter_spot();

-- Уже написанные письма тоже занимают ветки
update public.ny_letters set box_slug = box_slug where spot is null and hidden_at is null;

revoke all on function public.ny_free_spot(text, bigint, integer), public.ny_letter_spot() from public, anon, authenticated;

create or replace function public.ny_box_get(p_slug text) returns jsonb
language sql stable security definer set search_path to 'public' as $function$
  select jsonb_build_object('name', b.name, 'lang', b.lang, 'letters', b.letters, 'open_at', b.open_at, 'opened', now() >= b.open_at, 'now', now(),
    'kind', b.kind, 'group', case when g.slug is not null then jsonb_build_object('slug', g.slug, 'name', g.name) end,
    'kit', b.kind = 'ny' or b.kit_at is not null, 'theme', b.theme, 'host', b.host,
    -- игрушки без имён и номеров писем: кто повесил, знает только автор
    'toys', case when b.kind = 'ny' then coalesce((select jsonb_agg(jsonb_build_object('seal', l.seal, 'spot', l.spot) order by l.spot nulls last)
      from ny_letters l where l.box_slug = b.slug and l.hidden_at is null), '[]'::jsonb) else '[]'::jsonb end)
    || case when b.slug <> p_slug then jsonb_build_object('moved', b.slug) else '{}'::jsonb end
  from ny_boxes b left join ny_groups g on g.slug = b.group_slug where b.slug = ny_box_slug(p_slug);
$function$;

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
      jsonb_build_object('id', l.id, 'seal', l.seal, 'spot', l.spot, 'initial', upper(left(l.author, 1)), 'words', l.words, 'part', l.part,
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

drop function public.ny_letter_write(text, text, text, text, uuid, text, text);
create or replace function public.ny_letter_write(p_slug text, p_author text, p_body text, p_seal text default 'heart', p_visitor uuid default null, p_photo text default null, p_voice text default null, p_spot integer default null)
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
  if p_spot is not null then update ny_letters set spot = ny_free_spot(p_slug, v_id, p_spot) where id = v_id; end if;
  return r || jsonb_build_object('id', v_id, 'key', v_key, 'spot', (select spot from ny_letters where id = v_id));
end $$;
revoke all on function public.ny_letter_write(text, text, text, text, uuid, text, text, integer) from public;
grant execute on function public.ny_letter_write(text, text, text, text, uuid, text, text, integer) to anon, authenticated, service_role;
