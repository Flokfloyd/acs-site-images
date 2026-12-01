-- ============================================================
-- 49. Dépliant du salon : volets préparés en images (le PDF n'est plus téléchargé à chaque visite)
-- ============================================================
alter table public.salon_reglages add column if not exists depliant_volets jsonb;
select 'ok';
