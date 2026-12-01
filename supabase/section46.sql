-- ============================================================
-- 46. Textes des pages modifiables dans l'administration (vide = texte d'origine du site)
-- ============================================================
create table if not exists public.textes_site (
  cle text primary key,
  texte text not null,
  maj_le timestamptz not null default now()
);
alter table public.textes_site enable row level security;
drop policy if exists textes_site_lecture on public.textes_site;
create policy textes_site_lecture on public.textes_site for select to anon, authenticated using (true);
drop policy if exists textes_site_admin on public.textes_site;
create policy textes_site_admin on public.textes_site for all to authenticated using (public.est_admin()) with check (public.est_admin());
grant select on public.textes_site to anon, authenticated;
grant insert, update, delete on public.textes_site to authenticated;
select 'ok';
