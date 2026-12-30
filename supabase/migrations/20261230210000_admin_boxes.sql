-- Админка: шкатулки, письма, источники и путь людей за период. Только чтение, только для админа.
-- Содержимого писем и имён авторов здесь нет.
create or replace function public.admin_source(p_utm text, p_host text, p_path text, p_ref text)
returns text language sql immutable set search_path = public as $$
  select case
    when p_path like '/b/%' then 'Шкатулка друга'
    when p_path like '/i/%' or p_path like '/reply/%' or p_utm in ('senti', 'occasion') then 'Приглашение или поздравление'
    when coalesce(p_ref, '') <> '' then 'Партнёр'
    when p_utm in ('ig', 'instagram') or p_host like '%instagram.com' then 'Instagram'
    when p_utm in ('fb', 'facebook') or p_host like '%facebook.com' then 'Facebook'
    when p_utm in ('telegram', 'tg') or p_host in ('t.me', 'web.telegram.org') then 'Telegram'
    when p_utm in ('tiktok') or p_host like '%tiktok.com' then 'TikTok'
    when p_host like '%google.%' or p_host like '%yandex.%' or p_host = 'ya.ru' then 'Поиск'
    when coalesce(nullif(p_utm, ''), nullif(p_host, '')) is null then 'Напрямую'
    else coalesce(nullif(p_utm, ''), p_host) end;
$$;

create or replace function public.admin_boxes(p_from timestamptz, p_to timestamptz)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v jsonb; tz text := 'Asia/Tashkent';
begin
  if not public.is_admin_caller() and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  with admins as materialized (select id from profiles where is_admin),
  internal as materialized (select distinct visitor_id from analytics_events where user_id in (select id from admins)),
  ev as materialized (
    select * from analytics_events e where occurred_at >= p_from and occurred_at < p_to
      and not exists (select 1 from internal i where i.visitor_id = e.visitor_id)
  ),
  touch as materialized (
    select distinct on (visitor_id) visitor_id, admin_source(utm_source, referrer_host, path, ref_code) as source
    from analytics_events e where not exists (select 1 from internal i where i.visitor_id = e.visitor_id)
    order by visitor_id, occurred_at
  ),
  bx as materialized (
    select b.*, coalesce(b.visitor_id::text, b.slug) as who,
      exists (select 1 from analytics_events e where e.visitor_id = b.visitor_id and e.event in ('box_share', 'box_story') and e.occurred_at >= b.created_at) as shared,
      (select count(distinct e.visitor_id) from analytics_events e where e.path like '/b/' || b.slug || '%' and e.event = 'box_view' and e.props->>'owner' = 'false'
        and not exists (select 1 from internal i where i.visitor_id = e.visitor_id)) as guests
    from ny_boxes b where b.created_at >= p_from and b.created_at < p_to
      and not exists (select 1 from internal i where i.visitor_id = b.visitor_id)
      and (b.user_id is null or b.user_id not in (select id from admins))
  ),
  lt as materialized (
    select l.id, l.visitor_id, l.created_at, l.photo is not null as photo, l.voice is not null as voice from ny_letters l
    where l.created_at >= p_from and l.created_at < p_to and l.hidden_at is null
      and not exists (select 1 from internal i where i.visitor_id = l.visitor_id)
  ),
  paid as materialized (
    select p.id, p.amount, (select t.source from analytics_events e join touch t on t.visitor_id = e.visitor_id where e.user_id = p.user_id order by e.occurred_at limit 1) as source
    from payments p where p.status = 'paid' and p.created_at >= p_from and p.created_at < p_to and p.user_id not in (select id from admins)
  ),
  guests as materialized (select distinct visitor_id from ev where event = 'box_view' and props->>'owner' = 'false')
  select jsonb_build_object(
    'online', (select count(distinct visitor_id) from analytics_events e where occurred_at > now() - interval '5 minutes' and not exists (select 1 from internal i where i.visitor_id = e.visitor_id)),
    'online_30m', (select count(distinct visitor_id) from analytics_events e where occurred_at > now() - interval '30 minutes' and not exists (select 1 from internal i where i.visitor_id = e.visitor_id)),
    'boxes', (select count(*) from bx), 'boxes_with_letters', (select count(*) from bx where letters > 0),
    'letters', (select count(*) from lt), 'letter_photo', (select count(*) from lt where photo), 'letter_voice', (select count(*) from lt where voice),
    'boxes_bot', (select count(*) from bx where chat_id is not null),
    'boxes_total', (select count(*) from ny_boxes), 'letters_total', (select count(*) from ny_letters where hidden_at is null),
    'owner', jsonb_build_object(
      'interested', (select count(*) from (select visitor_id::text w from ev where path = '/box' and event = 'page_view' union select who from bx) x),
      'created', (select count(distinct who) from bx), 'shared', (select count(distinct who) from bx where shared or guests > 0 or letters > 0),
      'opened', (select count(distinct who) from bx where guests > 0 or letters > 0),
      'letter1', (select count(distinct who) from bx where letters > 0), 'letter3', (select count(distinct who) from bx where letters >= 3)),
    'guest', jsonb_build_object(
      'opened', (select count(*) from guests), 'wrote', (select count(*) from guests where visitor_id in (select visitor_id from lt)),
      'own', (select count(*) from guests where visitor_id in (select visitor_id from bx))),
    'sources', coalesce((select jsonb_agg(x order by x.visitors desc) from (
      select s.source, (select count(distinct e.visitor_id) from ev e join touch t using (visitor_id) where t.source = s.source) as visitors,
        (select count(*) from bx join touch t using (visitor_id) where t.source = s.source) as boxes,
        (select count(*) from lt join touch t using (visitor_id) where t.source = s.source) as letters,
        (select count(distinct e.visitor_id) from ev e join touch t using (visitor_id) where t.source = s.source and e.event = 'builder_start') as builder,
        (select count(*) from paid where source = s.source) as paid, (select coalesce(sum(amount), 0) from paid where source = s.source) as revenue
      from (select distinct t.source from ev join touch t using (visitor_id) union select source from paid where source is not null) s) x), '[]'::jsonb),
    'choices', coalesce((select jsonb_agg(x order by x.visitors desc) from (
      select case when event = 'home_click' then props->>'to' else 'congrats_' || coalesce(props->>'to', '') end as key, count(distinct visitor_id) as visitors
      from ev where event in ('home_click', 'congrats_click') and props->>'to' is not null group by 1) x), '[]'::jsonb),
    'daily', coalesce((select jsonb_agg(jsonb_build_object('day', d::date,
        'boxes', (select count(*) from bx where (created_at at time zone tz)::date = d::date),
        'letters', (select count(*) from lt where (created_at at time zone tz)::date = d::date),
        'guests', (select count(distinct visitor_id) from ev where event = 'box_view' and props->>'owner' = 'false' and (occurred_at at time zone tz)::date = d::date)) order by d)
      from generate_series((greatest(p_from, p_to - interval '400 days') at time zone tz)::date, (least(p_to, now()) at time zone tz)::date, interval '1 day') d), '[]'::jsonb),
    'hours', coalesce((select jsonb_agg(jsonb_build_object('hour', h, 'visitors', (select count(distinct visitor_id) from ev where extract(hour from occurred_at at time zone tz) = h)) order by h)
      from generate_series(0, 23) h where p_to - p_from <= interval '1 day 1 minute'), '[]'::jsonb),
    'top', coalesce((select jsonb_agg(x) from (select name, kind, letters, guests, shared, chat_id is not null as bot, created_at from bx order by letters desc, guests desc, created_at desc limit 20) x), '[]'::jsonb)
  ) into v;
  return v;
