-- section56 : sécurité signalée par Supabase Advisors — partie 1 APPLIQUÉE le 11/12/2026 avec l’accord de Florentin
-- 1) Chemin de recherche figé pour les 8 fonctions signalées « Function Search Path Mutable ».
--    Même chemin que par défaut (public puis extensions) : aucun changement de comportement attendu.
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.prokind='f' and p.proname in ('articles_slug','avant_inscription','cle_nom','code_billet','demande_salon_maj','mon_email','plante_maj','plantes_modifie_le')
      and not exists (select 1 from unnest(coalesce(p.proconfig,'{}')) c where c like 'search_path=%')
  loop execute format('alter function %s set search_path = public, extensions', f.sig); end loop;
end $$;
-- 2) À examiner une par une (ne rien révoquer sans vérifier l'usage) :
--    fonctions SECURITY DEFINER appelables sans connexion (19) : apres_adhesion, bureau_public, demande_salon_fiche,
--    destinataires, destinataires_cible, discussion_section_lisible, est_admin, est_membre, exposants_salon, mon_adherent_id,
--    noter_visite (x2), peut_saisir_compta, places_prises, resultats_sondage, s_inscrire, salon_benevole_places, se_desinscrire, sondage_ouvert
--    -> les fonctions de déclencheur et celles réservées aux connectés peuvent perdre le droit EXECUTE pour anon.
