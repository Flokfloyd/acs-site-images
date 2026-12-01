-- ============================================================
-- 45. Statistiques du site : pages vues, visites, bande passante estimée, connexions des adhérents
--     Visites : comptées par jour et par page, sans identifiant ni cookie (rien de personnel).
--     Connexions : un adhérent compte une fois par jour. Données gardées 13 mois.
-- ============================================================
create table if not exists public.stats_pages (
  jour date not null,
  chemin text not null,
  vues int not null default 0,
  entrees int not null default 0,
  octets_site bigint not null default 0,
  octets_base bigint not null default 0,
  octets_autres bigint not null default 0,
  primary key (jour, chemin)
);
create table if not exists public.stats_connexions (
  jour date not null,
  adherent_id uuid not null,
  primary key (jour, adherent_id)
);
alter table public.stats_pages enable row level security;
alter table public.stats_connexions enable row level security;
revoke all on public.stats_pages, public.stats_connexions from anon, authenticated;

create or replace function public.noter_visite(p_chemin text, p_entree boolean, p_site bigint, p_base bigint, p_autres bigint)
returns void language sql security definer set search_path = public as $$
  insert into stats_pages as s (jour, chemin, vues, entrees, octets_site, octets_base, octets_autres)
  select (now() at time zone 'Europe/Paris')::date,
         left(case when p_chemin ~ '^/[a-z0-9/_-]*$' then p_chemin else '/autre' end, 80),
         1, case when p_entree then 1 else 0 end,
         least(greatest(coalesce(p_site, 0), 0), 50000000),
         least(greatest(coalesce(p_base, 0), 0), 50000000),
         least(greatest(coalesce(p_autres, 0), 0), 50000000)
  on conflict (jour, chemin) do update set
    vues = s.vues + 1, entrees = s.entrees + excluded.entrees,
    octets_site = s.octets_site + excluded.octets_site,
    octets_base = s.octets_base + excluded.octets_base,
    octets_autres = s.octets_autres + excluded.octets_autres
$$;

create or replace function public.noter_connexion() returns void
language sql security definer set search_path = public as $$
  insert into stats_connexions (jour, adherent_id)
  select (now() at time zone 'Europe/Paris')::date, mon_adherent_id() where mon_adherent_id() is not null
  on conflict do nothing
$$;

create or replace function public.stats_site() returns json
language plpgsql security definer set search_path = public as $$
declare r json;
begin
  if not est_admin() then raise exception 'réservé aux administrateurs'; end if;
  delete from stats_pages where jour < (current_date - interval '13 months');
  delete from stats_connexions where jour < (current_date - interval '13 months');
  select json_build_object(
    'mois', (select coalesce(json_agg(m order by m.mois desc), '[]') from (
        select to_char(date_trunc('month', jour), 'YYYY-MM') as mois, sum(vues) as vues, sum(entrees) as visites,
               sum(octets_site) as site, sum(octets_base) as base, sum(octets_autres) as autres,
               (select count(distinct adherent_id) from stats_connexions c where date_trunc('month', c.jour) = date_trunc('month', p.jour)) as adherents,
               (select count(*) from stats_connexions c where date_trunc('month', c.jour) = date_trunc('month', p.jour)) as connexions
        from stats_pages p group by date_trunc('month', jour)) m),
    'pages', (select coalesce(json_agg(t), '[]') from (
        select chemin, sum(vues) as vues from stats_pages
        where jour >= date_trunc('month', (now() at time zone 'Europe/Paris'))::date
        group by chemin order by 2 desc limit 10) t),
    'base_octets', pg_database_size(current_database()),
    'fichiers_octets', (select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects),
    'depuis', (select min(jour) from stats_pages)
  ) into r;
  return r;
end $$;

revoke all on function public.noter_visite(text, boolean, bigint, bigint, bigint), public.noter_connexion(), public.stats_site() from public;
grant execute on function public.noter_visite(text, boolean, bigint, bigint, bigint) to anon, authenticated;
grant execute on function public.noter_connexion(), public.stats_site() to authenticated;
select 'ok';
