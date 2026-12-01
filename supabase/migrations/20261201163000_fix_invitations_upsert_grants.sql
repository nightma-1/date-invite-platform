-- Конструктор сохраняет черновик через upsert (on_conflict=id): нужен INSERT(id)
-- и UPDATE всех колонок из тела запроса. Без них — «permission denied for table
-- invitations» на «Оплатить и опубликовать» (01.12.2026).
-- user_id/slug защищены триггером guard_invitation_writes, чужие строки — RLS.
grant insert (id) on public.invitations to authenticated;
grant update (id, slug, user_id, sender_name, reply_to, reply_kind, reply_card) on public.invitations to authenticated;
