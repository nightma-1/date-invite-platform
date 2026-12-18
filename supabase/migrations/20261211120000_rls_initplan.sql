-- © 2026 Senti. Правила доступа: auth.uid() считается один раз на запрос,
-- а не для каждой строки (линтер Supabase 0003_auth_rls_initplan).
-- Кто что видит — не меняется.

drop policy if exists "admins manage ad_spend" on public.ad_spend;
create policy "admins manage ad_spend" on public.ad_spend
  for all to authenticated
  using (exists (select 1 from public.profiles me where me.id = (select auth.uid()) and me.is_admin))
  with check (exists (select 1 from public.profiles me where me.id = (select auth.uid()) and me.is_admin));

drop policy if exists "admins read analytics" on public.analytics_events;
create policy "admins read analytics" on public.analytics_events
  for select to authenticated
  using (exists (select 1 from public.profiles me where me.id = (select auth.uid()) and me.is_admin));

drop policy if exists commissions_admin_all on public.partner_commissions;
create policy commissions_admin_all on public.partner_commissions
  for all to authenticated
  using (exists (select 1 from public.profiles pr where pr.id = (select auth.uid()) and pr.is_admin))
  with check (exists (select 1 from public.profiles pr where pr.id = (select auth.uid()) and pr.is_admin));

drop policy if exists commissions_self_read on public.partner_commissions;
create policy commissions_self_read on public.partner_commissions
  for select to authenticated
  using (exists (select 1 from public.partners p where p.id = partner_commissions.partner_id and p.user_id = (select auth.uid())));

drop policy if exists partners_admin_all on public.partners;
create policy partners_admin_all on public.partners
  for all to authenticated
  using (exists (select 1 from public.profiles pr where pr.id = (select auth.uid()) and pr.is_admin))
  with check (exists (select 1 from public.profiles pr where pr.id = (select auth.uid()) and pr.is_admin));

drop policy if exists partners_self_read on public.partners;
create policy partners_self_read on public.partners
  for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists clicks_admin_read on public.referral_clicks;
create policy clicks_admin_read on public.referral_clicks
  for select to authenticated
  using (exists (select 1 from public.profiles pr where pr.id = (select auth.uid()) and pr.is_admin));

drop policy if exists clicks_self_read on public.referral_clicks;
create policy clicks_self_read on public.referral_clicks
  for select to authenticated
  using (exists (select 1 from public.partners p where p.id = referral_clicks.partner_id and p.user_id = (select auth.uid())));
