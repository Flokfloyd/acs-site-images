-- ============================================================
-- 42. Semestriels privés : pages au-delà de l'aperçu et PDF complets
--     Espace de stockage privé « semestriels-complets » :
--     lecture = adhérents (ou tout le monde si la page Semestriels est ouverte à tous), écriture = administrateurs.
--     Aperçus publics des PDF : « semestriels/apercu/… » (espace public existant).
-- ============================================================
insert into storage.buckets (id, name, public)
values ('semestriels-complets', 'semestriels-complets', false)
on conflict (id) do update set public = false;

drop policy if exists "semestriels_complets_lecture" on storage.objects;
create policy "semestriels_complets_lecture" on storage.objects for select to anon, authenticated
  using (bucket_id = 'semestriels-complets' and (
    public.est_membre() or public.est_admin()
    or exists (select 1 from public.pages_acces where page = 'semestriels' and not reserve)));

drop policy if exists "semestriels_complets_gestion" on storage.objects;
create policy "semestriels_complets_gestion" on storage.objects for all to authenticated
  using (bucket_id = 'semestriels-complets' and public.est_admin())
  with check (bucket_id = 'semestriels-complets' and public.est_admin());

-- l'administration liste les aperçus déjà créés dans l'espace public
drop policy if exists "semestriels_apercu_admin" on storage.objects;
create policy "semestriels_apercu_admin" on storage.objects for all to authenticated
  using (bucket_id = 'semestriels' and public.est_admin())
  with check (bucket_id = 'semestriels' and public.est_admin());

-- contrôle
select id, public from storage.buckets where id = 'semestriels-complets';
