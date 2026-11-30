
-- ============================================================
-- 40. Plan du salon (administration) : un plan par édition
-- ============================================================
create table if not exists public.salon_plans (
  edition int primary key,
  elements jsonb not null default '[]'::jsonb,
  maj_le timestamptz not null default now()
);
alter table public.salon_plans enable row level security;
drop policy if exists salon_plans_admin on public.salon_plans;
create policy salon_plans_admin on public.salon_plans for all to authenticated
  using (public.est_admin()) with check (public.est_admin());
grant select, insert, update, delete on public.salon_plans to authenticated;
