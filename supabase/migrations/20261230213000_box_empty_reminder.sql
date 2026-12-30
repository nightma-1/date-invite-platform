-- Один раз, 31 декабря в 12:00 по Ташкенту: «Ёлка пока пустая, позови друзей».
-- Только тем, кто сам подключил бота и у кого нет ни одного письма.
alter table public.ny_boxes add column if not exists empty_reminded_at timestamptz;

create or replace function public.ny_box_remind_empty()
returns integer language plpgsql security definer set search_path = public as $$
declare r record; n integer := 0;
begin
  for r in
    select b.slug from ny_boxes b
    where b.kind = 'ny' and b.letters = 0 and b.chat_id is not null and b.host is null and b.empty_reminded_at is null
      and b.created_at < now() - interval '2 hours' and b.open_at > now() + interval '1 hour'
      -- у человека уже есть новогодняя шкатулка с письмами или ему уже писали — не трогаем
      and not exists (select 1 from ny_boxes o where o.chat_id = b.chat_id and o.kind = 'ny' and (o.letters > 0 or o.empty_reminded_at is not null))
      and not exists (select 1 from ny_boxes o where o.chat_id = b.chat_id and o.kind = 'ny' and o.letters = 0 and o.slug < b.slug)
    order by b.created_at limit 40 for update of b skip locked
  loop
    update ny_boxes set empty_reminded_at = now() where slug = r.slug;
    perform ny_box_notify(r.slug, 'empty');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.ny_box_remind_empty() from public, anon, authenticated;
select cron.schedule('ny-box-remind-empty', '0-40 7 31 12 *', 'select public.ny_box_remind_empty()');

-- Переходы в соцсети видны в «Аналитике» рядом с остальными нажатиями
do $$ begin
  execute replace(replace(pg_get_functiondef('public.admin_boxes(timestamptz, timestamptz)'::regprocedure),
    'case when event = ''home_click'' then props->>''to'' else', 'case when event = ''home_click'' then props->>''to'' when event = ''follow_click'' then ''follow_'' || (props->>''to'') else'),
    'event in (''home_click'', ''congrats_click'')', 'event in (''home_click'', ''congrats_click'', ''follow_click'')');
end $$;
