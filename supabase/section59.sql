-- section59 : APPLIQUÉE le 11 décembre 2026 (accord de Florentin)
-- Galerie : les 7 photos de la sortie de Brest pointaient sur une version figée du dépôt (61161ad), absente de toute branche.
-- Les mêmes fichiers (vérifiés identiques) sont servis depuis la branche main.
update public.photos set
  image_url = replace(image_url, 'acs-site-images@61161ade3b795a8d996072fc1b9ad2a8405cfebd/', 'acs-site-images@main/'),
  vignette_url = replace(vignette_url, 'acs-site-images@61161ade3b795a8d996072fc1b9ad2a8405cfebd/', 'acs-site-images@main/')
where image_url like '%acs-site-images@61161ade3b795a8d996072fc1b9ad2a8405cfebd/%' or vignette_url like '%acs-site-images@61161ade3b795a8d996072fc1b9ad2a8405cfebd/%';
