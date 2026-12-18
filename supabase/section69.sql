-- section69.sql — Adhésion en ligne alignée sur le bulletin papier
--   • demi-tarif à partir de juillet (réglable dans la campagne)
--   • informations du bulletin : dates de naissance, conjoint (e-mail, portable), téléphone fixe
-- Ces informations ne sont visibles que de l'adhérent lui-même et des administrateurs (jamais dans l'annuaire).

alter table public.campagnes_adhesion add column if not exists demi_tarif int not null default 10 check (demi_tarif between 0 and 1000);

alter table public.adherents add column if not exists date_naissance date;
alter table public.adherents add column if not exists telephone_fixe text;
alter table public.adherents add column if not exists conjoint_naissance date;
alter table public.adherents add column if not exists conjoint_email text;
alter table public.adherents add column if not exists conjoint_telephone text;
