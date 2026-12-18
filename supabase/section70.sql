-- section70.sql — Droits de la fonction serveur « helloasso » (clé de service) sur les tables d'adhésion.
-- Sans ces droits, un paiement validé ne pouvait pas être enregistré (« permission denied for table adherents »).
grant select, insert, update on public.adherents to service_role;
grant select, insert, update on public.adhesions to service_role;
grant select, insert on public.dons to service_role;
grant select on public.campagnes_adhesion to service_role;
