// GuideAdmin.tsx — le mode d'emploi du site pour les administrateurs (onglet « Guide » de l'administration)
import * as React from "react"
import { C, font, serif } from "./AcsBase.tsx"

const p: React.CSSProperties = { margin: "0 0 10px", lineHeight: 1.65 }
const h4: React.CSSProperties = { fontSize: 15, fontWeight: 700, margin: "14px 0 6px" }
const li: React.CSSProperties = { margin: "0 0 6px", lineHeight: 1.6 }
const code: React.CSSProperties = { fontFamily: "ui-monospace, Menlo, monospace", fontSize: 13, background: "var(--cb-rgba-246-240-230-0p08, rgba(246,240,230,.08))", padding: "1px 5px" }
const A = (props: { href: string; children: React.ReactNode }) => <a href={props.href} target="_blank" rel="noreferrer" style={{ color: `var(--ct-C-accent, ${C.accent})` }}>{props.children}</a>

function Partie(props: { titre: string; ouvert?: boolean; children: React.ReactNode }) {
    return (
        <details open={props.ouvert} style={{ borderTop: `1px solid var(--cl-C-line, ${C.line})`, padding: "4px 0" }}>
            <summary style={{ cursor: "pointer", padding: "14px 0", fontFamily: serif, fontSize: 21, fontWeight: 600, color: `var(--ct-C-txt, ${C.txt})`, listStyle: "revert" }}>{props.titre}</summary>
            <div style={{ padding: "0 0 18px", color: `var(--ct-C-txt, ${C.txt})`, maxWidth: 760 }}>{props.children}</div>
        </details>
    )
}

