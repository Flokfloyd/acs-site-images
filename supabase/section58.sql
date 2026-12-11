-- section58 : APPLIQUÉE le 11 décembre 2026 (accord de Florentin)
-- Sécurité partie 2 : 6 fonctions réservées aux personnes connectées (espace membre et administration).
-- Elles vérifiaient déjà qui les appelle ; on ferme en plus l'accès aux visiteurs non connectés.
revoke execute on function public.destinataires(uuid), public.destinataires_cible(text, uuid, integer, text[]), public.resultats_sondage(uuid),
  public.s_inscrire(uuid, integer, text), public.se_desinscrire(uuid), public.places_prises(uuid) from public, anon;
grant execute on function public.destinataires(uuid), public.destinataires_cible(text, uuid, integer, text[]), public.resultats_sondage(uuid),
  public.s_inscrire(uuid, integer, text), public.se_desinscrire(uuid), public.places_prises(uuid) to authenticated, service_role;

-- Restent ouvertes volontairement : bureau_public, exposants_salon, noter_visite (pages publiques),
-- est_admin, est_membre, mon_adherent_id, peut_saisir_compta, discussion_section_lisible, sondage_ouvert (règles de protection des tables),
-- apres_adhesion, demande_salon_fiche, salon_benevole_places (fonctions de déclencheurs, non appelables directement).

-- Retour en arrière :
-- grant execute on function public.destinataires(uuid), public.destinataires_cible(text, uuid, integer, text[]), public.resultats_sondage(uuid),
--   public.s_inscrire(uuid, integer, text), public.se_desinscrire(uuid), public.places_prises(uuid) to anon;
