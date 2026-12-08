-- ============================================================
-- 53. Agenda : nombre d'inscrits et liste des participants
--     Visible des seuls adhérents connectés. Un adhérent qui a décoché
--     « Apparaître dans l'annuaire » est compté sans être nommé.
--     Prénom + initiale du nom uniquement (jamais d'e-mail ni de téléphone).
-- ============================================================
create or replace function public.inscrits_par_evenement()
returns table (evenement_id uuid, personnes int)
language sql stable security definer set search_path = public as $$
  select i.evenement_id, coalesce(sum(i.nb_personnes), 0)::int
  from inscriptions i join evenements e on e.id = i.evenement_id
  where est_membre() and i.statut in ('valide', 'en_attente')
    and (e.date_debut is null or e.date_debut >= current_date)
  group by i.evenement_id
$$;
revoke all on function public.inscrits_par_evenement() from public, anon;
grant execute on function public.inscrits_par_evenement() to authenticated;

create or replace function public.participants_evenement(evt uuid)
returns table (nom text, personnes int, moi boolean, masque boolean)
language sql stable security definer set search_path = public as $$
  select case when lower(i.email) = mon_email() then null
              when coalesce(a.annuaire, false) then nullif(trim(coalesce(a.prenom, '') || ' ' || coalesce(left(a.nom, 1) || '.', '')), '')
              else null end,
         coalesce(i.nb_personnes, 1)::int,
         lower(i.email) = mon_email(),
         lower(i.email) <> mon_email() and not coalesce(a.annuaire, false)
  from inscriptions i left join adherents a on lower(a.email) = lower(i.email)
  where est_membre() and i.evenement_id = evt and i.statut in ('valide', 'en_attente')
  order by (lower(i.email) = mon_email()) desc, a.prenom, a.nom
$$;
revoke all on function public.participants_evenement(uuid) from public, anon;
grant execute on function public.participants_evenement(uuid) to authenticated;
