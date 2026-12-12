-- 61. Statistiques du site : consommation jour par jour (pour le graphique « Consommation du mois »).
--     Seule la fonction stats_site change : elle renvoie en plus la liste des jours. Aucune donnée n'est modifiée.
create or replace function public.stats_site() returns json
language plpgsql security definer set search_path = public as $$
declare r json;
begin
  if not est_admin() then raise exception 'réservé aux administrateurs'; end if;
  delete from stats_pages where jour < (current_date - interval '13 months');
  delete from stats_connexions where jour < (current_date - interval '13 months');
  with p as (
    select to_char(jour, 'YYYY-MM') as mois, sum(vues) as vues, sum(entrees) as visites,
           sum(octets_site) as site, sum(octets_base) as base, sum(octets_autres) as autres
    from stats_pages group by 1
  ), c as (
    select to_char(jour, 'YYYY-MM') as mois, count(distinct adherent_id) as adherents, count(*) as connexions
    from stats_connexions group by 1
  ), m as (
    select coalesce(p.mois, c.mois) as mois, coalesce(p.vues, 0) as vues, coalesce(p.visites, 0) as visites,
           coalesce(p.site, 0) as site, coalesce(p.base, 0) as base, coalesce(p.autres, 0) as autres,
           coalesce(c.adherents, 0) as adherents, coalesce(c.connexions, 0) as connexions
    from p full join c on c.mois = p.mois
  )
  select json_build_object(
    'mois', (select coalesce(json_agg(m order by m.mois desc), '[]') from m),
    'pages', (select coalesce(json_agg(t), '[]') from (
        select chemin, sum(vues) as vues from stats_pages
        where jour >= date_trunc('month', (now() at time zone 'Europe/Paris'))::date
        group by chemin order by 2 desc limit 10) t),
    'base_octets', pg_database_size(current_database()),
    'fichiers_octets', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects),
    'jours', (select coalesce(json_agg(j order by j.jour), '[]') from (select jour, sum(octets_site) as site, sum(octets_base) as base from stats_pages group by jour) j),
    'depuis', (select least(min(jour), (select min(jour) from stats_connexions)) from stats_pages)
  ) into r;
  return r;
end $$;
revoke all on function public.stats_site() from public;
grant execute on function public.stats_site() to authenticated;
