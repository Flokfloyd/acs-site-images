-- 63. Fiches des genres de la carte Cultiver, modifiables dans l'administration (Site › Fiches).
--     Ajouts seulement. Les 338 genres actuels sont importés ensuite, à l'identique du code du site.
--     - fiches_genres          : une ligne par genre (carte, fiche Culture, fiche Botanique, espèces), brouillon ou publié
--     - fiches_genres_versions : l'ancienne fiche, copiée automatiquement à chaque modification ou suppression
--     - fiches_etat            : date de la dernière modification ; la carte ne recharge les fiches que si elle change
create table if not exists public.fiches_genres (
  nom text primary key,
  ordre int not null default 10000,
  categorie text not null check (categorie in ('Cactées', 'Mésembs', 'Caudex', 'Succulentes', 'Bulbes')),
  famille text,
  note text not null default '',
  points jsonb not null default '[]',
  zone text not null default '',
  pays text[] not null default '{}',
  culture jsonb,
  bota jsonb,
  fiche_comme text,
  especes text[] not null default '{}',
  especes_ref text,
  especes_nb int,
  especes_source text,
  observe boolean not null default false,
  publie boolean not null default true,
  modifie_le timestamptz not null default now(),
  modifie_par text
);
create table if not exists public.fiches_genres_versions (
  id bigserial primary key,
  nom text not null,
  contenu jsonb not null,
  le timestamptz not null default now(),
  par text
);
create index if not exists fiches_genres_versions_nom on public.fiches_genres_versions (nom, le desc);
create table if not exists public.fiches_etat (
  id int primary key default 1 check (id = 1),
  maj timestamptz not null default now()
);
insert into public.fiches_etat (id, maj) values (1, '2026-12-12T12:00:00Z') on conflict (id) do nothing;

alter table public.fiches_genres enable row level security;
alter table public.fiches_genres_versions enable row level security;
alter table public.fiches_etat enable row level security;
drop policy if exists fiches_lecture on public.fiches_genres;
create policy fiches_lecture on public.fiches_genres for select using (publie or est_admin());
drop policy if exists fiches_gestion on public.fiches_genres;
create policy fiches_gestion on public.fiches_genres for all using (est_admin()) with check (est_admin());
drop policy if exists fiches_versions_admin on public.fiches_genres_versions;
create policy fiches_versions_admin on public.fiches_genres_versions for select using (est_admin());
drop policy if exists fiches_etat_lecture on public.fiches_etat;
create policy fiches_etat_lecture on public.fiches_etat for select using (true);
grant select on public.fiches_genres, public.fiches_etat to anon, authenticated;
grant insert, update, delete on public.fiches_genres to authenticated;
grant select on public.fiches_genres_versions to authenticated;

-- date et auteur de chaque modification ; l'ancienne fiche part dans les versions
create or replace function public.fiches_avant() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    insert into fiches_genres_versions (nom, contenu, par) values (old.nom, to_jsonb(old), mon_email());
  end if;
  if tg_op = 'DELETE' then return old; end if;
  new.modifie_le := now();
  new.modifie_par := mon_email();
  return new;
end $$;
drop trigger if exists fiches_avant on public.fiches_genres;
create trigger fiches_avant before insert or update or delete on public.fiches_genres for each row execute function public.fiches_avant();

-- la carte voit qu'une fiche a changé
create or replace function public.fiches_signaler() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update fiches_etat set maj = now() where id = 1;
  return null;
end $$;
drop trigger if exists fiches_signaler on public.fiches_genres;
create trigger fiches_signaler after insert or update or delete on public.fiches_genres for each statement execute function public.fiches_signaler();