// schéma des services du site : cliquer une case affiche son rôle, son compte et ce qu'il faut surveiller
const SERVICES: { k: string; x: number; y: number; t: string; s: string; c?: string; gh?: boolean; coeur?: boolean; d: string }[] = [
    { k: "vis", x: 250, y: 40, t: "Visiteurs, adhérents", s: "Ordinateur, téléphone", d: "Ils arrivent par l’adresse du site, qui mène aux pages Framer. Les adhérents se connectent avec leur e-mail et un code personnel, vérifiés par Supabase." },
    { k: "dom", x: 40, y: 160, t: "Nom de domaine", s: "AssoConnect, puis OVH", c: "compte AssoConnect", d: "armorique-cactus-succulentes.com est aujourd’hui chez AssoConnect (compte de l’association). En février : transfert chez OVH puis branchement vers Framer. À surveiller : le renouvellement annuel." },
    { k: "fra", x: 250, y: 160, t: "Framer", s: "Pages et hébergement", c: "compte A.C.S.", coeur: true, d: "Le site lui-même : pages, mise en page, hébergement. Compte « A.C.S. Armorique Cactus Succulentes ». Formule Basic offerte un an : redemander la remise avant le 22 novembre 2027." },
    { k: "hel", x: 460, y: 160, t: "HelloAsso", s: "Paiement des adhésions", c: "compte de l’asso", d: "Paiements en ligne des adhésions et au stand du salon. Compte de l’association, géré par le président. Le lien de la campagne se colle dans Adhérents › Adhésions." },
    { k: "git", x: 40, y: 300, t: "GitHub", s: "Copie du code, images", c: "Flokfloyd", d: "Compte Flokfloyd, dépôt acs-site-images : copie de tout le code du site et images publiques (dont le dépliant). C’est aussi la clé d’entrée de Supabase et de Cloudflare : à protéger en priorité (double authentification)." },
    { k: "sup", x: 250, y: 300, t: "Supabase", s: "Membres, compta, fichiers", c: "via GitHub", gh: true, coeur: true, d: "La base : adhérents, agenda, collections, comptabilité, PDF des semestriels, fiches des genres. Organisation « ACS », projet en Irlande, connexion avec le compte GitHub. Gratuit ; se met en veille après 7 jours sans visite." },
    { k: "clo", x: 460, y: 300, t: "Cloudflare R2", s: "Photos de la galerie", c: "via GitHub", gh: true, d: "Photos de la galerie (compartiment et programme « acs-galerie », en Europe). Compte de Florentin, connexion avec GitHub. Gratuit jusqu’à 10 Go, transfert jamais facturé ; jauge dans Site › Galerie." },
    { k: "bre", x: 250, y: 420, t: "Brevo", s: "Envoi des e-mails", c: "compte de Florentin", d: "Envoie les codes de connexion et les campagnes, branché dans Supabase. Compte de Florentin. Gratuit, 300 e-mails par jour. À changer avec le domaine : l’expéditeur laposte.net est refusé." },
]
function SchemaServices() {
    const [sel, setSel] = React.useState<string | null>(null)
    const txt = `var(--ct-C-txt, ${C.txt})`, mute = `var(--ct-C-mute, ${C.mute})`, acc = `var(--cl-C-accent, ${C.accent})`, ligne = `var(--cl-C-line, ${C.line})`
    const fl = { fill: "none", stroke: mute, strokeWidth: 1, markerEnd: "url(#acs-fl)" } as const
    const choisi = SERVICES.find((n) => n.k === sel)
    // sur téléphone le schéma serait illisible : les services s'affichent en cases, sans les flèches
    const boite = React.useRef<HTMLDivElement>(null)
    const [etroit, setEtroit] = React.useState(false)
    React.useEffect(() => {
        const el = boite.current; if (!el || typeof ResizeObserver === "undefined") return
        const ro = new ResizeObserver(() => setEtroit(el.clientWidth < 560)); ro.observe(el); return () => ro.disconnect()
    }, [])
    return (
        <div ref={boite} style={{ margin: "6px 0 16px" }}>
            {etroit ? <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {SERVICES.filter((n) => n.k !== "vis").map((n) => { const on = sel === n.k; return (
                    <button key={n.k} aria-pressed={on} onClick={() => setSel(on ? null : n.k)} style={{ textAlign: "left", padding: "10px 12px", font: "inherit", cursor: "pointer", color: txt,
                        background: n.coeur ? "var(--cb-rgba-155-189-138-0p1, rgba(155,189,138,0.10))" : `var(--cb-C-panel, ${C.panel})`, border: `${on ? 2 : 1}px solid ${on || n.coeur ? acc : ligne}`, outline: "none" }}>
                        <div style={{ fontSize: 14, fontWeight: 600 }}>{n.t}</div>
                        <div style={{ fontSize: 12, color: mute, lineHeight: 1.4 }}>{n.s}</div>
                        {n.c && <div style={{ fontSize: 11, marginTop: 2, color: n.gh ? `var(--ct-C-accent, ${C.accent})` : mute }}>{n.c}</div>}
                    </button>
                ) })}
            </div> :
            <svg viewBox="0 0 680 500" role="img" aria-label="Schéma des services du site et des comptes qui les gèrent" style={{ display: "block", width: "100%", height: "auto", fontFamily: "Poppins, sans-serif" }}>
                <defs><marker id="acs-fl" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M2 1L8 5L2 9" fill="none" stroke="context-stroke" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" /></marker></defs>
                <line x1={340} y1={100} x2={340} y2={156} {...fl} />
                <line x1={220} y1={200} x2={246} y2={200} {...fl} />
                <line x1={430} y1={200} x2={456} y2={200} {...fl} />
                <line x1={340} y1={240} x2={340} y2={296} {...fl} />
                <path d="M400 240 L400 268 L550 268 L550 296" {...fl} />
                <path d="M130 300 L130 260 L290 260 L290 244" {...fl} />
                <line x1={250} y1={340} x2={224} y2={340} {...fl} />
                <line x1={460} y1={340} x2={434} y2={340} {...fl} strokeDasharray="4 3" />
                <line x1={340} y1={380} x2={340} y2={416} {...fl} />
                {SERVICES.map((n) => {
                    const h = n.k === "vis" ? 60 : 80, cx = n.x + 90, on = sel === n.k
                    return (
                        <g key={n.k} role="button" tabIndex={0} aria-label={n.t} aria-pressed={on} style={{ cursor: "pointer", outline: "none" }}
                            onClick={() => setSel(on ? null : n.k)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSel(on ? null : n.k) } }}>
                            <rect x={n.x} y={n.y} width={180} height={h} fill={n.coeur ? "var(--cb-rgba-155-189-138-0p1, rgba(155,189,138,0.10))" : `var(--cb-C-panel, ${C.panel})`} stroke={on || n.coeur ? acc : ligne} strokeWidth={on ? 2 : 1} />
                            <text x={cx} y={n.y + 22} textAnchor="middle" dominantBaseline="central" fill={txt} fontSize={14} fontWeight={600}>{n.t}</text>
                            <text x={cx} y={n.y + 40} textAnchor="middle" dominantBaseline="central" fill={mute} fontSize={12}>{n.s}</text>
                            {n.c && <text x={cx} y={n.y + 60} textAnchor="middle" dominantBaseline="central" fill={n.gh ? `var(--ct-C-accent, ${C.accent})` : mute} fontSize={11}>{n.c}</text>}
                        </g>
                    )
                })}
            </svg>}
            <div style={{ borderLeft: `3px solid ${acc}`, background: "var(--cb-rgba-155-189-138-0p07, rgba(155,189,138,0.07))", padding: "10px 14px", marginTop: 8, fontSize: 14, lineHeight: 1.6, minHeight: 48 }}>
                {choisi ? <><b style={{ color: `var(--ct-C-accent, ${C.accent})` }}>{choisi.t}</b> · {choisi.d}</> : "Cliquez sur un service pour voir à quoi il sert, avec quel compte on s’y connecte et ce qu’il faut surveiller."}
            </div>
            <p style={{ fontSize: 12, color: mute, margin: "8px 0 0", lineHeight: 1.5 }}>{etroit ? "Sur ordinateur, un schéma montre aussi les liens entre services. " : ""}Contour vert : le cœur du site. <span style={{ color: `var(--ct-C-accent, ${C.accent})` }}>via GitHub</span> : on se connecte avec le compte GitHub Flokfloyd. {etroit ? "" : "Pointillé : Cloudflare vérifie auprès de Supabase qu’on est administrateur."}</p>
        </div>
    )
}

