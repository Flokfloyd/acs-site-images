-- 65 : modèles des courriers papier (Communication › Courriers papier), réservés aux administrateurs
create table if not exists public.courriers_modeles (
  cle text primary key,
  valeur jsonb not null default '{}'::jsonb,
  modifie_le timestamptz not null default now()
);
alter table public.courriers_modeles enable row level security;
drop policy if exists courriers_admin on public.courriers_modeles;
create policy courriers_admin on public.courriers_modeles for all to authenticated using (public.est_admin()) with check (public.est_admin());
revoke all on public.courriers_modeles from anon;
grant select, insert, update, delete on public.courriers_modeles to authenticated;
