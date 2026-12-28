-- © 2026 Senti. Повторное нажатие «Завести шкатулку» не плодит шкатулки.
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
  -- Ответ потерялся на слабом интернете, и человек нажал ещё раз: отдаём ту же шкатулку, а не новую
  if p_visitor is not null then
    perform pg_advisory_xact_lock(hashtextextended('ny_box_new:' || p_visitor::text, 0));
    select slug, owner_key into v_slug, v_key from ny_boxes
      where visitor_id = p_visitor and name = v_name and kind = v_kind and open_at = v_open and group_slug is not distinct from g.slug
        and letters = 0 and created_at > now() - interval '10 minutes' order by created_at desc limit 1;
    if found then return jsonb_build_object('slug', v_slug, 'key', v_key); end if;
    v_key := ny_random(24);
  end if;
  perform ny_check_limits(v_ip, p_visitor);
  loop v_slug := ny_random(8); exit when not exists (select 1 from ny_boxes where slug = v_slug); end loop;
  insert into ny_boxes (slug, owner_key, name, lang, kind, open_at, group_slug, from_slug, visitor_id, ip_hash)
  values (v_slug, v_key, v_name, case when p_lang = 'uz' then 'uz' else 'ru' end, v_kind, v_open, g.slug, (select slug from ny_boxes where slug = p_from), p_visitor, v_ip);
  return jsonb_build_object('slug', v_slug, 'key', v_key);
end $$;

-- О первых десяти письмах говорим о каждом, дальше о каждом пятом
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
  -- чтобы бот не надоедал, после десятого письма пишет реже
  if b.chat_id is not null and (n <= 10 or n % 5 = 0) then perform ny_box_notify(p_slug, 'letter'); end if;
  return jsonb_build_object('letters', n);
end $$;
