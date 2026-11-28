-- 37. Reprise des 3 guides (anciennement dans le CMS Framer) dans la table articles : modifiables dans l'administration
insert into public.articles (slug, titre, source, auteur_nom, chapo, photo_url, corps, ordre, publie) values ('etiquetage', 'Une étiquette pour tout le monde', 'N°1 · Mars 2025 · p. 8', 'Florentin Guitton', 'Comment nommer et écrire correctement les plantes : nomenclature binomiale, règles d’écriture, hybrides, cultivars, et ce qu’une bonne étiquette doit contenir.', 'https://framerusercontent.com/images/iMrgWsmoANghXOcPdkKJF9Iobug.jpg', '## La nomenclature

Le passionné de plantes est presque quotidiennement confronté aux règles de la nomenclature botanique et pour cause, c’est elle qui définit la manière de nommer nos plantes et permet ainsi de les identifier, car ce que l’on ne nomme pas, n’existe pas !

Notre système est dit binomial car, à la manière de nos nom et prénom, nous désignons principalement les espèces botaniques à travers deux mots : le genre et le qualificatif de l’espèce. Mettre la nature dans des boîtes bien distinctes reste une approche humaine et ne montre pas toute la complexité de la génétique des végétaux.

## Le nom des plantes

La nomenclature binomiale est un système international utilisé en taxonomie et en systématique. Notre _Carnegiea gigantea_ a donc le même nom en France ou au Mexique. Cette méthode a été popularisée par Carl von Linné au XVIIIᵉ siècle. Le genre regroupe un ensemble d’espèces similaires issues d’un ancêtre commun, comme le genre _Astrophytum_ et ses six taxons caractérisés par un floconnage plus ou moins dense.

Le second terme est l’épithète spécifique : il n’est jamais seul mais toujours accompagné du genre pour former le nom d’une espèce, par exemple _Astrophytum capricorne_ ou _Astrophytum asterias_. Une espèce est, en termes simples, un ensemble d’individus qui peuvent se reproduire entre eux avec une descendance viable et féconde.

La barrière reproductive entre deux espèces, voire entre deux genres, peut être assez mince pour créer des hybrides. Au sein d’une même espèce, des différences peuvent apparaître : on ajoute alors un troisième terme pour désigner une sous-espèce (subsp.), une variété (var.) ou une forme (f.). Exemples : _Astrophytum capricorne subsp. senile_, aux épines plus longues et recourbées, ou _Astrophytum capricorne var. minor_, plus petit que l’espèce type.

Les cultivars sont des créations issues d’une sélection humaine : parmi une multitude de semis, une caractéristique nouvelle apparaît sur un individu, qui est alors sélectionné et reproduit jusqu’à stabilisation, comme le fameux _Astrophytum asterias_ ‘Super Kabuto’. Le cultivar peut être en français, anglais ou allemand. Enfin, le nom vernaculaire (nom commun) varie selon les régions et les époques : il est moins pratique et peu fiable.

## Les règles d’écriture

Le genre s’écrit avec une majuscule initiale, le reste en minuscules, le tout en italique. Le nom spécifique est également en italique, sans majuscule. Les mentions subsp., var. et f. sont en italique avec un point final. Les cultivars se placent entre apostrophes simples, ne s’écrivent jamais en italique, et chaque mot prend une majuscule.

Pour les hybrides interspécifiques, on note le nom des parents, d’abord l’espèce fécondée puis la pollinisatrice, avec un signe multiplication entre les deux : _Astrophytum asterias × myriostigma_. Pour les hybrides intergénériques, le signe se place avant le nom, comme pour × _Ferobergia_ ou × _Pachyveria_.

Si l’on est pointilleux, on ajoute l’auteur du taxon à la fin du nom, par exemple _Astrophytum myriostigma_ Lem. (Charles Lemaire). Lorsqu’un taxon est reclassé, le premier auteur passe entre parenthèses : _Opuntia ficus-indica_ (L.) Mill. On trouve aussi un numéro de collecte, un code unique attribué à une plante récoltée sur un site donné, souvent les initiales du collecteur suivies d’un numéro, comme BOS 55 ou JA 05.

Maintenant, vous savez écrire à la perfection le nom de vos plantes, encore faudrait-il qu’il ne change pas : les études phylogénétiques progressent et un taxon peut se retrouver dans un autre genre. On indique alors entre parenthèses le nouveau nom tout en conservant celui d’origine.

## L’étiquette

Il ne reste plus qu’à faire ses étiquettes : elles permettent de connaître les informations essentielles pour la culture de nos plantes et de s’y retrouver parmi les centaines, ou plutôt les milliers d’habitants de nos serres et jardins.

On y indiquera avant tout le nom de l’espèce (genre + nom spécifique), puis si elle en a sa variété ou son cultivar. Des informations complémentaires peuvent apparaître : numéro de collecte, date du semis, type de substrat, rusticité, exposition, origine géographique.

![Exemples d’étiquettes annotées](https://framerusercontent.com/images/MouXddikYA2DMtjR6RoRoUMRJI.png)

## Lexique

- **Famille** : genres de proximité phylogénétique, terminaison -aceae.
- **Genre** : espèces aux traits similaires et à ancêtre commun.
- **Espèce** : individus capables de se reproduire entre eux avec une descendance fertile.
- **Sous-espèce** : population aux différences stables, souvent liées à une séparation géographique.
- **Variété** : différence naturelle plus mineure, stable dans la nature.
- **Forme** : variation mineure, souvent une mutation spontanée.
- **Cultivar** : plante sélectionnée ou créée par l’homme.
- **Phylogénie** : étude des liens de parenté entre êtres vivants.
- **Taxon** : unité quelconque des classifications hiérarchiques du vivant.', 10, true)
  on conflict (slug) do update set titre = excluded.titre, source = excluded.source, auteur_nom = excluded.auteur_nom, chapo = excluded.chapo, photo_url = excluded.photo_url, corps = excluded.corps, ordre = excluded.ordre, publie = true;
insert into public.articles (slug, titre, source, auteur_nom, chapo, photo_url, corps, ordre, publie) values ('substrats', 'Des substrats à composer', 'N°2 · Juillet 2025 · p. 9', 'Florentin Guitton', 'Un substrat inadapté est souvent la première cause de pourriture. Composants, nutriments, rempotage et six mélanges de base selon vos plantes.', 'https://framerusercontent.com/images/KmFcDxc11rk1WE1FhaJdflWYfs.jpg', '## L’importance du substrat

Un substrat inadapté est souvent la cause première de la pourriture des racines ou du collet : il suffit qu’il ne sèche pas assez vite ou qu’il soit trop compact. Un mélange aéré et adapté à chaque plante permet de réduire le temps de séchage à quelques jours et de laisser respirer les racines.

## Les composants

Il y a les éléments du classique mélange trois tiers (terre de jardin, terreau et sable de rivière), mais aussi la perlite, la ponce, la chabasite ou la pouzzolane. Les terreaux spécial cactées du commerce sont rarement adaptés : souvent composés de tourbe et de compost, voire d’engrais, ils n’ont pas beaucoup d’intérêt.

Pour le débutant, une composition variable de sable (35-60 %), de terre de jardin (30-45 %) et de terreau (10-20 %) est souvent la meilleure solution : elle convient à la plupart des plantes succulentes, pour des coûts raisonnables. Le sable de rivière, de quartz ou de silice, de granulométrie 2-5 mm, assure le drainage. Les sables de mer ou calcaires sont à proscrire.

Parmi les compléments : la perlite (5 à 15 %) empêche le substrat de se compacter, la ponce améliore le drainage, la chabasite retient les nutriments, la pouzzolane aère. La vermiculite sert surtout aux semis. On évitera la tourbe, difficile à mouiller et à fort impact environnemental.

## Les nutriments

Le N-P-K (azote, phosphore, potassium) des engrais : l’azote soutient la croissance mais, en excès, rend les succulentes déformées et sensibles aux maladies ; le phosphore favorise les racines et la floraison ; le potassium aide la floraison et la résistance au stress hydrique. Une carence en fer, azote, zinc ou magnésium peut provoquer une chlorose : la plante se décolore et cesse de croître.

## Le rempotage

Le substrat finit par s’appauvrir et la plante par se trouver à l’étroit. L’ancien substrat est retiré en totalité, le nouveau mis en place, puis on laisse les racines cicatriser quelques jours avant le premier arrosage.

## Six mélanges de base

![Les six mélanges de base](https://framerusercontent.com/images/l4ngk4KrAOBgr0O0wsF560TWLTs.png)

- **Classique cactée** (Cereus, Echinocactus, Ferocactus, Gymnocalycium, Mammillaria, Opuntia…) : sable 40 %, terre de jardin 30 %, terreau 20 %, chabasite 10 %.
- **Cactée gourmande** (Echinopsis, Parodia, Notocactus) : sable 35 %, terre de jardin 35 %, terreau 25 %, perlite 5 %.
- **Cactée délicate et sud-africaine** (Ariocarpus, Astrophytum, Copiapoa, Lithops…) : chabasite 50 %, sable 30 %, terre 20 %.
- **Classique succulente** (Crassula, Echeveria, Euphorbia, Gasteria, Haworthia, Kalanchoe…) : terreau 50 %, sable 30 %, chabasite 20 %.
- **Cactée épiphyte** (Disocactus, Epiphyllum, Rhipsalis, Schlumbergera, Selenicereus…) : terreau 65 %, chabasite 25 %, sable 10 %.
- **Semis, cactus et sud-africaines** : chabasite ou ponce 50 %, vermiculite 20 %, terreau 15 %, terre 10 %, perlite 5 %, avec un substrat désinfecté au micro-ondes.

## Lexique

- **Granulométrie** : taille des particules d’un substrat.
- **Chlorose** : décoloration jaune des tissus liée à une carence ou à un pH calcaire.
- **Xérophyte** : plante adaptée aux milieux arides.
- **Drainage** : capacité d’un substrat à évacuer l’excès d’eau.', 20, true)
  on conflict (slug) do update set titre = excluded.titre, source = excluded.source, auteur_nom = excluded.auteur_nom, chapo = excluded.chapo, photo_url = excluded.photo_url, corps = excluded.corps, ordre = excluded.ordre, publie = true;
insert into public.articles (slug, titre, source, auteur_nom, chapo, photo_url, corps, ordre, publie) values ('semis', 'Les semis : faire ses propres semis', 'N°3 · Février 2026 · p. 7', 'Florentin Guitton', 'Le meilleur moyen d’acquérir à moindre coût une belle collection avec quelques raretés : la méthode du sachet de congélation, pas à pas.', 'https://framerusercontent.com/images/EoUDABn3brD0mv7J8E7yirEbhs.jpg', '## Faire ses semis

Quand la place vient à manquer, il y a une très bonne solution pour avoir encore moins de place : faire ses propres semis ! C’est le meilleur moyen d’acquérir à moindre coût une belle collection avec quelques raretés, et d’ouvrir la porte à des milliers d’espèces absentes ou presque du commerce.

## Les particularités

Les graines sont souvent petites et ont besoin de lumière : il ne faut pas les recouvrir. Elles demandent environ 14 heures de lumière par jour, une forte hygrométrie, une température de 22 à 30 °C avec une baisse nocturne, et une hygiène irréprochable : les jeunes semis sont anéantis par une attaque fongique.

## La préparation

Il vous faut des graines de producteurs spécialisés, des sacs de congélation de 6 litres (ils accueillent 5 pots de 5 × 5 cm), des pots neufs ou désinfectés (une quinzaine de minutes dans l’eau de Javel diluée à 5 %), des étiquettes et un crayon de bois. Le mélange doit être léger, drainant et fin : par exemple 50 % de ponce fine, 20 % de vermiculite, 15 % de terreau, 10 % de terre et 5 % de perlite.

![Le matériel nécessaire : des sachets de congélation d’environ 6 litres, des pots neufs ou désinfectés d’environ 5 × 5 cm, des étiquettes propres pour noter l’espèce au crayon de bois, et une belle sélection de graines.](https://framerusercontent.com/images/govSvmCszQxj94CIoSGTXBGdSg.png)

Pour désinfecter le substrat, utilisez le micro-ondes : mélange bien humidifié mais pas noyé, au moins quinze minutes à puissance maximale, en plusieurs temps au premier essai. En fin de cuisson, il doit rester humide.

![Faire son mélange à semis (par exemple 50 % de ponce fine, 20 % de vermiculite, 15 % de terreau, 10 % de terre et 5 % de perlite), le mettre dans un plat allant au micro-ondes, de préférence en verre, et bien l’humidifier sans le détremper. Laisser tourner le micro-ondes 15 minutes en surveillant attentivement ; procéder en plusieurs temps les premières fois.](https://framerusercontent.com/images/YskEOyOvDtJLB82MIpNzNbRRAl4.png)

## Le semis

Travaillez avec du matériel propre et des mains lavées. Remplissez les pots à la petite cuillère, tassez légèrement, installez l’étiquette, puis secouez doucement les graines à la surface, sans les enterrer. Glissez les pots dans un sac de congélation neuf, fermez hermétiquement en chassant l’air, et placez-les sur une étagère à l’abri du soleil direct.

Les semis peuvent y rester deux ou trois mois, voire un an pour les cactus. Certaines plantes, comme les lithops, n’apprécient pas l’enfermement prolongé, mais la technique garantit une bonne germination pendant les deux à quatre premières semaines.

## Et après ?

Surveillez les premiers jours : des filaments gris signalent une attaque fongique, il faut alors sortir rapidement le pot du sachet. Des algues gélatineuses peuvent apparaître, elles sont sans gravité tant qu’elles ne s’étalent pas. Quand les plantules sont prêtes, sortez-les, laissez sécher le substrat, puis espacez progressivement les arrosages. Un rempotage sera vite nécessaire si l’opération réussit.

## Le caisson à semis

Les dernières contraintes qui peuvent être levées sont celles de l’ensoleillement et de la chaleur. Pour semer à la mauvaise saison, il faut un éclairage artificiel et de quoi conserver un minimum de chaleur : un caisson à semis, d’un ou plusieurs étages, répond à ce besoin.

## Le matériel

Pour un caisson d’un étage, il faut des plaques de contreplaqué de 15 mm : l’avant et l’arrière, 82,5 × 36 cm ; le dessous, 79,5 × 32 cm ; le dessus, 82,5 × 33,5 cm ; les côtés, 33,5 × 33,5 cm. Prévoyez aussi une trentaine de vis à bois de 3,5 × 35 mm et deux charnières pour la porte, fixée sur la planche du dessus.

![Patron de découpe du caisson à semis](https://framerusercontent.com/images/cmxf7KkUSQnhvK3iTrHwEbsiA.png)

## L’éclairage

Il faut deux barres de LED horticoles par étage, avec un large spectre de 380 à 800 nm, une lumière blanc froid de 6 500 K et 12 W par barre, soit 24 W. Pour 14 heures par jour, cela représente 336 Wh, soit environ 2,20 € par mois. Chaque barre mesure environ 61 cm (65 cm avec les branchements) ; vérifiez que les connecteurs sont adaptés aux prises françaises. Un petit minuteur, de préférence numérique pour limiter le bruit, assure la programmation.

## Le montage

Une fois les panneaux découpés, recouvrez-les de scotch aluminium, sauf le plafond à peindre en blanc, afin d’assurer une luminosité optimale. Fixez d’abord les deux côtés sur le dessous, puis vissez le panneau arrière sur les chants des côtés et du dessous : l’ensemble sera ainsi d’équerre. Posez ensuite le couronnement sur les deux côtés et en butée sur le fond. Il reste la porte relevable en façade, à positionner et à visser avec les charnières, côté plafond et en extérieur.

Les deux barres se clipsent au plafond : leur axe est centré et leur entraxe d’environ 15 cm. Reliez-les par le câble de raccordement ; le câble de branchement sort par l’arrière ou les côtés, en perçant l’un des panneaux. Réglez enfin le programmateur sur 14 heures d’éclairage par jour pour simuler une journée d’été, avec environ 25 cm entre les pots et les LED.

![Le caisson à semis monté, en axonométrie](https://framerusercontent.com/images/TgctRmWIJHKUs0g03IptfShYmo.png)

## Sécurité

Ce guide est fourni à titre informatif : l’auteur et l’association A.C.S. déclinent toute responsabilité en cas d’accident, de dommage matériel ou d’incendie lié au montage ou à l’utilisation de ce caisson. Gardez les câbles hors de portée de l’eau d’arrosage et non pincés par la structure, ne surchargez pas le circuit et ne couvrez jamais les LED. Caisson à semis : Florentin Guitton.

## Quelques fournisseurs

- **ADBLPS**, la référence française pour les Cactaceae
- **Succseed**, grand catalogue venu de Suède
- **Koehres**, un des plus larges choix de succulentes
- **Uhlig Kakteen**
- **Richtstatt**

Hors Union européenne, attention au certificat phytosanitaire.', 30, true)
  on conflict (slug) do update set titre = excluded.titre, source = excluded.source, auteur_nom = excluded.auteur_nom, chapo = excluded.chapo, photo_url = excluded.photo_url, corps = excluded.corps, ordre = excluded.ordre, publie = true;
select string_agg(slug || ':' || length(corps), ' | ' order by ordre) r from public.articles where publie;
