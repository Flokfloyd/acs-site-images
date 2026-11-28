-- Fiches des associations exposantes (salon 2026)
insert into public.producteurs (nom, specialites, ville, departement, site_web, presentation, visible) values
  ($q$AFABEGO$q$, $q$Bégonias de collection$q$, null, null, $q$afabego.fr$q$,
   $q$L'Association française des amateurs de bégonias rassemble les passionnés de bégonias botaniques et hybrides. Elle tient une banque de graines réservée à ses adhérents et publie un bulletin, Bégofil, écrit par ses membres. Elle organise aussi des rencontres régionales, des visites de serres et une présence sur les fêtes des plantes. Son site propose des fiches de culture et des pages de botanique.$q$, true),
  ($q$Dionée$q$, $q$Plantes carnivores$q$, null, null, $q$dionee.org$q$,
   $q$Association francophone des amateurs de plantes carnivores, fondée en 1984 et présente en France, en Belgique, en Suisse et au Québec, avec des antennes régionales dont une en Bretagne – Pays de la Loire. Elle publie une revue trimestrielle et tient une bourse de graines pour ses adhérents. Avec Tela Botanica, elle a créé un observatoire des plantes carnivores de France. Chaque année, elle finance une action de protection de ces plantes et de leurs milieux.$q$, true)
on conflict (nom) do update set specialites = excluded.specialites, site_web = excluded.site_web, presentation = excluded.presentation, visible = true, maj_le = now();
select nom from public.producteurs where nom in ('AFABEGO', 'Dionée');
