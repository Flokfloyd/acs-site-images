-- ============================================================
-- 41. Bureau affiché sur la page publique « L'association »
--     (prénom, nom et fonction seulement : ni e-mail ni téléphone)
-- ============================================================
create or replace function public.bureau_public()
returns table (prenom text, nom text, fonction text)
language sql stable security definer set search_path = public as $$
  select prenom, nom, fonction_bureau from adherents
  where actif and nullif(trim(fonction_bureau), '') is not null
  order by ordre_bureau nulls last, nom
$$;
revoke all on function public.bureau_public() from public;
grant execute on function public.bureau_public() to anon, authenticated;
