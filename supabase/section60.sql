-- 60. Galerie : sections et albums gérés dans l'administration, photos stockées sur Cloudflare R2.
--     Ajouts seulement : aucune donnée existante n'est modifiée ni effacée.
--     - galerie_sections : les grandes sections (renommables, on peut en créer)
--     - galerie_albums   : les albums de chaque section, avec leur visibilité (public = visible des visiteurs)
--     - photos           : 5 colonnes en plus (clé R2, anciennes adresses gardées pour revenir en arrière, date, poids)
-- ---------------------------------------------------------------------
create table if not exists public.galerie_sections (
  nom text primary key,
  ordre int not null default 100,
  cree_le timestamptz not null default now()
);
create table if not exists public.galerie_albums (
  id uuid primary key default gen_random_uuid(),
  section text not null,
  nom text not null,
  public boolean not null default false,
  couverture uuid,
  ordre int not null default 100,
  cree_le timestamptz not null default now(),
  unique (section, nom)
);
alter table public.photos add column if not exists cle text;
alter table public.photos add column if not exists ancienne_image text;
alter table public.photos add column if not exists ancienne_vignette text;
alter table public.photos add column if not exists prise_le timestamptz;
alter table public.photos add column if not exists octets int;

alter table public.galerie_sections enable row level security;
alter table public.galerie_albums enable row level security;
drop policy if exists gsection_lecture on public.galerie_sections;
create policy gsection_lecture on public.galerie_sections for select using (true);
drop policy if exists gsection_gestion on public.galerie_sections;
create policy gsection_gestion on public.galerie_sections for all using (est_admin()) with check (est_admin());
drop policy if exists galbum_lecture on public.galerie_albums;
create policy galbum_lecture on public.galerie_albums for select using (public or est_membre() or est_admin());
drop policy if exists galbum_gestion on public.galerie_albums;
create policy galbum_gestion on public.galerie_albums for all using (est_admin()) with check (est_admin());
grant select on public.galerie_sections, public.galerie_albums to anon, authenticated;
grant insert, update, delete on public.galerie_sections, public.galerie_albums to authenticated;

-- un album « public » rend ses photos visibles des visiteurs ; sinon, comme avant : couvertures + adhérents
drop policy if exists photo_lecture on public.photos;
create policy photo_lecture on public.photos for select using (
  accueil or est_membre() or est_admin()
  or exists (select 1 from public.galerie_albums a where a.public and a.section = photos.album and a.nom = photos.serie)
);

-- les 5 sections actuelles, dans l'ordre de l'accueil
insert into public.galerie_sections (nom, ordre) values
  ('Salon des Plantes', 1), ('Sortie', 2), ('Voyage', 3), ('Plantes', 4), ('Semestrielles', 5)
on conflict (nom) do nothing;
-- les albums existants (tous réservés aux adhérents, comme aujourd'hui)
insert into public.galerie_albums (section, nom)
select distinct album, serie from public.photos where album is not null and serie is not null
on conflict (section, nom) do nothing;

-- renommer une section, ou un album (et/ou le changer de section) : tout est mis à jour d'un coup
create or replace function public.galerie_renommer_section(ancien text, nouveau text) returns void
language plpgsql security invoker set search_path = public as $$
begin
  if not est_admin() then raise exception 'réservé aux administrateurs'; end if;
  if coalesce(trim(nouveau), '') = '' then raise exception 'nom vide'; end if;
  update galerie_sections set nom = trim(nouveau) where nom = ancien;
  update galerie_albums set section = trim(nouveau) where section = ancien;
  update photos set album = trim(nouveau) where album = ancien;
end $$;
create or replace function public.galerie_renommer_album(section_actuelle text, ancien text, nouveau text, nouvelle_section text) returns void
language plpgsql security invoker set search_path = public as $$
begin
  if not est_admin() then raise exception 'réservé aux administrateurs'; end if;
  if coalesce(trim(nouveau), '') = '' then raise exception 'nom vide'; end if;
  update galerie_albums set nom = trim(nouveau), section = coalesce(nouvelle_section, section_actuelle) where section = section_actuelle and nom = ancien;
  update photos set serie = trim(nouveau), album = coalesce(nouvelle_section, section_actuelle) where album = section_actuelle and serie = ancien;
end $$;
revoke execute on function public.galerie_renommer_section(text, text), public.galerie_renommer_album(text, text, text, text) from anon, public;
grant execute on function public.galerie_renommer_section(text, text), public.galerie_renommer_album(text, text, text, text) to authenticated;
