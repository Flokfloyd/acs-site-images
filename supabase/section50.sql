-- ============================================================
-- 50. Discussion en sections : « Générale » pour tous les adhérents,
--     « Administration » (Semestriel, Site internet, Finances, Salon, Organisation) pour les seuls administrateurs.
--     « Déjà lu » gardé par section.
-- ============================================================
alter table public.discussion add column if not exists section text not null default 'generale';
alter table public.discussion drop constraint if exists discussion_section_ok;
alter table public.discussion add constraint discussion_section_ok check (section in ('generale','semestriel','site','finances','salon','organisation'));
create index if not exists discussion_section_date on public.discussion (section, cree_le desc);

drop policy if exists discussion_lecture on public.discussion;
create policy discussion_lecture on public.discussion for select
  using ((section = 'generale' and (est_membre() or est_admin())) or (section <> 'generale' and est_admin()));
drop policy if exists discussion_ecriture on public.discussion;
create policy discussion_ecriture on public.discussion for insert
  with check (email = mon_email() and ((section = 'generale' and (est_membre() or est_admin())) or (section <> 'generale' and est_admin())));

create table if not exists public.discussion_vu (
  adherent_id uuid not null,
  section text not null,
  vu_le timestamptz not null default now(),
  primary key (adherent_id, section)
);
alter table public.discussion_vu enable row level security;
revoke all on public.discussion_vu from anon, authenticated;

-- dernière lecture d'une section (la Générale reprend l'ancien « déjà lu » au premier passage)
create or replace function public.discussion_vu_le(p_section text) returns timestamptz
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select vu_le from discussion_vu where adherent_id = mon_adherent_id() and section = p_section),
    case when p_section = 'generale' then (select discussion_vu_le from adherents where id = mon_adherent_id()) end,
    now() - interval '30 days')
$$;

drop function if exists public.discussion_vue();
create or replace function public.discussion_vue(p_section text default 'generale') returns void
language sql security definer set search_path = public as $$
  insert into discussion_vu (adherent_id, section, vu_le)
  select mon_adherent_id(), p_section, now() where mon_adherent_id() is not null
  on conflict (adherent_id, section) do update set vu_le = now()
$$;

-- non lus par section, seulement pour les sections que l'on peut lire
create or replace function public.discussion_non_lus_sections() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_object_agg(s.section, s.n), '{}'::json) from (
    select d.section, count(*)::int as n from discussion d
    where ((d.section = 'generale' and (est_membre() or est_admin())) or (d.section <> 'generale' and est_admin()))
      and lower(d.email) <> lower(coalesce(mon_email(), ''))
      and d.cree_le > discussion_vu_le(d.section)
    group by d.section) s
$$;

create or replace function public.discussion_non_lus() returns int
language sql stable security definer set search_path = public as $$
  select coalesce(sum(value::text::int), 0)::int from json_each(discussion_non_lus_sections())
$$;

revoke all on function public.discussion_vu_le(text), public.discussion_vue(text), public.discussion_non_lus_sections(), public.discussion_non_lus() from public, anon;
grant execute on function public.discussion_vu_le(text), public.discussion_vue(text), public.discussion_non_lus_sections(), public.discussion_non_lus() to authenticated;
select 'ok';
