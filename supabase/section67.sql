-- section67.sql — Rédacteurs de l'encyclopédie
-- Un adhérent marqué « rédacteur » peut créer et modifier les fiches d'espèces directement sur la page
-- de l'encyclopédie (pas les supprimer). Les administrateurs le peuvent déjà.
-- Chaque modification reste archivée dans fiches_especes_versions (déclencheur especes_avant, section 66).

alter table public.adherents add column if not exists redacteur boolean not null default false;

create or replace function public.est_redacteur() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from adherents where email = mon_email() and actif and (redacteur or role = 'admin'))
$$;
revoke execute on function public.est_redacteur() from public, anon;
grant execute on function public.est_redacteur() to authenticated;

-- lecture : les rédacteurs voient aussi les fiches non publiées (brouillons)
drop policy if exists especes_lire on public.fiches_especes;
create policy especes_lire on public.fiches_especes for select to authenticated
  using ((publie and public.est_membre()) or public.est_redacteur());

-- création et modification par les rédacteurs (la suppression reste réservée aux administrateurs : policy especes_admin)
drop policy if exists especes_redacteur_ajout on public.fiches_especes;
create policy especes_redacteur_ajout on public.fiches_especes for insert to authenticated
  with check (public.est_redacteur());
drop policy if exists especes_redacteur_modif on public.fiches_especes;
create policy especes_redacteur_modif on public.fiches_especes for update to authenticated
  using (public.est_redacteur()) with check (public.est_redacteur());

-- historique : les rédacteurs peuvent relire les versions précédentes
drop policy if exists especes_versions_admin on public.fiches_especes_versions;
create policy especes_versions_admin on public.fiches_especes_versions for select to authenticated
  using (public.est_redacteur());