export default function GuideAdmin() {
    return (
        <div style={{ ...font, color: `var(--ct-C-txt, ${C.txt})` }}>
            <p style={{ ...p, color: `var(--ct-C-mute, ${C.mute})`, maxWidth: 760 }}>
                Ce qu’il faut savoir pour faire tourner le site au quotidien, et quoi faire quand quelque chose coince. Cliquez sur un titre pour l’ouvrir.
            </p>

            <Partie titre="Comment le site est fait" ouvert>
                <p style={p}>Le site repose sur plusieurs services gratuits, chacun avec son rôle :</p>
                <SchemaServices />
                <ul style={{ paddingLeft: 20, margin: "0 0 10px" }}>
                    <li style={li}><b>Framer</b> : les pages, les textes, les photos et la mise en page. C’est là qu’on modifie ce que voit le public, puis on clique sur <i>Publish</i>.</li>
                    <li style={li}><b>Supabase</b> : la base de données. Adhérents, agenda, inscriptions, boutique, galerie, semestriels, demandes d’exposants, collections… Tout ce qu’on gère depuis cette administration y est rangé. C’est aussi lui qui gère la connexion des membres. Pour la galerie, il ne garde que la fiche de chaque photo (section, album, légende, date) : les photos elles-mêmes sont chez Cloudflare.</li>
                    <li style={li}><b>Cloudflare R2</b> : le stockage des photos de la galerie, en Europe (compartiment « acs-galerie »), 10 Go gratuits, soit plusieurs milliers de photos. Un petit programme (Worker « acs-galerie ») les affiche sur le site et n’accepte les envois et suppressions que d’un administrateur connecté. On n’y conserve qu’une version d’écran (2000 px) et une vignette de chaque photo : gardez vos originaux chez vous. La place utilisée s’affiche en haut de Site › Galerie.</li>
                    <li style={li}><b>Brevo</b> : l’envoi des e-mails (codes de connexion, campagnes). 300 e-mails par jour au maximum.</li>
                    <li style={li}><b>GitHub</b> : un dépôt public qui contient les pages des anciens semestriels, le dépliant du salon, les listes de plantes de « Ma collection » et une petite tâche automatique qui empêche Supabase de se mettre en veille. Aucune donnée d’adhérent n’y est stockée, et il ne faut jamais en mettre.</li>
                </ul>
                <p style={p}>Au quotidien, on n’a besoin que de deux choses : cette administration pour le contenu qui change souvent, et Framer pour les textes et photos fixes des pages.</p>
            </Partie>

            <Partie titre="Les comptes et qui y a accès">
                <ul style={{ paddingLeft: 20, margin: "0 0 10px" }}>
                    <li style={li}><A href="https://framer.com">Framer</A> : compte « A.C.S. Armorique Cactus Succulentes », projet du site.</li>
                    <li style={li}><A href="https://supabase.com/dashboard">Supabase</A> : organisation « ACS », projet hébergé en Irlande. On s’y connecte avec le compte GitHub.</li>
                    <li style={li}><A href="https://github.com/Flokfloyd/acs-site-images">GitHub</A> : dépôt <span style={code}>Flokfloyd/acs-site-images</span>.</li>
                    <li style={li}><A href="https://dash.cloudflare.com">Cloudflare</A> : compte de Florentin (connexion par GitHub), compartiment R2 <span style={code}>acs-galerie</span> (Europe) et Worker <span style={code}>acs-galerie</span>. Paiement à l’usage avec une carte enregistrée : rien n’est facturé tant qu’on reste sous 10 Go de photos.</li>
                    <li style={li}><A href="https://app.brevo.com">Brevo</A> : envoi des e-mails, branché dans Supabase (Authentication › Emails › SMTP).</li>
                    <li style={li}>AssoConnect : toujours utilisé pour encaisser les adhésions et les ventes au salon.</li>
                </ul>
                <p style={p}>Aujourd’hui ces comptes sont au nom de Florentin. À terme, il faudrait les passer au nom de l’association, ou au moins y ajouter un deuxième administrateur, pour que le site ne dépende pas d’une seule personne. Les mots de passe ne sont écrits nulle part sur le site : ils se transmettent de vive voix.</p>
            </Partie>

            <Partie titre="Ce qu’on fait dans l’administration, rubrique par rubrique">
                <p style={p}>L’administration est rangée en sept grandes rubriques : sur ordinateur, ce sont les tuiles de la colonne de gauche ; sur téléphone, la liste qui s’affiche d’abord (« ← Toutes les rubriques » pour y revenir). Chaque rubrique a ses volets en pastilles sous son titre.</p>
                <h4 style={h4}>Agenda et événements</h4>
                <ul style={{ paddingLeft: 20, margin: "0 0 10px" }}>
                    <li style={li}><b>Agenda</b> : les sorties, réunions et le salon. Les adhérents les voient sur la page Agenda du site (réservée aux membres connectés), avec inscriptions, billets et tâches des bénévoles. L’accueil n’annonce que le prochain événement ouvert à tous (le salon), avec le bouton « Ajouter à l’agenda ». On peut ouvrir les inscriptions, avec un prix (0 = gratuit) et un nombre de places.</li>
                    <li style={li}><b>Contrôle des billets</b> : le jour J, on scanne le QR code du billet avec le téléphone pour vérifier l’inscription.</li>
                    <li style={li}><b>Sondages</b> : questions posées aux membres dans leur espace (repas d’une sortie, précommande, choix d’une date…).</li>
                </ul>
                <h4 style={h4}>Adhérents</h4>
                <ul style={{ paddingLeft: 20, margin: "0 0 10px" }}>
                    <li style={li}><b>Fichier des adhérents</b> : la liste des membres et leur statut ; import d’une liste copiée d’un tableur. Pour le bureau, remplir « Fonction au bureau » et « Ordre d’affichage » : la carte apparaît toute seule sur la page L’association (prénom, nom et fonction seulement) ; vider la fonction la retire.</li>
                    <li style={li}><b>Adhésions et paiements</b> : on importe l’export AssoConnect (une fois par mois suffit) et on note à la main les chèques et espèces. Les <b>campagnes d’adhésion</b> : une ligne par année, avec la date d’affichage sur la page Adhésion, le tarif et le lien de paiement AssoConnect. Penser à créer l’année suivante chaque automne.</li>
                    <li style={li}><b>Accès et codes</b> : qui est administrateur, et les codes de connexion personnels. Un membre qui ne reçoit pas son code : vérifier qu’il est « actif » et que son e-mail est juste, puis lui renvoyer.</li>
                </ul>
                <h4 style={h4}>Comptabilité</h4>
                <ul style={{ paddingLeft: 20, margin: "0 0 10px" }}>
                    <li style={li}><b>Tableau de bord</b> : recettes, dépenses, résultat et trésorerie, comparés à la même date de l’année précédente ; graphiques par mois et de la trésorerie au jour le jour ; d’où vient l’argent et où il va ; résultat par activité ; soldes de chaque compte (CMB, Livret A, PayPal, Zettle, caisse). Un encadré signale les notes de frais à rembourser et les écritures à vérifier. Un autre, « À reprendre dans le journal », liste les paiements notés ailleurs dans le site (adhésions, dons, inscriptions, exposants payés) : on coche, on vérifie le poste et le compte, et les recettes sont créées sans double saisie.</li>
                    <li style={li}><b>Journal</b> : une ligne par recette ou dépense, avec son poste du plan comptable, le compte utilisé, l’activité (Salon, Adhésions, Voyages…) et la photo du justificatif (rangée dans un espace privé, visible des seuls administrateurs) ; une note de frais (« avancé par ») ne sort de la trésorerie qu’une fois cochée « Remboursé » ; « Virement interne » pour un dépôt d’espèces ou un passage vers le livret. Recherche et filtres par mois, poste, activité et compte ; export Excel de la liste filtrée. On peut <i>dupliquer</i> une écriture, <i>répartir</i> une facture sur plusieurs postes, <i>pointer</i> chaque ligne vue sur le relevé (✓), et cocher plusieurs lignes pour changer d’un coup leur activité, leur poste ou leur compte, ou les supprimer. Au tableau de bord, un clic sur un mois, un poste, une activité ou un compte ouvre le journal filtré.</li>
                    <li style={li}><b>États comptables</b> : le <i>compte de résultat</i> (comparé à l’année précédente, à imprimer ou enregistrer en PDF pour l’AG), le <i>grand livre</i> d’un compte avec son solde au fil de l’eau (pratique pour pointer un relevé bancaire) et la <i>balance</i> de tous les comptes.</li>
                    <li style={li}><b>Budget</b> : le prévu et le réalisé par poste ; « Reprendre le réalisé » préremplit avec l’année précédente.</li>
                    <li style={li}><b>Historique</b> : toutes les années depuis 2021 (reprises d’AssoConnect), recettes, dépenses, résultat, trésorerie et résultat de chaque activité. Cliquer sur une année ouvre son tableau de bord.</li>
                    <li style={li}><b>Réglages</b> : droit de saisie (le trésorier saisit, les autres administrateurs consultent), soldes au 1er janvier (repris automatiquement de l’année précédente ; à corriger seulement d’après un relevé), postes du plan comptable (ajouter, renommer, masquer, supprimer s’il n’a jamais servi), et « Activités et tiers » pour renommer ou fusionner un nom sur toutes ses écritures. L’export du journal reprend le format d’AssoConnect.</li>
                </ul>
                <h4 style={h4}>Salon des plantes</h4>
                <ul style={{ paddingLeft: 20, margin: "0 0 10px" }}>
                    <li style={li}><b>Exposants et réglages</b> : les demandes des exposants (en ligne ou papier). On accepte, on attribue la zone, la surface (m²), les tables et le stand, on ajuste la contribution, on coche « payé ». Les réglages du haut ouvrent ou ferment les demandes, fixent les tarifs au m² et les dates du salon. Deux exports : le tableau complet et la liste pour le dépliant. Quand les stands sont attribués, cocher « Publier la liste des exposants acceptés ». Le dépliant se charge au même endroit, en PDF de 2 pages (recto puis verso), puis on coche « Afficher ce dépliant ». Une fois le salon passé, le bouton <b>Préparer</b> suivi de l’année suivante (par exemple « Préparer 2028 », à côté de « Édition en cours ») fait passer tout le salon sur la nouvelle année : réglages (inscriptions fermées), rétroplanning et plan recopiés ; il reste à poser les dates, recopier les tâches des bénévoles et ouvrir les inscriptions.</li>
                    <li style={li}><b>Plan du salon</b> : deux modes. « Placer les exposants » : on clique un exposant « à placer » dans la liste, puis sa place (une table libre en salle, une rangée le long d’une allée dehors) ; en salle on ajuste le nombre de tables (« − / + », sans jamais dépasser la rangée), dehors la façade et la profondeur, au 0,5 m. Sur le terrain, chaque lot s’accroche à son angle côté allée principale. « Placer tout automatiquement » range ceux qui restent. « Modifier la disposition » sert à bouger allées, rangées et repères. L’impression A3 donne le plan par zone et les cotes de traçage.</li>
                    <li style={li}><b>Fiches producteurs</b> : une fiche par producteur (spécialités, ville, présentation, site, photo). Le nom doit être écrit comme dans la liste des exposants : sa carte devient alors cliquable sur la page Salon.</li>
                    <li style={li}><b>Tâches des bénévoles</b> : un tableau façon agenda (jours en colonnes, heures en lignes). On ajoute une tâche avec le jour, les horaires et le nombre de personnes. Les adhérents s’inscrivent depuis la fiche du salon (page Agenda) ; le bureau peut inscrire ou retirer quelqu’un en cliquant sur une case. « Recopier les tâches de l’an dernier » refait le tableau aux nouvelles dates, « Imprimer » donne une feuille pour le jour J.</li>
                    <li style={li}><b>Rétroplanning</b> : ce qu’il faut faire avant le salon, en « semaines avant le salon ». Ce qui est en retard ou à faire dans les 15 jours s’affiche dans une fenêtre de rappel à l’arrivée dans l’administration, au plus une fois par semaine, et leur nombre reste en pastille sur la tuile « Salon des plantes ». Les tâches sont rangées par urgence (en retard, dans les 15 jours, plus tard, faites), la date limite en tête ; « Modifier » ouvre le texte, les semaines, le responsable et l’étape clé. Après le salon, « Préparer le salon de l’année suivante » recopie la liste.</li>
                </ul>
                <h4 style={h4}>Communication</h4>
                <ul style={{ paddingLeft: 20, margin: "0 0 10px" }}>
                    <li style={li}><b>Campagnes e-mail</b> : écrire aux adhérents, à partir d’un modèle (AG, cotisation, sortie, salon…) et vers un groupe (à jour ou en retard de cotisation, bureau, bénévoles, exposants, inscrits à une sortie, ou des personnes cochées une à une). Toujours s’envoyer un test d’abord ; une confirmation est demandée avant l’envoi. Après l’envoi : reçus, ouverts, cliqués et adresses en erreur.</li>
                    <li style={li}><b>Galerie</b> : rangée comme Google Photos, en <i>sections</i> (Salon des Plantes, Sortie, Voyage…) qui contiennent des <i>albums</i>. Le fil « Galerie › Section … › Album … » indique toujours où l’on est. On peut créer, renommer et réordonner les sections (leur ordre est celui des vignettes de l’accueil), créer un album, puis y glisser autant de photos qu’on veut : elles sont réduites toutes seules et la date de prise de vue est lue dans la photo. Dans un album, un clic sélectionne une photo (Maj + clic pour une suite) : on peut alors la déplacer vers un autre album, la légender, en faire la couverture de l’album ou de la section sur l’accueil, ou la supprimer ; on glisse une photo sur une autre pour changer l’ordre. Tout est réservé aux adhérents, sauf la couverture de chaque section sur l’accueil et les albums mis en « Public » (leurs photos défilent quand un visiteur clique sur la vignette de la section) : jamais de personne reconnaissable dans ce qui est public.</li>
                    <li style={li}><b>Semestriels</b> : pour un nouveau numéro, on charge le PDF final et la couverture, on coche « Publier ». Les visiteurs lisent les 5 premières pages, les adhérents tout le numéro ; l’interrupteur du haut peut ouvrir la lecture à tous.</li>
                </ul>
                <h4 style={h4}>Site et boutique</h4>
                <ul style={{ paddingLeft: 20, margin: "0 0 10px" }}>
                    <li style={li}><b>Articles</b> : de nouveaux articles sous les guides de la page Cultiver, avec la même présentation (titre, repère, chapeau, photo, texte, deux photos de plus). Dans le texte, les boutons G et I mettent en gras ou en italique les mots sélectionnés. Les adhérents peuvent aussi proposer un article depuis leur espace (Contribuer › Proposer un article) : il arrive ici marqué « ✉ À relire », jamais publié sans vous.</li>
                    <li style={li}><b>Fiches</b> : la fiche de chaque genre de la carte Cultiver (338 genres) : points et zone sur la carte, pays, fiche Culture, fiche Botanique, liste des espèces. On peut corriger une fiche ou ajouter un genre ; en « Brouillon » il reste invisible, en « Publié » il apparaît sur la carte et il est reconnu dans « Ma collection ». Chaque enregistrement garde l’ancienne version (« Revenir à la version précédente »). La photo vient toujours d’iNaturalist. Si la base ne répond pas, la carte affiche les fiches d’origine. Les fiches d’espèces, elles, se modifient directement sur la page Encyclopédie (bouton « Modifier la fiche », pour les administrateurs et les rédacteurs choisis dans Adhérents › Accès et codes › Rédacteurs) ; en édition, « Écarter cette photo » remplace une photo qui ne montre pas la plante par la suivante d’iNaturalist. Un nom synonyme renvoie à la fiche du nom accepté.</li>
                    <li style={li}><b>Bibliothèque</b> : les livres de référence en bas de la page Cultiver ; les 4 « favoris » s’affichent d’emblée, les autres se déplient avec un filtre par plante.</li>
                    <li style={li}><b>Boutique</b> : les articles de la page Boutique. Sans prix ou avec un stock à 0, l’article s’affiche « Rupture ». Les formats se notent dans « variantes », une ligne par format : « nom ; prix ». L’interrupteur du haut rend la page réservée aux adhérents ou ouverte à tous. Les adhérents remplissent un panier (quantités par format) et l’envoient par e-mail à l’association ; le bureau confirme par retour. Un stock peut se noter par format en 3ᵉ valeur (« nom ; prix ; stock ») : le site n’en vend jamais plus. La case « Proposer aussi le paiement en ligne », décochée par défaut, ajoute le paiement HelloAsso sous la demande par e-mail (si tous les articles du panier l’ont) : la commande arrive dans Achats et commandes, le stock diminue tout seul et l’acheteur reçoit un e-mail ; les articles sont remis lors d’un événement.</li>
                    <li style={li}><b>Tap to Pay</b> : au stand, encaisser avec l’application HelloAsso sur un téléphone compatible. Chaque vente arrive seule dans Achats et commandes (« Vente sur place »), puis dans la comptabilité ; une adhésion encaissée ainsi active le compte comme en ligne.</li>
                </ul>
                <p style={p}><b>Ce que voit un visiteur</b> : dans le menu, seulement L’association, Salon, Cultiver et Contact (plus Boutique ou Semestriels s’ils sont ouverts à tous). Un adhérent connecté voit tout : Agenda, Galerie, Semestriels, Boutique. Son espace membre est rangé lui aussi en tuiles : vue d’ensemble, profil, collection, contribuer (sondages, proposer un article), discussion, annuaire.</p>
                <p style={p}>Tout en bas de la page, le bouton <b>Sauvegarde</b> télécharge une copie de toutes les données. À faire une fois par mois, et à ranger dans le dossier Drive de l’association.</p>
            </Partie>

            <Partie titre="Modifier une page dans Framer">
                <ol style={{ paddingLeft: 20, margin: "0 0 10px" }}>
                    <li style={li}>Ouvrir le projet du site dans Framer (application ou navigateur).</li>
                    <li style={li}>Choisir la page à gauche, puis double-cliquer sur un texte pour le changer, ou sur une photo pour la remplacer.</li>
                    <li style={li}>Vérifier les trois tailles d’écran (ordinateur, tablette, téléphone) en haut de l’écran.</li>
                    <li style={li}>Cliquer sur <b>Publish</b> en haut à droite. Rien n’est en ligne tant qu’on n’a pas publié.</li>
                </ol>
                <p style={p}>Certains blocs sont des « composants de code » : l’agenda, la galerie, la boutique, la liseuse, le formulaire d’exposant, la page Adhésion, l’espace membre, les pages Agenda et Galerie, l’accès réservé des pages Boutique et Semestriels et cette administration. On peut les déplacer ou les supprimer, mais leur contenu se change ici, pas dans Framer. Ne pas ouvrir ni modifier leur code sans savoir ce qu’on fait.</p>
                <p style={p}>Si une modification tourne mal, Framer garde l’historique des versions : menu du site › Versions, puis on revient à la précédente.</p>
            </Partie>

            <Partie titre="Adhésions : mode d’emploi">
                <p style={p}><b>Une année = une campagne.</b> Administration › Adhésions et paiements › Campagnes d’adhésion : une ligne par année (année, date d’ouverture, cotisation, lien du formulaire HelloAsso de secours, coordonnées bancaires pour les virements). À partir de la date d’ouverture, le site propose l’adhésion de cette année et chaque paiement compte pour elle.</p>
                <ul style={{ paddingLeft: 20, margin: "0 0 10px" }}>
                    <li style={li}><b>Lancer une année</b> (vers le 1er décembre) : créer sur HelloAsso le formulaire d’adhésion de l’année (secours, et pour ceux qui passent par HelloAsso directement), puis ajouter la campagne ici avec la date d’ouverture. Les adhérents connectés voient alors une fenêtre « L’adhésion est ouverte » : payer en ligne, payer par virement, ou plus tard.</li>
                    <li style={li}><b>Qui a accès</b> : un adhérent à jour de l’année en cours, ou de l’année précédente jusqu’au 31 mars. Après le 31 mars, un adhérent non renouvelé ne voit plus que « Mon adhésion » (renouveler en ligne ou par virement). Les administrateurs ne sont jamais bloqués.</li>
                    <li style={li}><b>Paiement en ligne</b> : rien à faire. Le paiement HelloAsso est vérifié, l’adhésion enregistrée, la fiche mise à jour (coordonnées, année), un code de connexion envoyé aux nouveaux adhérents. Une adhésion avec don est enregistrée en deux lignes : la cotisation (Adhésions) et le don (Dons).</li>
                    <li style={li}><b>Virement, chèque, espèces</b> : dès réception, ajouter l’adhésion dans Adhésions et paiements › Adhésions (e-mail, année, formule, montant, moyen de paiement « Virement »). L’année de cotisation de l’adhérent se met à jour et son accès revient aussitôt. Les adhérents qui ont annoncé un virement sont signalés dans leur fiche (« virement annoncé le… »).</li>
                    <li style={li}><b>Comptabilité</b> : chaque adhésion et chaque don apparaissent dans Comptabilité › « Paiements notés ailleurs », datés du jour du paiement. Cocher puis « Reporter au journal » : libellé « Adhésion 2027 · formule », nom de l’adhérent, compte de cotisations ou de dons, banque (ou caisse, ou chèques).</li>
                    <li style={li}><b>« J’ai payé mais je n’ai pas accès »</b> : chercher l’e-mail dans Adhésions. S’il n’y a rien, vérifier sur HelloAsso (Mes paiements) avec quelle adresse la personne a payé : si elle diffère, corriger l’e-mail de l’adhésion ou de la fiche adhérent.</li>
                    <li style={li}><b>Contribution HelloAsso</b> : HelloAsso ajoute par défaut une contribution volontaire à son fonctionnement ; l’association ne peut pas la désactiver. Le payeur peut la mettre à 0 € (« Modifier ») ; elle n’est jamais reversée à l’association ni comptée dans ses recettes.</li>
                </ul>
            </Partie>

            <Partie titre="Le calendrier de l’année">
                <ul style={{ paddingLeft: 20, margin: "0 0 10px" }}>
                    <li style={li}><b>Chaque mois</b> : import AssoConnect, sauvegarde (le zip contient aussi les photos de la galerie rangées chez Cloudflare).</li>
                    <li style={li}><b>Fin novembre</b> : créer la campagne d’adhésion de l’année suivante sur HelloAsso, puis l’ajouter ici avec son lien (voir « Adhésions : mode d’emploi »). Elle s’affiche à partir de sa date d’ouverture (le 1er janvier par défaut, modifiable).</li>
                    <li style={li}><b>Février</b> : assemblée générale. Mettre à jour la composition du bureau sur la page L’association (Framer) si elle change.</li>
                    <li style={li}><b>Hiver – printemps</b> : ouvrir les demandes d’exposants (Salon des plantes › Exposants et réglages), traiter les demandes au fil de l’eau, fixer les dates dans l’agenda. Quand le dépliant est prêt : charger le PDF et publier la liste des exposants.</li>
                    <li style={li}><b>Après le salon</b> : fermer les demandes, mettre à jour les chiffres de l’accueil (exposants, visiteurs) dans Framer.</li>
                    <li style={li}><b>Deux fois par an</b> : publier le nouveau semestriel.</li>
                    <li style={li}><b>Fin octobre</b> : renouveler la remise association de Framer (formule Basic offerte un an, jusqu’au 22 novembre). Un bandeau jaune l’annonce en haut de l’administration un mois avant, jusqu’à ce qu’on clique sur « C’est fait ».</li>
                </ul>
            </Partie>

            <Partie titre="Quand quelque chose ne marche pas">
                <ul style={{ paddingLeft: 20, margin: "0 0 10px" }}>
                    <li style={li}><b>L’espace membre reste sur « Chargement… », l’agenda ou la boutique sont vides.</b> Supabase s’est sans doute mis en veille (après une semaine sans aucune visite). Aller sur Supabase, ouvrir le projet et cliquer sur « Restore ». Rien n’est perdu, il faut quelques minutes.</li>
                    <li style={li}><b>Les codes de connexion n’arrivent plus.</b> Regarder d’abord dans les indésirables. Sinon, vérifier sur Brevo que le quota du jour n’est pas dépassé (300). Si la clé Brevo a été changée, il faut aussi la recopier dans Supabase › Authentication › Emails › SMTP.</li>
                    <li style={li}><b>Le site public ne s’affiche plus.</b> Vérifier dans Framer (Settings › Plans) que la formule Basic est toujours active : si la remise n’a pas été renouvelée, le site repasse en gratuit, limité à 1 Go de trafic par mois.</li>
                    <li style={li}><b>Les messages du formulaire Contact n’arrivent pas.</b> Dans Framer, vérifier que l’adresse de réception est bien validée (réglages du formulaire).</li>
                    <li style={li}><b>Un adhérent n’arrive pas à se connecter.</b> Vérifier dans Adhérents › Fichier des adhérents son e-mail et son statut, puis lui renvoyer son code depuis Adhérents › Accès et codes ou un e-mail de connexion.</li>
                </ul>
            </Partie>

            <Partie titre="Les limites des offres gratuites">
                <ul style={{ paddingLeft: 20, margin: "0 0 10px" }}>
                    <li style={li}>Framer : formule Basic offerte à l’association (50 Go de trafic par mois), à redemander chaque année.</li>
                    <li style={li}>Supabase : 500 Mo de données et 1 Go de fichiers (on en utilise une trentaine de Mo), pas de sauvegarde automatique, mise en veille après une semaine sans activité.</li>
                    <li style={li}>Brevo : 300 e-mails par jour. Une campagne aux 100 adhérents passe sans problème.</li>
                </ul>
                <p style={p}>Pour 100 à 200 adhérents, c’est largement suffisant. Le seul vrai point à surveiller est le renouvellement de la remise Framer chaque automne.</p>
            </Partie>

            <Partie titre="Ce qu’il ne faut pas faire">
                <ul style={{ paddingLeft: 20, margin: "0 0 10px" }}>
                    <li style={li}>Mettre des données d’adhérents (noms, e-mails, téléphones) sur GitHub ou dans une page publique.</li>
                    <li style={li}>Supprimer une table ou lancer un script dans Supabase sans savoir ce qu’il fait.</li>
                    <li style={li}>Envoyer une campagne e-mail sans s’être envoyé un test.</li>
                    <li style={li}>Donner les clés ou mots de passe par e-mail ou dans un message.</li>
                    <li style={li}>Oublier de cliquer sur Publish après une modification dans Framer.</li>
                </ul>
            </Partie>
        </div>
    )
}
