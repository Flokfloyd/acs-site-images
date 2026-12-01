-- ============================================================
-- 44. Photos des pages (accueil, en-têtes de section) choisies dans l'administration
-- ============================================================
create table if not exists public.images_site (
  cle text primary key,
  url text,
  alt text,
  maj_le timestamptz not null default now()
);
alter table public.images_site enable row level security;
drop policy if exists images_site_lecture on public.images_site;
create policy images_site_lecture on public.images_site for select to anon, authenticated using (true);
drop policy if exists images_site_admin on public.images_site;
create policy images_site_admin on public.images_site for all to authenticated using (public.est_admin()) with check (public.est_admin());
grant select on public.images_site to anon, authenticated;
grant insert, update, delete on public.images_site to authenticated;
select 'ok';
