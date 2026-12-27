-- © 2026 Senti. Все права защищены.
-- Шкатулка: догадки «кто написал», подсказки об авторе и общий счётчик писем.
-- Текст письма до полуночи по-прежнему не отдаёт ни одна функция.

alter table public.ny_letters add column if not exists guess text check (guess is null or length(guess) between 1 and 30);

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
      jsonb_build_object('id', l.id, 'seal', l.seal, 'initial', upper(left(l.author, 1)), 'words', l.words, 'part', l.part,
        'longest', l.total >= 3 and l.rn = 1, 'guess', l.guess)
      -- новые подсказки об имени: за два дня и за день до открытия
      || case when now() >= b.open_at - interval '2 days' then jsonb_build_object('name_len', length(regexp_replace(l.author, '\s', '', 'g'))) else '{}'::jsonb end
      || case when now() >= b.open_at - interval '1 day' then jsonb_build_object('last', right(btrim(l.author), 1)) else '{}'::jsonb end
      || case when o then jsonb_build_object('author', l.author, 'body', l.body) else '{}'::jsonb end
      order by l.id)
      from (select x.*, array_length(regexp_split_to_array(x.body, '\s+'), 1) as words,
          case when h < 6 then 'night' when h < 12 then 'morning' when h < 18 then 'day' else 'evening' end as part,
          count(*) over () as total, row_number() over (order by length(x.body) desc, x.id) as rn
        from (select y.*, extract(hour from y.created_at at time zone 'Asia/Tashkent') as h from ny_letters y where y.box_slug = b.slug and y.hidden_at is null) x) l), '[]'::jsonb));
end $$;

-- Догадка хозяина; после открытия менять нельзя, иначе угадать легко. Пустая строка убирает догадку.
create or replace function public.ny_box_guess(p_slug text, p_key text, p_id bigint, p_guess text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  update ny_letters l set guess = nullif(replace(ny_clean(p_guess, 30), E'\n', ' '), '')
  from ny_boxes b where b.slug = p_slug and b.owner_key = p_key and l.box_slug = b.slug and l.id = p_id and l.hidden_at is null and now() < b.open_at;
  return found;
end $$;
revoke all on function public.ny_box_guess(text, text, bigint, text) from public;
grant execute on function public.ny_box_guess(text, text, bigint, text) to anon, authenticated;

-- Сколько писем написано всего. Показываем только настоящую цифру и только от тысячи.
create or replace function public.ny_box_total()
returns integer language sql stable security definer set search_path = public as $$
  select case when count(*) >= 1000 then count(*)::integer end from ny_letters where hidden_at is null;
$$;
revoke all on function public.ny_box_total() from public;
grant execute on function public.ny_box_total() to anon, authenticated;
