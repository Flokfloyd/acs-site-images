-- ============================================================
-- 52. Inscription aux sorties : 2 personnes au maximum (l'adhérent et son conjoint)
-- ============================================================
create or replace function public.s_inscrire(evt uuid, nb int, note text default null) returns text
language plpgsql security definer set search_path = public as $$
declare e record; deja int; libres int;
begin
  if not est_membre() then return 'Réservé aux adhérents.'; end if;
  select * into e from evenements where id = evt and publie and inscription_ouverte;
  if not found then return 'Les inscriptions ne sont pas ouvertes.'; end if;
  if nb < 1 or nb > 2 then return 'Deux personnes au maximum : l’adhérent et son conjoint.'; end if;
  select coalesce(sum(nb_personnes), 0) into deja from inscriptions where evenement_id = evt and email = mon_email() and statut in ('valide', 'en_attente');
  if e.places is not null then
    libres := e.places - places_prises(evt) + deja;
    if nb > libres then return 'Plus assez de places (' || greatest(libres, 0) || ' restante(s)).'; end if;
  end if;
  delete from inscriptions where evenement_id = evt and email = mon_email() and statut in ('valide', 'en_attente');
  insert into inscriptions (email, formulaire, montant, statut, evenement_id, nb_personnes, detail)
  values (mon_email(), e.titre || ' · ' || e.date_label, e.prix * nb, case when e.prix > 0 then 'en_attente' else 'valide' end, evt, nb, note);
  return 'ok';
end $$;
grant execute on function public.s_inscrire(uuid, int, text) to authenticated;
select 'ok';
