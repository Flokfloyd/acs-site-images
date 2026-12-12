-- 62. Articles : favoris affichés sur la page Cultiver, thématique, et date de l'article pour le tri de « Tous les articles ».
--     Trois colonnes ajoutées ; les 3 articles publiés deviennent favoris (la page Cultiver ne change pas)
--     et reçoivent la date de leur numéro du semestriel. Rien n'est effacé.
alter table public.articles add column if not exists favori boolean not null default false;
alter table public.articles add column if not exists publie_le date;
alter table public.articles add column if not exists thematique text;
update public.articles set favori = true where publie and favori = false and titre in ('Une étiquette pour tout le monde', 'Des substrats à composer', 'Les semis : faire ses propres semis');
update public.articles set publie_le = date '2025-03-01' where publie_le is null and source like 'N°1 ·%';
update public.articles set publie_le = date '2025-07-01' where publie_le is null and source like 'N°2 ·%';
update public.articles set publie_le = date '2026-02-01' where publie_le is null and source like 'N°3 ·%';
