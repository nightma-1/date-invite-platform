-- Поводы: на каком экране получатели уходят. Экран получателя шлёт событие
-- occasion_step на каждый шаг (cover, cake, msg, gift, reply, final, end) —
-- см. public/occasion.html и OccasionFrame.jsx. Считаем, сколько разных
-- приглашений дошло до каждого шага. Только для владельцев сервиса.
create or replace function public.admin_occasion_steps(
  p_from timestamptz default now() - interval '30 days',
  p_to   timestamptz default now()
) returns jsonb
language sql stable security definer set search_path = public
as $$
  select case when not public.is_admin_caller() then null else coalesce((
    select jsonb_agg(jsonb_build_object('scn', scn, 'step', step, 'invitations', n) order by scn, n desc)
    from (
      select coalesce(props->>'scn', '') scn, props->>'step' step, count(distinct invitation_slug) n
      from analytics_events
      where event = 'occasion_step'
        and occurred_at >= least(p_from, p_to) and occurred_at <= greatest(p_from, p_to)
        and props ? 'step'
      group by 1, 2
    ) t
  ), '[]'::jsonb) end
$$;
revoke all on function public.admin_occasion_steps(timestamptz, timestamptz) from public, anon;
grant execute on function public.admin_occasion_steps(timestamptz, timestamptz) to authenticated;
