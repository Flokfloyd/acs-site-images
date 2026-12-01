-- ============================================================
-- 48. Statistiques : transfert Supabase mesuré (données lues par le site + taille réelle des fichiers affichés)
-- ============================================================
create or replace function public.noter_visite(p_chemin text, p_entree boolean, p_site bigint, p_base bigint, p_autres bigint, p_fichiers text[])
returns void language plpgsql security definer set search_path = public as $$
declare f bigint := 0;
begin
  if p_fichiers is not null and array_length(p_fichiers, 1) > 0 then
    select coalesce(sum((o.metadata->>'size')::bigint), 0) into f
    from storage.objects o
    where o.bucket_id || '/' || o.name = any (p_fichiers[1:150]);
  end if;
  perform noter_visite(p_chemin, p_entree, p_site, least(coalesce(p_base, 0), 50000000) + least(f, 200000000), p_autres);
end $$;
revoke all on function public.noter_visite(text, boolean, bigint, bigint, bigint, text[]) from public;
grant execute on function public.noter_visite(text, boolean, bigint, bigint, bigint, text[]) to anon, authenticated;
select 'ok';