end $$;
revoke all on function public.admin_boxes(timestamptz, timestamptz), public.admin_source(text, text, text, text) from public, anon;
grant execute on function public.admin_boxes(timestamptz, timestamptz) to authenticated, service_role;

-- «Люди»: завёл шкатулку, написал письмо, открыл шкатулку друга — раньше все они были «Посмотрел сайт»
create or replace function public.admin_visitors(p_days integer default 7)
returns jsonb language sql stable security definer set search_path to 'public' as $function$
  with internal as (
    select distinct e.visitor_id from analytics_events e
    join profiles p on p.id = e.user_id and p.is_admin
  ),
  ev as (
    select * from analytics_events
    where occurred_at >= now() - make_interval(days => greatest(1, least(p_days, 90)))
      and visitor_id is not null
      and visitor_id not in (select visitor_id from internal)
  ),
  firsts as (
    select distinct on (visitor_id) visitor_id, utm_source, utm_campaign, utm_content, referrer_host, ref_code, device, lang, path
    from analytics_events
    where visitor_id in (select visitor_id from ev)
    order by visitor_id, occurred_at
  ),
  agg as (
    select visitor_id,
      min(occurred_at) first_seen, max(occurred_at) last_seen, count(*) events,
      count(distinct session_id) sessions,
      max(user_id::text)::uuid user_id,
      bool_or(event = 'invite_view') saw_invite,
      bool_or(event = 'box_created') box_created,
      bool_or(event = 'box_letter_sent') wrote_letter,
      bool_or(event = 'box_view' and props->>'owner' = 'false') saw_box,
      bool_or(event = 'builder_start') started,
      max(case when event = 'builder_step' then coalesce((props->>'index')::int, 0) + 1 end) max_step,
      bool_or(event = 'builder_publish_click') publish_click,
      bool_or(event = 'draft_created') draft,
      bool_or(event = 'payment_redirect') pay_redirect,
      bool_or(event = 'payment_success') paid_event,
      bool_or(event in ('publish_error', 'auth_error', 'page_crash')) had_error
    from ev group by visitor_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'visitor_id', a.visitor_id, 'first_seen', a.first_seen, 'last_seen', a.last_seen,
    'events', a.events, 'sessions', a.sessions,
    'source', admin_source(f.utm_source, f.referrer_host, f.path, f.ref_code),
    'campaign', f.utm_campaign, 'content', f.utm_content, 'device', f.device, 'lang', f.lang, 'landing', f.path,
    'user_id', a.user_id,
    'owner', coalesce(u.email::text, u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name'),
    'stage', case
      when a.paid_event or exists (select 1 from payments p where p.user_id = a.user_id and p.status = 'paid') then 'paid'
      when a.pay_redirect then 'payment'
      when a.draft then 'draft'
      when a.publish_click then 'publish_click'
      when a.box_created then 'box'
      when a.started then 'builder'
      when a.wrote_letter then 'letter'
      when a.saw_box then 'box_guest'
      when a.saw_invite then 'recipient'
      else 'visit' end,
    'max_step', a.max_step, 'had_error', a.had_error
  ) order by a.last_seen desc), '[]'::jsonb)
  from (select * from agg order by last_seen desc limit 1000) a
  left join firsts f on f.visitor_id = a.visitor_id
  left join auth.users u on u.id = a.user_id
  where public.is_admin_caller();
$function$;
