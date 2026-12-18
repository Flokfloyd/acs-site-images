-- section68.sql — Accès des adhérents selon l'année de cotisation
--
-- Règle unique (la même partout sur le site) :
--   • à jour de l'année en cours                          → accès complet
--   • à jour de l'année précédente, jusqu'au 31 mars       → accès complet (période de grâce)
--   • sinon                                                → seulement « Mon adhésion » (renouveler, payer)
--   • les administrateurs ne sont jamais bloqués.
-- Un paiement enregistré (HelloAsso, ou saisi par un administrateur : virement, chèque, espèces) met à jour
-- cotisation_annee (déclencheur apres_adhesion) : l'accès revient aussitôt.
--
-- AVANT D'EXÉCUTER, pour voir qui serait concerné aujourd'hui :
--   select coalesce(cotisation_annee::text, 'aucune') as cotisation, count(*) from adherents where actif group by 1 order by 1;

create or replace function public.a_jour(cotisation int, role text) returns boolean
language sql stable as $$
  select role = 'admin'
      or coalesce(cotisation, 0) >= extract(year from current_date)::int
      or (coalesce(cotisation, 0) >= extract(year from current_date)::int - 1 and current_date < make_date(extract(year from current_date)::int, 4, 1))
$$;

create or replace function public.est_membre() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from adherents where email = mon_email() and actif and a_jour(cotisation_annee, role))
$$;

-- annuaire : seuls les adhérents à jour y figurent
create or replace function public.annuaire()
returns table (id uuid, prenom text, nom text, conjoint text, email text, telephone text, code_postal text, ville text, lat double precision, lon double precision)
language sql stable security definer set search_path = public as $$
  select id, prenom, nom, conjoint, email, telephone, code_postal, ville, lat, lon
  from adherents
  where actif and annuaire and a_jour(cotisation_annee, role) and est_membre()
  order by nom, prenom
$$;
revoke all on function public.annuaire() from public, anon;
grant execute on function public.annuaire() to authenticated;

-- « Je paierai par virement » : l'adhérent le signale lui-même, l'administration le voit dans la liste
alter table public.adherents add column if not exists virement_annonce date;
create or replace function public.annoncer_virement() returns void
language sql security definer set search_path = public as $$
  update adherents set virement_annonce = current_date where email = mon_email()
$$;
revoke all on function public.annoncer_virement() from public, anon;
grant execute on function public.annoncer_virement() to authenticated;
-- le virement annoncé s'efface quand le paiement est enregistré
create or replace function public.apres_adhesion() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update adherents set cotisation_annee = greatest(coalesce(cotisation_annee, 0), new.annee), virement_annonce = null
  where email = lower(new.email);
  return new;
end $$;

-- coordonnées bancaires affichées pour le virement (réglées dans l'administration › Adhésions et paiements)
alter table public.campagnes_adhesion add column if not exists rib text check (rib is null or length(rib) <= 300);
