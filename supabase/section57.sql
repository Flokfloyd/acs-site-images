-- section57 : APPLIQUÉE le 11 décembre 2026 (accord de Florentin)
-- Collection : le type « Autres succulentes » est remplacé par les familles de la carte Cultiver.
-- Au moment de l'opération, seules 57 plantes étaient concernées : 39 Agave et 18 Aloe.
update public.plantes set type = case coalesce(nullif(genre,''), split_part(trim(espece),' ',1))
    when 'Agave' then 'Agaves et yuccas' when 'Aloe' then 'Aloès et apparentés' end
where type = 'Autres succulentes' and coalesce(nullif(genre,''), split_part(trim(espece),' ',1)) in ('Agave','Aloe');

-- Retour en arrière (exact, ces deux types ne contenaient que ces plantes au 11/12/2026) :
-- update public.plantes set type = 'Autres succulentes'
-- where type in ('Agaves et yuccas','Aloès et apparentés') and coalesce(nullif(genre,''), split_part(trim(espece),' ',1)) in ('Agave','Aloe');
