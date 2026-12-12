-- 64 : hygiène (audit V1.0 du 12 décembre 2026)
-- Les fonctions de déclencheur ne doivent pas être appelables directement par un visiteur.
-- Les déclencheurs continuent de fonctionner : PostgreSQL ne vérifie ce droit qu'à la création du déclencheur.
revoke execute on function public.apres_adhesion() from public, anon;
revoke execute on function public.demande_salon_fiche() from public, anon;
revoke execute on function public.fiches_avant() from public, anon;
revoke execute on function public.fiches_signaler() from public, anon;
revoke execute on function public.salon_benevole_places() from public, anon;
