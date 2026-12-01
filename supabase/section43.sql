-- ============================================================
-- 43. Discussion : « déjà lu » gardé dans la base (le même sur tous les appareils)
-- ============================================================
alter table public.adherents add column if not exists discussion_vu_le timestamptz;

create or replace function public.discussion_vue() returns void
language sql security definer set search_path = public as $$
  update adherents set discussion_vu_le = now() where id = mon_adherent_id()
$$;

-- messages des autres arrivés depuis la dernière visite (au premier usage : les 30 derniers jours)
create or replace function public.discussion_non_lus() returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from discussion d
  where d.cree_le > coalesce((select discussion_vu_le from adherents where id = mon_adherent_id()), now() - interval '30 days')
    and lower(d.email) <> lower(coalesce(mon_email(), ''))
    and (est_membre() or est_admin())
$$;

revoke all on function public.discussion_vue(), public.discussion_non_lus() from public, anon;
grant execute on function public.discussion_vue(), public.discussion_non_lus() to authenticated;
select 'ok';
