-- Ещё шесть игрушек для новогодней ёлки
alter table public.ny_letters drop constraint if exists ny_letters_seal_check;
alter table public.ny_letters add constraint ny_letters_seal_check check (seal in ('heart', 'snow', 'star', 'tree', 'mandarin', 'clover', 'bell', 'candy', 'ginger', 'penguin', 'mitten', 'rocket'));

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
  values (p_slug, v_author, v_body, case when p_seal in ('heart', 'snow', 'star', 'tree', 'mandarin', 'clover', 'bell', 'candy', 'ginger', 'penguin', 'mitten', 'rocket') then p_seal else 'heart' end, p_visitor, v_ip);
  update ny_boxes set letters = letters + 1 where slug = p_slug returning letters into n;
  -- чтобы бот не надоедал, после десятого письма пишет реже
  if b.chat_id is not null and (n <= 10 or n % 5 = 0) then perform ny_box_notify(p_slug, 'letter'); end if;
  return jsonb_build_object('letters', n);
end $$;
