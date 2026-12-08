-- ============================================================
-- 54. Sauvegarde complète : toutes les tables du schéma public
--     et la liste des fichiers déposés, réservée aux administrateurs.
--     Le site en fait un zip (données + fichiers) téléchargé sur l'ordinateur.
-- ============================================================
create or replace function public.sauvegarde_complete()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  r record; v jsonb; tables jsonb := '{}'::jsonb;
begin
  if not est_admin() then raise exception 'réservé aux administrateurs'; end if;
  for r in select tablename from pg_tables where schemaname = 'public' order by tablename loop
    execute format('select coalesce(jsonb_agg(to_jsonb(t)), ''[]''::jsonb) from public.%I t', r.tablename) into v;
    tables := tables || jsonb_build_object(r.tablename, v);
  end loop;
  return jsonb_build_object(
    'genere_le', now(),
    'tables', tables,
    'fichiers', (select coalesce(jsonb_agg(jsonb_build_object('bucket', o.bucket_id, 'chemin', o.name, 'taille', (o.metadata->>'size')::bigint, 'public', b.public) order by o.bucket_id, o.name), '[]'::jsonb)
                 from storage.objects o join storage.buckets b on b.id = o.bucket_id
                 where o.name not like '%/.emptyFolderPlaceholder' and o.name <> '.emptyFolderPlaceholder')
  );
end $$;
revoke all on function public.sauvegarde_complete() from public, anon;
grant execute on function public.sauvegarde_complete() to authenticated;
