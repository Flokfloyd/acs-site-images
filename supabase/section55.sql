-- section55 : événements — adresse complète pour l'itinéraire (non affichée) et case « C'est le salon »
alter table public.evenements add column if not exists adresse text check (adresse is null or length(adresse) <= 300);
alter table public.evenements add column if not exists est_salon boolean;
update public.evenements set est_salon = true where id = '724ae784-d202-408d-a61c-ed057d3a800f'; -- Salon 2027
