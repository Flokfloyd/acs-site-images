-- ============================================================
-- 51. Sections de discussion gérées par les administrateurs (nom, accès, ordre, lien WhatsApp, masquage)
-- ============================================================
create table if not exists public.discussion_sections (
  cle text primary key,
  nom text not null check (char_length(nom) between 1 and 40),
  acces text not null default 'membres' check (acces in ('membres', 'admin')),
  ordre int not null default 100,
  whatsapp text,
  masquee boolean not null default false
);
insert into public.discussion_sections (cle, nom, acces, ordre) values
  ('generale', 'Générale', 'membres', 0), ('semestriel', 'Semestriel', 'admin', 10), ('site', 'Site internet', 'admin', 20),
  ('finances', 'Finances', 'admin', 30), ('salon', 'Salon', 'admin', 40), ('organisation', 'Organisation', 'admin', 50)
on conflict (cle) do nothing;

create or replace function public.discussion_section_lisible(p_section text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from discussion_sections s where s.cle = p_section
    and ((s.acces = 'membres' and (est_membre() or est_admin())) or (s.acces = 'admin' and est_admin())))
$$;
grant execute on function public.discussion_section_lisible(text) to authenticated;

alter table public.discussion drop constraint if exists discussion_section_ok;
alter table public.discussion drop constraint if exists discussion_section_fk;
alter table public.discussion add constraint discussion_section_fk foreign key (section) references public.discussion_sections(cle) on update cascade;

drop policy if exists discussion_lecture on public.discussion;
create policy discussion_lecture on public.discussion for select using (discussion_section_lisible(section));
drop policy if exists discussion_ecriture on public.discussion;
create policy discussion_ecriture on public.discussion for insert
  with check (email = mon_email() and discussion_section_lisible(section)
    and not exists (select 1 from discussion_sections s where s.cle = section and s.masquee));

alter table public.discussion_sections enable row level security;
drop policy if exists discussion_sections_lecture on public.discussion_sections;
create policy discussion_sections_lecture on public.discussion_sections for select to authenticated using (discussion_section_lisible(cle));
drop policy if exists discussion_sections_admin on public.discussion_sections;
create policy discussion_sections_admin on public.discussion_sections for all to authenticated using (est_admin()) with check (est_admin());
grant select, insert, update, delete on public.discussion_sections to authenticated;

create or replace function public.discussion_non_lus_sections() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_object_agg(s.section, s.n), '{}'::json) from (
    select d.section, count(*)::int as n from discussion d
    join discussion_sections ds on ds.cle = d.section and not ds.masquee
    where discussion_section_lisible(d.section)
      and lower(d.email) <> lower(coalesce(mon_email(), ''))
      and d.cree_le > discussion_vu_le(d.section)
    group by d.section) s
$$;
select 'ok';
