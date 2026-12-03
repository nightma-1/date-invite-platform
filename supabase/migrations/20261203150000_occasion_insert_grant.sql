-- Поводы (день рождения и др.) сохраняются из конструктора /builder/occasion
-- обычным INSERT от имени пользователя. После security_hardening вставка в
-- invitations разрешена только по списку колонок, а колонку occasion в этот
-- список не добавили — черновик повода не сохранялся ни у кого.
-- Опубликовать без оплаты это по-прежнему не даёт: статус published ставит
-- только сервер (/api/click/create, вебхуки оплаты).
grant insert (occasion) on public.invitations to authenticated;
-- Повторная попытка оплаты перезаписывает тот же черновик, а не создаёт новый
grant update (occasion) on public.invitations to authenticated;
