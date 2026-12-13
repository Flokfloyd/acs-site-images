-- 66 : Encyclopédie (fiches des espèces), lisible par les adhérents connectés, modifiable par les administrateurs
create table if not exists public.fiches_especes (
  id uuid primary key default gen_random_uuid(),
  genre text not null references public.fiches_genres(nom) on update cascade on delete cascade,
  nom text not null,                    -- épithète, ex. « glaucum » ou « rhodotrichum subsp. chacoanum »
  auteur text not null default '',
  ex_genre text not null default '',     -- ex. « ex Echinopsis »
  couleur text not null default '',      -- couleur habituelle de la fleur (#rrggbb)
  badges text[] not null default '{}',
  resume text not null default '',
  botanique jsonb not null default '[]'::jsonb,   -- [[rubrique, texte], …]
  formes text not null default '',
  repartition jsonb not null default '{}'::jsonb, -- {texte, altitude, milieu, points:[[lon,lat],…]}
  culture jsonb not null default '{}'::jsonb,     -- {expo, eau, hiver, sol, engrais, multi, froid, plus:[…]} ; vide = conseil du genre
  synonymes text not null default '',
  classement text not null default '',
  sources jsonb not null default '[]'::jsonb,     -- [{t, u}, …]
  photo jsonb,                                    -- facultatif : {url, credit, lien} ; sinon photo iNaturalist
  courte boolean not null default false,
  publie boolean not null default true,
  modifie_le timestamptz not null default now(),
  modifie_par text,
  unique (genre, nom)
);
create table if not exists public.fiches_especes_versions (
  id bigserial primary key,
  fiche uuid not null,
  contenu jsonb not null,
  le timestamptz not null default now(),
  par text
);

alter table public.fiches_especes enable row level security;
alter table public.fiches_especes_versions enable row level security;
drop policy if exists especes_lire on public.fiches_especes;
create policy especes_lire on public.fiches_especes for select to authenticated using ((publie and (public.est_membre() or public.est_admin())) or public.est_admin());
drop policy if exists especes_admin on public.fiches_especes;
create policy especes_admin on public.fiches_especes for all to authenticated using (public.est_admin()) with check (public.est_admin());
drop policy if exists especes_versions_admin on public.fiches_especes_versions;
create policy especes_versions_admin on public.fiches_especes_versions for select to authenticated using (public.est_admin());
revoke all on public.fiches_especes, public.fiches_especes_versions from anon;
grant select, insert, update, delete on public.fiches_especes to authenticated;
grant select on public.fiches_especes_versions to authenticated;

create or replace function public.especes_avant() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    insert into fiches_especes_versions (fiche, contenu, par) values (old.id, to_jsonb(old), mon_email());
  end if;
  if tg_op = 'DELETE' then return old; end if;
  new.modifie_le := now();
  new.modifie_par := mon_email();
  return new;
end $$;
revoke execute on function public.especes_avant() from public, anon;
drop trigger if exists especes_avant on public.fiches_especes;
create trigger especes_avant before insert or update or delete on public.fiches_especes for each row execute function public.especes_avant();
