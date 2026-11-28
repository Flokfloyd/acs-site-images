-- 39. Salon : rattacher une demande d'exposant à une fiche producteur (le nom saisi peut différer de celui de la fiche)
alter table public.demandes_salon add column if not exists producteur_id uuid references public.producteurs(id) on delete set null;
drop policy if exists demande_depot on public.demandes_salon;
create policy demande_depot on public.demandes_salon for insert to anon, authenticated
    with check (statut = 'nouvelle' and source = 'en ligne' and zone_attribuee is null and metres_attribues is null and stand is null and contribution is null and paye = false and note is null and producteur_id is null
                and edition in (select edition from public.salon_reglages where ouvert));
create or replace function public.cle_nom(t text) returns text language sql immutable as $$
  select trim(regexp_replace(lower(translate(coalesce(t, ''), 'ÀÂÄÁÃÇÉÈÊËÍÎÏÓÔÖÕÚÙÛÜŸàâäáãçéèêëíîïóôöõúùûüÿ', 'AAAAACEEEEIIIOOOOUUUUYaaaaaceeeeiiiioooouuuuy')), '[^a-z0-9]+', ' ', 'g'))
$$;
-- à l'arrivée d'une demande, rattachement automatique si une fiche porte le même nom (accents et ponctuation ignorés)
create or replace function public.demande_salon_fiche() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.producteur_id is null and new.profil = 'Professionnel' then
    select p.id into new.producteur_id from producteurs p where cle_nom(p.nom) = cle_nom(new.nom) limit 1;
  end if;
  return new;
end $$;
drop trigger if exists demandes_salon_fiche on public.demandes_salon;
create trigger demandes_salon_fiche before insert on public.demandes_salon for each row execute function public.demande_salon_fiche();
update public.demandes_salon d set producteur_id = p.id from public.producteurs p
  where d.producteur_id is null and d.profil = 'Professionnel' and cle_nom(p.nom) = cle_nom(d.nom);
drop function if exists public.exposants_salon();
create function public.exposants_salon() returns table (
  edition int, stand text, zone text, nom text, dep text, categorie text, profil text, fiche text)
language sql stable security definer set search_path = public as $$
  with r as (select s.edition from salon_reglages s where s.liste_publiee order by s.edition desc limit 1)
  select d.edition, d.stand, d.zone_attribuee,
         case when d.profil = 'Amateur' then regexp_replace(trim(d.nom), '^(\S+)\s+(\S).*$', '\1 \2.') else trim(d.nom) end,
         d.departement, d.categorie, d.profil, p.nom
  from demandes_salon d join r on r.edition = d.edition
  left join producteurs p on p.id = d.producteur_id and p.visible
  where d.statut = 'acceptee' and d.zone_attribuee is not null
  order by d.zone_attribuee, nullif(regexp_replace(coalesce(d.stand, ''), '\D', '', 'g'), '')::int nulls last, d.nom
$$;
revoke all on function public.exposants_salon() from public;
grant execute on function public.exposants_salon() to anon, authenticated;
