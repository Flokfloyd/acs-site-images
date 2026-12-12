// Collection.tsx — gestionnaire de collection des adhérents (plantes, semis, rusticité, bourse d’échange)
// Utilisé comme onglet de l’espace membre. Base d’espèces légère chargée à la demande depuis un CDN.
import * as React from "react"
import { createPortal } from "react-dom"
import { C, font, serif, Squelette, CH } from "./AcsBase.tsx"
import { COTE_MONDE, pt, chargerDonneesCarte, typeDuGenre } from "./CarteMonde.tsx"

const URL_ESPECES = "https://cdn.jsdelivr.net/gh/Flokfloyd/acs-site-images@main/data/especes.json"
const URL_LODE = "https://cdn.jsdelivr.net/gh/Flokfloyd/acs-site-images@main/data/lode-index.json"
const URL_XLSX = "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/+esm"
// même bibliothèque, avec la mise en forme des cellules (polices, bordures) pour l’export « comme mon classeur »
const URL_XLSX_STYLE = "https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/+esm"

export type Plante = {
    id?: string; email?: string; auteur?: string | null
    espece: string; genre?: string | null; type?: string | null; statut: "collection" | "semis"
    code?: string | null; origine?: string | null; n_collecte?: string | null; reference?: string | null; fournisseur?: string | null
    semis?: string | null; methode?: string | null; nb_graines?: number | null; nb_leves?: number | null; nb_vivants?: number | null
    acquis?: string | null; rempotage?: string | null
    exposition?: string | null; substrat?: number | null; t_min?: number | null; arrosage?: string | null
    exemplaires?: number | null; notes?: string | null; a_echanger?: boolean; graines_a_donner?: boolean; modifie_le?: string
}
type Echange = { id: string; espece: string; type?: string; statut: string; origine?: string; n_collecte?: string; exemplaires?: number; a_echanger: boolean; graines_a_donner: boolean; auteur: string; contact?: string | null }

// ---------- référentiels ----------
// ordre alphabétique, les « autres » à la fin
export const TYPES = ["Agaves et yuccas", "Aizoacées", "Aloès et apparentés", "Astéracées", "Broméliacées", "Bulbes", "Cactus", "Caudex", "Crassulacées", "Euphorbes", "Pourpiers et alliés", "Stapéliées", "Autre"]
// familles des succulentes hors cactus, mésembs, caudex et bulbes (mêmes familles que la carte Cultiver ; Crassulacées : voir CRASSULACEES)
const FAMILLES_SUCC: [string, string[]][] = [
    ["Aloès et apparentés", ["Aloe", "Aloidendron", "Aloiampelos", "Aristaloe", "Astroloba", "Bulbine", "Gasteraloe", "Gasteria", "Gonialoe", "Haworthia", "Haworthiopsis", "Kumara", "Tulista"]],
    ["Agaves et yuccas", ["Agave", "Dasylirion", "Dracaena", "Furcraea", "Hesperaloe", "Manfreda", "Nolina", "Sansevieria", "Yucca"]],
    ["Euphorbes", ["Euphorbia", "Monadenium", "Pedilanthus", "Synadenium"]],
    ["Stapéliées", ["Caralluma", "Ceropegia", "Duvalia", "Echidnopsis", "Edithcolea", "Hoodia", "Huernia", "Larryleachia", "Orbea", "Piaranthus", "Pseudolithos", "Stapelia", "Stapelianthus", "Tavaresia", "Tridentea"]],
    ["Pourpiers et alliés", ["Alluaudia", "Anacampseros", "Avonia", "Calandrinia", "Ceraria", "Didierea", "Lewisia", "Portulaca", "Portulacaria"]],
    ["Broméliacées", ["Deuterocohnia", "Dyckia", "Encholirium", "Hechtia", "Puya", "Tillandsia"]],
    ["Astéracées", ["Curio", "Kleinia", "Othonna", "Senecio"]],
]
const FAMILLE_SUCC: Record<string, string> = Object.fromEntries(FAMILLES_SUCC.flatMap(([f, l]) => l.map((g) => [g, f])))
// famille d’un genre succulent (null si inconnue)
// (un genre ajouté dans l’administration, Site › Fiches, est reconnu d’après sa fiche)
export const familleSucc = (g: string): string | null => (CRASSULACEES.has(g) ? "Crassulacées" : FAMILLE_SUCC[g] || typeDuGenre(g) || null)
// type affiché : l’ancien « Autres succulentes » est reclassé d’après le genre, tout type inconnu va en « Autre »
const typeP = (t?: string | null, nom?: string | null) => (t && TYPES.includes(t) ? t : (t === "Autres succulentes" && nom && familleSucc(genreDe(nom))) || "Autre")
// genres de la famille des Crassulacées : classés automatiquement (la base d’espèces les range sinon en « Autres succulentes »)
export const CRASSULACEES = new Set(["Adromischus", "Aeonium", "Aichryson", "Bryophyllum", "Cotyledon", "Cremnophila", "Crassula", "Dudleya", "Echeveria", "Graptopetalum", "Graptosedum", "Graptoveria", "Hylotelephium", "Jovibarba", "Kalanchoe", "Lenophyllum", "Monanthes", "Orostachys", "Pachyphytum", "Pachyveria", "Petrosedum", "Phedimus", "Rosularia", "Sedeveria", "Sedum", "Sempervivum", "Tacitus", "Thompsonella", "Tylecodon", "Umbilicus", "Villadia"])
export const SUB_COURT = ["", "Cactée classique", "Cactée gourmande", "Délicate, sud-afr.", "Succulente", "Épiphyte", "Semis"]
export const SUBSTRATS = ["", "Classique cactée", "Cactée gourmande", "Cactée délicate et sud-africaine", "Classique succulente", "Cactée épiphyte", "Semis"]
export const EXPOS = ["Soleil", "Mi-ombre", "Ombre"]
export const ICONE_EXPO: Record<string, string> = { Soleil: "☀️", "Mi-ombre": "⛅", Ombre: "☁️" }
export const ARROSAGES = ["Faible", "Modéré", "Régulier"]
export const GOUTTES: Record<string, string> = { Faible: "💧", "Modéré": "💧💧", "Régulier": "💧💧💧" }
const CERCLES = ["", "❶", "❷", "❸", "❹", "❺", "❻"]
// valeurs des fiches de genre (« Lumière vive ») ramenées aux trois expositions du club
export const normExpo = (e?: string | null) => (!e ? null : /soleil|☀/i.test(e) ? "Soleil" : /☁|^ombre/i.test(e) ? "Ombre" : "Mi-ombre")
const expoAff = (e?: string | null) => (e ? `${ICONE_EXPO[e] ?? ""} ${e}`.trim() : "")
const eauAff = (e?: string | null) => e || ""
// icônes au trait du site (blanc cassé), plutôt que les emojis en couleur
const svgIco: React.CSSProperties = { width: 15, height: 15, verticalAlign: "-2px", flex: "0 0 auto" }
export function IcoExpo({ e }: { e?: string | null }) {
    if (!e) return null
    return (
        <svg viewBox="0 0 16 16" style={svgIco} fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden="true">
            {e === "Soleil" && <><circle cx="8" cy="8" r="3" />{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <line key={a} x1="8" y1="1.2" x2="8" y2="2.8" transform={`rotate(${a} 8 8)`} />)}</>}
            {e === "Mi-ombre" && <><circle cx="6" cy="6" r="2.4" /><line x1="6" y1="1" x2="6" y2="1.9" /><line x1="1" y1="6" x2="1.9" y2="6" /><line x1="2.5" y1="2.5" x2="3.1" y2="3.1" /><path d="M5.2 14 a2.4 2.4 0 0 1 0.6-4.7 a3.2 3.2 0 0 1 6.1 0.8 a2 2 0 0 1 0.3 3.9 Z" fill={CH.panel} /></>}
            {e === "Ombre" && <path d="M4.4 13 a2.7 2.7 0 0 1 0.6-5.3 a3.7 3.7 0 0 1 7 0.9 a2.3 2.3 0 0 1 0.3 4.4 Z" />}
        </svg>
    )
}
export function IcoEau({ e }: { e?: string | null }) {
    const n = e === "Régulier" ? 3 : e === "Modéré" ? 2 : e === "Faible" ? 1 : 0
    if (!n) return e ? <>{e}</> : null
    return <span style={{ display: "inline-flex", gap: 1 }} title={e || ""}>{Array.from({ length: n }, (_, i) => <svg key={i} viewBox="0 0 10 14" style={{ width: 9, height: 13, verticalAlign: "-2px" }} fill="currentColor" aria-hidden="true"><path d="M5 0.8 C5 0.8 1 5.6 1 8.6 a4 4 0 0 0 8 0 C9 5.6 5 0.8 5 0.8 Z" /></svg>)}</span>
}
const ExpoTxt = ({ e }: { e?: string | null }) => (e ? <span style={{ display: "inline-flex", gap: 6, alignItems: "center", whiteSpace: "nowrap" }}><IcoExpo e={e} />{e}</span> : null)
const subAff = (n?: number | null, court = true) => (n ? (court ? SUB_COURT : SUBSTRATS)[n] : "")
type Genres = Record<string, [string, string, [number | null, number, string, string] | null, string]>
let ESPECES: Promise<Genres> | null = null
type Lode = { acc: string[]; syn: Record<string, string>; nd: string[] }
let LODE: Promise<Lode | null> | null = null
const chargerLode = () => (LODE ??= fetch(URL_LODE).then((r) => r.json()).catch(() => { LODE = null; return null }))
const chargerEspeces = () => (ESPECES ??= fetch(URL_ESPECES).then((r) => r.json()).then((j) => { const g = j.genres as Genres; for (const k of Object.keys(g)) if (g[k]) { const f = familleSucc(k); if (f) g[k] = [f, ...g[k].slice(1)] as any; else if (g[k][0] === "Autres succulentes") g[k] = ["Autre", ...g[k].slice(1)] as any } return g }).catch(() => { ESPECES = null; return {} as Genres }))

const sansAccent = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
// semis avec au moins une levée et au moins un plant vivant : il compte aussi dans la collection
// un semis entre en collection quand il a plus d'un an et au moins un plant vivant (il reste aussi dans la liste Semis)
const unAn = () => { const d = new Date(); d.setFullYear(d.getFullYear() - 1); return d.toISOString().slice(0, 10) }
// vivants pas encore comptés : on se fie au nombre de levées
export const vivantsSemis = (p: Plante) => p.nb_vivants ?? p.nb_leves ?? 0
export const semisVivant = (p: Plante) => p.statut === "semis" && vivantsSemis(p) >= 1 && !!p.semis && cleDate(p.semis).replace(/-00/g, "-01") <= unAn()
export const enCollection = (p: Plante) => p.statut === "collection" || semisVivant(p)
const genreDe = (espece: string) => { const m = espece.trim().match(/^([A-Z][a-zé-]+)/); return m ? m[1] : "" }
const taux = (p: Plante) => (p.nb_graines ? Math.round(((p.nb_leves ?? 0) / p.nb_graines) * 100) : null)
const nbOuVide = (v: any) => (v === "" || v == null || isNaN(Number(v)) ? null : Number(v))
// tri des dates libres (« 2021 », « 23/06/2020 », « 2020-06-23 »)
const cleDate = (s?: string | null) => {
    if (!s) return ""
    const t = s.trim(); let m
    if ((m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/))) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`
    if ((m = t.match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/))) return `${m[1]}-${m[2] || "00"}-${m[3] || "00"}`
    return t
}

// ---------- styles (palette du site, angles droits) ----------
const box: React.CSSProperties = { background: `var(--cb-C-panel, ${C.panel})`, border: `1px solid var(--cl-C-line, ${C.line})`, padding: "clamp(16px, 4vw, 26px)", color: `var(--ct-C-txt, ${C.txt})`, ...font }
const champ: React.CSSProperties = { width: "100%", boxSizing: "border-box", colorScheme: "dark", background: `var(--cb-C-bg, ${C.bg})`, color: `var(--ct-C-txt, ${C.txt})`, border: `1px solid var(--cl-C-line, ${C.line})`, borderRadius: 0, padding: "10px 12px", font: "inherit", fontSize: 15 }
const etiquette: React.CSSProperties = { display: "block", fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", color: `var(--ct-C-accent, ${C.accent})`, margin: "0 0 5px" }
const bouton = (plein = true): React.CSSProperties => ({ background: plein ? `var(--cb-C-accent, ${C.accent})` : "transparent", color: plein ? `var(--ct-C-accentDark, ${C.accentDark})` : `var(--ct-C-txt, ${C.txt})`, border: plein ? `1px solid var(--cl-C-accent, ${C.accent})` : `1px solid var(--cl-C-line, ${C.line})`, borderRadius: 0, padding: "10px 16px", font: "inherit", fontSize: 14, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" })
const petit = (actif = false): React.CSSProperties => ({ background: actif ? `var(--cb-C-accent, ${C.accent})` : "transparent", color: actif ? `var(--ct-C-accentDark, ${C.accentDark})` : `var(--ct-C-txt, ${C.txt})`, border: `1px solid ${actif ? `var(--cl-C-accent, ${C.accent})` : `var(--cl-C-line, ${C.line})`}`, borderRadius: 0, padding: "7px 12px", font: "inherit", fontSize: 13, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" })
const th: React.CSSProperties = { textAlign: "left", fontSize: 11, letterSpacing: "0.06em", textTransform: "uppercase", color: `var(--ct-C-mute, ${C.mute})`, fontWeight: 600, padding: "8px 10px", borderBottom: `1px solid var(--cl-C-line, ${C.line})`, whiteSpace: "nowrap", cursor: "pointer", userSelect: "none", background: `var(--cb-C-panel, ${C.panel})`, position: "sticky", top: 0 }
const td: React.CSSProperties = { padding: "8px 10px", borderBottom: `1px solid var(--cl-C-line, ${C.line})`, fontSize: 14, whiteSpace: "nowrap", verticalAlign: "middle" }
const coche: React.CSSProperties = { width: 18, height: 18, flex: "none", accentColor: `var(--cb-C-accent, ${C.accent})`, cursor: "pointer", margin: 0 }

type Vue = "collection" | "semis" | "rusticite" | "synthese" | "echanges"
type Col = { k: string; t: string; v: (p: Plante) => any; tri?: (p: Plante) => any; w?: number }

// découpe d’un nom en morceaux italiques (latin) et romains (rangs, abréviations, cultivars, ponctuation),
// y compris les synonymes notés entre parenthèses : (thionanthum), (=Neoporteria), (ex. stainesii)
const ROMAIN = new Set(["var.", "v.", "subsp.", "ssp.", "fma.", "fa.", "f.", "cv.", "ex.", "ex", "cf.", "aff.", "sp.", "spp.", "nov.", "x", "×", "hybride", "hybrides", "forme", "et", "ou", "n°"])
export function morceauxNom(s: string): [string, boolean][] {
    const out: [string, boolean][] = []
    let cultivar = false, apresCv = false
    for (const t of s.split(/(\s+|['‘’()=,;?!]|\[|\])/g).filter((x) => x !== "")) {
        let it: boolean
        if (/^['‘’]$/.test(t)) { cultivar = t === "‘" ? true : t === "’" ? false : !cultivar; it = false }
        else if (/^\s+$/.test(t)) it = out.length ? out[out.length - 1][1] : false
        else if (cultivar || apresCv) it = false
        else if (/^[A-Z][a-z]{0,3}\.$/.test(t)) it = true   // genre abrégé : W., Gymno.
        else if (/^[()=,;?!\[\]]$/.test(t) || ROMAIN.has(t.toLowerCase()) || /\d/.test(t) || !/^[A-Za-zÀ-ÿ-]{2,}\.?$/.test(t) || /\.$/.test(t)) it = false
        else it = true
        if (t.toLowerCase() === "cv.") apresCv = true
        if (t === ")") apresCv = false
        const der = out[out.length - 1]
        if (der && der[1] === it) der[0] += t; else out.push([t, it])
    }
    // une espace entre un mot italique et un mot romain reste romaine
    return out
}
const NomEspece = ({ p }: { p: { espece: string } }) => (
    <span>{morceauxNom(p.espece).map(([t, it], i) => (it ? <em key={i} style={{ fontStyle: "italic" }}>{t}</em> : <span key={i}>{t}</span>))}</span>
)

const COLS: Record<Exclude<Vue, "echanges" | "synthese">, Col[]> = {
    collection: [
        { k: "espece", w: 270, t: "Espèce", v: (p) => <>{<NomEspece p={p} />}{p.statut === "semis" && <span title={`Semis du ${p.semis ?? "?"} : ${p.nb_vivants ?? p.nb_leves} plant(s)`} style={{ marginLeft: 8, fontSize: 10.5, fontWeight: 600, letterSpacing: "0.04em", color: `var(--ct-C-accent, ${C.accent})`, border: `1px solid var(--cl-C-accent, ${C.accent})`, padding: "0 5px", fontStyle: "normal", whiteSpace: "nowrap" }}>SEMIS</span>}</>, tri: (p) => p.espece },
        { k: "code", w: 72, t: "N°", v: (p) => p.code },
        { k: "origine", w: 190, t: "Origine", v: (p) => p.origine, tri: (p) => (p.origine ? `${paysDe(p.origine) ?? "zzzz"} ${p.origine}` : null) },
        { k: "n_collecte", w: 110, t: "N° collecte", v: (p) => p.n_collecte },
        { k: "exposition", w: 70, t: "Expo.", v: (p) => (p.exposition ? <span title={p.exposition} style={{ display: "inline-flex" }}><IcoExpo e={normExpo(p.exposition)} /></span> : null), tri: (p) => (p.exposition ? EXPOS.indexOf(p.exposition) : null) },
        { k: "substrat", w: 178, t: "Substrat", v: (p) => subAff(p.substrat), tri: (p) => p.substrat ?? null },
        { k: "t_min", w: 72, t: "T min", v: (p) => (p.t_min != null ? `${p.t_min} °C` : ""), tri: (p) => p.t_min ?? null },
        { k: "arrosage", w: 92, t: "Eau", v: (p) => <IcoEau e={p.arrosage} />, tri: (p) => (p.arrosage ? ARROSAGES.indexOf(p.arrosage) : null) },
        { k: "semis", w: 112, t: "Semis", v: (p) => <span style={{ whiteSpace: "nowrap" }}>{p.semis}</span>, tri: (p) => cleDate(p.semis) },
        { k: "acquis", w: 84, t: "Acquis", v: (p) => p.acquis, tri: (p) => cleDate(p.acquis) },
        { k: "rempotage", w: 100, t: "Rempotage", v: (p) => p.rempotage, tri: (p) => cleDate(p.rempotage) },
        { k: "fournisseur", w: 140, t: "Achat", v: (p) => p.fournisseur },
        { k: "exemplaires", w: 56, t: "Ex.", v: (p) => p.exemplaires },
    ],
    semis: [
        { k: "espece", w: 270, t: "Espèce", v: (p) => <NomEspece p={p} />, tri: (p) => p.espece },
        { k: "semis", w: 112, t: "Semis", v: (p) => <span style={{ whiteSpace: "nowrap" }}>{p.semis}</span>, tri: (p) => cleDate(p.semis) },
        { k: "taux", w: 78, t: "Levées", v: (p) => (p.nb_graines ? `${p.nb_leves ?? 0}/${p.nb_graines}` : ""), tri: (p) => taux(p) ?? null },
        { k: "pct", w: 62, t: "%", v: (p) => (taux(p) != null ? `${taux(p)} %` : ""), tri: (p) => taux(p) ?? null },
        { k: "nb_vivants", w: 76, t: "Quant.", v: (p) => p.nb_vivants },
        { k: "methode", w: 96, t: "Méthode", v: (p) => p.methode },
        { k: "reference", w: 130, t: "Réf.", v: (p) => p.reference },
        { k: "n_collecte", w: 110, t: "N° collecte", v: (p) => p.n_collecte },
        { k: "origine", w: 190, t: "Localisation", v: (p) => p.origine, tri: (p) => (p.origine ? `${paysDe(p.origine) ?? "zzzz"} ${p.origine}` : null) },
        { k: "fournisseur", w: 140, t: "Producteur", v: (p) => p.fournisseur },
        { k: "code", w: 72, t: "N°", v: (p) => p.code },
    ],
    rusticite: [
        { k: "espece", w: 270, t: "Espèce", v: (p) => <NomEspece p={p} />, tri: (p) => p.espece },
        { k: "t_min", w: 72, t: "T min", v: (p) => (p.t_min != null ? `${p.t_min} °C` : "—"), tri: (p) => p.t_min ?? null },
        { k: "exposition", w: 70, t: "Expo.", v: (p) => (p.exposition ? <span title={p.exposition} style={{ display: "inline-flex" }}><IcoExpo e={normExpo(p.exposition)} /></span> : null), tri: (p) => (p.exposition ? EXPOS.indexOf(p.exposition) : null) },
        { k: "arrosage", w: 92, t: "Eau", v: (p) => <IcoEau e={p.arrosage} />, tri: (p) => (p.arrosage ? ARROSAGES.indexOf(p.arrosage) : null) },
        { k: "substrat", w: 178, t: "Substrat", v: (p) => subAff(p.substrat), tri: (p) => p.substrat ?? null },
        { k: "origine", w: 190, t: "Origine", v: (p) => p.origine, tri: (p) => (p.origine ? `${paysDe(p.origine) ?? "zzzz"} ${p.origine}` : null) },
    ],
}

// =====================================================================================
export default function Collection({ client, email, auteur }: { client: any; email: string; auteur: string }) {
    const [plantes, setPlantes] = React.useState<Plante[] | null>(null)
    const [err, setErr] = React.useState("")
    const [vue, setVue] = React.useState<Vue>("collection")
    const [q, setQ] = React.useState("")
    const [type, setType] = React.useState("")
    const [grouper, setGrouper] = React.useState(true)
    const [tri, setTri] = React.useState<{ k: string; sens: 1 | -1 }>({ k: "espece", sens: 1 })
    const [edit, setEdit] = React.useState<Plante | null>(null)
    const [imp, setImp] = React.useState<{ lignes: Plante[]; maj: { id: string; t_min: number }[]; ignores: string[]; doublons: number } | null>(null)
    const [msg, setMsg] = React.useState("")
    const [genres, setGenres] = React.useState<Genres>({})
    const [limite, setLimite] = React.useState(300)
    const [aide, setAide] = React.useState(false)
    const [etq, setEtq] = React.useState(false)
    const [cmd, setCmd] = React.useState(false)
    const [verif, setVerif] = React.useState(false)
    const [verifMsg, setVerifMsg] = React.useState("")
    const [pdf, setPdf] = React.useState(false)
    const [avecSemis, setAvecSemis] = React.useState(true)
    const [drapeau, setDrapeau] = React.useState<"" | "echange" | "graines" | "incomplete">("")
    const [replies, setReplies] = React.useState<Set<string>>(new Set())
    const [menu, setMenu] = React.useState<"" | "importer" | "exporter" | "colonnes">("")
    const [cachees, setCachees] = React.useState<Record<string, string[]>>(() => { try { const v = JSON.parse(localStorage.getItem("acs-collection-colonnes") || "null"); if (v && typeof v === "object") return v } catch {} return COLS_CACHEES })
    const cacher = (v: string, k: string) => setCachees((c) => { const l = c[v] || []; const n = { ...c, [v]: l.includes(k) ? l.filter((x) => x !== k) : [...l, k] }; try { localStorage.setItem("acs-collection-colonnes", JSON.stringify(n)) } catch {} return n })
    const ref = React.useRef<HTMLDivElement>(null)
    const [w, setW] = React.useState(900)
    const etroit = w < 720

    React.useEffect(() => { const el = ref.current; if (!el) return; const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); setW(el.clientWidth); return () => ro.disconnect() }, [])
    React.useEffect(() => { chargerEspeces().then(setGenres) }, [])
    // collection gardée dans le navigateur : affichage immédiat, puis seules les fiches ajoutées ou modifiées depuis sont redemandées
    const cleCache = "acs-collection-" + email.toLowerCase()
    const charger = React.useCallback(async () => {
        const erreur = (error: any) => setErr(/plantes/.test(error.message || "") && /exist|schema cache|not find/i.test(error.message || "") ? "La collection sera disponible dès que la base aura été mise à jour par le bureau." : error.message)
        const trier = (l: Plante[]) => l.sort((a, b) => a.espece.localeCompare(b.espece))
        let cache: Plante[] | null = null
        try { const c = JSON.parse(localStorage.getItem(cleCache) || "null"); if (Array.isArray(c?.rows)) cache = c.rows } catch (e) {}
        const garder = (l: Plante[]) => { try { localStorage.setItem(cleCache, JSON.stringify({ rows: l })) } catch (e) {} }
        if (cache) {
            setPlantes((p) => p ?? cache)
            const dernier = cache.reduce((m, p: any) => { const t = p.modifie_le || p.cree_le || ""; return t > m ? t : m }, "")
            const [ids, maj] = await Promise.all([
                client.from("plantes").select("id").eq("email", email.toLowerCase()).limit(5000),
                dernier ? client.from("plantes").select("*").eq("email", email.toLowerCase()).or(`modifie_le.gt.${dernier},cree_le.gt.${dernier}`).limit(5000) : Promise.resolve({ data: null, error: { message: "" } }),
            ])
            if (!ids.error && !maj.error) {
                const present = new Set((ids.data || []).map((x: any) => x.id)), neuf = new Map((maj.data || []).map((x: any) => [x.id, x]))
                const l = trier([...cache.filter((p) => present.has(p.id) && !neuf.has(p.id)), ...neuf.values()] as Plante[])
                if (l.length === present.size) { setPlantes(l); garder(l); return }
            }
        }
        const { data, error } = await client.from("plantes").select("*").eq("email", email.toLowerCase()).order("espece").limit(5000)
        if (error) return erreur(error)
        setPlantes(data ?? []); garder(data ?? [])
    }, [client, email])
    React.useEffect(() => { charger() }, [charger])
    // modifications faites ici : reportées dans la copie du navigateur (la prochaine visite redemandera quand même ces fiches à la base)
    React.useEffect(() => { if (!plantes) return; const t = setTimeout(() => { try { localStorage.setItem(cleCache, JSON.stringify({ rows: plantes })) } catch (e) {} }, 800); return () => clearTimeout(t) }, [plantes, cleCache])
    // onglet devenu sans objet (dernier semis supprimé…) : retour à la collection
    React.useEffect(() => {
        if (!plantes) return
        const ok = vue === "collection" || vue === "echanges" || (vue === "semis" && plantes.some((p) => p.statut === "semis")) || (vue === "rusticite" && plantes.some((p) => p.t_min != null)) || (vue === "synthese" && plantes.length >= SEUIL_SYNTHESE)
        if (!ok) setVue("collection")
    }, [plantes, vue])
    React.useEffect(() => { setLimite(300) }, [vue, q, type, drapeau])
    React.useEffect(() => { if (!menu) return; const f = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest?.("[data-menu]")) setMenu("") }; document.addEventListener("mousedown", f); return () => document.removeEventListener("mousedown", f) }, [menu])

    const basculer = async (p: Plante, k: "a_echanger" | "graines_a_donner") => {
        const v = !p[k]
        setPlantes((l) => l && l.map((x) => (x.id === p.id ? { ...x, [k]: v } : x)))
        const { error } = await client.from("plantes").update({ [k]: v }).eq("id", p.id)
        if (error) { setMsg("Modification impossible : " + error.message); charger() }
    }

    if (err) return <div ref={ref} style={box}><p style={{ margin: 0, color: `var(--ct-C-mute, ${C.mute})` }}>{err}</p></div>
    if (!plantes) return <div ref={ref} style={box}><Squelette lignes={10} hauteur={420} /></div>

    const nSemis = plantes.filter((p) => p.statut === "semis").length
    const nEch = plantes.filter((p) => p.a_echanger || p.graines_a_donner).length
    const nVivants = plantes.filter(semisVivant).length
    // une petite collection ne voit que ce qui la concerne : pas d’onglet Semis sans semis, pas de synthèse pour quelques plantes
    const onglets = ([["collection", "Collection"], nSemis > 0 && ["semis", "Semis"], plantes.some((p) => p.t_min != null) && ["rusticite", "Rusticité"], plantes.length >= SEUIL_SYNTHESE && ["synthese", "Synthèse"], ["echanges", "Troc"]] as ([Vue, string] | false)[]).filter(Boolean) as [Vue, string][]
    const outils = vue !== "echanges" && vue !== "synthese"

    const cherche = (p: Plante) => !q || sansAccent([p.espece, p.origine, p.n_collecte, p.code, p.fournisseur, p.reference, p.notes].join(" ")).includes(sansAccent(q))
    // onglet Semis : les vivants à compter ; onglets Collection et Rusticité : les infos de culture (et l’année d’achat), semis compris
    const incomplete = (p: Plante) => (vue === "semis" ? p.statut === "semis" && (p.nb_leves ?? 0) >= 1 && p.nb_vivants == null : p.t_min == null || !p.substrat || !p.exposition || !p.origine || (p.statut === "collection" && !p.acquis))
    const garde = (p: Plante) => (!type || typeP(p.type, p.genre || p.espece) === type) && cherche(p) && (drapeau === "echange" ? !!p.a_echanger : drapeau === "graines" ? !!p.graines_a_donner : drapeau === "incomplete" ? incomplete(p) : true)
    const dansVue = (p: Plante, v: Vue) => (v === "collection" ? (avecSemis ? enCollection(p) : p.statut === "collection") : v === "semis" ? p.statut === "semis" : enCollection(p))
    const liste = plantes.filter((p) => dansVue(p, vue) && garde(p))
    // filtres rapides : seulement ceux qui ont des plantes dans l’onglet (ou celui déjà choisi)
    const deVue = plantes.filter((p) => dansVue(p, vue))
    const puces = ([["", "Toutes", 1], ["incomplete", vue === "semis" ? "Vivants à compter" : "Fiches à compléter", deVue.filter(incomplete).length]] as ["" | "echange" | "graines" | "incomplete", string, number][]).filter(([k, , n]) => n > 0 || k === drapeau)
    const nTypes = new Set(deVue.map((p) => typeP(p.type, p.genre || p.espece))).size
    const filtreTxt = [q && `recherche « ${q} »`, type, drapeau === "echange" ? "à échanger" : drapeau === "graines" ? "graines à donner" : drapeau === "incomplete" ? "fiches incomplètes" : ""].filter(Boolean).join(", ")
    // colonnes masquées par l’adhérent, et colonnes vides pour toute la liste affichée
    const champCol = (k: string) => (k === "taux" || k === "pct" ? "nb_graines" : k)
    const vide = (k: string) => liste.every((p) => { const v = (p as any)[champCol(k)]; return v == null || v === "" })
    const cols = !outils ? [] : COLS[vue as "collection"].filter((c) => c.k === "espece" || (!(cachees[vue] || []).includes(c.k) && !vide(c.k)))
    const col = !outils ? undefined : COLS[vue as "collection"].find((c) => c.k === tri.k) || COLS[vue as "collection"][0]
    // valeur brute de tri : texte sans accents, nombre, ou null (les cases vides vont toujours en fin de liste)
    const val = (p: Plante): string | number | null => { const x = col ? (col.tri ? col.tri(p) : col.v(p)) : p.espece; return x == null || x === "" ? null : typeof x === "number" ? x : typeof x === "string" ? sansAccent(x) : null }
    const comparer = (a: Plante, b: Plante) => {
        const x = val(a), y = val(b)
        if (x == null || y == null) return x == null && y == null ? 0 : x == null ? 1 : -1
        return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "fr", { numeric: true })) * tri.sens
    }
    const triee = [...liste].sort((a, b) => comparer(a, b) || a.espece.localeCompare(b.espece))
    const groupes: [string, Plante[]][] = vue === "rusticite"
        ? (() => { const m = new Map<string, Plante[]>(); for (const p of [...liste].sort((a, b) => (a.t_min ?? 99) - (b.t_min ?? 99) || a.espece.localeCompare(b.espece))) { const k = p.t_min == null ? "Non renseignée" : `${p.t_min} °C`; m.set(k, [...(m.get(k) || []), p]) } return [...m.entries()] })()
        : grouper ? TYPES.map((t) => [t, triee.filter((p) => typeP(p.type, p.genre || p.espece) === t)] as [string, Plante[]]).filter(([, l]) => l.length) : [["", triee]]

    const nouvelle = (): Plante => ({ espece: "", statut: vue === "semis" ? "semis" : "collection", exemplaires: 1, a_echanger: false, graines_a_donner: false, substrat: vue === "semis" ? 6 : null })

    // export Excel mis en page comme le classeur de l’adhérent (gabarit LINAD) : feuilles Collection, Semis (une section par semis, totaux en formules), Rusticité
    const exporter = async () => {
        setMsg("Préparation du fichier…")
        try {
            const M: any = await import(/* @vite-ignore */ URL_XLSX_STYLE)
            const X: any = M.utils ? M : M.default
            const TITRE = "Swis721 BlkCn BT", TEXTE = "Swis721 Lt BT  Cond"
            const bord = { bottom: { style: "thin", color: { rgb: "1A1A1A" } } }
            const st = (o: { titre?: boolean; al?: string; police?: string; sz?: number; gris?: boolean; fmt?: string; bas?: boolean; it?: boolean } = {}) => ({
                font: { name: o.police || (o.titre ? TITRE : TEXTE), sz: o.sz || 12, italic: !!o.it, color: { rgb: o.gris ? "666666" : "1A1A1A" } },
                alignment: { horizontal: o.al || "center", vertical: "center", wrapText: false },
                ...(o.bas ? { border: bord } : {}),
            })
            const vide = (v: any) => v == null || v === ""
            const val = (v: any) => (vide(v) ? "/" : v)
            const nb = (v: any) => (vide(v) ? null : Number(v))
            // ronds chiffrés ❶ à ❻ et gouttes de la police Wingdings, comme dans le classeur d’origine
            const rond = (n?: number | null) => (n && n >= 1 && n <= 6 ? String.fromCharCode(0x8b + n) : "")
            const gouttes = (a?: string | null) => (a ? "S".repeat(Math.max(1, ARROSAGES.indexOf(a) + 1)) : "")
            const EXPO_ICO: Record<string, string> = { Soleil: "☀", "Mi-ombre": "⛅", Ombre: "☁" }
            const feuille = () => ({ cells: {} as Record<string, any>, r: 0, merges: [] as any[] })
            const put = (f: any, col: string, r: number, v: any, s: any, formule?: string) => {
                // formule + valeur déjà calculée (affichée telle quelle si le logiciel ne recalcule pas à l’ouverture)
                const c: any = formule ? { t: typeof v === "number" ? "n" : "s", f: formule, v: v ?? "", s } : typeof v === "number" ? { t: "n", v, s } : { t: "s", v: v == null ? "" : String(v), s }
                if (s?.z) c.z = s.z
                f.cells[col + (r + 1)] = c
            }
            const finir = (f: any, cols: Record<string, number>, derniereCol: string) => {
                const ws: any = { ...f.cells, "!ref": `A1:${derniereCol}${Math.max(1, f.r)}` }
                const lettres = Object.keys(cols)
                ws["!cols"] = Array.from({ length: X.utils.decode_col(derniereCol) + 1 }, (_, i) => { const l = X.utils.encode_col(i); return { wch: cols[l] ?? 3 } })
                ws["!rows"] = Array.from({ length: f.r }, () => ({ hpt: 15.6 }))
                ws["!margins"] = { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 }
                void lettres
                return ws
            }
            // une ligne sur deux grisée (gris clair du classeur d’origine : blanc assombri de 5 %)
            const zebre = (f: any, r: number, derniere: string) => {
                if ((r + 1) % 2) return
                for (let i = 0; i <= X.utils.decode_col(derniere); i++) {
                    const k = X.utils.encode_col(i) + (r + 1), c = f.cells[k]
                    if (!c) f.cells[k] = { t: "s", v: "", s: { fill: { patternType: "solid", fgColor: { rgb: "F2F2F2" } } } }
                    else if (!c.s?.fill) c.s = { ...c.s, fill: { patternType: "solid", fgColor: { rgb: "F2F2F2" } } }
                }
            }
            // échelle de couleurs de la rusticité, comme la mise en forme conditionnelle du classeur : bleu (le plus rustique), blanc (médiane), rouge (le plus frileux)
            const echelle = (vals: number[]) => {
                const t = [...vals].sort((a, b) => a - b); if (!t.length) return () => null
                const mini = t[0], maxi = t[t.length - 1], med = t.length % 2 ? t[(t.length - 1) / 2] : (t[t.length / 2 - 1] + t[t.length / 2]) / 2
                const B = [0x5a, 0x8a, 0xc6], W = [0xfc, 0xfc, 0xff], Rg = [0xf8, 0x69, 0x6b]
                const mix = (a: number[], b: number[], k: number) => a.map((x, i) => Math.round(x + (b[i] - x) * Math.max(0, Math.min(1, k)))).map((x) => x.toString(16).padStart(2, "0")).join("").toUpperCase()
                return (v: number) => (v <= med ? mix(B, W, med === mini ? 1 : (v - mini) / (med - mini)) : mix(W, Rg, maxi === med ? 0 : (v - med) / (maxi - med)))
            }
            const couleurT = (f: any, k: string, v: number | null, coul: (v: number) => string | null) => { if (v == null) return; const c = coul(v); if (c && f.cells[k]) f.cells[k].s = { ...f.cells[k].s, fill: { patternType: "solid", fgColor: { rgb: c } } } }
            const enCol = plantes.filter((p) => p.statut !== "semis" || semisVivant(p))
            const coulT = echelle(enCol.map((p) => p.t_min).filter((v): v is number => v != null).map(Number))
            const parNom = (l: Plante[]) => [...l].sort((a, b) => a.espece.localeCompare(b.espece))

            // ---- Collection : une section par type ----
            const fc = feuille()
            fc.r = 1
            const groupesCol = TYPES.map((t) => [t, parNom(enCol.filter((p) => typeP(p.type, p.genre || p.espece) === t))] as [string, Plante[]]).filter(([, l]) => l.length)
            groupesCol.forEach(([type, l], gi) => {
                const r = fc.r, H = st({ titre: true, bas: true })
                put(fc, "A", r, `${gi + 1}.  ${type.toUpperCase()}`, { ...H, alignment: { horizontal: "left", vertical: "center" } })
                ;[["D", "EXPOSITION"], ["E", "ORIGINE"], ["F", "SUBSTRAT"], ["G", "T(°C)"], ["H", "ARROSAGE"], ["I", "SEMIS"], ["J", "ACQUIS"], ["K", "N° COLLECT"], ["L", "REMPOTAGE"], ["M", "ACHAT"], ["N", "N°"], ["P", "NOTE"]].forEach(([c, t]) => put(fc, c, r, t, { ...H, alignment: { horizontal: c === "P" ? "left" : "center", vertical: "center" } }))
                ;["B", "C", "O"].forEach((c) => put(fc, c, r, "", H))
                fc.r = r + 2
                for (const p of l) {
                    const R = fc.r
                    put(fc, "A", R, p.espece, st({ al: "right", it: true }))
                    put(fc, "D", R, p.exposition ? EXPO_ICO[normExpo(p.exposition) || "Soleil"] : "/", st({ police: "Segoe UI Symbol" }))
                    put(fc, "E", R, val(paysDe(p.origine) || p.origine), st())
                    put(fc, "F", R, rond(p.substrat) || "/", rond(p.substrat) ? st({ police: "Wingdings" }) : st())
                    put(fc, "G", R, nb(p.t_min) ?? "/", st())
                    put(fc, "H", R, gouttes(p.arrosage) || "/", gouttes(p.arrosage) ? st({ police: "Wingdings" }) : st())
                    put(fc, "I", R, val(p.statut === "semis" ? p.semis : null), st())
                    put(fc, "J", R, p.statut === "semis" ? "/" : /^\d{4}$/.test(p.acquis || "") ? Number(p.acquis) : val(p.acquis), st())
                    put(fc, "K", R, p.n_collecte || "", st({ al: "left" }))
                    put(fc, "L", R, /^\d{4}$/.test(p.rempotage || "") ? Number(p.rempotage) : p.rempotage || "", st())
                    put(fc, "M", R, p.fournisseur || "", st())
                    put(fc, "N", R, p.code || "", st({ gris: true }))
                    put(fc, "P", R, p.notes || "", st({ al: "left", sz: 11 }))
                    zebre(fc, R, "P")
                    couleurT(fc, "G" + (R + 1), nb(p.t_min), coulT)
                    fc.r++
                }
                fc.r += 2
            })
            const wsCol = finir(fc, { A: 68, B: 2.3, C: 2.8, D: 14.8, E: 30, F: 12, G: 7, H: 12.3, I: 11.5, J: 8.8, K: 14.8, L: 12, M: 18, N: 8, O: 1.5, P: 40 }, "P")

            // ---- Semis : une section par date de semis, avec la ligne TOTAL ----
            const fs = feuille()
            fs.r = 1
            const parDate = new Map<string, Plante[]>()
            for (const p of plantes.filter((x) => x.statut === "semis")) { const k = p.semis || "?"; parDate.set(k, [...(parDate.get(k) || []), p]) }
            const sessions = [...parDate.entries()].sort((a, b) => cleDate(a[0]).localeCompare(cleDate(b[0])))
            const rang = (p: Plante) => { const m = (p.code || "").match(/-(\d+)$/); return m ? Number(m[1]) : null }
            sessions.forEach(([date, l0], si) => {
                const l = [...l0].sort((a, b) => (rang(a) ?? 999) - (rang(b) ?? 999) || a.espece.localeCompare(b.espece))
                const num = Number((l.find((p) => /^\d+-/.test(p.code || ""))?.code || "").split("-")[0]) || si + 1
                const r = fs.r, H = st({ titre: true, bas: true })
                put(fs, "A", r, `${num}.`, H)
                put(fs, "B", r, `SEMIS ${date}`, { ...H, alignment: { horizontal: "right", vertical: "center" } })
                ;[["E", "TAUX"], ["F", "VIVANTS"], ["G", "METHODE"], ["H", "REF."], ["I", "N° COLLECT"], ["J", "LOCALISATION"], ["M", "PRODUCTEUR"], ["N", "N°"], ["O", "GRAINES"], ["P", "LEVÉES"], ["Q", "%"]].forEach(([c, t]) => put(fs, c, r, t, { ...H, alignment: { horizontal: c === "J" ? "left" : "center", vertical: "center" } }))
                ;["C", "D", "K", "L"].forEach((c) => put(fs, c, r, "", H))
                const d1 = r + 3
                fs.r = r + 2
                for (const p of l) {
                    const R = fs.r, n = R + 1
                    put(fs, "B", R, p.espece, st({ al: "right", it: true }))
                    put(fs, "E", R, vide(p.nb_graines) ? "" : `${p.nb_leves ?? 0}/${p.nb_graines}`, st(), `IF(O${n}="","",P${n}&"/"&O${n})`)
                    put(fs, "F", R, nb(p.nb_vivants) ?? "", st())
                    put(fs, "G", R, p.methode || "", st())
                    put(fs, "H", R, p.reference || "", st({ al: "left" }))
                    put(fs, "I", R, p.n_collecte || "", st())
                    put(fs, "J", R, p.origine || "", st({ al: "left", sz: 11 }))
                    put(fs, "M", R, p.fournisseur || "", st())
                    put(fs, "N", R, rang(p) ?? (p.code || ""), st({ al: "left", gris: true }))
                    put(fs, "O", R, nb(p.nb_graines) ?? "", st())
                    put(fs, "P", R, nb(p.nb_leves) ?? "", st())
                    put(fs, "Q", R, p.nb_graines ? (p.nb_leves ?? 0) / p.nb_graines : "", { ...st(), numFmt: "0%" }, `IF(N(O${n})=0,"",P${n}/O${n})`)
                    zebre(fs, R, "Q")
                    fs.r++
                }
                const d2 = fs.r
                fs.r++
                const R = fs.r, n = R + 1
                put(fs, "B", R, "TOTAL", st({ titre: true, al: "right" }))
                const somme = (k: "nb_vivants" | "nb_graines" | "nb_leves") => l.reduce((t, p) => t + (Number(p[k]) || 0), 0)
                const G = somme("nb_graines"), L = somme("nb_leves")
                put(fs, "E", R, `${L}/${G}`, st(), `P${n}&"/"&O${n}`)
                put(fs, "F", R, somme("nb_vivants"), st(), `SUM(F${d1}:F${d2})`)
                put(fs, "O", R, G, st(), `SUM(O${d1}:O${d2})`)
                put(fs, "P", R, L, st(), `SUM(P${d1}:P${d2})`)
                put(fs, "Q", R, G ? L / G : "", { ...st(), numFmt: "0%" }, `IF(N(O${n})=0,"",P${n}/O${n})`)
                fs.r += 3
            })
            const wsSem = finir(fs, { A: 5.3, B: 70.8, C: 2.3, D: 2.8, E: 11.6, F: 9, G: 17, H: 21.8, I: 16, J: 40, K: 2, L: 2, M: 15.8, N: 5.3, O: 9, P: 8, Q: 7.4 }, "Q")

            // ---- Rusticité : de la plus rustique à la plus frileuse ----
            const fr = feuille()
            fr.r = 1
            put(fr, "A", 1, "RUSTICITÉ", { ...st({ titre: true, bas: true }), alignment: { horizontal: "left", vertical: "center" } })
            ;["B", "C"].forEach((c) => put(fr, c, 1, "", st({ titre: true, bas: true })))
            put(fr, "D", 1, "T(°C)", st({ titre: true, bas: true }))
            fr.r = 3
            for (const p of [...enCol].sort((a, b) => (a.t_min ?? 99) - (b.t_min ?? 99) || a.espece.localeCompare(b.espece))) {
                put(fr, "A", fr.r, p.espece, st({ al: "right", it: true }))
                put(fr, "D", fr.r, nb(p.t_min) ?? "/", st())
                zebre(fr, fr.r, "D")
                couleurT(fr, "D" + (fr.r + 1), nb(p.t_min), coulT)
                fr.r++
            }
            const wsRus = finir(fr, { A: 70, B: 2.3, C: 2.8, D: 7 }, "D")

            const wb = X.utils.book_new()
            X.utils.book_append_sheet(wb, wsCol, "Collection")
            X.utils.book_append_sheet(wb, wsSem, "Semis")
            X.utils.book_append_sheet(wb, wsRus, "Rusticité")
            // mise en page d’impression comme le classeur d’origine : paysage, ajusté à la largeur d’une page (non géré par la bibliothèque : ajouté dans le fichier)
            const brut = X.write(wb, { type: "array", bookType: "xlsx", compression: true })
            let sortie: any = brut
            try {
                const C = X.CFB, zip = C.read(new Uint8Array(brut), { type: "array" })
                const dec = new TextDecoder(), enc = new TextEncoder()
                for (const e of zip.FileIndex as any[]) {
                    if (!/sheet\d+\.xml$/.test(e.name) || !e.content) continue
                    let x = dec.decode(e.content)
                    if (!/<sheetPr/.test(x)) x = x.replace(/<dimension /, '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ')
                    if (!/<pageSetup/.test(x)) x = x.replace(/(<pageMargins[^>]*\/>)/, '$1<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>')
                    e.content = enc.encode(x)
                }
                sortie = C.write(zip, { type: "array", fileType: "zip", compression: true })
            } catch { sortie = brut }
            const url = URL.createObjectURL(new Blob([sortie], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }))
            const lien = document.createElement("a"); lien.href = url; lien.download = `Collection ACS ${new Date().toISOString().slice(0, 10)}.xlsx`
            document.body.appendChild(lien); lien.click(); lien.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000)
            setMsg("")
        } catch (e: any) { setMsg("Export impossible : " + (e?.message || e)) }
    }

    const modele = async () => {
        const X: any = await import(/* @vite-ignore */ URL_XLSX)
        const wb = X.utils.book_new()
        const lignes = [
            { "N°": "0-01", Espèce: "Ariocarpus retusus", Type: "Cactus", Liste: "Collection", Origine: "Mexique : San Luis Potosi", "N° collecte": "SB 127", Exposition: "☀️", Substrat: 3, "T(°C)": -4, Arrosage: "Faible", Semis: "", Méthode: "", Graines: "", Levées: "", Vivants: "", "Réf.": "", Acquis: 2023, Rempotage: 2024, Achat: "Pépinière X", Exemplaires: 1, "À échanger": "", "Graines à donner": "oui", Notes: "" },
            { "N°": "1", Espèce: "Lithops lesliei var. albinica", Type: "Aizoacées", Liste: "Semis", Origine: "Afrique du Sud", "N° collecte": "C 141", Exposition: "⛅", Substrat: 6, "T(°C)": 5, Arrosage: "Modéré", Semis: "14/04/2025", Méthode: "Sachet", Graines: 20, Levées: 13, Vivants: 9, "Réf.": "[PR/20]", Acquis: "", Rempotage: "", Achat: "Producteur Y", Exemplaires: 1, "À échanger": "", "Graines à donner": "", Notes: "Semis en sachet de congélation" },
        ]
        const ws = X.utils.json_to_sheet(lignes)
        ws["!cols"] = Object.keys(lignes[0]).map((k) => ({ wch: k === "Espèce" ? 38 : k === "Origine" || k === "Notes" ? 28 : 12 }))
        X.utils.book_append_sheet(wb, ws, "Ma collection")
        const aideL = [
            ["Comment remplir ce fichier"],
            [""],
            ["Une ligne par plante (ou par lot de semis). Gardez la première ligne de titres telle quelle ; remplacez les deux exemples par vos plantes."],
            ["Seule la colonne Espèce est obligatoire. Les colonnes inutiles peuvent rester vides ou être supprimées."],
            [""],
            ["Colonne", "Ce qu’il faut écrire"],
            ["Espèce", "Nom latin : genre, espèce, puis var., subsp., fma. ou ‘Cultivar’ si besoin."],
            ["Type", "Cactus, Aizoacées, Caudex, Bulbes, Crassulacées, Aloès et apparentés, Agaves et yuccas, Euphorbes, Stapéliées, Pourpiers et alliés, Broméliacées, Astéracées ou Autre. Vide : déduit du genre."],
            ["Liste", "Collection (plantes installées) ou Semis (lots de graines en cours)."],
            ["N°", "Votre numéro d’étiquette ou d’inventaire."],
            ["Exposition", "☀️ ou Soleil · ⛅ ou Mi-ombre · ☁️ ou Ombre."],
            ["Substrat", "Numéro du mélange de l’article « Des substrats à composer » : 1 à 6."],
            ["", "1 Classique cactée · 2 Cactée gourmande · 3 Cactée délicate et sud-africaine · 4 Classique succulente · 5 Cactée épiphyte · 6 Semis"],
            ["T(°C)", "Température minimale supportée (rusticité), par exemple -4."],
            ["Arrosage", "Faible, Modéré ou Régulier (les gouttes 💧 ou 1, 2, 3 sont aussi comprises)."],
            ["Semis, Acquis, Rempotage", "Une année (2024) ou une date (14/04/2024)."],
            ["Graines, Levées, Vivants", "Pour les semis : nombre de graines semées, de levées, de plants encore vivants."],
            ["Réf., N° collecte, Achat", "Référence du lot, numéro de terrain (SB 127…), vendeur ou donateur."],
            ["Exemplaires", "Nombre de plantes identiques (1 par défaut)."],
            ["À échanger, Graines à donner", "Écrivez oui ou x pour proposer la plante au troc."],
            [""],
            ["Ensuite : espace membre › Collection › Importer Excel. Un aperçu s’affiche avant l’enregistrement ; les lignes déjà présentes sont ignorées."],
        ]
        const wa = X.utils.aoa_to_sheet(aideL)
        wa["!cols"] = [{ wch: 28 }, { wch: 110 }]
        X.utils.book_append_sheet(wb, wa, "Mode d’emploi")
        X.writeFile(wb, "Modele collection ACS.xlsx")
    }

    const importer = async (f: File) => {
        setMsg("Lecture du fichier…")
        try {
            const X: any = await import(/* @vite-ignore */ URL_XLSX)
            const wb = X.read(await f.arrayBuffer(), { cellDates: false })
            const r = lireClasseur(X, wb, plantes, genres, email, auteur)
            setImp(r); setMsg(r.lignes.length || r.maj.length ? "" : "Aucune ligne reconnue : vérifiez qu’une colonne s’appelle « Espèce » (ou « Nom »).")
        } catch (e: any) { setMsg("Import impossible : " + (e?.message || e)) }
    }
    const validerImport = async () => {
        if (!imp) return
        setMsg("Enregistrement…")
        for (let i = 0; i < imp.lignes.length; i += 200) {
            const { error } = await client.from("plantes").insert(imp.lignes.slice(i, i + 200))
            if (error) { setMsg("Erreur à l’enregistrement : " + error.message); charger(); return }
        }
        for (const m of imp.maj) await client.from("plantes").update({ t_min: m.t_min }).eq("id", m.id)
        setMsg(`${imp.lignes.length} plante${imp.lignes.length > 1 ? "s" : ""} ajoutée${imp.lignes.length > 1 ? "s" : ""}${imp.maj.length ? `, ${imp.maj.length} rusticité${imp.maj.length > 1 ? "s" : ""} mise${imp.maj.length > 1 ? "s" : ""} à jour` : ""}.`)
        setImp(null); charger()
    }

    const menuExport = <Menu id="exporter" titre="Exporter" droite plein={etroit} ouvert={menu} setOuvert={setMenu} items={[
                    { t: "Étiquettes à piquer…", d: "Planche A4 LINAD : collection, semis ou liste affichée", f: () => { if (!outils) setVue("collection"); setEtq(true); setPdf(false); setCmd(false) } },
                    { t: "Listes en PDF…", d: "Collection, semis, rusticité : à imprimer ou partager", f: () => { setPdf(true); setEtq(false); setCmd(false) } },
                    { t: "Tableau Excel", d: "Toutes vos plantes, une feuille par liste", f: exporter },
                ]} />
    return (
        <div ref={ref} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 16, color: `var(--ct-C-txt, ${C.txt})`, ...font }}>
            <div style={box}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
                    <h2 style={{ fontFamily: serif, fontSize: 26, lineHeight: 1.2, margin: 0, fontWeight: 600 }}>Collection</h2>
                    {plantes.length > 0 && <span style={{ fontSize: 13, color: `var(--ct-C-mute, ${C.mute})` }}>{[(() => { const n = plantes.filter(enCollection).length; return `${n} fiche${n > 1 ? "s" : ""} en collection` })(), nSemis ? `${nSemis} lot${nSemis > 1 ? "s" : ""} de semis` : "", nEch ? `${nEch} au troc` : ""].filter(Boolean).join(" · ")}</span>}
                </div>
                <p style={{ margin: "6px 0 0", color: `var(--ct-C-mute, ${C.mute})`, fontSize: 14 }}>Visible de vous seul. {etroit ? "Touchez" : "Cliquez sur"} une plante pour ouvrir sa fiche. « À échanger » et « Graines à donner » la proposent aux autres adhérents dans l’onglet Troc.</p>
                {/* volets : même présentation en onglets-pastilles que le reste de l'espace membre */}
                <div role="tablist" style={etroit ? { display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 6, marginTop: 16 } : { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6, marginTop: 16 }}>
                    <>
                        {onglets.map(([k, t]) => <button key={k} role="tab" aria-selected={vue === k} onClick={() => { setVue(k); setEdit(null); setImp(null); setPdf(false); setTri({ k: k === "rusticite" ? "t_min" : k === "semis" ? "semis" : "espece", sens: 1 }) }} style={{ background: vue === k ? `var(--cb-C-accent, ${C.accent})` : "transparent", color: vue === k ? `var(--ct-C-accentDark, ${C.accentDark})` : `var(--ct-C-txt, ${C.txt})`, border: `1px solid ${vue === k ? `var(--cl-C-accent, ${C.accent})` : `var(--cl-C-line, ${C.line})`}`, borderRadius: 0, padding: etroit ? "10px 6px" : "8px 14px", font: "inherit", fontSize: 14, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap", ...(etroit ? { width: "100%", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" } : {}) }}>{t}</button>)}
                    </>
                    {plantes.length > 0 && <div role="presentation" style={etroit ? { gridColumn: `span ${3 - (onglets.length % 3)}` } : { marginLeft: "auto" }}>{menuExport}</div>}
                </div>
                {outils && plantes.length > 0 && <>
                    {(plantes.length >= 8 || q || type) && <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14, alignItems: "center" }}>
                        <div style={{ position: "relative", flex: "1 1 240px", minWidth: 0 }}>
                            <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") setQ("") }} placeholder="Rechercher : espèce, n°, collecte, origine…" style={{ ...champ, paddingRight: 36 }} aria-label="Rechercher" />
                            {q && <button onClick={() => setQ("")} aria-label="Effacer la recherche" style={{ position: "absolute", right: 4, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", color: `var(--ct-C-mute, ${C.mute})`, fontSize: 20, cursor: "pointer", padding: "2px 8px" }}>×</button>}
                        </div>
                        {(new Set(plantes.map((p) => typeP(p.type, p.genre || p.espece))).size > 1 || type) && <select value={type} onChange={(e) => setType(e.target.value)} style={{ ...champ, flex: etroit ? "1 1 100%" : "0 1 190px", width: "auto" }} aria-label="Type"><option value="">Tous les types</option>{TYPES.map((t) => <option key={t}>{t}</option>)}</select>}
                    </div>}
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10, alignItems: "center" }}>
                        {puces.length > 1 && puces.map(([k, t]) => <button key={k} title={k === "incomplete" ? (vue === "semis" ? "Semis levés dont le nombre de plants vivants n’est pas renseigné" : "Température, substrat, exposition ou origine manquants") : undefined} style={{ ...petit(drapeau === k), padding: etroit ? "9px 6px" : "6px 11px", ...(etroit ? { flex: "1 1 auto", whiteSpace: "nowrap" } : {}) }} aria-pressed={drapeau === k} onClick={() => setDrapeau(k)}>{t}</button>)}
                        {deVue.length > 1 && <span style={{ display: "flex", alignItems: "center", gap: 6, flex: etroit ? "1 1 100%" : "0 0 auto", marginLeft: etroit ? 0 : "auto" }}>
                            <label htmlFor="acs-tri" style={{ fontSize: 13, color: `var(--ct-C-mute, ${C.mute})`, whiteSpace: "nowrap" }}>Trier par</label>
                            <select id="acs-tri" value={tri.k} onChange={(e) => setTri({ k: e.target.value, sens: tri.sens })} style={{ ...champ, width: "auto", flex: etroit ? "1 1 auto" : "0 0 auto", padding: "6px 10px", fontSize: 14 }}>
                                {COLS[vue as "collection"].map((c) => <option key={c.k} value={c.k}>{TRI_NOM[c.k] || c.t}</option>)}
                            </select>
                            <button style={{ ...petit(), padding: "6px 10px" }} onClick={() => setTri({ k: tri.k, sens: tri.sens > 0 ? -1 : 1 })} title={tri.sens > 0 ? "Ordre croissant (cliquer pour inverser)" : "Ordre décroissant (cliquer pour inverser)"} aria-label="Inverser l’ordre">{tri.sens > 0 ? "↑ A→Z" : "↓ Z→A"}</button>
                        </span>}
                        <span style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
                            {vue === "collection" && nVivants > 0 && <label title="Semis de plus d’un an dont au moins un plant vit encore" style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 13, color: `var(--ct-C-mute, ${C.mute})`, cursor: "pointer" }}><input type="checkbox" checked={avecSemis} onChange={(e) => setAvecSemis(e.target.checked)} style={coche} />Avec les semis de plus d’un an ({nVivants})</label>}
                            {vue !== "rusticite" && nTypes > 1 && <label style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 13, color: `var(--ct-C-mute, ${C.mute})`, cursor: "pointer" }}><input type="checkbox" checked={grouper} onChange={(e) => setGrouper(e.target.checked)} style={coche} />Classer par type</label>}
                        </span>
                    </div>
                </>}
                {plantes.length > 0 && vue !== "echanges" && <div style={etroit ? { display: "grid", gridTemplateColumns: outils ? "minmax(0, 1.6fr) minmax(0, 1fr)" : "minmax(0, 1fr)", gap: 8, marginTop: 14, paddingTop: 14, borderTop: `1px solid ${C.line}` } : { display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14, paddingTop: 14, borderTop: `1px solid ${C.line}`, alignItems: "center" }}>
                    {outils && <button style={{ ...bouton(), ...(etroit ? { width: "100%", padding: "10px 8px", whiteSpace: "nowrap" } : {}) }} onClick={() => setEdit(nouvelle())}>{vue === "semis" ? "+ Nouveau semis" : "+ Ajouter une plante"}</button>}
                    {vue !== "echanges" && <Menu id="importer" titre="Importer" plein={etroit} ouvert={menu} setOuvert={setMenu} items={[
                        { t: "Fichier Excel…", d: "Votre tableau de collection ou de semis", fichier: (f: File) => importer(f) },
                        { t: "Commande de graines…", d: "Facture ADBLPS, SuccSeed, Köhres, Cono, Uhlig", f: () => { setCmd(true); setEtq(false); setPdf(false) } },
                        { t: "Mode d’emploi et modèle", d: "Fichier Excel à remplir", f: () => setAide(true) },
                    ]} />}
                    {outils && !etroit && liste.length >= 15 && <Menu id="colonnes" titre="Colonnes" discret ouvert={menu} setOuvert={setMenu} cases={COLS[vue as "collection"].filter((c) => c.k !== "espece").map((c) => ({ t: c.t, actif: !(cachees[vue] || []).includes(c.k), f: () => cacher(vue, c.k) }))} />}
                </div>}
                {aide && <AideImport onModele={() => modele().catch((e: any) => setMsg("Téléchargement impossible : " + (e?.message || e)))} onFermer={() => setAide(false)} />}
                {msg && <p style={{ margin: "12px 0 0", fontSize: 14, color: /impossible|Erreur|Aucune/.test(msg) ? `var(--ct-C-danger, ${C.danger})` : `var(--ct-C-accent, ${C.accent})` }}>{msg}</p>}
            </div>

            {pdf && <PanneauPDF plantes={plantes} vue={vue} garde={garde} filtreTxt={filtreTxt} grouper={grouper} auteur={auteur} onFermer={() => setPdf(false)} />}
            {cmd && <PanneauCommande plantes={plantes} genres={genres} client={client} email={email} auteur={auteur} onFermer={(ok) => { setCmd(false); if (ok) { charger(); setVue("semis"); setMsg(ok) } }} />}
            {etq && outils && <PanneauEtiquettes etroit={etroit} liste={triee} plantes={plantes} vue={vue} auteur={auteur} genres={genres} client={client} onMaj={charger} onFermer={() => setEtq(false)} />}
            {imp && <ApercuImport imp={imp} onAnnuler={() => setImp(null)} onValider={validerImport} />}
            {edit && <Fiche p={edit} genres={genres} client={client} email={email} auteur={auteur} onFermer={(maj) => { setEdit(null); if (maj) charger() }} />}

            {vue === "echanges" ? <Bourse client={client} email={email} etroit={etroit} /> : vue === "synthese" ? <Synthese plantes={plantes} genres={genres} etroit={etroit} /> : (
                <div style={{ ...box, padding: etroit ? 0 : box.padding, background: etroit ? "transparent" : `var(--cb-C-panel, ${C.panel})`, border: etroit ? "none" : box.border }}>
                    {!plantes.length ? (
                        <div style={{ padding: etroit ? 16 : 0, background: etroit ? `var(--cb-C-panel, ${C.panel})` : undefined, border: etroit ? `1px solid var(--cl-C-line, ${C.line})` : "none" }}>
                            <h3 style={{ fontFamily: serif, fontSize: 20, fontWeight: 600, margin: 0 }}>Commencez votre collection</h3>
                            <p style={{ margin: "6px 0 14px", color: `var(--ct-C-mute, ${C.mute})`, fontSize: 14 }}>Ajoutez vos plantes une par une (le nom se choisit dans une liste, la culture se pré-remplit d’après le genre), ou importez d’un coup le tableau que vous tenez déjà.</p>
                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                                <button style={bouton()} onClick={() => setEdit(nouvelle())}>+ Ajouter une plante</button>
                                <label style={{ ...bouton(false), display: "inline-flex", alignItems: "center" }}>Importer mon tableau Excel<input type="file" accept=".xlsx,.xls,.ods,.csv" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (f) importer(f); e.target.value = "" }} /></label>
                                <button style={{ ...bouton(false), border: "none", textDecoration: "underline", textUnderlineOffset: 3 }} onClick={() => setAide(true)}>Mode d’emploi et modèle à remplir</button>
                            </div>
                        </div>
                    ) : drapeau === "incomplete" && liste.length ? <Completer l={triee} vue={vue} genres={genres} etroit={etroit} enregistrer={async (p, k, v) => {
                        setPlantes((l) => l && l.map((x) => (x.id === p.id ? { ...x, [k]: v } : x)))
                        const { error } = await client.from("plantes").update({ [k]: v }).eq("id", p.id)
                        if (error) { setMsg("Modification impossible : " + error.message); charger() }
                    }} onOuvrir={setEdit} />
                    : liste.length === 0 ? <p style={{ margin: 0, color: `var(--ct-C-mute, ${C.mute})`, padding: etroit ? 16 : 0, background: etroit ? `var(--cb-C-panel, ${C.panel})` : undefined }}>Aucune plante ne correspond.{drapeau || q || type ? <> <button style={{ ...petit(), marginLeft: 8 }} onClick={() => { setDrapeau(""); setQ(""); setType("") }}>Effacer les filtres</button></> : null}</p>
                        : groupes.map(([g, l]) => {
                            let reste = limite
                            const vis = l.slice(0, Math.max(0, reste))
                            return (
                                <div key={g || "tout"} style={{ marginBottom: g ? 18 : 0 }}>
                                    {g && <button onClick={() => setReplies((r) => { const n = new Set(r); n.has(g) ? n.delete(g) : n.add(g); return n })} aria-expanded={!replies.has(g)} style={{ display: "flex", alignItems: "baseline", gap: 10, margin: "4px 0 8px", padding: etroit ? "0 2px" : 0, background: "none", border: "none", color: `var(--ct-C-txt, ${C.txt})`, cursor: "pointer", font: "inherit", width: "100%", textAlign: "left" }}><span aria-hidden style={{ display: "inline-block", width: 12, color: `var(--ct-C-mute, ${C.mute})`, fontSize: 12, transform: replies.has(g) ? "none" : "rotate(90deg)", transition: "transform .15s" }}>▶</span><span style={{ fontFamily: serif, fontSize: 20, fontWeight: 600 }}>{g}</span><span style={{ color: `var(--ct-C-mute, ${C.mute})`, fontSize: 13 }}>{l.length}</span></button>}
                                    {replies.has(g) ? null : etroit ? <Cartes l={vis} vue={vue} onOuvrir={setEdit} basculer={basculer} />
                                        : <Tableau l={vis} cols={cols} tri={tri} setTri={setTri} onOuvrir={setEdit} basculer={basculer} vue={vue} />}
                                    {!replies.has(g) && l.length > vis.length && <button style={{ ...petit(), marginTop: 10 }} onClick={() => setLimite((x) => x + 500)}>Afficher les {l.length - vis.length} suivantes</button>}
                                </div>
                            )
                        })}
                    {nEch > 0 && vue !== "rusticite" && <p style={{ margin: "14px 0 0", fontSize: 13, color: `var(--ct-C-mute, ${C.mute})`, padding: etroit ? "0 2px" : 0 }}>{nEch} plante{nEch > 1 ? "s" : ""} proposée{nEch > 1 ? "s" : ""} au troc.</p>}
                </div>
            )}

            {outils && plantes.some((p) => (p.type || genres[genreDe(p.espece)]?.[0]) === "Cactus") && (verif
                ? <PanneauVerif plantes={plantes} genres={genres} auteur={auteur} onOuvrir={setEdit} onFermer={() => setVerif(false)} />
                : <div style={{ ...box, display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", justifyContent: "space-between" }}>
                    <div style={{ flex: "1 1 280px", minWidth: 0 }}>
                        <h3 style={{ fontFamily: serif, fontSize: 20, margin: 0, fontWeight: 600 }}>Vérifier les noms de cactus</h3>
                        <p style={{ margin: "4px 0 0", fontSize: 14, color: `var(--ct-C-mute, ${C.mute})` }}>Compare vos noms à l’index des taxons et synonymes de Joël Lodé et propose les noms acceptés.</p>
                        {verifMsg && <p style={{ margin: "6px 0 0", fontSize: 14, color: `var(--ct-C-accent, ${C.accent})` }}>{verifMsg}</p>}
                    </div>
                    <button style={bouton(false)} onClick={() => { setVerif(true); setVerifMsg("") }}>Lancer la vérification</button>
                </div>)}
        </div>
    )
}

// ---------- synthèse : chiffres, graphiques et carte de la collection ----------
type Carte = { COTE_MONDE: string; GENRES: { n: string; pts: [number, number][] }[]; pt: (lon: number, lat: number) => [number, number] }
// la carte du monde et l’aire des genres viennent de la carte de la page Cultiver
if (typeof window !== "undefined") setTimeout(() => chargerDonneesCarte(), 2000)   // fiches à jour pour reconnaître les genres ajoutés
const chargerCarte = () => chargerDonneesCarte().then((d): Carte => ({ COTE_MONDE, GENRES: d.GENRES, pt }))

function Barres({ titre, sous, lignes, unite = "", max: maxImpose, fmt }: { titre: string; sous?: string; lignes: [string, number, string?][]; unite?: string; max?: number; fmt?: (v: number) => string }) {
    // la ligne « N autres » cumule le reste : elle ne fixe pas l’échelle et n’a pas de barre
    const autre = (l: string) => / autres$/.test(l)
    const max = maxImpose ?? Math.max(1, ...lignes.filter(([l]) => !autre(l)).map(([, v]) => v))
    return (
        <div style={{ ...box, padding: "clamp(14px, 3vw, 20px)" }}>
            <h4 style={{ fontFamily: serif, fontSize: 18, fontWeight: 600, margin: 0 }}>{titre}</h4>
            {sous && <p style={{ margin: "3px 0 0", fontSize: 12.5, color: `var(--ct-C-mute, ${C.mute})` }}>{sous}</p>}
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, auto) minmax(0, 1fr) auto", gap: "6px 10px", alignItems: "center", marginTop: 12 }}>
                {lignes.map(([l, v, aide]) => (
                    <React.Fragment key={l}>
                        <span title={aide || l} style={{ fontSize: 13, color: "var(--ct-rgba-246-240-230-0p86, rgba(246,240,230,0.86))", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 170 }}>{l}</span>
                        <span title={`${l} : ${fmt ? fmt(v) : v}${unite}${aide ? " · " + aide : ""}`} style={{ height: 12, display: "block" }}>{!autre(l) && <span style={{ display: "block", height: "100%", width: `${Math.min(100, Math.max(v > 0 ? 1.5 : 0, (v / max) * 100))}%`, background: `var(--cl-C-accent, ${C.accent})` }} />}</span>
                        <span style={{ fontSize: 13, fontVariantNumeric: "tabular-nums", textAlign: "right", color: `var(--ct-C-txt, ${C.txt})` }}>{fmt ? fmt(v) : v}{unite}</span>
                    </React.Fragment>
                ))}
            </div>
            {!lignes.length && <p style={{ margin: "10px 0 0", fontSize: 13, color: `var(--ct-C-mute, ${C.mute})` }}>Pas encore de données.</p>}
        </div>
    )
}

// courbes : une ou deux séries sur le même axe (zéro en bas), légende, survol avec repère vertical
type Serie = { nom: string; couleur: string; v: (number | null)[] }
const COUL2 = "var(--ct-d8a24a, #d9a86c)" // ocre, second trait (distinct du vert, lisible sur fond sombre)
// bulle de détail d’un graphique : largeur limitée, texte qui passe à la ligne, toujours dans le cadre du graphique
function BulleCourbe({ px, children }: { px: number; children: React.ReactNode }) {
    const ref = React.useRef<HTMLDivElement>(null)
    const [left, setLeft] = React.useState<number | null>(null)
    React.useLayoutEffect(() => {
        const el = ref.current, parent = el?.parentElement; if (!el || !parent) return
        const W = parent.clientWidth, w = el.offsetWidth
        setLeft(Math.max(0, Math.min(W - w, px * W - w / 2)))
    }, [px, children])
    return <div ref={ref} style={{ position: "absolute", top: 0, left: left ?? 0, visibility: left == null ? "hidden" : "visible", width: "max-content", maxWidth: "min(280px, 100%)", boxSizing: "border-box", background: `var(--cb-C-panel2, ${C.panel2})`, border: `1px solid var(--cl-C-line, ${C.line})`, padding: "6px 10px", fontSize: 12.5, lineHeight: 1.45, color: `var(--ct-C-txt, ${C.txt})`, pointerEvents: "none", whiteSpace: "normal", overflowWrap: "anywhere", zIndex: 2 }}>{children}</div>
}
function Courbe({ titre, sous, etiquettes, series, aides, unite = "", max: maxImpose }: { titre: string; sous?: string; etiquettes: string[]; series: Serie[]; aides?: string[]; unite?: string; max?: number }) {
    const [sel, setSel] = React.useState<number | null>(null)
    const W = 560, H = 240, g = 42, d = 16, h = 14, b = 30
    const tous = series.flatMap((x) => x.v.filter((v): v is number => v != null))
    const max = maxImpose ?? Math.max(1, ...tous)
    const pas = (() => { const brut = max / 4, p10 = Math.pow(10, Math.floor(Math.log10(brut))); return [1, 2, 2.5, 5, 10].map((m) => m * p10).find((m) => m >= brut) || brut })()
    const haut = maxImpose ?? Math.ceil(max / pas) * pas
    const n = etiquettes.length
    const X = (i: number) => g + (n < 2 ? (W - g - d) / 2 : (i * (W - g - d)) / (n - 1))
    const Y = (v: number) => h + (H - h - b) * (1 - v / haut)
    const graduations: number[] = []; for (let v = 0; v <= haut + 1e-9; v += pas) graduations.push(v)
    const chemin = (v: (number | null)[]) => { let o = "", lev = true; v.forEach((y, i) => { if (y == null) { lev = true; return } o += `${lev ? "M" : "L"}${X(i).toFixed(1)},${Y(y).toFixed(1)}`; lev = false }); return o }
    const tousLes = Math.ceil(n / 10)
    const fmt = (v: number | null) => (v == null ? "—" : `${Math.round(v * 10) / 10}${unite}`)
    return (
        <div style={{ ...box, padding: "clamp(14px, 3vw, 20px)" }}>
            <h4 style={{ fontFamily: serif, fontSize: 18, fontWeight: 600, margin: 0 }}>{titre}</h4>
            {sous && <p style={{ margin: "3px 0 0", fontSize: 12.5, color: `var(--ct-C-mute, ${C.mute})` }}>{sous}</p>}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 16px", marginTop: 10, fontSize: 12.5, color: `var(--ct-C-txt, ${C.txt})` }}>
                {series.map((x) => <span key={x.nom} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><span style={{ width: 14, height: 2, background: x.couleur, display: "inline-block" }} />{x.nom}</span>)}
            </div>
            <div style={{ marginTop: 6, fontSize: 12.5, color: `var(--ct-C-mute, ${C.mute})` }}>Survolez ou touchez un point pour le détail.</div>
            <div style={{ position: "relative" }}>
            {n > 0 && <svg viewBox={`0 0 ${W} ${H}`} style={{ display: "block", width: "100%", height: "auto", marginTop: 4, touchAction: "manipulation" }} onMouseLeave={() => setSel(null)} role="img" aria-label={`${titre} : ${series.map((x) => x.nom + " " + etiquettes.map((e, i) => `${e} ${fmt(x.v[i])}`).join(", ")).join(" ; ")}`}>
                {graduations.map((v) => <g key={v}><line x1={g} x2={W - d} y1={Y(v)} y2={Y(v)} style={{ stroke: "var(--cl-rgba-246-240-230-0p08, rgba(246,240,230,0.08))" }} /><text x={g - 6} y={Y(v) + 4} textAnchor="end" fontSize="11" style={{ fill: `var(--ct-C-mute, ${CH.mute})`, fontVariantNumeric: "tabular-nums" }}>{Math.round(v * 10) / 10}{unite.trim() === "%" ? " %" : ""}</text></g>)}
                <line x1={g} x2={W - d} y1={Y(0)} y2={Y(0)} style={{ stroke: "var(--cl-rgba-246-240-230-0p3, rgba(246,240,230,0.3))" }} />
                {etiquettes.map((l, i) => (i % tousLes === 0 || i === n - 1) && <text key={l + i} x={X(i)} y={H - b + 18} textAnchor="middle" fontSize="11" style={{ fill: `var(--ct-C-mute, ${CH.mute})` }}>{l}</text>)}
                {sel != null && <line x1={X(sel)} x2={X(sel)} y1={h} y2={Y(0)} strokeDasharray="3 3" style={{ stroke: "var(--cl-rgba-246-240-230-0p25, rgba(246,240,230,0.25))" }} />}
                {series.map((x) => <path key={x.nom} d={chemin(x.v)} fill="none" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" style={{ stroke: x.couleur }} />)}
                {series.map((x) => x.v.map((v, i) => v != null && <circle key={x.nom + i} cx={X(i)} cy={Y(v)} r={sel === i ? 5 : 3.2} strokeWidth={2} style={{ fill: x.couleur, stroke: `var(--cb-C-panel, ${CH.panel})` }} />))}
                {etiquettes.map((l, i) => <rect key={"z" + i} x={X(i) - (W - g - d) / Math.max(1, n - 1) / 2} y={0} width={(W - g - d) / Math.max(1, n - 1)} height={H} fill="transparent" onMouseEnter={() => setSel(i)} onClick={() => setSel(i)} />)}
            </svg>}
            {sel != null && <BulleCourbe px={X(sel) / W}>
                <strong style={{ fontWeight: 600 }}>{etiquettes[sel]}</strong>
                {series.map((x) => <div key={x.nom} style={{ display: "flex", alignItems: "center", gap: 6 }}><span style={{ width: 10, height: 2, background: x.couleur, display: "inline-block", flex: "none" }} /><span style={{ color: `var(--ct-C-mute, ${C.mute})` }}>{x.nom}</span> {fmt(x.v[sel])}</div>)}
                {aides?.[sel] ? <div style={{ color: `var(--ct-C-mute, ${C.mute})` }}>{aides[sel]}</div> : null}
            </BulleCourbe>}
            </div>
        </div>
    )
}

function Synthese({ plantes, genres, etroit }: { plantes: Plante[]; genres: Genres; etroit: boolean }) {
    const [carte, setCarte] = React.useState<Carte | null | undefined>(undefined)
    React.useEffect(() => { chargerCarte().then(setCarte) }, [])
    const d = React.useMemo(() => {
        const coll = plantes.filter(enCollection), semis = plantes.filter((p) => p.statut === "semis")
        const compte = (l: string[]) => { const m = new Map<string, number>(); for (const k of l) if (k) m.set(k, (m.get(k) || 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])) }
        const taxon = (e: string) => e.replace(/\([^)]*\)/g, "").replace(/['‘][^'’]*['’]?/g, "").replace(/\s+/g, " ").trim().toLowerCase()
        const genresL = compte(coll.map((p) => genreDe(p.espece)))
        const pays = compte(coll.map((p) => paysPlante(p, genres) || ""))
        const types = compte(coll.map((p) => typeP(p.type, p.genre || p.espece)))
        const bornes: [string, (t: number) => boolean][] = [["−10 °C et moins", (t) => t <= -10], ["−9 à −5 °C", (t) => t > -10 && t <= -5], ["−4 à −1 °C", (t) => t > -5 && t < 0], ["0 à 4 °C", (t) => t >= 0 && t < 5], ["5 °C et plus", (t) => t >= 5]]
        const rust: [string, number][] = bornes.map(([l, f]) => [l, coll.filter((p) => p.t_min != null && f(Number(p.t_min))).length])
        const sansT = coll.filter((p) => p.t_min == null).length
        const inst = plantes.filter((p) => p.statut === "collection")
        const expo = EXPOS.map((e) => [e, inst.filter((p) => p.exposition === e).length] as [string, number])
        const sub = [1, 2, 3, 4, 5].map((n) => [SUB_COURT[n], inst.filter((p) => p.substrat === n).length] as [string, number])
        const an = (p: Plante) => (cleDate(p.semis).match(/^\d{4}/) || [""])[0]
        const lev = (l: Plante[]) => { const g = l.reduce((a, p) => a + (p.nb_graines || 0), 0), v = l.filter((p) => p.nb_graines).reduce((a, p) => a + (p.nb_leves || 0), 0); return { g, v, t: g ? Math.round((v / g) * 100) : 0 } }
        const annees = [...new Set(semis.map(an).filter(Boolean))].sort()
        const parAn = annees.map((a) => { const l = semis.filter((p) => an(p) === a); const x = lev(l); return [a, x.t, `${l.length} lots · ${x.v} levées sur ${x.g} graines`] as [string, number, string] })
        const prods = compte(semis.map((p) => p.fournisseur || "")).filter(([, n]) => n >= 3).map(([f]) => { const l = semis.filter((p) => p.fournisseur === f); const x = lev(l); return [f, x.t, `${l.length} lots · ${x.v}/${x.g}`, x.g] as [string, number, string, number] }).filter((x) => x[3] >= 20).sort((a, b) => b[1] - a[1]).map(([f, t, a]) => [f, t, a] as [string, number, string])
        const tot = lev(semis)
        // entrée dans la collection : année d’acquisition, sinon de semis
        const entree = (p: Plante) => (cleDate(p.acquis).match(/^\d{4}/) || cleDate(p.semis).match(/^\d{4}/) || [""])[0]
        const ans = [...new Set(coll.map(entree).filter(Boolean))].sort()
        let cumul = coll.filter((p) => !entree(p)).length
        const evol: [string, number, string][] = []
        if (ans.length) for (let a = Number(ans[0]); a <= Number(ans[ans.length - 1]); a++) { const n = coll.filter((p) => entree(p) === String(a)).length; cumul += n; evol.push([String(a), cumul, `+${n} cette année`]) }
        // évolution sur un même axe : plantes en collection et lots semés, cumulés par année
        const anSemis = semis.map(an).filter(Boolean)
        const a0 = Math.min(...[...ans, ...anSemis].map(Number)), a1 = Math.max(new Date().getFullYear(), ...[...ans, ...anSemis].map(Number))
        const evo = { ans: [] as string[], coll: [] as number[], semis: [] as number[], aides: [] as string[] }
        if (isFinite(a0)) { let c = coll.filter((p) => !entree(p)).length, sm = 0; for (let a = a0; a <= a1; a++) { const nc = coll.filter((p) => entree(p) === String(a)).length, ns = anSemis.filter((x) => x === String(a)).length; c += nc; sm += ns; evo.ans.push(String(a)); evo.coll.push(c); evo.semis.push(sm); evo.aides.push(`+${nc} plantes, +${ns} lots cette année`) } }
        // réussite par semis (dates dans l’ordre = n° du semis) : levée = levées / graines ; survie = vivants / levées, lots comptés seulement
        const dates = [...new Set(semis.map((p) => p.semis || "").filter(Boolean))].sort((a, b) => cleDate(a).localeCompare(cleDate(b)))
        const reussite = { n: [] as string[], levee: [] as (number | null)[], survie: [] as (number | null)[], aides: [] as string[] }
        dates.forEach((dt, i) => {
            const l = semis.filter((p) => p.semis === dt), x = lev(l)
            const comptes = l.filter((p) => p.nb_vivants != null && (p.nb_leves ?? 0) > 0)
            const lv = comptes.reduce((a, p) => a + (p.nb_leves || 0), 0), vv = comptes.reduce((a, p) => a + (p.nb_vivants || 0), 0)
            reussite.n.push(`n°${i + 1}`); reussite.levee.push(x.g ? x.t : null); reussite.survie.push(lv ? Math.min(100, Math.round((vv / lv) * 100)) : null)
            reussite.aides.push(`semé le ${dt} · ${l.length} lots · ${x.v} levées sur ${x.g} graines${lv ? ` · ${vv} vivants` : " · vivants pas encore comptés"}`)
        })
        const genresLev = compte(semis.map((p) => genreDe(p.espece))).filter(([, n]) => n >= 3).map(([gn]) => { const l = semis.filter((p) => genreDe(p.espece) === gn); const x = lev(l); return [gn, x.t, `${l.length} lots · ${x.v} levées sur ${x.g} graines`, x.g] as [string, number, string, number] }).filter((x) => x[3] >= 20).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([gn, t, a]) => [gn, t, a] as [string, number, string])
        return {
            nbPlantes: coll.reduce((a, p) => a + (p.statut === "semis" ? vivantsSemis(p) : p.exemplaires ?? 1), 0),
            nbPlantesSemis: coll.filter((p) => p.statut === "semis").reduce((a, p) => a + vivantsSemis(p), 0),
            coll, semis, evol, evo, reussite, genresLev, nVivants: coll.filter((p) => p.statut === "semis").length, especes: new Set(coll.map((p) => taxon(p.espece))).size, genresL, pays, types, rust, sansT, expo, sub, parAn, prods, tot,
            bourse: plantes.filter((p) => p.a_echanger || p.graines_a_donner).length,
        }
    }, [plantes, genres])
    const tuile = (v: React.ReactNode, l: string, s?: string) => (
        <div style={{ ...box, padding: "14px 16px" }}>
            <div style={{ fontFamily: serif, fontSize: 30, fontWeight: 600, lineHeight: 1.1, fontVariantNumeric: "tabular-nums" }}>{v}</div>
            <div style={{ fontSize: 13, color: `var(--ct-C-txt, ${C.txt})`, marginTop: 4 }}>{l}</div>
            {s && <div style={{ fontSize: 12, color: `var(--ct-C-mute, ${C.mute})`, marginTop: 2 }}>{s}</div>}
        </div>
    )
    if (!plantes.length) return <div style={box}><p style={{ margin: 0, color: `var(--ct-C-mute, ${C.mute})` }}>La synthèse apparaîtra dès que votre collection contiendra des plantes.</p></div>
    const top = 12
    const autres = (l: [string, number][]) => (l.length > top ? [...l.slice(0, top), [`${l.length - top} autres`, l.slice(top).reduce((a, [, n]) => a + n, 0)] as [string, number]] : l)
    // carte : aire de répartition naturelle des genres présents, pastille proportionnelle au nombre de plantes
    const parGenre = new Map(d.genresL)
    const points: { x: number; y: number; n: number; g: string }[] = []
    if (carte) for (const g of carte.GENRES) { const n = parGenre.get(g.n); if (!n) continue; for (const [lon, lat] of g.pts) { const [x, y] = carte.pt(lon, lat); points.push({ x, y, n, g: g.n }) } }
    const surCarte = new Set(points.map((p) => p.g)).size
    const grille2: React.CSSProperties = { display: "grid", gridTemplateColumns: etroit ? "minmax(0, 1fr)" : "repeat(2, minmax(0, 1fr))", gap: 16 }
    return (
        <div style={{ display: "grid", gap: 16, gridTemplateColumns: "minmax(0, 1fr)" }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 160px), 1fr))", gap: 12 }}>
                {tuile(d.nbPlantes, "plantes vivantes", `${d.coll.length} fiches${d.nbPlantesSemis ? ` · dont ${d.nbPlantesSemis} plants issus de semis` : ""}`)}
                {tuile(d.especes, "espèces et taxons")}
                {tuile(d.genresL.length, "genres")}
                {tuile(d.pays.length, "pays d’origine")}
                {tuile(d.semis.length, "lots de semis", d.tot.g ? `${d.tot.t} % de levée sur ${d.tot.g} graines` : undefined)}
                {tuile(d.bourse, "proposées au troc")}
            </div>
            <div style={{ ...box, padding: "clamp(14px, 3vw, 20px)" }}>
                <h4 style={{ fontFamily: serif, fontSize: 18, fontWeight: 600, margin: 0 }}>D’où viennent vos plantes</h4>
                <p style={{ margin: "3px 0 0", fontSize: 12.5, color: `var(--ct-C-mute, ${C.mute})` }}>Aire naturelle des genres de votre collection (fiches de la page Cultiver){carte ? ` : ${surCarte} genre${surCarte > 1 ? "s" : ""} sur ${d.genresL.length} placés` : ""}. Plus la pastille est grande, plus vous avez de plantes du genre.</p>
                <div style={{ marginTop: 12, overflow: "hidden", border: `1px solid var(--cl-C-line, ${C.line})`, background: `var(--cb-C-bg, ${C.bg})` }}>
                    {carte === undefined ? <p style={{ margin: 0, padding: 20, color: `var(--ct-C-mute, ${C.mute})`, fontSize: 13 }}>Chargement de la carte…</p>
                        : carte === null ? <p style={{ margin: 0, padding: 20, color: `var(--ct-C-mute, ${C.mute})`, fontSize: 13 }}>Carte indisponible.</p>
                        : <svg viewBox="80 20 870 420" style={{ display: "block", width: "100%", height: "auto" }} role="img" aria-label="Carte de l’aire naturelle des genres de la collection">
                            <path d={carte.COTE_MONDE} fill="none" strokeWidth={0.8} style={{ stroke: "var(--cl-rgba-246-240-230-0p3, rgba(246,240,230,0.28))" }} />
                            {points.sort((a, b) => b.n - a.n).map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={2.2 + Math.sqrt(p.n) * 1.6} fillOpacity={0.55} strokeWidth={0.8} style={{ fill: "var(--ct-C-accent, rgb(155,189,138))", stroke: `var(--cb-C-bg, ${CH.bg})` }}><title>{`${p.g} : ${p.n} plante${p.n > 1 ? "s" : ""}`}</title></circle>)}
                        </svg>}
                </div>
            </div>
            <div style={grille2}>
                <Courbe titre="Évolution de la collection et des semis" sous="Cumul par année : plantes vivantes (achat, ou année de semis) et lots semés" etiquettes={d.evo.ans} aides={d.evo.aides}
                    series={[{ nom: "Plantes en collection", couleur: `var(--ct-C-accent, ${CH.accent})`, v: d.evo.coll }, { nom: "Lots semés", couleur: COUL2, v: d.evo.semis }]} />
                <Courbe titre="Réussite par semis" sous="Levée : levées sur graines semées · survie : vivants sur levées, quand les vivants sont comptés" etiquettes={d.reussite.n} aides={d.reussite.aides} unite=" %" max={100}
                    series={[{ nom: "Levée", couleur: `var(--ct-C-accent, ${CH.accent})`, v: d.reussite.levee }, { nom: "Survie", couleur: COUL2, v: d.reussite.survie }]} />
                <Barres titre="Taux de levée par genre" sous="Genres d’au moins 3 lots et 20 graines, les 12 meilleurs" lignes={d.genresLev} unite=" %" max={100} />
                <Barres titre="Taux de levée par producteur" sous="Producteurs d’au moins 3 lots et 20 graines" lignes={d.prods} unite=" %" max={100} />
            </div>
        </div>
    )
}

const SEUIL_SYNTHESE = 10
const TRI_NOM: Record<string, string> = { espece: "Nom", code: "N°", origine: "Pays, origine", n_collecte: "N° de collecte", t_min: "Rusticité (T min)", semis: "Date de semis", acquis: "Date d’acquisition", rempotage: "Rempotage", taux: "Levées", pct: "Taux de levée", nb_vivants: "Vivants", fournisseur: "Fournisseur", exemplaires: "Exemplaires", exposition: "Exposition", substrat: "Substrat", arrosage: "Besoin en eau", methode: "Méthode", reference: "Référence" }
// une ligne sur deux légèrement éclaircie (opaque, pour la colonne Espèce figée)
const ZEBRE = "var(--cb-2c231d, #2c231d)"
const COLS_CACHEES: Record<string, string[]> = { collection: ["rempotage", "fournisseur", "exemplaires"], semis: ["origine"], rusticite: [] }

// ---------- menu déroulant (Importer, Exporter, Colonnes) ----------
type ItemMenu = { t: string; d?: string; f?: () => void; fichier?: (f: File) => void }
function Menu({ id, titre, items, cases, ouvert, setOuvert, discret, droite, plein }: { id: "importer" | "exporter" | "colonnes"; titre: string; items?: ItemMenu[]; cases?: { t: string; actif: boolean; f: () => void }[]; ouvert: string; setOuvert: (v: any) => void; discret?: boolean; droite?: boolean; plein?: boolean }) {
    const ouv = ouvert === id
    // le menu s’affiche au-dessus de la page (portail en position fixe) : jamais rogné par un cadre parent, sur mobile comme sur ordinateur
    const btn = React.useRef<HTMLButtonElement>(null)
    const [pos, setPos] = React.useState<{ top: number; left: number; right: number; bas: number; haut: number } | null>(null)
    React.useLayoutEffect(() => {
        if (!ouv) return setPos(null)
        const calc = () => { const r = btn.current?.getBoundingClientRect(); if (r) setPos({ top: r.bottom + 4, left: r.left, right: window.innerWidth - r.right, bas: window.innerHeight - r.bottom - 16, haut: r.top - 16 }) }
        calc(); window.addEventListener("scroll", calc, true); window.addEventListener("resize", calc)
        return () => { window.removeEventListener("scroll", calc, true); window.removeEventListener("resize", calc) }
    }, [ouv])
    const ligne: React.CSSProperties = { display: "block", width: "100%", boxSizing: "border-box", textAlign: "left", background: "none", border: "none", borderBottom: `1px solid var(--cl-C-line, ${C.line})`, color: `var(--ct-C-txt, ${C.txt})`, padding: "10px 14px", font: "inherit", fontSize: 14, cursor: "pointer" }
    const sous = (d?: string) => (d ? <span style={{ display: "block", fontSize: 12, color: `var(--ct-C-mute, ${C.mute})`, marginTop: 2 }}>{d}</span> : null)
    return (
        <div data-menu style={{ position: "relative", marginLeft: discret ? "auto" : 0, height: plein ? "100%" : undefined }}>
            <button ref={btn} style={{ ...bouton(false), ...(discret ? { borderColor: "transparent", color: `var(--ct-C-mute, ${C.mute})` } : {}), ...(plein ? { width: "100%", height: "100%", padding: "10px 12px" } : {}) }} aria-haspopup="menu" aria-expanded={ouv} onClick={() => setOuvert(ouv ? "" : id)}>{titre}<span aria-hidden style={{ fontSize: 9, marginLeft: 8, display: "inline-block", transform: ouv ? "rotate(180deg)" : "none" }}>▼</span></button>
            {ouv && pos && createPortal(
                <div data-menu role="menu" style={{ position: "fixed", ...(pos.bas < 220 && pos.haut > pos.bas ? { bottom: window.innerHeight - pos.haut - 12 } : { top: pos.top }), ...(discret || droite || pos.left + (discret ? 220 : 300) > window.innerWidth - 8 ? { right: Math.max(8, pos.right) } : { left: Math.max(8, pos.left) }), zIndex: 1000, width: discret ? 220 : 300, maxWidth: "calc(100vw - 16px)", maxHeight: Math.max(160, pos.bas < 220 && pos.haut > pos.bas ? pos.haut : pos.bas), overflowY: "auto", boxSizing: "border-box", background: `var(--cb-C-panel2, ${C.panel2})`, border: `1px solid var(--cl-C-line, ${C.line})`, boxShadow: "0 10px 30px rgba(0,0,0,.45)", color: `var(--ct-C-txt, ${C.txt})`, ...font }}>
                    <style>{`.acs-item:hover{background:${C.panel}}`}</style>
                    {items?.map((it) => it.fichier
                        ? <label key={it.t} role="menuitem" style={ligne} className="acs-item">{it.t}{sous(it.d)}<input type="file" accept=".xlsx,.xls,.ods,.csv" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (f) it.fichier!(f); e.target.value = ""; setOuvert("") }} /></label>
                        : <button key={it.t} role="menuitem" style={ligne} className="acs-item" onClick={() => { setOuvert(""); it.f?.() }}>{it.t}{sous(it.d)}</button>)}
                    {cases && <div style={{ padding: "8px 14px 4px", fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", color: `var(--ct-C-accent, ${C.accent})` }}>Colonnes affichées</div>}
                    {cases?.map((c) => <label key={c.t} style={{ ...ligne, display: "flex", gap: 10, alignItems: "center", padding: "7px 14px", borderBottom: "none" }} className="acs-item"><input type="checkbox" style={coche} checked={c.actif} onChange={c.f} />{c.t}</label>)}
                </div>, document.body
            )}
        </div>
    )
}

// ---------- export PDF : choix des listes ----------
function PanneauPDF({ plantes, vue, garde, filtreTxt, grouper, auteur, onFermer }: { plantes: Plante[]; vue: Vue; garde: (p: Plante) => boolean; filtreTxt: string; grouper: boolean; auteur: string; onFermer: () => void }) {
    const [listes, setListes] = React.useState<Set<"collection" | "semis" | "rusticite">>(() => new Set([vue === "echanges" || vue === "synthese" ? "collection" : vue]))
    const [filtre, setFiltre] = React.useState(!!filtreTxt)
    const [parType, setParType] = React.useState(grouper)
    const [msg, setMsg] = React.useState("")
    const base = plantes.filter((p) => !filtre || garde(p))
    const par = (l: Plante[]): [string, Plante[]][] => (parType ? TYPES.map((t) => [t, l.filter((p) => typeP(p.type, p.genre || p.espece) === t)] as [string, Plante[]]).filter(([, x]) => x.length) : [["", l]])
    const sections: SectionPdf[] = []
    if (listes.has("collection")) sections.push({ titre: "Collection", vue: "collection", groupes: par(base.filter(enCollection).sort((a, b) => a.espece.localeCompare(b.espece))) })
    if (listes.has("semis")) sections.push({ titre: "Semis", vue: "semis", groupes: par(base.filter((p) => p.statut === "semis").sort((a, b) => cleDate(a.semis).localeCompare(cleDate(b.semis)) || a.espece.localeCompare(b.espece))) })
    if (listes.has("rusticite")) sections.push({ titre: "Rusticité", vue: "rusticite", groupes: [["", base.filter(enCollection).sort((a, b) => (a.t_min ?? 99) - (b.t_min ?? 99) || a.espece.localeCompare(b.espece))]] })
    const n = sections.reduce((a, sec) => a + sec.groupes.reduce((x, [, l]) => x + l.length, 0), 0)
    const bascule = (k: "collection" | "semis" | "rusticite") => setListes((s) => { const x = new Set(s); x.has(k) ? x.delete(k) : x.add(k); return x })
    const ligne: React.CSSProperties = { display: "flex", gap: 8, alignItems: "center", fontSize: 14, cursor: "pointer" }
    const generer = () => {
        if (!n) return setMsg("Aucune ligne à exporter.")
        setMsg(ouvrirListes(sections, { auteur, filtre: filtre ? filtreTxt : "" }) ? "" : "Le navigateur a bloqué la fenêtre : autorisez les fenêtres pour ce site.")
    }
    return (
        <div style={{ ...box, border: `1px solid var(--cl-C-accent, ${C.accent})` }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline" }}>
                <h3 style={{ fontFamily: serif, fontSize: 22, margin: 0, fontWeight: 600 }}>Listes en PDF</h3>
                <button onClick={onFermer} style={{ background: "none", border: "none", color: `var(--ct-C-mute, ${C.mute})`, fontSize: 22, cursor: "pointer", padding: 0 }} aria-label="Fermer">×</button>
            </div>
            <p style={{ margin: "6px 0 0", fontSize: 14, color: `var(--ct-C-mute, ${C.mute})` }}>Mise en page A4 paysage, une liste par partie. Dans la fenêtre qui s’ouvre, choisissez « Enregistrer au format PDF » ou imprimez directement.</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 230px), 1fr))", gap: 16, marginTop: 14 }}>
                <div style={{ display: "grid", gap: 8, alignContent: "start" }}>
                    <span style={etiquette}>Listes à inclure</span>
                    <label style={ligne}><input type="checkbox" style={coche} checked={listes.has("collection")} onChange={() => bascule("collection")} />Collection, semis levés compris ({base.filter(enCollection).length})</label>
                    <label style={ligne}><input type="checkbox" style={coche} checked={listes.has("semis")} onChange={() => bascule("semis")} />Semis ({base.filter((p) => p.statut === "semis").length})</label>
                    <label style={ligne}><input type="checkbox" style={coche} checked={listes.has("rusticite")} onChange={() => bascule("rusticite")} />Rusticité, de la plus rustique à la plus frileuse ({base.filter(enCollection).length})</label>
                </div>
                <div style={{ display: "grid", gap: 8, alignContent: "start" }}>
                    <span style={etiquette}>Options</span>
                    <label style={{ ...ligne, opacity: filtreTxt ? 1 : 0.5 }}><input type="checkbox" style={coche} checked={filtre && !!filtreTxt} disabled={!filtreTxt} onChange={(e) => setFiltre(e.target.checked)} />Seulement le filtre en cours{filtreTxt ? ` (${filtreTxt})` : ""}</label>
                    <label style={ligne}><input type="checkbox" style={coche} checked={parType} onChange={(e) => setParType(e.target.checked)} />Classer par type (collection et semis)</label>
                </div>
            </div>
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginTop: 16 }}>
                <button style={bouton()} onClick={generer} disabled={!n}>Créer le PDF ({n} ligne{n > 1 ? "s" : ""})</button>
                {msg && <span style={{ fontSize: 14, color: `var(--ct-C-danger, ${C.danger})` }}>{msg}</span>}
            </div>
        </div>
    )
}

// ---------- tableau (ordinateur) ----------
// COMPLÉTER LES FICHES — un tableau avec seulement les champs vides, à remplir directement (enregistré à chaque champ)
// les valeurs proposées par défaut (genre) sont celles que les étiquettes utiliseraient : on peut les valider d’un clic
function Completer({ l, vue, genres, etroit, enregistrer, onOuvrir }: { l: Plante[]; vue: Vue; genres: Genres; etroit: boolean; enregistrer: (p: Plante, k: string, v: any) => Promise<void>; onOuvrir: (p: Plante) => void }) {
    const semis = vue === "semis"
    const cell: React.CSSProperties = { padding: "6px 6px", borderBottom: `1px solid var(--cl-C-line, ${C.line})`, verticalAlign: "middle" }
    const entree: React.CSSProperties = { ...champ, padding: "6px 8px", fontSize: 13.5 }
    const valider = (p: Plante, k: string, brut: string) => {
        const t = brut.trim(); if (!t) return
        const v = k === "t_min" || k === "nb_vivants" ? Number(t.replace(",", ".").replace("−", "-")) : t
        if (typeof v === "number" && isNaN(v)) return
        enregistrer(p, k, v)
    }
    // appelée comme fonction (et non comme composant) : le champ n’est pas recréé à chaque enregistrement, le curseur reste en place
    const texte = (p: Plante, k: string, ph?: string, type = "text", larg = 110) => (
        <input key={p.id + k} type={type} defaultValue="" placeholder={ph} style={{ ...entree, width: larg }} onBlur={(e) => valider(p, k, e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur() }} />
    )
    const fait = (v: React.ReactNode) => <span style={{ color: `var(--ct-C-mute, ${C.mute})`, fontSize: 13 }}>{v}</span>
    const lignes = l.slice(0, 400)
    return (
        <div>
            <p style={{ margin: "0 0 10px", fontSize: 13.5, color: `var(--ct-C-mute, ${C.mute})` }}>{semis
                ? "Indiquez le nombre de plants vivants de chaque lot : la fiche passe en collection quand le semis a plus d’un an."
                : "Seuls les champs vides sont à remplir ; chaque saisie est enregistrée en quittant le champ. En gris clair, la valeur que l’étiquette utiliserait par défaut (d’après le genre) : « OK » la retient."}</p>
            {!etroit && <div style={{ overflowX: "auto" }}>
                <table style={{ borderCollapse: "collapse", width: "100%", fontSize: 13.5 }}>
                    <thead><tr style={{ textAlign: "left", color: `var(--ct-C-mute, ${C.mute})`, fontSize: 12 }}>
                        {(semis ? ["N°", "Espèce", "Semé le", "Levées", "Vivants"] : ["Espèce", "Pays / localité", "Rusticité °C", "Exposition", "Substrat", "Date"]).map((t) => <th key={t} style={{ ...cell, fontWeight: 500, whiteSpace: "nowrap" }}>{t}</th>)}
                    </tr></thead>
                    <tbody>{!etroit && lignes.map((p) => {
                        const tDef = p.t_min == null ? tempEtiquette(p) ?? genres[genreDe(p.espece)]?.[2]?.[0] ?? null : null, eDef = !p.exposition ? expoEtiquette(p) : null, paysDef = !p.origine ? paysPlante(p, genres) : null
                        const ok = (k: string, v: any) => <button style={{ ...petit(), marginLeft: 4, padding: "3px 6px" }} title="Retenir cette valeur" onClick={() => enregistrer(p, k, v)}>OK</button>
                        return <tr key={p.id}>
                            {semis && <td style={{ ...cell, whiteSpace: "nowrap", color: `var(--ct-C-mute, ${C.mute})` }}>{p.code || "—"}</td>}
                            <td style={{ ...cell, minWidth: 170 }}><button onClick={() => onOuvrir(p)} title="Ouvrir la fiche complète" style={{ background: "none", border: "none", padding: 0, color: `var(--ct-C-txt, ${C.txt})`, cursor: "pointer", textAlign: "left", font: "inherit" }}>{!semis && p.code ? <span style={{ color: `var(--ct-C-mute, ${C.mute})`, fontSize: 12, marginRight: 6 }}>{p.code}</span> : null}<NomEspece p={p} /></button></td>
                            {semis ? <>
                                <td style={{ ...cell, whiteSpace: "nowrap" }}>{fait(p.semis)}</td>
                                <td style={cell}>{fait(p.nb_leves ?? "—")}</td>
                                <td style={cell}>{p.nb_vivants != null ? fait(p.nb_vivants) : texte(p, "nb_vivants", String(p.nb_leves ?? ""), "number", 80)}</td>
                            </> : <>
                                <td style={{ ...cell, whiteSpace: p.origine ? "normal" : "nowrap", minWidth: 130, maxWidth: 190 }}>{p.origine ? fait(p.origine) : <>{texte(p, "origine", paysDef || "Pays ?", "text", 112)}{paysDef && ok("origine", paysDef)}</>}</td>
                                <td style={{ ...cell, whiteSpace: "nowrap" }}>{p.t_min != null ? fait(`${p.t_min} °C`) : <>{texte(p, "t_min", tDef != null ? String(tDef) : "?", "number", 58)}{tDef != null && ok("t_min", tDef)}</>}</td>
                                <td style={{ ...cell, whiteSpace: "nowrap" }}>{p.exposition ? fait(p.exposition) : <><select defaultValue="" style={{ ...entree, width: 114 }} onChange={(e) => e.target.value && enregistrer(p, "exposition", e.target.value)}><option value="">{eDef ? `(${eDef})` : "—"}</option>{EXPOS.map((x) => <option key={x}>{x}</option>)}</select>{eDef && ok("exposition", eDef)}</>}</td>
                                <td style={{ ...cell, whiteSpace: "nowrap" }}>{p.substrat ? fait(SUB_COURT[p.substrat]) : <select defaultValue="" style={{ ...entree, width: 132 }} onChange={(e) => e.target.value && enregistrer(p, "substrat", Number(e.target.value))}><option value="">—</option>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{SUB_COURT[n]}</option>)}</select>}</td>
                                <td style={{ ...cell, whiteSpace: "nowrap" }}>{p.statut === "semis" ? <span title="Date de semis">{fait(p.semis || "")}</span> : p.acquis ? fait(p.acquis) : texte(p, "acquis", "Année", "text", 64)}</td>
                            </>}
                        </tr>
                    })}</tbody>
                </table>
            </div>}
            {etroit && <div style={{ display: "grid", gap: 10 }}>{lignes.map((p) => {
                // téléphone : une carte par fiche, un champ par ligne (libellé à gauche, saisie à droite)
                const tDef = p.t_min == null ? tempEtiquette(p) ?? genres[genreDe(p.espece)]?.[2]?.[0] ?? null : null, eDef = !p.exposition ? expoEtiquette(p) : null, paysDef = !p.origine ? paysPlante(p, genres) : null
                const ok = (k: string, v: any) => <button style={{ ...petit(), marginLeft: 6, padding: "6px 10px", flex: "none" }} onClick={() => enregistrer(p, k, v)}>OK</button>
                const ligne = (lib: string, contenu: React.ReactNode) => <div style={{ display: "grid", gridTemplateColumns: "96px minmax(0, 1fr)", alignItems: "center", gap: 8, padding: "6px 0", borderTop: `1px solid var(--cl-C-line, ${C.line})` }}><span style={{ fontSize: 12.5, color: `var(--ct-C-mute, ${C.mute})` }}>{lib}</span><span style={{ display: "flex", alignItems: "center", minWidth: 0 }}>{contenu}</span></div>
                const plein = (el: React.ReactElement) => React.cloneElement(el, { style: { ...(el.props as any).style, width: "100%", minWidth: 0, fontSize: 16 } })
                return <div key={p.id} style={{ background: `var(--cb-C-panel, ${C.panel})`, border: `1px solid var(--cl-C-line, ${C.line})`, padding: "10px 12px" }}>
                    <button onClick={() => onOuvrir(p)} style={{ background: "none", border: "none", padding: "0 0 6px", color: `var(--ct-C-txt, ${C.txt})`, cursor: "pointer", textAlign: "left", font: "inherit", display: "block", width: "100%" }}><span style={{ color: `var(--ct-C-mute, ${C.mute})`, fontSize: 12.5, marginRight: 8 }}>{p.code}</span><NomEspece p={p} /></button>
                    {semis ? <>
                        {ligne("Semé le", fait(p.semis))}
                        {ligne("Levées", fait(p.nb_leves ?? "—"))}
                        {ligne("Vivants", p.nb_vivants != null ? fait(p.nb_vivants) : plein(texte(p, "nb_vivants", String(p.nb_leves ?? ""), "number")))}
                    </> : <>
                        {!p.origine && ligne("Pays", <>{plein(texte(p, "origine", paysDef || "Pays ?"))}{paysDef && ok("origine", paysDef)}</>)}
                        {p.t_min == null && ligne("Rusticité °C", <>{plein(texte(p, "t_min", tDef != null ? String(tDef) : "?", "number"))}{tDef != null && ok("t_min", tDef)}</>)}
                        {!p.exposition && ligne("Exposition", <><select defaultValue="" style={{ ...entree, width: "100%", fontSize: 16 }} onChange={(e) => e.target.value && enregistrer(p, "exposition", e.target.value)}><option value="">{eDef ? `(${eDef})` : "—"}</option>{EXPOS.map((x) => <option key={x}>{x}</option>)}</select>{eDef && ok("exposition", eDef)}</>)}
                        {!p.substrat && ligne("Substrat", <select defaultValue="" style={{ ...entree, width: "100%", fontSize: 16 }} onChange={(e) => e.target.value && enregistrer(p, "substrat", Number(e.target.value))}><option value="">—</option>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{SUB_COURT[n]}</option>)}</select>)}
                        {p.statut === "collection" && !p.acquis && ligne("Acquise en", plein(texte(p, "acquis", "Année", "number")))}
                    </>}
                </div>
            })}</div>}
            {l.length > lignes.length && <p style={{ margin: "10px 0 0", fontSize: 13, color: `var(--ct-C-mute, ${C.mute})` }}>{l.length - lignes.length} autres fiches : elles apparaîtront à mesure que celles-ci seront complétées.</p>}
        </div>
    )
}

function Tableau({ l, cols, tri, setTri, onOuvrir, basculer, vue }: { l: Plante[]; cols: Col[]; tri: { k: string; sens: 1 | -1 }; setTri: (t: any) => void; onOuvrir: (p: Plante) => void; basculer: (p: Plante, k: "a_echanger" | "graines_a_donner") => void; vue: Vue }) {
    const cases = vue !== "rusticite"
    const largeur = cols.reduce((a, c) => a + (c.w || 100), 0) + (cases ? 176 : 0)
    const fixe = (k: string, entete = false): React.CSSProperties => (k === "espece" ? { position: "sticky", left: 0, zIndex: entete ? 3 : 1, background: C.panel, boxShadow: `1px 0 0 ${C.line}` } : {})
    return (
        <div style={{ overflow: "auto", maxHeight: "min(72vh, 760px)", border: `1px solid var(--cl-C-line, ${C.line})` }}>
            <style>{`.acs-paire td{background:${ZEBRE}!important}.acs-ligne:hover td{background:${C.panel2}!important}`}</style>
            <table style={{ borderCollapse: "separate", borderSpacing: 0, tableLayout: "fixed", width: Math.max(largeur, 0), minWidth: "100%" }}>
                <colgroup>{cols.map((c) => <col key={c.k} style={{ width: c.w || 100 }} />)}{cases && <><col style={{ width: 88 }} /><col style={{ width: 88 }} /></>}</colgroup>
                <thead><tr>
                    {cols.map((c) => <th key={c.k} title={`Trier par ${(TRI_NOM[c.k] || c.t).toLowerCase()}`} aria-sort={tri.k === c.k ? (tri.sens > 0 ? "ascending" : "descending") : "none"} style={{ ...th, ...fixe(c.k, true), whiteSpace: "normal", color: tri.k === c.k ? `var(--ct-C-txt, ${C.txt})` : th.color }} onClick={() => setTri({ k: c.k, sens: tri.k === c.k ? -tri.sens : 1 })}>{c.t}<span aria-hidden style={{ marginLeft: 4, color: tri.k === c.k ? `var(--ct-C-accent, ${C.accent})` : "var(--ct-rgba-246-240-230-0p25, rgba(246,240,230,0.25))" }}>{tri.k === c.k ? (tri.sens > 0 ? "↑" : "↓") : "↕"}</span></th>)}
                    {cases && <><th title="Proposer la plante à l’échange" style={{ ...th, cursor: "default", textAlign: "center", whiteSpace: "normal" }}>Échange</th><th title="Proposer des graines" style={{ ...th, cursor: "default", textAlign: "center", whiteSpace: "normal" }}>Graines</th></>}
                </tr></thead>
                <tbody>
                    {l.map((p, i) => (
                        <tr key={p.id} onClick={() => onOuvrir(p)} style={{ cursor: "pointer" }} className={i % 2 ? "acs-ligne acs-paire" : "acs-ligne"}>
                            {cols.map((c) => <td key={c.k} style={{ ...td, ...fixe(c.k), whiteSpace: c.k === "espece" || c.k === "origine" ? "normal" : "nowrap", overflow: "hidden", textOverflow: "ellipsis", color: c.k === "espece" ? `var(--ct-C-txt, ${C.txt})` : "var(--ct-rgba-246-240-230-0p86, rgba(246,240,230,0.86))" }}>{c.v(p)}</td>)}
                            {cases && <>
                                <td style={{ ...td, textAlign: "center" }} onClick={(e) => e.stopPropagation()}><input type="checkbox" style={coche} checked={!!p.a_echanger} onChange={() => basculer(p, "a_echanger")} aria-label="À échanger" /></td>
                                <td style={{ ...td, textAlign: "center" }} onClick={(e) => e.stopPropagation()}><input type="checkbox" style={coche} checked={!!p.graines_a_donner} onChange={() => basculer(p, "graines_a_donner")} aria-label="Graines à donner" /></td>
                            </>}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    )
}

// ---------- cartes (téléphone) : une ligne compacte par plante, la fiche s’ouvre au toucher ----------
function Cartes({ l, vue, onOuvrir }: { l: Plante[]; vue: Vue; onOuvrir: (p: Plante) => void; basculer?: (p: Plante, k: "a_echanger" | "graines_a_donner") => void }) {
    const badge: React.CSSProperties = { fontSize: 11, fontWeight: 600, letterSpacing: "0.03em", color: `var(--ct-C-accent, ${C.accent})`, border: `1px solid var(--cl-C-accent, ${C.accent})`, padding: "1px 6px", whiteSpace: "nowrap" }
    return (
        <div style={{ border: `1px solid var(--cl-C-line, ${C.line})`, background: `var(--cb-C-panel, ${C.panel})` }}>
            {l.map((p, i) => {
                const infos = vue === "semis"
                    ? [p.semis, p.nb_graines ? `${p.nb_leves ?? 0}/${p.nb_graines} levées` : "", p.nb_vivants != null ? `${p.nb_vivants} viv.` : "", p.n_collecte]
                    : vue === "rusticite" ? [p.exposition ? <ExpoTxt e={p.exposition} /> : "", p.arrosage ? <IcoEau e={p.arrosage} /> : "", subAff(p.substrat)]
                        : [p.code, p.statut === "semis" ? (p.semis ? `semé le ${p.semis}` : "") : p.acquis ? `acquise en ${p.acquis}` : "", p.origine, p.n_collecte]
                const droite = vue === "semis" ? (taux(p) != null ? `${taux(p)} %` : "") : p.t_min != null ? `${p.t_min} °C` : ""
                return (
                    <button key={p.id} onClick={() => onOuvrir(p)} style={{ display: "flex", gap: 10, alignItems: "center", width: "100%", textAlign: "left", background: i % 2 ? ZEBRE : "none", border: "none", borderTop: i ? `1px solid var(--cl-C-line, ${C.line})` : "none", color: `var(--ct-C-txt, ${C.txt})`, padding: "10px 12px", font: "inherit", cursor: "pointer" }}>
                        <span style={{ flex: 1, minWidth: 0 }}>
                            <span style={{ display: "block", fontSize: 15, lineHeight: 1.3 }}><NomEspece p={p} /></span>
                            <span style={{ display: "flex", flexWrap: "wrap", gap: "2px 8px", alignItems: "center", fontSize: 12.5, color: `var(--ct-C-mute, ${C.mute})`, marginTop: 2 }}>
                                {(infos.filter(Boolean) as React.ReactNode[]).map((x, k) => <span key={k}>{x}</span>)}
                                {vue === "collection" && p.statut === "semis" && <span style={badge}>Semis</span>}
                                {p.a_echanger && <span style={badge}>Échange</span>}
                                {p.graines_a_donner && <span style={badge}>Graines</span>}
                            </span>
                        </span>
                        {droite && <span style={{ fontSize: 13, fontWeight: 600, whiteSpace: "nowrap", color: "var(--ct-rgba-246-240-230-0p86, rgba(246,240,230,0.86))" }}>{droite}</span>}
                        <span aria-hidden style={{ color: `var(--ct-C-mute, ${C.mute})`, fontSize: 16 }}>›</span>
                    </button>
                )
            })}
        </div>
    )
}

// ---------- choix de l’espèce (liste déroulante avec recherche) ----------
function ChoixEspece({ valeur, genres, onChange }: { valeur: string; genres: Genres; onChange: (v: string) => void }) {
    const [ouvert, setOuvert] = React.useState(false)
    const [actif, setActif] = React.useState(0)
    const propositions = React.useMemo(() => {
        const t = sansAccent(valeur.trim())
        if (t.length < 2) return []
        const out: string[] = []
        const [g0, ...reste] = t.split(/\s+/)
        for (const [g, [, liste]] of Object.entries(genres)) {
            const gn = sansAccent(g)
            if (!gn.startsWith(g0) && !(reste.length === 0 && liste && sansAccent(liste).includes(g0))) continue
            if (gn.startsWith(g0) && !reste.length) out.push(g)
            for (const sp of liste ? liste.split("|") : []) {
                const nom = `${g} ${sp}`, n = sansAccent(nom)
                if (reste.length ? gn.startsWith(g0) && n.includes(reste.join(" ")) : gn.startsWith(g0) || sansAccent(sp).startsWith(g0)) out.push(nom)
                if (out.length > 60) break
            }
            if (out.length > 60) break
        }
        return out.slice(0, 40)
    }, [valeur, genres])
    const choisir = (v: string) => { onChange(v + (v.includes(" ") ? "" : " ")); setOuvert(v.includes(" ") ? false : true); setActif(0) }
    return (
        <>
        <div style={{ position: "relative" }}>
            <input value={valeur} autoFocus placeholder="Tapez le genre ou l’espèce : Ariocarpus retusus…" style={{ ...champ, fontStyle: valeur ? "italic" : "normal" }}
                onChange={(e) => { onChange(e.target.value); setOuvert(true); setActif(0) }} onFocus={() => setOuvert(true)} onBlur={() => setTimeout(() => setOuvert(false), 150)}
                onKeyDown={(e) => {
                    if (!ouvert || !propositions.length) return
                    if (e.key === "ArrowDown") { e.preventDefault(); setActif((a) => Math.min(a + 1, propositions.length - 1)) }
                    else if (e.key === "ArrowUp") { e.preventDefault(); setActif((a) => Math.max(a - 1, 0)) }
                    else if (e.key === "Enter") { e.preventDefault(); choisir(propositions[actif]) }
                    else if (e.key === "Escape") setOuvert(false)
                }} />
            {ouvert && propositions.length > 0 && (
                <div style={{ position: "absolute", zIndex: 20, left: 0, right: 0, top: "100%", maxHeight: 260, overflowY: "auto", background: `var(--cb-C-bg, ${C.bg})`, border: `1px solid var(--cl-C-line, ${C.line})`, borderTop: "none" }}>
                    {propositions.map((s, i) => <div key={s} onMouseDown={(e) => { e.preventDefault(); choisir(s) }} onMouseEnter={() => setActif(i)} style={{ padding: "8px 12px", cursor: "pointer", background: i === actif ? `var(--cb-C-panel2, ${C.panel2})` : "transparent", fontStyle: "italic", fontSize: 14 }}>{s}{!s.includes(" ") && <span style={{ fontStyle: "normal", color: `var(--ct-C-mute, ${C.mute})` }}> · genre</span>}</div>)}
                </div>
            )}
        </div>
        <div style={{ fontSize: 12, color: `var(--ct-C-mute, ${C.mute})`, marginTop: 5 }}>Variété, forme, cultivar ou nom absent de la liste : complétez librement (var., fma., ‘Cultivar’).</div>
        </>
    )
}

// ---------- fiche d’édition ----------
function Fiche({ p, genres, client, email, auteur, onFermer }: { p: Plante; genres: Genres; client: any; email: string; auteur: string; onFermer: (maj: boolean) => void }) {
    const [f, setF] = React.useState<Plante>(p)
    const [err, setErr] = React.useState("")
    const [occupe, setOccupe] = React.useState(false)
    const set = (k: keyof Plante, v: any) => setF((x) => ({ ...x, [k]: v }))
    const ref = React.useRef<HTMLDivElement>(null)
    // fenêtre par-dessus la liste : Échap ferme, la page derrière ne défile pas
    React.useEffect(() => {
        const avant = document.body.style.overflow; document.body.style.overflow = "hidden"
        const k = (e: KeyboardEvent) => { if (e.key === "Escape") onFermer(false) }
        document.addEventListener("keydown", k)
        ref.current?.focus()
        return () => { document.body.style.overflow = avant; document.removeEventListener("keydown", k) }
    }, [])

    // pré-remplissage depuis la fiche du genre, sans écraser ce que l’adhérent a saisi
    const g = genreDe(f.espece), info = genres[g]
    React.useEffect(() => {
        if (!info) { const f = familleSucc(g); if (f) setF((x) => ({ ...x, genre: g, type: x.type || f })); return }
        const [typ, , cult, pays] = info
        setF((x) => ({
            ...x, genre: g, type: x.type || typ,
            t_min: x.t_min ?? cult?.[0] ?? null, substrat: x.substrat ?? (x.statut === "semis" ? 6 : cult?.[1] ?? null),
            exposition: x.exposition || normExpo(cult?.[2]) || null, arrosage: x.arrosage || cult?.[3] || null,
            origine: x.origine || (pays ? pays.split("|").join(", ") : null),
        }))
    }, [g, !!info])

    const enregistrer = async () => {
        if (!f.espece.trim()) return setErr("Indiquez l’espèce.")
        setOccupe(true); setErr("")
        const ligne: any = { ...f, espece: f.espece.trim().replace(/\s+/g, " "), genre: genreDe(f.espece) || null, auteur }
        for (const k of ["nb_graines", "nb_leves", "nb_vivants", "substrat", "t_min", "exemplaires"]) ligne[k] = nbOuVide(ligne[k])
        for (const k of Object.keys(ligne)) if (ligne[k] === "") ligne[k] = null
        delete ligne.modifie_le
        const { error } = f.id ? await client.from("plantes").update(ligne).eq("id", f.id) : await client.from("plantes").insert({ ...ligne, email: email.toLowerCase() })
        setOccupe(false)
        if (error) setErr(error.message); else onFermer(true)
    }
    const supprimer = async () => {
        if (!f.id || !window.confirm(`Supprimer « ${f.espece} » de votre collection ?`)) return
        const { error } = await client.from("plantes").delete().eq("id", f.id)
        if (error) setErr(error.message); else onFermer(true)
    }
    const dupliquer = () => setF((x) => ({ ...x, id: undefined, code: null, modifie_le: undefined }))

    const T = (k: keyof Plante, t: string, ph = "", type = "text") => (
        <div><label style={etiquette}>{t}</label><input type={type} value={(f[k] as any) ?? ""} placeholder={ph} onChange={(e) => set(k, e.target.value)} style={champ} inputMode={type === "number" ? "decimal" : undefined} /></div>
    )
    const S = (k: keyof Plante, t: string, opts: [any, string][]) => (
        <div><label style={etiquette}>{t}</label><select value={(f[k] as any) ?? ""} onChange={(e) => set(k, e.target.value === "" ? null : k === "substrat" ? Number(e.target.value) : e.target.value)} style={champ}><option value="">—</option>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
    )
    const grille: React.CSSProperties = { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 148px), 1fr))", gap: 12 }
    const titre = (t: string) => <div style={{ fontFamily: serif, fontSize: 18, fontWeight: 600, margin: "18px 0 10px", paddingTop: 14, borderTop: `1px solid var(--cl-C-line, ${C.line})` }}>{t}</div>
    const semee = f.statut === "semis" || !!f.semis || !!f.nb_graines

    return createPortal(
        <div onMouseDown={(e) => { if (e.target === e.currentTarget) onFermer(false) }} style={{ position: "fixed", inset: 0, zIndex: 1000, background: "var(--cb-rgba-10-7-5-0p72, rgba(10,7,5,0.72))", display: "flex", justifyContent: "center", alignItems: "flex-start", overflowY: "auto", padding: "max(12px, 4vh) 12px", boxSizing: "border-box" }}>
        <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={f.espece || "Fiche"} style={{ ...box, border: `1px solid var(--cl-C-accent, ${C.accent})`, width: "100%", maxWidth: 820, boxSizing: "border-box", outline: "none", boxShadow: "0 20px 60px rgba(0,0,0,.6)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline" }}>
                <h3 style={{ fontFamily: serif, fontSize: 22, margin: 0, fontWeight: 600, minWidth: 0 }}>{f.id ? <NomEspece p={f} /> : f.statut === "semis" ? "Nouveau semis" : "Nouvelle plante"}</h3>
                <button onClick={() => onFermer(false)} style={{ background: "none", border: "none", color: `var(--ct-C-mute, ${C.mute})`, fontSize: 22, cursor: "pointer", padding: 0 }} aria-label="Fermer">×</button>
            </div>
            <div style={{ marginTop: 14 }}><label style={etiquette}>Espèce</label><ChoixEspece valeur={f.espece} genres={genres} onChange={(v) => set("espece", v)} /></div>
            <div style={{ ...grille, marginTop: 12 }}>
                {S("statut", "Liste", [["collection", "Collection"], ["semis", "Semis"]])}
                {S("type", "Type", TYPES.map((t) => [t, t]))}
                {T("code", "N° personnel", "0-88")}
                {T("exemplaires", "Exemplaires", "1", "number")}
            </div>

            {titre("Provenance")}
            <div style={grille}>
                {T("origine", "Origine, localité", "Mexique : Coahuila")}
                {T("n_collecte", "N° de collecte", "SB 127")}
                {T("fournisseur", f.statut === "semis" ? "Producteur des graines" : "Achat, don", "Pépinière, membre…")}
                {T("acquis", "Acquis le", "2024 ou 12/05/2024")}
                {T("semis", "Semé le", "2021 ou 14/04/2021")}
                {T("rempotage", "Rempotage", "2025")}
            </div>

            {semee && <>
                {titre("Semis")}
                <div style={grille}>
                    {T("methode", "Méthode", "Sachet, terrine…")}
                    {T("reference", "Réf. du lot", "[GK 1230/90]")}
                    {T("nb_graines", "Graines semées", "", "number")}
                    {T("nb_leves", "Levées", "", "number")}
                    {T("nb_vivants", "Vivants aujourd’hui", "", "number")}
                    <div><label style={etiquette}>Taux de levée</label><div style={{ ...champ, background: "transparent", border: `1px dashed var(--cl-C-line, ${C.line})` }}>{taux({ ...f, nb_graines: nbOuVide(f.nb_graines), nb_leves: nbOuVide(f.nb_leves) }) ?? "—"} %</div></div>
                </div>
            </>}

            {titre("Culture")}
            <div style={grille}>
                {T("t_min", "Température min. (°C)", "-5", "number")}
                {S("exposition", "Exposition", EXPOS.map((e) => [e, e]))}
                {S("arrosage", "Besoin en eau", ARROSAGES.map((e) => [e, e]))}
                {S("substrat", "Substrat", SUBSTRATS.slice(1).map((s, i) => [i + 1, s]))}
            </div>
            {info?.[2] && <p style={{ margin: "8px 0 0", fontSize: 12, color: `var(--ct-C-mute, ${C.mute})` }}>Pré-rempli d’après la fiche du genre {g} : modifiable selon votre expérience.</p>}

            <div style={{ marginTop: 14 }}><label style={etiquette}>Notes</label><textarea value={f.notes ?? ""} onChange={(e) => set("notes", e.target.value)} rows={3} style={{ ...champ, resize: "vertical" }} /></div>

            <div style={{ display: "flex", gap: 22, flexWrap: "wrap", marginTop: 16, fontSize: 15 }}>
                <label style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer" }}><input type="checkbox" style={coche} checked={!!f.a_echanger} onChange={(e) => set("a_echanger", e.target.checked)} />À échanger</label>
                <label style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer" }}><input type="checkbox" style={coche} checked={!!f.graines_a_donner} onChange={(e) => set("graines_a_donner", e.target.checked)} />Graines à donner</label>
            </div>

            {err && <p style={{ margin: "12px 0 0", color: `var(--ct-C-danger, ${C.danger})`, fontSize: 14 }}>{err}</p>}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 18 }}>
                <button style={bouton()} onClick={enregistrer} disabled={occupe}>{occupe ? "Enregistrement…" : "Enregistrer"}</button>
                <button style={bouton(false)} onClick={() => onFermer(false)}>Annuler</button>
                {f.id && <button style={bouton(false)} onClick={dupliquer} title="Créer une nouvelle fiche à partir de celle-ci">Dupliquer</button>}
                {f.id && <button style={{ ...bouton(false), color: `var(--ct-C-danger, ${C.danger})`, borderColor: `var(--cl-C-danger, ${C.danger})`, marginLeft: "auto" }} onClick={supprimer}>Supprimer</button>}
            </div>
        </div>
        </div>,
        document.body
    )
}

// ---------- vérification des noms de cactus (index Lodé) ----------
const ORDRE_VERIF = ["SYNONYME", "GENRE", "RANG", "PROCHE", "DOUTE", "NONRETENU", "INCONNUE", "INCONNU", "INFRA"]
function PanneauVerif({ plantes, genres, onOuvrir, auteur, onFermer }: { plantes: Plante[]; genres: Genres; onOuvrir: (p: Plante) => void; auteur: string; onFermer: () => void }) {
    // contrôle seulement : rien n’est modifié dans la collection, l’adhérent corrige lui-même ses fiches
    const [infra, setInfra] = React.useState(false)
    const [copie, setCopie] = React.useState("")
    const [lode, setLode] = React.useState<Lode | null | undefined>(undefined)
    React.useEffect(() => { chargerLode().then((l) => setLode(l)) }, [])
    const res = React.useMemo(() => {
        if (!Object.keys(genres).length || lode === undefined) return null
        const ix = indexLode(genres, lode)
        const compte = new Map<string, number>()
        for (const p of plantes) if ((p.type || genres[genreDe(p.espece)]?.[0]) === "Cactus" || ix.genres.has(normTaxo(genreDe(p.espece)))) compte.set(p.espece, (compte.get(p.espece) || 0) + 1)
        const l: Verif[] = []
        for (const [nom, n] of compte) { const v = verifierNom(nom, ix); if (v.statut !== "OK") l.push({ ...v, n }) }
        l.sort((a, b) => ORDRE_VERIF.indexOf(a.statut) - ORDRE_VERIF.indexOf(b.statut) || a.nom.localeCompare(b.nom))
        return { l, total: compte.size }
    }, [plantes, genres, lode])
    if (!res) return <div style={box}><p style={{ margin: 0, color: `var(--ct-C-mute, ${C.mute})` }}>Chargement de l’index de Joël Lodé…</p></div>
    const vis = res.l.filter((v) => infra || v.statut !== "INFRA")
    const COUL: Record<string, string> = { GENRE: "#d7b56d", SYNONYME: "#d7b56d", DOUTE: "#d7b56d", RANG: "#9bbd8a", PROCHE: "#b9a3d6", NONRETENU: "#e08a73", INCONNUE: "#e08a73", INCONNU: "#e08a73", INFRA: "rgba(246,240,230,0.5)" }
    const nInfra = res.l.filter((v) => v.statut === "INFRA").length
    const copier = (t: string) => { try { navigator.clipboard.writeText(t); setCopie(t); setTimeout(() => setCopie(""), 1500) } catch {} }
    const ouvrir = (nom: string) => { const p = plantes.find((x) => x.espece === nom); if (p) onOuvrir(p) }
    const pdf = () => {
        const w = window.open("", "_blank"); if (!w) return
        const lignes = vis.map((v, i) => `<tr${i % 2 ? ' class="z"' : ""}><td>${nomHtml(v.nom)}${v.n > 1 ? ` <small>×${v.n}</small>` : ""}</td><td>${echXml(v.libelle)}</td><td>${v.proposition ? nomHtml(v.proposition) : ""}</td><td><small>${echXml(v.note)}</small></td></tr>`).join("")
        w.document.write(`<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Vérification des noms · ${echXml(auteur)}</title><style>@page{size:A4 landscape;margin:12mm}body{font:9pt/1.35 Arial,sans-serif;color:#1a1a1a}h1{font:600 15pt Georgia,serif;margin:0 0 2pt}p{margin:0 0 8pt;color:#555}table{width:100%;border-collapse:collapse}th{text-align:left;font-size:7pt;text-transform:uppercase;letter-spacing:.05em;border-bottom:.8pt solid #111;padding:3pt}td{padding:3pt;border-bottom:.4pt solid #d6d0c8;vertical-align:top}tr.z td{background:#f3efe9}small{color:#666}tr{break-inside:avoid}</style></head><body><h1>Vérification des noms de cactus</h1><p>${echXml(auteur)} · index des taxons et synonymes de Joël Lodé (version en ligne 2026.2) · ${new Date().toLocaleDateString("fr-FR")} · nom d’achat conservé, nom accepté entre parenthèses</p><table><thead><tr><th style="width:30%">Nom actuel</th><th style="width:15%">Constat</th><th style="width:30%">Nom proposé</th><th>Explication</th></tr></thead><tbody>${lignes}</tbody></table></body></html>`)
        w.document.close(); setTimeout(() => { try { w.focus(); w.print() } catch {} }, 300)
    }
    return (
        <div style={{ ...box, border: `1px solid var(--cl-C-accent, ${C.accent})` }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline" }}>
                <h3 style={{ fontFamily: serif, fontSize: 22, margin: 0, fontWeight: 600 }}>Vérifier les noms de cactus</h3>
                <button onClick={onFermer} style={{ background: "none", border: "none", color: `var(--ct-C-mute, ${C.mute})`, fontSize: 22, cursor: "pointer", padding: 0 }} aria-label="Fermer">×</button>
            </div>
            <p style={{ margin: "6px 0 0", fontSize: 14, color: `var(--ct-C-mute, ${C.mute})` }}>Comparaison avec l’index des taxons et synonymes de Joël Lodé (version en ligne 2026.2) : {res.total} noms vérifiés, {res.l.length - nInfra} à revoir. Le nom d’achat est conservé et le nom accepté s’ajoute entre parenthèses. Rien n’est modifié dans votre collection : cliquez sur un nom pour ouvrir sa fiche et la corriger vous-même.</p>
            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14, marginTop: 10, cursor: "pointer" }}><input type="checkbox" style={coche} checked={infra} onChange={(e) => setInfra(e.target.checked)} />Afficher aussi les variétés et formes non distinguées par Lodé ({nInfra})</label>
            {lode === null && <p style={{ margin: "8px 0 0", fontSize: 13, color: `var(--ct-C-danger, ${C.danger})` }}>L’index complet n’a pas pu être chargé : vérification limitée aux noms acceptés, sans les synonymes.</p>}
            {vis.length === 0 ? <p style={{ margin: "14px 0 0", color: `var(--ct-C-accent, ${C.accent})` }}>Tous les noms sont conformes à l’index.</p> : (
                <div style={{ marginTop: 12, border: `1px solid var(--cl-C-line, ${C.line})`, maxHeight: "min(70vh, 620px)", overflow: "auto" }}>
                    <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 820 }}>
                        <thead><tr>{["Nom actuel", "Constat", "Nom proposé", "Explication"].map((t) => <th key={t} style={{ ...th, cursor: "default" }}>{t}</th>)}</tr></thead>
                        <tbody>{vis.map((v, i) => (
                            <tr key={v.nom} style={{ background: i % 2 ? ZEBRE : undefined }}>
                                <td style={{ ...td, whiteSpace: "normal", minWidth: 220 }}><button onClick={() => ouvrir(v.nom)} title="Ouvrir la fiche" style={{ background: "none", border: "none", padding: 0, color: `var(--ct-C-txt, ${C.txt})`, font: "inherit", fontSize: 14, textAlign: "left", cursor: "pointer", textDecoration: "underline", textDecorationColor: "var(--ct-rgba-246-240-230-0p3, rgba(246,240,230,0.3))", textUnderlineOffset: 3 }}><NomEspece p={{ espece: v.nom }} /></button>{v.n > 1 && <span style={{ color: `var(--ct-C-mute, ${C.mute})`, fontSize: 12 }}> ×{v.n}</span>}</td>
                                <td style={{ ...td, color: COUL[v.statut], fontWeight: 600, fontSize: 13, whiteSpace: "normal" }}>{v.libelle}</td>
                                <td style={{ ...td, whiteSpace: "normal", minWidth: 240, fontSize: 14 }}>{v.proposition ? <span style={{ display: "flex", gap: 8, alignItems: "baseline" }}><span style={{ flex: 1 }}><NomEspece p={{ espece: v.proposition }} /></span><button onClick={() => copier(v.proposition)} style={{ ...petit(), padding: "2px 8px", fontSize: 12 }} title="Copier le nom proposé">{copie === v.proposition ? "Copié" : "Copier"}</button></span> : <span style={{ color: `var(--ct-C-mute, ${C.mute})` }}>—</span>}</td>
                                <td style={{ ...td, whiteSpace: "normal", fontSize: 13, color: `var(--ct-C-mute, ${C.mute})`, minWidth: 220 }}>{v.note}</td>
                            </tr>
                        ))}</tbody>
                    </table>
                </div>
            )}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
                {vis.length > 0 && <button style={bouton(false)} onClick={pdf}>Liste en PDF</button>}
                <button style={bouton(false)} onClick={onFermer}>Fermer</button>
            </div>
        </div>
    )
}

// ---------- import d’une commande de graines ----------
function PanneauCommande({ plantes, genres, client, email, auteur, onFermer }: { plantes: Plante[]; genres: Genres; client: any; email: string; auteur: string; onFermer: (ok?: string) => void }) {
    const auj = new Date().toLocaleDateString("fr-FR")
    const [texte, setTexte] = React.useState("")
    const [force, setForce] = React.useState<"" | (typeof FOURNISSEURS)[number]>("")
    const [date, setDate] = React.useState(auj)
    const [methode, setMethode] = React.useState("Sachet")
    const [exclus, setExclus] = React.useState<Set<number>>(new Set())
    const [err, setErr] = React.useState("")
    const [occupe, setOccupe] = React.useState(false)
    const res = React.useMemo(() => (texte.trim() ? lireCommande(texte, force) : null), [texte, force])
    // numérotation des semis : « n° de session-rang » (7-01, 7-02…) ; même date qu’un semis existant = même session, à la suite
    const numSemis = React.useMemo(() => {
        const lots = plantes.filter((p) => p.statut === "semis" && /^\d+-\d+$/.test(p.code || ""))
        const ici = lots.filter((p) => p.semis === date.trim())
        const session = ici.length ? Number(ici[0].code!.split("-")[0]) : Math.max(0, ...lots.map((p) => Number(p.code!.split("-")[0]))) + 1
        const rang = Math.max(0, ...lots.filter((p) => Number(p.code!.split("-")[0]) === session).map((p) => Number(p.code!.split("-")[1]))) + 1
        return { session, rang }
    }, [plantes, date])
    const codeSemis = (k: number) => `${numSemis.session}-${String(numSemis.rang + k).padStart(2, "0")}`
    const prochain = numSemis.rang
    const retenus = res ? res.articles.filter((_, i) => !exclus.has(i)) : []
    const creer = async () => {
        if (!res || !retenus.length) return
        if (!/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(date.trim())) return setErr("Date du semis au format JJ/MM/AAAA.")
        setOccupe(true); setErr("")
        const lignes = retenus.map((a, i) => {
            const g = genreDe(a.nom), info = genres[g]
            return {
                email: email.toLowerCase(), auteur, espece: a.nom, genre: g || null, type: info?.[0] || (familleSucc(g) || (res.fournisseur === "Cono’s Paradise" ? "Aizoacées" : "Cactus")),
                statut: "semis", code: codeSemis(i), origine: a.loc || null, n_collecte: a.collect || null, reference: a.ref || null,
                fournisseur: res.fournisseur, semis: date.trim(), methode: methode || null, nb_graines: a.qte || null, substrat: 6,
                t_min: info?.[2]?.[0] ?? null, exposition: normExpo(info?.[2]?.[2]) || null, arrosage: info?.[2]?.[3] || null, exemplaires: 1,
            }
        })
        const { error } = await client.from("plantes").insert(lignes)
        setOccupe(false)
        if (error) setErr(error.message)
        else onFermer(`Semis du ${date.trim()} créé : ${lignes.length} lot${lignes.length > 1 ? "s" : ""} (n° ${codeSemis(0)} à ${codeSemis(lignes.length - 1)}).`)
    }
    return (
        <div style={{ ...box, border: `1px solid var(--cl-C-accent, ${C.accent})` }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline" }}>
                <h3 style={{ fontFamily: serif, fontSize: 22, margin: 0, fontWeight: 600 }}>Importer une commande de graines</h3>
                <button onClick={() => onFermer()} style={{ background: "none", border: "none", color: `var(--ct-C-mute, ${C.mute})`, fontSize: 22, cursor: "pointer", padding: 0 }} aria-label="Fermer">×</button>
            </div>
            <p style={{ margin: "6px 0 0", fontSize: 14, color: `var(--ct-C-mute, ${C.mute})` }}>Copiez le texte de la facture ou du courriel de commande (ADBLPS, SuccSeed, Köhres, Cono’s Paradise, Uhlig) et collez-le ici : un lot de semis est créé par graine commandée, numéroté à la suite de vos semis.</p>
            <textarea value={texte} onChange={(e) => { setTexte(e.target.value); setExclus(new Set()) }} rows={8} placeholder="Collez ici le texte de la commande…" style={{ ...champ, marginTop: 12, resize: "vertical", fontFamily: "ui-monospace, Menlo, monospace", fontSize: 13 }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 190px), 1fr))", gap: 12, marginTop: 12 }}>
                <div><label style={etiquette}>Fournisseur</label><select value={force} onChange={(e) => setForce(e.target.value as any)} style={champ}><option value="">{res ? `Détecté : ${res.fournisseur}` : "Détection automatique"}</option>{FOURNISSEURS.map((f) => <option key={f} value={f}>{f}</option>)}</select></div>
                <div><label style={etiquette}>Date du semis</label><input value={date} onChange={(e) => setDate(e.target.value)} placeholder="JJ/MM/AAAA" style={champ} /></div>
                <div><label style={etiquette}>Méthode</label><input value={methode} onChange={(e) => setMethode(e.target.value)} style={champ} /></div>
            </div>
            {res && (
                <div style={{ marginTop: 14, border: `1px solid var(--cl-C-line, ${C.line})`, maxHeight: 300, overflow: "auto" }}>
                    {res.articles.length === 0 ? <p style={{ margin: 0, padding: 12, color: `var(--ct-C-danger, ${C.danger})`, fontSize: 14 }}>Aucune graine reconnue. Vérifiez le fournisseur ou collez le texte complet de la commande.</p> : (
                        <table style={{ borderCollapse: "collapse", width: "100%", minWidth: 640 }}>
                            <thead><tr>{["", "N°", "Espèce", "Graines", "Réf.", "N° collecte", "Localité"].map((t) => <th key={t} style={{ ...th, cursor: "default" }}>{t}</th>)}</tr></thead>
                            <tbody>{res.articles.map((a, i) => {
                                const pris = !exclus.has(i), n = pris ? codeSemis(res.articles.slice(0, i).filter((_, j) => !exclus.has(j)).length) : null
                                return (
                                    <tr key={i} style={{ opacity: pris ? 1 : 0.45, background: i % 2 ? ZEBRE : undefined }}>
                                        <td style={td}><input type="checkbox" style={coche} checked={pris} onChange={() => setExclus((x) => { const s = new Set(x); s.has(i) ? s.delete(i) : s.add(i); return s })} /></td>
                                        <td style={td}>{n ?? ""}</td>
                                        <td style={{ ...td, whiteSpace: "normal" }}><NomEspece p={{ espece: a.nom }} /></td>
                                        <td style={td}>{a.qte}</td><td style={td}>{a.ref}</td><td style={td}>{a.collect}</td><td style={{ ...td, whiteSpace: "normal" }}>{a.loc}</td>
                                    </tr>
                                )
                            })}</tbody>
                        </table>
                    )}
                </div>
            )}
            {err && <p style={{ margin: "12px 0 0", color: `var(--ct-C-danger, ${C.danger})`, fontSize: 14 }}>{err}</p>}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
                <button style={bouton()} onClick={creer} disabled={occupe || !retenus.length}>{occupe ? "Création…" : `Créer le semis (${retenus.length} lot${retenus.length > 1 ? "s" : ""})`}</button>
                <button style={bouton(false)} onClick={() => onFermer()}>Annuler</button>
            </div>
        </div>
    )
}

// ---------- panneau des étiquettes ----------
// Le mélange 6 ne sert qu’au semis : une plante repiquée passe au mélange 1 à 5 de son genre.
const subEtiquette = (p: Plante, genres: Genres): number | null => {
    const v = Number(p.substrat)
    if (v >= 1 && v <= 5) return v
    const g = Number(genres[genreDe(p.espece)]?.[2]?.[1])
    return g >= 1 && g <= 5 ? g : null
}
type SourceEtq = "collection" | "tout" | "semis" | "affichee"
const Etape = ({ n, titre, children }: { n: number; titre: string; children: React.ReactNode }) => (
    <div style={{ marginTop: 18 }}>
        <div style={{ display: "flex", gap: 10, alignItems: "baseline", marginBottom: 10 }}><span style={{ fontFamily: serif, fontSize: 20, color: `var(--ct-C-accent, ${C.accent})`, lineHeight: 1 }}>{n}</span><span style={{ fontWeight: 600, fontSize: 16 }}>{titre}</span></div>
        {children}
    </div>
)
// une info d’étiquette à vérifier : valeur de la fiche (grisée), proposée d’après le genre (OK pour la retenir) ou inconnue (en rouge)
const INFOS_VERIF: [string, string][] = [["pays", "Pays"], ["temp", "T min °C"], ["substrat", "Substrat"], ["expo", "Exposition"]]
function ChampVerif({ k, x, p, choixPays, retenir, occupe, grille }: { grille?: boolean; k: string; x: { etat: string; v: any; aff: string }; p: Plante; choixPays: string[]; retenir: (p: Plante, k: string, v: any) => void; occupe: boolean }) {
    const [v, setV] = React.useState<string>(x.etat === "genre" ? String(x.v) : "")
    const lib = ({ pays: "Pays", temp: "T min °C", substrat: "Substrat", expo: "Exposition" } as Record<string, string>)[k]
    const bord = x.etat === "manque" ? C.danger : C.line
    const st: React.CSSProperties = { ...champ, padding: "7px 8px", fontSize: 16, width: 0, flex: "1 1 auto", minWidth: 0, borderColor: bord }
    const larg = ({ pays: 186, temp: 150, substrat: 200, expo: 180 } as Record<string, number>)[k]
    const valider = () => v.trim() && retenir(p, k, k === "substrat" ? Number(v) : v.trim())
    return (
        <span style={{ display: "flex", flexDirection: "column", gap: 3, width: grille ? "auto" : larg, maxWidth: "100%", minWidth: 0, flex: "0 1 auto" }}>
            <span title={x.etat === "genre" ? "Valeur proposée d’après le genre : OK pour l’enregistrer dans la fiche" : undefined} style={{ fontSize: 11.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0, color: x.etat === "manque" ? `var(--ct-C-danger, ${C.danger})` : `var(--ct-C-mute, ${C.mute})` }}>{grille ? (x.etat === "genre" ? "proposé (genre)" : x.etat === "manque" ? "inconnu" : "dans la fiche") : <>{lib}{x.etat === "genre" ? " · proposé" : x.etat === "manque" ? " · inconnu" : ""}</>}</span>
            {x.etat === "fiche" ? <span style={{ fontSize: 13.5, color: `var(--ct-C-mute, ${C.mute})`, padding: "7px 0" }}>{x.aff}</span> : <span style={{ display: "flex", gap: 6 }}>
                {k === "substrat" ? <select value={v} onChange={(e) => setV(e.target.value)} style={st}><option value="">—</option>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} · {SUB_COURT[n]}</option>)}</select>
                    : k === "expo" ? <select value={v} onChange={(e) => setV(e.target.value)} style={st}>{EXPOS.map((n) => <option key={n} value={n}>{n}</option>)}</select>
                    : <><input value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") valider() }} placeholder="?" list={k === "pays" ? `pv-${p.id}` : undefined} inputMode={k === "temp" ? "numeric" : undefined} style={st} />{k === "pays" && <datalist id={`pv-${p.id}`}>{choixPays.map((c) => <option key={c} value={c} />)}</datalist>}</>}
                <button style={{ ...petit(), padding: "6px 10px" }} disabled={occupe || !v.trim()} onClick={valider} title="Enregistrer dans la fiche">OK</button>
            </span>}
        </span>
    )
}
function PanneauEtiquettes({ etroit, liste, plantes, vue, auteur, genres, client, onMaj, onFermer }: { etroit: boolean; liste: Plante[]; plantes: Plante[]; vue: Vue; auteur: string; genres: Genres; client: any; onMaj: () => void; onFermer: () => void }) {
    // une seule sélection, qui se garde quand on change d'onglet : on peut mélanger collection et semis sur une planche
    const [onglet, setOnglet] = React.useState<SourceEtq>(vue === "semis" ? "semis" : "collection")
    const [recherche, setRecherche] = React.useState("")
    const parNom = (l: Plante[]) => [...l].sort((a, b) => a.espece.localeCompare(b.espece))
    const semisTries = React.useMemo(() => plantes.filter((p) => p.statut === "semis").sort((a, b) => cleDate(b.semis).localeCompare(cleDate(a.semis)) || a.espece.localeCompare(b.espece)), [plantes])
    // même collection que la liste : plantes achetées + semis de plus d’un an avec un vivant, dans l’ordre des numéros
    const parNumero = (l: Plante[]) => [...l].sort((a, b) => (a.code || "~").localeCompare(b.code || "~", "fr", { numeric: true }) || a.espece.localeCompare(b.espece))
    const collectionTriee = React.useMemo(() => parNumero(plantes.filter((p) => p.statut !== "semis" || semisVivant(p))), [plantes])
    const src = onglet === "affichee" ? liste : onglet === "semis" ? semisTries : collectionTriee
    // valeurs complétées depuis ce panneau (déjà enregistrées dans les fiches) : appliquées tout de suite, sans attendre le rechargement
    const [edits, setEdits] = React.useState<Record<string, Partial<Plante>>>({})
    const [verifTout, setVerifTout] = React.useState(false)
    const [occupeVerif, setOccupeVerif] = React.useState(false)
    const lots = React.useMemo(() => {
        const m = new Map<string, number>()
        for (const p of semisTries) if (p.semis) m.set(p.semis, (m.get(p.semis) || 0) + 1)
        return [...m.entries()].sort((a, b) => cleDate(b[0]).localeCompare(cleDate(a[0])))
    }, [semisTries])
    const [lot, setLot] = React.useState("")
    const [sansLevee, setSansLevee] = React.useState(true)
    const [selon, setSelon] = React.useState(false)
    const [debut, setDebut] = React.useState(1)
    const [contours, setContours] = React.useState(true)
    const [police, setPolice] = React.useState(() => { try { return localStorage.getItem("acs-etiquettes-police") || "swiss" } catch { return "swiss" } })
    const [masquer, setMasquer] = React.useState<string[]>(() => { try { const v = JSON.parse(localStorage.getItem("acs-etiquettes-masquer") || "[]"); return Array.isArray(v) ? v : [] } catch { return [] } })
    const basculerInfo = (k: string) => setMasquer((m) => { const n = m.includes(k) ? m.filter((x) => x !== k) : [...m, k]; try { localStorage.setItem("acs-etiquettes-masquer", JSON.stringify(n)) } catch {} ; return n })
    const choisirPolice = (v: string) => { setPolice(v); try { localStorage.setItem("acs-etiquettes-police", v) } catch {} }
    const [choix, setChoix] = React.useState<Set<string>>(() => new Set())
    const [msg, setMsg] = React.useState("")
    const mort = (p: Plante) => p.statut === "semis" && ((p.nb_vivants != null && p.nb_vivants === 0) || (p.nb_vivants == null && p.nb_leves === 0))
    const rq = recherche.trim().toLowerCase()
    // ce qui est affiché dans la liste à cocher (onglet, lot, recherche)
    const base = src.filter((p) => (onglet !== "semis" || !lot || p.semis === lot) && !(sansLevee && mort(p)) && (!rq || [p.espece, p.n_collecte, p.code, p.origine].some((v) => (v || "").toLowerCase().includes(rq))))
    // ce qui sera imprimé : toutes les plantes cochées, collection puis semis, quel que soit l'onglet affiché
    const coches = [...new Map([...collectionTriee, ...semisTries].filter((p) => choix.has(p.id!)).map((p) => [p.id, edits[p.id!] ? { ...p, ...edits[p.id!] } : p])).values()]
    const nbCol = coches.filter((p) => p.statut !== "semis").length, nbSem = coches.length - nbCol
    // ---- vérification des infos imprimées : une seule règle pour tout le panneau ----
    // « fiche » : la valeur vient de la fiche ; « genre » : proposée d’après le genre (à confirmer) ; « manque » : rien, s’imprime avec « ? » ou sans picto
    const tempProp = (p: Plante) => tempEtiquette(p) ?? genres[genreDe(p.espece)]?.[2]?.[0] ?? null
    type Etat = { etat: "fiche" | "genre" | "manque"; v: any; aff: string }
    const etats = (p: Plante): Record<string, Etat> => {
        const o: Record<string, Etat> = {}
        if (!masquer.includes("pays")) { const f = paysDe(p.origine), g = paysPlante(p, genres); o.pays = f ? { etat: "fiche", v: f, aff: f } : g ? { etat: "genre", v: g, aff: g } : { etat: "manque", v: null, aff: "" } }
        if (!masquer.includes("temp")) { const g = tempProp(p); o.temp = p.t_min != null ? { etat: "fiche", v: p.t_min, aff: `${p.t_min} °C` } : g != null ? { etat: "genre", v: g, aff: `${g} °C` } : { etat: "manque", v: null, aff: "" } }
        if (!masquer.includes("substrat")) { const f = Number(p.substrat), g = subEtiquette({ ...p, substrat: null }, genres)
            o.substrat = f >= 1 && f <= 5 ? { etat: "fiche", v: f, aff: SUB_COURT[f] } : f === 6 && g ? { etat: "fiche", v: g, aff: SUB_COURT[g] } : g ? { etat: "genre", v: g, aff: SUB_COURT[g] } : { etat: "manque", v: null, aff: "" } }
        if (!masquer.includes("expo")) { const g = expoEtiquette(p); o.expo = p.exposition ? { etat: "fiche", v: p.exposition, aff: normExpo(p.exposition) || p.exposition } : { etat: "genre", v: g, aff: g } }
        return o
    }
    const aVoir = coches.map((p) => ({ p, e: etats(p) })).filter((x) => Object.values(x.e).some((e) => e.etat !== "fiche"))
    const nbManque = aVoir.reduce((n, x) => n + Object.values(x.e).filter((e) => e.etat === "manque").length, 0)
    const nbGenre = aVoir.reduce((n, x) => n + Object.values(x.e).filter((e) => e.etat === "genre").length, 0)
    // enregistrement dans la fiche : on ne remplit que des champs vides ; le pays s’ajoute à la suite d’une localité existante
    const champsDe = (p: Plante, k: string, v: any): Partial<Plante> | null => {
        if (v == null || v === "") return null
        if (k === "pays") { const t = String(v).trim(); if (!t) return null; const loc = (p.origine || "").trim(); return { origine: loc ? `${loc}, ${t}` : t } }
        if (k === "temp") { const n = Number(String(v).replace(",", ".").replace("−", "-")); return isNaN(n) ? null : { t_min: n } }
        if (k === "substrat") { const n = Number(v); return n >= 1 && n <= 5 ? { substrat: n } : null }
        if (k === "expo") return EXPOS.includes(v) ? { exposition: v } : null
        return null
    }
    const sauver = async (lots: [Plante, Partial<Plante>][]) => {
        if (!lots.length) return
        setOccupeVerif(true); setMsg("")
        let err = ""
        for (const [p, ch] of lots) {
            const { error } = await client.from("plantes").update(ch).eq("id", p.id)
            if (error) { err = error.message; break }
            setEdits((m) => ({ ...m, [p.id!]: { ...m[p.id!], ...ch } }))
        }
        setOccupeVerif(false)
        if (err) setMsg("Enregistrement impossible : " + err)
        onMaj()
    }
    const retenir = (p: Plante, k: string, v: any) => { const ch = champsDe(p, k, v); if (ch) sauver([[p, ch]]) }
    const retenirTout = () => sauver(aVoir.map(({ p, e }) => {
        let ch: Partial<Plante> = {}
        for (const [k, x] of Object.entries(e)) if (x.etat === "genre") ch = { ...ch, ...(champsDe({ ...p, ...ch }, k, x.v) || {}) }
        return [p, ch] as [Plante, Partial<Plante>]
    }).filter(([, ch]) => Object.keys(ch).length))
    const items = coches.map((p) => ({ ...p, _pays: paysPlante(p, genres), _sub: subEtiquette(p, genres), _t: tempProp(p) } as Plante)).flatMap((p) => Array(Math.max(1, Math.min(50, selon ? (p.statut === "semis" ? p.nb_vivants ?? p.nb_leves ?? 1 : p.exemplaires ?? 1) : 1))).fill(p))
    const bascule = (id: string) => setChoix((c) => { const n = new Set(c); n.has(id) ? n.delete(id) : n.add(id); return n })
    const cocherAffiches = (oui: boolean) => setChoix((c) => { const n = new Set(c); for (const p of base) oui ? n.add(p.id!) : n.delete(p.id!); return n })
    const tousCoches = base.length > 0 && base.every((p) => choix.has(p.id!))
    const imprimer = () => {
        if (!items.length) return setMsg("Aucune étiquette à imprimer.")
        const titre = nbCol && nbSem ? "Collection et semis" : nbSem ? (lots.length && coches.every((p) => p.semis === coches[0].semis) ? `Semis du ${coches[0].semis}` : "Semis") : "Collection"
        if (!ouvrirImpression(items, { debut, contours, titre, auteur, police, masquer })) setMsg("Le navigateur a bloqué la fenêtre d’impression : autorisez les fenêtres pour ce site.")
        else setMsg("")
    }
    const ligne: React.CSSProperties = { display: "flex", gap: 8, alignItems: "center", fontSize: 14, cursor: "pointer" }
    return (
        <div style={{ ...box, border: `1px solid var(--cl-C-accent, ${C.accent})` }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "baseline" }}>
                <h3 style={{ fontFamily: serif, fontSize: 22, margin: 0, fontWeight: 600 }}>Étiquettes à piquer</h3>
                <button onClick={onFermer} style={{ background: "none", border: "none", color: `var(--ct-C-mute, ${C.mute})`, fontSize: 22, cursor: "pointer", padding: 0 }} aria-label="Fermer">×</button>
            </div>
            <p style={{ margin: "6px 0 0", fontSize: 14, color: `var(--ct-C-mute, ${C.mute})` }}>Planche A4 de 44 étiquettes (gabarit LINAD). Cochez les plantes à imprimer, de la collection comme des semis : la sélection se garde quand on change d’onglet.</p>

            <Etape n={1} titre="Choisir les plantes">
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {([["collection", `Collection (${collectionTriee.length})`], ["semis", `Semis (${semisTries.length})`], ["affichee", `Liste affichée (${liste.length})`]] as [SourceEtq, string][]).map(([k, t]) => (
                        <button key={k} onClick={() => { setOnglet(k); setLot("") }} style={{ ...petit(), background: onglet === k ? `var(--cb-C-accent, ${C.accent})` : "transparent", color: onglet === k ? `var(--ct-C-accentDark, ${C.accentDark})` : `var(--ct-C-txt, ${C.txt})`, borderColor: onglet === k ? `var(--cl-C-accent, ${C.accent})` : `var(--cl-C-line, ${C.line})`, fontWeight: onglet === k ? 600 : 400 , flex: "1 1 auto", justifyContent: "center", textAlign: "center", padding: "8px 10px", lineHeight: 1.25}}>{t}</button>))}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 230px), 1fr))", gap: 10, marginTop: 10 }}>
                    <input value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Rechercher (nom, n° de collecte, localité…)" style={champ} aria-label="Rechercher une plante" />
                    {onglet === "semis" && lots.length > 0 && <select value={lot} onChange={(e) => setLot(e.target.value)} style={champ} aria-label="Lot de semis"><option value="">Tous les lots</option>{lots.map(([d, n]) => <option key={d} value={d}>Semis du {d} ({n})</option>)}</select>}
                    <label style={{ ...ligne, alignSelf: "center" }}><input type="checkbox" style={coche} checked={sansLevee} onChange={(e) => setSansLevee(e.target.checked)} />Masquer les semis sans plant vivant</label>
                </div>
                <div style={{ marginTop: 10, border: `1px solid var(--cl-C-line, ${C.line})`, maxHeight: 300, overflowY: "auto" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, padding: "8px 12px", borderBottom: `1px solid var(--cl-C-line, ${C.line})`, fontSize: 13, color: `var(--ct-C-mute, ${C.mute})`, position: "sticky", top: 0, background: `var(--cb-C-panel, ${C.panel})`, zIndex: 1 }}>
                        <label style={{ ...ligne, fontSize: 13 }}><input type="checkbox" style={coche} checked={tousCoches} onChange={(e) => cocherAffiches(e.target.checked)} />Tout cocher ({base.length} affichée{base.length > 1 ? "s" : ""})</label>
                    </div>
                    {!base.length && <p style={{ margin: 0, padding: "10px 12px", fontSize: 14, color: `var(--ct-C-mute, ${C.mute})` }}>Aucune plante ne correspond.</p>}
                    {base.slice(0, 800).map((p) => (
                        <label key={p.id} style={{ ...ligne, padding: "6px 12px", borderBottom: `1px solid var(--cl-C-line, ${C.line})`, background: choix.has(p.id!) ? "var(--cb-rgba-155-189-138-0p1, rgba(155,189,138,0.10))" : undefined }}>
                            <input type="checkbox" style={coche} checked={choix.has(p.id!)} onChange={() => bascule(p.id!)} />
                            {/* nom sur toute la largeur, détails en dessous, numéro à droite */}
                            <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 1 }}>
                                <NomEspece p={p} />
                                {(() => { const d = [p.n_collecte, p.statut === "semis" ? "semé le " + (p.semis || "?") : p.acquis ? "acquise en " + p.acquis : "", paysPlante(p, genres)].filter(Boolean).join(" · "); return d ? <span style={{ fontSize: 12, color: `var(--ct-C-mute, ${C.mute})` }}>{d}</span> : null })()}
                            </span>
                            {p.code && <span style={{ fontSize: 12.5, color: `var(--ct-C-mute, ${C.mute})`, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", alignSelf: "stretch", display: "flex", alignItems: "center", paddingLeft: 10, marginLeft: 2, borderLeft: `1px solid var(--cl-C-line, ${C.line})`, minWidth: 44, justifyContent: "flex-end" }}>{p.code}</span>}
                        </label>
                    ))}
                </div>
            </Etape>

            <div style={{ marginTop: 14, padding: "12px 14px", border: `1px solid ${coches.length ? `var(--cl-C-accent, ${C.accent})` : `var(--cl-C-line, ${C.line})`}`, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                <span style={{ fontSize: 15, flex: 1, minWidth: 200 }}>{coches.length
                    ? <><b>{coches.length} plante{coches.length > 1 ? "s" : ""} sélectionnée{coches.length > 1 ? "s" : ""}</b><span style={{ color: `var(--ct-C-mute, ${C.mute})` }}>{" · "}{[nbCol ? `${nbCol} de la collection` : "", nbSem ? `${nbSem} semis` : ""].filter(Boolean).join(" et ")}{" → "}{items.length} étiquette{items.length > 1 ? "s" : ""}</span></>
                    : <span style={{ color: `var(--ct-C-mute, ${C.mute})` }}>Aucune plante sélectionnée : cochez-les dans la liste ci-dessus.</span>}</span>
                {coches.length > 0 && <button style={petit()} onClick={() => setChoix(new Set())}>Vider la sélection</button>}
            </div>

            <Etape n={2} titre="Mise en page">
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 230px), 1fr))", gap: 12 }}>
                    <div><label style={etiquette}>Commencer à l’étiquette</label><input type="number" min={1} max={44} value={debut} onChange={(e) => setDebut(Math.max(1, Math.min(44, Number(e.target.value) || 1)))} style={champ} /><div style={{ fontSize: 12, color: `var(--ct-C-mute, ${C.mute})`, marginTop: 4 }}>Pour finir une planche entamée (1 à 22 à gauche, 23 à 44 à droite).</div></div>
                    <div><label style={etiquette}>Police du texte</label><select value={police} onChange={(e) => choisirPolice(e.target.value)} style={champ}>{POLICES_ETQ.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select><div style={{ fontSize: 12, color: `var(--ct-C-mute, ${C.mute})`, marginTop: 4 }}>Le reste de l’étiquette ne change pas.</div></div>
                    <div style={{ display: "grid", gap: 8, alignContent: "start", paddingTop: 18 }}>
                        <label style={ligne}><input type="checkbox" style={coche} checked={selon} onChange={(e) => setSelon(e.target.checked)} />Une étiquette par plant (exemplaires ou vivants)</label>
                        <label style={ligne}><input type="checkbox" style={coche} checked={contours} onChange={(e) => setContours(e.target.checked)} />Imprimer les traits de découpe</label>
                    </div>
                    <div style={{ gridColumn: "1 / -1" }}>
                        <div style={{ fontSize: 13, color: `var(--ct-C-mute, ${C.mute})`, margin: "4px 0 6px" }}>Infos imprimées sur l’étiquette</div>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 18px" }}>
                            {INFOS_ETQ.map(([k, t]) => <label key={k} style={ligne}><input type="checkbox" style={coche} checked={!masquer.includes(k)} onChange={() => basculerInfo(k)} />{t}</label>)}
                        </div>
                        {masquer.includes("substrat") && <div style={{ fontSize: 12.5, color: `var(--ct-C-mute, ${C.mute})`, marginTop: 6 }}>Sans le rond du substrat, le texte prend sa place.</div>}
                    </div>
                </div>
            </Etape>
            {coches.length > 0 && <Etape n={3} titre="Vérifier les infos imprimées">
                {!aVoir.length ? <p style={{ margin: 0, fontSize: 14, color: `var(--ct-C-mute, ${C.mute})` }}>Toutes les infos imprimées viennent des fiches.</p> : <>
                    <p style={{ margin: 0, fontSize: 14, color: `var(--ct-C-mute, ${C.mute})` }}>
                        {aVoir.length} étiquette{aVoir.length > 1 ? "s" : ""} sur {coches.length} {aVoir.length > 1 ? "ont" : "a"} une info absente de la fiche
                        {nbGenre ? <> : <span style={{ color: `var(--ct-C-txt, ${C.txt})` }}>{nbGenre} proposée{nbGenre > 1 ? "s" : ""} d’après le genre, à confirmer</span></> : null}
                        {nbManque ? <>{nbGenre ? " et " : " : "}<span style={{ color: `var(--ct-C-danger, ${C.danger})` }}>{nbManque} inconnue{nbManque > 1 ? "s" : ""}</span> (imprimée{nbManque > 1 ? "s" : ""} avec « ? » ou sans picto)</> : null}.
                        {" "}Complétez ici : c’est enregistré dans la fiche. Une info qu’on ne veut pas imprimer se décoche à l’étape 2.
                    </p>
                    {nbGenre > 0 && <button style={{ ...petit(), marginTop: 10 }} disabled={occupeVerif} onClick={retenirTout}>{occupeVerif ? "Enregistrement…" : nbGenre > 1 ? `Retenir les ${nbGenre} valeurs proposées` : "Retenir la valeur proposée"}</button>}
                    {(() => {
                        const cles = INFOS_VERIF.filter(([k]) => aVoir.some((x) => x.e[k]))
                        const cp = (p: Plante) => (genres[genreDe(p.espece)]?.[3] || "").split("|").map((t) => t.trim()).filter(Boolean)
                        const nom = (p: Plante) => <span style={{ minWidth: 0, fontSize: 14 }}><NomEspece p={p} />{p.code ? <span style={{ color: `var(--ct-C-mute, ${C.mute})`, fontSize: 12.5 }}> · {p.code}</span> : null}{p.origine && !paysDe(p.origine) ? <span style={{ display: "block", fontSize: 12, color: `var(--ct-C-mute, ${C.mute})` }}>Localité : {p.origine}</span> : null}</span>
                        const lignes = aVoir.slice(0, verifTout ? 1000 : 150)
                        // ordinateur : un tableau aligné (une colonne par info) ; téléphone : une carte par étiquette
                        const modele = `minmax(180px, 1.2fr) ${cles.map(([k]) => (k === "temp" ? "minmax(110px, 0.6fr)" : "minmax(160px, 1fr)")).join(" ")}`
                        return <div style={{ marginTop: 10, border: `1px solid var(--cl-C-line, ${C.line})`, maxHeight: verifTout ? "none" : 460, overflowY: "auto" }}>
                            {!etroit && <div style={{ display: "grid", gridTemplateColumns: modele, gap: 14, padding: "8px 12px", borderBottom: `1px solid var(--cl-C-line, ${C.line})`, fontSize: 12, color: `var(--ct-C-mute, ${C.mute})`, position: "sticky", top: 0, background: `var(--cb-C-panel, ${C.panel})`, zIndex: 1 }}>
                                <span>Plante</span>{cles.map(([k, t]) => <span key={k}>{t}</span>)}
                            </div>}
                            {lignes.map(({ p, e }, i) => (
                                <div key={p.id} style={etroit ? { display: "flex", flexWrap: "wrap", gap: "8px 14px", padding: "10px 12px", borderTop: i ? `1px solid ${C.line}` : "none", background: i % 2 ? ZEBRE : undefined } : { display: "grid", gridTemplateColumns: modele, gap: 14, alignItems: "end", padding: "10px 12px", borderTop: i ? `1px solid ${C.line}` : "none", background: i % 2 ? ZEBRE : undefined }}>
                                    {etroit ? <span style={{ flex: "1 1 100%" }}>{nom(p)}</span> : <span style={{ alignSelf: "center" }}>{nom(p)}</span>}
                                    {cles.map(([k]) => e[k] ? <ChampVerif key={k + (e[k].etat === "fiche" ? "f" : "")} grille={!etroit} k={k} x={e[k]} p={p} choixPays={cp(p)} retenir={retenir} occupe={occupeVerif} /> : <span key={k} />)}
                                </div>
                            ))}
                        </div>
                    })()}
                    {aVoir.length > 150 && !verifTout && <button style={{ ...petit(), marginTop: 8 }} onClick={() => setVerifTout(true)}>Afficher les {aVoir.length} étiquettes</button>}
                </>}
            </Etape>}
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginTop: 16 }}>
                <button style={{ ...bouton(), whiteSpace: "normal", textAlign: "left", maxWidth: "100%" }} onClick={() => imprimer()} disabled={!items.length}>Aperçu et impression ({items.length} étiquette{items.length > 1 ? "s" : ""}, {Math.max(1, Math.ceil((items.length + debut - 1) / 44))} planche{Math.ceil((items.length + debut - 1) / 44) > 1 ? "s" : ""})</button>
                {msg && <span style={{ fontSize: 14, color: `var(--ct-C-danger, ${C.danger})` }}>{msg}</span>}
            </div>
        </div>
    )
}

// ---------- mode d’emploi de l’import ----------
function AideImport({ onModele, onFermer }: { onModele: () => void; onFermer: () => void }) {
    const etape = (n: number, titre: string, texte: React.ReactNode) => (
        <div style={{ display: "grid", gridTemplateColumns: "28px minmax(0, 1fr)", gap: 10, padding: "10px 0", borderTop: `1px solid var(--cl-C-line, ${C.line})` }}>
            <span style={{ fontFamily: serif, fontSize: 20, color: `var(--ct-C-accent, ${C.accent})`, lineHeight: 1.2 }}>{n}</span>
            <div><div style={{ fontWeight: 600, fontSize: 15 }}>{titre}</div><div style={{ fontSize: 14, color: `var(--ct-C-mute, ${C.mute})`, marginTop: 2 }}>{texte}</div></div>
        </div>
    )
    return (
        <div style={{ marginTop: 16, border: `1px solid var(--cl-C-line, ${C.line})`, background: `var(--cb-C-bg, ${C.bg})`, padding: "16px 18px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, marginBottom: 6 }}>
                <span style={{ fontFamily: serif, fontSize: 20, fontWeight: 600 }}>Comment importer sa collection ?</span>
                <button onClick={onFermer} style={{ background: "none", border: "none", color: `var(--ct-C-mute, ${C.mute})`, fontSize: 22, cursor: "pointer", padding: 0 }} aria-label="Fermer">×</button>
            </div>
            {etape(1, "Téléchargez le modèle", <>Un fichier Excel avec les bonnes colonnes, deux lignes d’exemple et un onglet « Mode d’emploi ». <button onClick={onModele} style={{ ...petit(true), marginTop: 8, display: "inline-block" }}>Télécharger le modèle Excel</button></>)}
            {etape(2, "Remplissez une ligne par plante", <>Seule la colonne <strong>Espèce</strong> est obligatoire. Mettez <em>Semis</em> dans la colonne Liste pour un lot de graines. Exposition : Soleil, Mi-ombre ou Ombre (ou ☀️ ⛅ ☁️) ; substrat : 1 à 6 (les mélanges de l’article sur les substrats) ; arrosage : 1 à 3 gouttes ; T(°C) : la température minimale.</>)}
            {etape(3, "Importez le fichier", <>Bouton <strong>Importer Excel</strong> ci-dessus. Un aperçu montre ce qui sera ajouté avant d’enregistrer ; les lignes déjà présentes ne sont pas dupliquées.</>)}
            {etape(4, "Vous avez déjà votre propre tableau ?", <>Importez-le tel quel : les colonnes sont reconnues par leur titre (Espèce ou Nom, Origine, T(°C), Semis, Acquis, N° collecte, Taux « 13/20 »…). Si une colonne n’est pas lue, renommez son titre comme dans le modèle.</>)}
            <div style={{ fontSize: 13, color: `var(--ct-C-mute, ${C.mute})`, borderTop: `1px solid var(--cl-C-line, ${C.line})`, paddingTop: 10 }}>Pour sauvegarder ou partager votre collection, <strong style={{ color: `var(--ct-C-txt, ${C.txt})` }}>Exporter Excel</strong> produit un fichier au même format, réimportable.</div>
        </div>
    )
}

// ---------- aperçu avant import ----------
function ApercuImport({ imp, onAnnuler, onValider }: { imp: { lignes: Plante[]; maj: { id: string; t_min: number }[]; ignores: string[]; doublons: number }; onAnnuler: () => void; onValider: () => void }) {
    const nC = imp.lignes.filter((p) => p.statut === "collection").length, nS = imp.lignes.length - nC
    return (
        <div style={{ ...box, border: `1px solid var(--cl-C-accent, ${C.accent})` }}>
            <h3 style={{ fontFamily: serif, fontSize: 22, margin: "0 0 8px", fontWeight: 600 }}>Aperçu de l’import</h3>
            <p style={{ margin: 0, fontSize: 14 }}>
                {imp.lignes.length} plante{imp.lignes.length > 1 ? "s" : ""} à ajouter ({nC} en collection, {nS} en semis)
                {imp.maj.length ? `, ${imp.maj.length} température${imp.maj.length > 1 ? "s" : ""} minimale${imp.maj.length > 1 ? "s" : ""} à mettre à jour` : ""}.
                {imp.doublons ? ` ${imp.doublons} ligne${imp.doublons > 1 ? "s" : ""} déjà présente${imp.doublons > 1 ? "s" : ""} ignorée${imp.doublons > 1 ? "s" : ""}.` : ""}
            </p>
            {imp.ignores.length > 0 && <p style={{ margin: "6px 0 0", fontSize: 13, color: `var(--ct-C-mute, ${C.mute})` }}>Non reconnu : {imp.ignores.slice(0, 6).join(" ; ")}{imp.ignores.length > 6 ? "…" : ""}</p>}
            {imp.lignes.length > 0 && (
                <div style={{ overflowX: "auto", marginTop: 12, border: `1px solid var(--cl-C-line, ${C.line})`, maxHeight: 300 }}>
                    <table style={{ borderCollapse: "collapse", width: "100%" }}>
                        <thead><tr>{["Espèce", "Liste", "Type", "Origine", "T min", "Semis", "Acquis", "Levées"].map((t) => <th key={t} style={{ ...th, cursor: "default" }}>{t}</th>)}</tr></thead>
                        <tbody>{imp.lignes.slice(0, 50).map((p, i) => (
                            <tr key={i} style={{ background: i % 2 ? ZEBRE : undefined }}>
                                <td style={{ ...td, whiteSpace: "normal" }}><NomEspece p={p} /></td><td style={td}>{p.statut === "semis" ? "Semis" : "Collection"}</td><td style={td}>{p.type ? typeP(p.type, p.genre || p.espece) : ""}</td><td style={td}>{p.origine}</td>
                                <td style={td}>{p.t_min != null ? `${p.t_min} °C` : ""}</td><td style={td}>{p.semis}</td><td style={td}>{p.acquis}</td><td style={td}>{p.nb_graines ? `${p.nb_leves ?? 0}/${p.nb_graines}` : ""}</td>
                            </tr>))}</tbody>
                    </table>
                </div>
            )}
            {imp.lignes.length > 50 && <p style={{ margin: "6px 0 0", fontSize: 13, color: `var(--ct-C-mute, ${C.mute})` }}>… et {imp.lignes.length - 50} autres lignes.</p>}
            <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
                <button style={bouton()} onClick={onValider} disabled={!imp.lignes.length && !imp.maj.length}>Importer</button>
                <button style={bouton(false)} onClick={onAnnuler}>Annuler</button>
            </div>
        </div>
    )
}

// ---------- lecture d’un classeur Excel ----------
const ALIAS: Record<string, string[]> = {
    espece: ["espece", "espèce", "nom", "taxon", "plante", "nom scientifique", "espece / variete"],
    code: ["n°", "no", "numero", "n° perso", "code", "inventaire", "etiquette", "n° personnel"],
    type: ["type", "famille", "groupe"],
    statut: ["liste"],
    origine: ["origine", "localisation", "localite", "provenance geographique", "pays"],
    n_collecte: ["n° collect", "n° collecte", "collecte", "numero de terrain", "field number", "n° de collecte"],
    reference: ["ref.", "ref", "reference", "réf.", "réf"],
    fournisseur: ["achat", "producteur", "fournisseur", "vendeur", "source", "achat, don"],
    semis: ["semis", "date de semis", "seme le", "semé le"],
    methode: ["methode", "méthode"],
    nb_graines: ["graines", "nb graines", "graines semees", "nombre de graines"],
    nb_leves: ["levees", "levées", "leves", "nb levees"],
    taux: ["taux"],
    nb_vivants: ["vivants", "survivants"],
    acquis: ["acquis", "acquisition", "date d'acquisition", "acquis le"],
    rempotage: ["rempotage"],
    exposition: ["exposition", "expo"],
    substrat: ["substrat"],
    t_min: ["t(°c)", "t (°c)", "t°", "t min", "temperature", "rusticite", "t°c", "tmin", "t(c)"],
    arrosage: ["arrosage"],
    exemplaires: ["exemplaires", "ex.", "nb", "quantite", "qte"],
    notes: ["notes", "remarques", "commentaire", "commentaires"],
    a_echanger: ["a echanger", "à échanger", "echange"],
    graines_a_donner: ["graines a donner", "graines à donner"],
}
const normEntete = (s: any) => sansAccent(String(s ?? "")).replace(/\s+/g, " ").trim()
const champDe = (h: string) => { for (const [k, l] of Object.entries(ALIAS)) if (l.map(normEntete).includes(h)) return k; return "" }
const oui = (v: any) => /^(x|oui|o|yes|y|1|vrai|true|✓|✔)$/i.test(String(v ?? "").trim())
const texte = (v: any) => {
    if (v == null || v === "") return null
    if (v instanceof Date) return v.toLocaleDateString("fr-FR")
    const s = String(v).trim()
    return s && s !== "/" && s !== "-" ? s : null
}
const dateXL = (X: any, v: any) => {
    if (typeof v === "number" && v > 20000 && v < 80000) { const d = X.SSF.parse_date_code(v); return `${String(d.d).padStart(2, "0")}/${String(d.m).padStart(2, "0")}/${d.y}` }
    return texte(v)
}

const CHIFFRES_CERCLES = "①②③④⑤⑥❶❷❸❹❺❻➀➁➂➃➄➅"
const substratDe = (v: any) => {
    if (v == null || v === "") return null
    if (typeof v === "number") return v >= 1 && v <= 6 ? v : null
    const t = String(v).trim(), c = CHIFFRES_CERCLES.indexOf(t[0])
    if (c >= 0) return (c % 6) + 1
    if (/^[1-6]$/.test(t)) return Number(t)
    const k = SUBSTRATS.findIndex((x) => x && sansAccent(x) === sansAccent(t)); if (k > 0) return k
    const k2 = SUB_COURT.findIndex((x) => x && sansAccent(x) === sansAccent(t)); return k2 > 0 ? k2 : null
}
const expoDe = (v: any) => { const t = texte(v); if (!t) return null; if (/☀|soleil/i.test(t)) return "Soleil"; if (/⛅|🌤|🌥|◐|◑|mi-?ombre|vive|lumi/i.test(t)) return "Mi-ombre"; if (/☁|ombre/i.test(t)) return "Ombre"; return t }
const arrosageDe = (v: any) => { const t = texte(v); if (!t) return null; const g = (t.match(/[💧💦●•]/gu) || []).length; if (g) return g >= 3 ? "Régulier" : g === 2 ? "Modéré" : "Faible"; if (/^[123]$/.test(t)) return ["Faible", "Modéré", "Régulier"][Number(t) - 1]; if (/faible|peu/i.test(t)) return "Faible"; if (/mod/i.test(t)) return "Modéré"; if (/r[ée]gul|abond|g[ée]n[ée]r/i.test(t)) return "Régulier"; return t }

export function lireClasseur(X: any, wb: any, existantes: Plante[], genres: Genres, email: string, auteur: string) {
    const lignes: Plante[] = [], maj: { id: string; t_min: number }[] = [], ignores: string[] = []
    let doublons = 0, absentes = 0
    const cle = (p: Partial<Plante>) => [p.espece, p.code, p.n_collecte, p.semis, p.acquis].map((x) => sansAccent(String(x ?? ""))).join("|")
    const deja = new Set(existantes.map(cle))
    const parEspece = new Map<string, Plante[]>()
    for (const p of existantes) parEspece.set(sansAccent(p.espece), [...(parEspece.get(sansAccent(p.espece)) || []), p])
    const TYPE_NORM: Record<string, string> = { cactus: "Cactus", cactee: "Cactus", cactees: "Cactus", cactaceae: "Cactus", aizoacees: "Aizoacées", aizoaceae: "Aizoacées", mesemb: "Aizoacées", mesembs: "Aizoacées", caudex: "Caudex", bulbe: "Bulbes", bulbes: "Bulbes", succulente: "succ", succulentes: "succ", "autres succulentes": "succ", "autre succulente": "succ", autre: "Autre", autres: "Autre", agave: "Agaves et yuccas", agaves: "Agaves et yuccas", yucca: "Agaves et yuccas", aloe: "Aloès et apparentés", aloes: "Aloès et apparentés", euphorbe: "Euphorbes", euphorbes: "Euphorbes", euphorbia: "Euphorbes", stapeliee: "Stapéliées", stapeliees: "Stapéliées", asteracees: "Astéracées", asteraceae: "Astéracées", bromeliacees: "Broméliacées", bromeliaceae: "Broméliacées", pourpier: "Pourpiers et alliés", pourpiers: "Pourpiers et alliés", "pourpiers et allies": "Pourpiers et alliés", "aloes et apparentes": "Aloès et apparentés", "agaves et yuccas": "Agaves et yuccas", crassulacees: "Crassulacées", crassulaceae: "Crassulacées", crassulacee: "Crassulacées" }
    const estNom = (v: any) => typeof v === "string" && /^[A-Z][a-zë-]+( [a-z(×x‘'"]|$)/.test(v.trim()) && !/^(TOTAL|SEMIS)/i.test(v.trim())

    for (const nomFeuille of wb.SheetNames) {
        if (/mode d.emploi|^aide|notice|lisez/i.test(nomFeuille)) continue
        const rows: any[][] = X.utils.sheet_to_json(wb.Sheets[nomFeuille], { header: 1, raw: true, defval: null })
        const fsemis = /semis/i.test(nomFeuille)
        const frustique = /rustic/i.test(nomFeuille)
        let champs: string[] | null = null
        let dateBloc: string | null = null
        let nLues = 0
        for (let i = 0; i < rows.length; i++) {
            const r = rows[i]
            if (!r || !r.some((c) => c != null && c !== "")) continue
            // ligne d’en-tête : au moins deux intitulés reconnus (les listes de semis en ont une par bloc « SEMIS jj/mm/aaaa »)
            const reconnus = r.map((c) => champDe(normEntete(c)))
            const semisEnTete = r.findIndex((c) => typeof c === "string" && /^semis\s+\d{1,2}[/.]\d{1,2}[/.]\d{2,4}/i.test(c.trim()))
            if (reconnus.filter(Boolean).length >= 2 || semisEnTete >= 0 || (!champs && reconnus.some(Boolean) && !r.some(estNom))) {
                champs = reconnus.slice()
                dateBloc = null
                if (semisEnTete >= 0) { champs[semisEnTete] = "espece"; dateBloc = String(r[semisEnTete]).trim().replace(/^semis\s+/i, "") }
                // colonne d’année seule (ex. « 2022 » : plants vivants cette année-là)
                r.forEach((c, j) => { if (champs && !champs[j] && /^(19|20)\d{2}$/.test(String(c ?? "").trim())) champs[j] = "nb_vivants" })
                // colonnes sans intitulé : noms d’espèces ou numéros personnels (0-88)
                const suite = rows.slice(i + 1, i + 25)
                r.forEach((c, j) => {
                    if (!champs || champs[j] || (c != null && String(c).trim() !== "")) return
                    const vals = suite.map((x) => x && x[j]).filter((x) => x != null && x !== "")
                    if (!vals.length) return
                    if (!champs.includes("espece") && vals.filter(estNom).length >= vals.length / 2) champs[j] = "espece"
                    else if (vals.every((x) => /^\d+[-–]\d+$/.test(String(x).trim()))) champs[j] = "code"
                })
                if (!champs.includes("espece")) {
                    const j = r.length ? [...Array(Math.max(...suite.map((x) => (x ? x.length : 0)), r.length)).keys()].find((j) => !champs![j] && suite.filter((x) => x && estNom(x[j])).length >= 2) : undefined
                    if (j != null) champs[j] = "espece"
                }
                continue
            }
            if (!champs) continue
            const v: Record<string, any> = {}
            champs.forEach((k, j) => { if (k && r[j] != null && r[j] !== "") v[k] = r[j] })
            const espece = texte(v.espece)?.replace(/\s+/g, " ")
            if (!espece || !estNom(espece)) continue
            nLues++
            const tmin = v.t_min != null && !isNaN(Number(String(v.t_min).replace(",", ".").replace("−", "-"))) ? Number(String(v.t_min).replace(",", ".").replace("−", "-")) : null
            const seulementT = frustique || champs.filter(Boolean).length <= 2
            if (seulementT) {
                if (tmin == null) continue
                const l = parEspece.get(sansAccent(espece)) || []
                const nouv = lignes.filter((p) => sansAccent(p.espece) === sansAccent(espece))
                for (const p of l) if (p.id && p.t_min !== tmin) maj.push({ id: p.id, t_min: tmin })
                for (const p of nouv) p.t_min = tmin
                if (!l.length && !nouv.length) absentes++
                continue
            }
            const g = genreDe(espece), info = genres[g]
            let nbG = v.nb_graines != null ? Number(v.nb_graines) : null, nbL = v.nb_leves != null ? Number(v.nb_leves) : null
            const tx = texte(v.taux)?.match(/^(\d+)\s*\/\s*(\d+)$/)
            if (tx) { nbL = Number(tx[1]); nbG = Number(tx[2]) }
            const statut: "semis" | "collection" = v.statut ? (/semis/i.test(String(v.statut)) ? "semis" : "collection") : fsemis || dateBloc || tx || v.methode ? "semis" : "collection"
            const sub = substratDe(v.substrat)
            const p: Plante = {
                email: email.toLowerCase(), auteur, espece, genre: g || null,
                type: (v.type && ((() => { const n = TYPE_NORM[sansAccent(String(v.type))]; return n === "succ" ? familleSucc(g) || info?.[0] || "Autre" : n })() || (TYPES.includes(String(v.type)) ? String(v.type) : null))) || info?.[0] || familleSucc(g),
                statut, code: texte(v.code), origine: texte(v.origine), n_collecte: texte(v.n_collecte), reference: texte(v.reference), fournisseur: texte(v.fournisseur),
                semis: dateXL(X, v.semis) ?? dateBloc, methode: texte(v.methode), nb_graines: nbG != null && !isNaN(nbG) ? nbG : null, nb_leves: nbL != null && !isNaN(nbL) ? nbL : null,
                nb_vivants: v.nb_vivants != null && !isNaN(Number(v.nb_vivants)) ? Number(v.nb_vivants) : null,
                acquis: dateXL(X, v.acquis), rempotage: dateXL(X, v.rempotage),
                exposition: expoDe(v.exposition) || normExpo(info?.[2]?.[2]) || null, arrosage: arrosageDe(v.arrosage) || info?.[2]?.[3] || null,
                substrat: sub ?? (statut === "semis" ? 6 : info?.[2]?.[1] ?? null),
                t_min: tmin ?? info?.[2]?.[0] ?? null,
                exemplaires: v.exemplaires != null && !isNaN(Number(v.exemplaires)) ? Number(v.exemplaires) : 1,
                notes: texte(v.notes), a_echanger: oui(v.a_echanger), graines_a_donner: oui(v.graines_a_donner),
            }
            const k = cle(p)
            if (deja.has(k)) { doublons++; continue }
            deja.add(k); lignes.push(p)
        }
        if (!nLues) ignores.push(`feuille « ${nomFeuille} » : aucune espèce reconnue`)
    }
    if (absentes) ignores.push(`${absentes} température${absentes > 1 ? "s" : ""} de rusticité pour des espèces absentes de la collection`)
    return { lignes, maj, ignores, doublons }
}

// ---------- bourse d’échange (plantes proposées par tous les adhérents) ----------
export function Bourse({ client, email, etroit }: { client: any; email: string; etroit?: boolean }) {
    const [l, setL] = React.useState<Echange[] | null>(null)
    const [err, setErr] = React.useState("")
    const [q, setQ] = React.useState("")
    const [quoi, setQuoi] = React.useState<"" | "plantes" | "graines">("")
    const [typ, setTyp] = React.useState("")
    const [tri, setTri] = React.useState<"type" | "espece" | "auteur">("type")
    React.useEffect(() => { client.rpc("echanges").then(({ data, error }: any) => { if (error) setErr(error.message); else setL(data ?? []) }) }, [client])
    if (err) return <div style={box}><p style={{ margin: 0, color: `var(--ct-C-mute, ${C.mute})` }}>{/echanges/.test(err) ? "Le troc sera disponible dès que la base aura été mise à jour par le bureau." : err}</p></div>
    if (!l) return <div style={box}><p style={{ margin: 0, color: `var(--ct-C-mute, ${C.mute})` }}>Chargement du troc…</p></div>
    const typeDe = (x: Echange) => typeP(x.type, x.espece)
    const vis = l.filter((x) => (!quoi || (quoi === "plantes" ? x.a_echanger : x.graines_a_donner)) && (!typ || typeDe(x) === typ) && (!q || sansAccent([x.espece, x.auteur, x.origine, x.n_collecte].join(" ")).includes(sansAccent(q))))
    const parNomTroc = (a: Echange, b: Echange) => a.espece.localeCompare(b.espece, "fr")
    const triee = [...vis].sort(tri === "auteur" ? (a, b) => a.auteur.localeCompare(b.auteur, "fr") || parNomTroc(a, b) : parNomTroc)
    const groupes: [string, Echange[]][] = tri === "type" ? TYPES.map((t) => [t, triee.filter((x) => typeDe(x) === t)] as [string, Echange[]]).filter(([, g]) => g.length)
        : tri === "auteur" ? [...new Set(triee.map((x) => x.auteur))].map((a) => [a, triee.filter((x) => x.auteur === a)] as [string, Echange[]]) : [["", triee]]
    const types = TYPES.filter((t) => l.some((x) => typeDe(x) === t))
    const nAuteurs = new Set(vis.map((x) => x.auteur)).size
    const mute = `var(--ct-C-mute, ${C.mute})`, ligne = `1px solid var(--cl-C-line, ${C.line})`
    // trois colonnes alignées sur ordinateur : la plante | ce qui est proposé | l'adhérent
    const colonnes = etroit ? "minmax(0, 1fr)" : "minmax(0, 1fr) 170px 200px"
    const pastille = (t: string): React.CSSProperties => ({ display: "inline-block", fontSize: 12, fontWeight: 600, padding: "2px 8px", border: `1px solid var(--cl-C-accent, ${C.accent})`, color: `var(--ct-C-accent, ${C.accent})`, whiteSpace: "nowrap" })
    return (
        <div style={box}>
            <p style={{ margin: "0 0 12px", color: mute, fontSize: 14 }}>Plantes et graines proposées par les adhérents. L’adresse de contact n’apparaît que pour les membres inscrits dans l’annuaire ; sinon, retrouvez-les dans la discussion ou lors d’une sortie.</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher une espèce, un adhérent…" style={{ ...champ, flex: "1 1 100%", width: "100%", minWidth: 0, boxSizing: "border-box" }} />
                <div style={{ display: "flex", gap: 6, flex: etroit ? "1 1 100%" : "1 1 auto", minWidth: 0 }}>{([["", "Tout"], ["plantes", etroit ? "Plantes" : "Plantes à échanger"], ["graines", etroit ? "Graines" : "Graines à donner"]] as const).map(([k, t]) => <button key={k} style={{ ...petit(quoi === k), flex: k ? "1 1 0" : "none", whiteSpace: "nowrap", minWidth: 0 }} onClick={() => setQuoi(k)}>{t}</button>)}</div>
                {types.length > 1 && <select value={typ} onChange={(e) => setTyp(e.target.value)} aria-label="Type" style={{ ...champ, flex: etroit ? "1 1 100%" : "0 1 180px", width: "auto", minWidth: 0 }}><option value="">Tous les types</option>{types.map((t) => <option key={t} value={t}>{t}</option>)}</select>}
                <select value={tri} onChange={(e) => setTri(e.target.value as any)} aria-label="Classer" style={{ ...champ, flex: etroit ? "1 1 100%" : "0 1 230px", width: "auto", minWidth: 0 }}>
                    <option value="type">Classer par type</option><option value="espece">Classer par espèce (A → Z)</option><option value="auteur">Classer par adhérent</option>
                </select>
            </div>
            {vis.length === 0 ? <p style={{ margin: 0, color: mute }}>{l.length ? "Aucune proposition ne correspond à la recherche." : "Rien de proposé pour l’instant. Cochez « À échanger » ou « Graines à donner » dans votre collection pour lancer le troc."}</p> : <>
                <div style={{ fontSize: 13, color: mute, marginBottom: 6 }}>{vis.length} proposition{vis.length > 1 ? "s" : ""} · {nAuteurs} adhérent{nAuteurs > 1 ? "s" : ""}</div>
                {!etroit && <div style={{ display: "grid", gridTemplateColumns: colonnes, gap: 16, fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", color: mute, padding: "6px 0" }}><span>Plante</span><span>Proposé</span><span>Adhérent</span></div>}
                {groupes.map(([g, liste]) => (
                    <div key={g || "tout"}>
                        {g && <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10, margin: "14px 0 0", padding: "6px 0", borderBottom: `1px solid var(--cl-C-accent, ${C.accent})` }}>
                            <span style={{ fontFamily: tri === "type" ? serif : undefined, fontSize: tri === "type" ? 17 : 15, fontWeight: 600 }}>{g}</span><span style={{ fontSize: 12, color: mute }}>{liste.length}</span></div>}
                        {liste.map((x) => {
                            const infos = [tri !== "type" && x.type, x.origine, x.n_collecte, x.exemplaires && x.exemplaires > 1 ? `${x.exemplaires} ex.` : ""].filter(Boolean).join(" · ")
                            const contact = x.contact && x.contact !== email.toLowerCase() ? <a href={`mailto:${x.contact}?subject=${encodeURIComponent("Troc ACS : " + x.espece)}`} style={{ color: `var(--ct-C-txt, ${C.txt})` }}>Écrire</a> : x.contact ? <span style={{ color: mute }}>vous</span> : null
                            return (
                                <div key={x.id} style={{ display: "grid", gridTemplateColumns: colonnes, gap: etroit ? 6 : 16, alignItems: "center", padding: "11px 0", borderTop: ligne }}>
                                    <div style={{ minWidth: 0 }}>
                                        <div style={{ fontSize: 15 }}><NomEspece p={x as any} /></div>
                                        {infos && <div style={{ fontSize: 13, color: mute }}>{infos}</div>}
                                    </div>
                                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                        {x.a_echanger && <span style={pastille("p")}>{x.statut === "semis" ? "Semis à échanger" : "À échanger"}</span>}
                                        {x.graines_a_donner && <span style={pastille("g")}>Graines à donner</span>}
                                    </div>
                                    <div style={{ fontSize: 14, minWidth: 0 }}>{tri === "auteur" ? null : <span>{x.auteur}</span>}{contact && <>{tri === "auteur" ? null : " · "}{contact}</>}</div>
                                </div>
                            )
                        })}
                    </div>
                ))}
            </>}
        </div>
    )
}

// =====================================================================================
// ÉTIQUETTES À PIQUER — gabarit A4 LINAD (44 étiquettes, 2 colonnes imbriquées)
// d’après le générateur d’étiquettes de Florentin Guitton (macro Excel + InDesign, LINAD 2026)
// =====================================================================================
const ETQ = { h: 32.64, corps: 269.16, pointe: 325.8, page: 594.84, hautG: 69.68, hautD: 53.36, n: 22 }
const ABREV = ["var.", "subsp.", "ssp.", "fma.", "v.", "f.", "cv."]

// coupe du nom sur deux lignes : jamais avant la fin de l’espèce, jamais autour d’une abréviation
export function couperNom(nom: string, max = 44): [string, string] {
    const t = nom.trim().replace(/\s+/g, " ")
    if (t.length <= max) return [t, ""]
    // espaces autorisés : hors parenthèses et hors ‘cultivar’, après la fin de l’espèce
    const ok: number[] = []
    let par = 0, guill = false, mots = 0
    for (let k = 0; k < t.length; k++) {
        const ch = t[k]
        if (ch === "(") par++
        else if (ch === ")") par = Math.max(0, par - 1)
        else if ((ch === "'" || ch === "‘" || ch === "’") && (ch !== "’" || guill)) guill = ch === "‘" ? true : ch === "’" ? false : !guill
        else if (ch === " ") { mots++; if (!par && !guill && mots >= 2) ok.push(k) }
    }
    const abrev = (k: number) => ABREV.includes((t.slice(k + 1).split(" ")[0] || "").toLowerCase()) || ABREV.includes((t.slice(0, k).split(" ").pop() || "").toLowerCase())
    const bons = ok.filter((k) => !abrev(k))
    if (!bons.some((k) => k <= max + 16) && t.length <= max + 16) return [t, ""]
    const c = [...bons].reverse().find((k) => k <= max) ?? [...bons].reverse().find((k) => k <= max + 16) ?? bons[0] ?? [...ok].reverse().find((k) => k <= max) ?? ok[0]
    if (c == null) return [t, ""]
    return [t.slice(0, c).trim(), t.slice(c + 1).trim()]
}

// pays à partir de la localité (« Cuatrocienagas/COAH/Mexique », « Mexique : Coahuila », « Salta »…)
const PAYS: [RegExp, string][] = [
    [/horticole|cultivar|hybride/i, "Horticole"],
    [/baja california|\bbcs?\b|san luis potos|\bslp\b|m[ée]xi(que|co)|\bmex\b|coahuila|\bcoah\b|nuevo le[oó]n|\bn\.?l\.?\b|tamaulipas|\btamps\b|oaxaca|\boax\b|durango|\bdgo\b|chihuahua|\bchih\b|quer[ée]taro|\bqro\b|hidalgo|\bhgo\b|zacatecas|\bzac\b|sonora|\bson\b|puebla|\bpue\b|guanajuato|\bgto\b|jalisco|\bjal\b|sinaloa|aguascalientes|michoac/i, "Mexique"],
    [/\busa\b|[ée]tats-unis|united states|texas|\btx\b|new mexico|\bnm\b|arizona|\baz\b|utah|\but\b|nevada|\bnv\b|wyoming|colorado|californi/i, "USA"],
    [/argentin|salta|jujuy|catamarca|la rioja|c[oó]rdoba|san juan|tucum[aá]n|mendoza|neuqu[ée]n|santiago del estero|\barg\b/i, "Argentine"],
    [/bolivi|cochabamba|chuquisaca|tarija|santa cruz|potos[ií]|oruro|\bbol\b/i, "Bolivie"],
    [/chil[ie]|atacama|antofagasta|coquimbo|tarapac|valpara[ií]so|huasco|taltal/i, "Chili"],
    [/p[ée]rou|peru|ayacucho|arequipa|ancash|lima\b/i, "Pérou"],
    [/br[ée]sil|brazil|minas gerais|\bmg\b|bahia|\bba\b|rio grande do sul|\brgs\b|santa catarina/i, "Brésil"],
    [/paraguay/i, "Paraguay"], [/uruguay/i, "Uruguay"], [/[ée]quateur|ecuador/i, "Équateur"], [/cuba\b/i, "Cuba"],
    [/afrique du sud|south africa|\brsa\b|cape|namaqualand|karoo|kwazulu|limpopo|mpumalanga/i, "Afrique du Sud"],
    [/namibi/i, "Namibie"], [/madagascar/i, "Madagascar"], [/y[ée]men|socotra/i, "Yémen"], [/somali/i, "Somalie"],
    [/kenya/i, "Kenya"], [/canada/i, "Canada"], [/tanzani/i, "Tanzanie"], [/maroc|morocco/i, "Maroc"], [/canaries|canary/i, "Canaries"],
]
const PAYS_CONNUS = new Set(["mexique", "usa", "argentine", "bolivie", "chili", "perou", "bresil", "paraguay", "uruguay", "equateur", "cuba", "afrique du sud", "namibie", "madagascar", "yemen", "somalie", "kenya", "tanzanie", "maroc", "canaries", "horticole", "canada", "colombie", "venezuela", "jamaique", "haiti", "republique dominicaine", "porto rico", "guatemala", "honduras", "costa rica", "nicaragua", "salvador", "panama", "botswana", "zimbabwe", "lesotho", "eswatini", "mozambique", "angola", "zambie", "malawi", "ethiopie", "erythree", "soudan", "arabie saoudite", "oman", "inde", "chine", "japon", "espagne", "portugal", "cap-vert", "australie", "mauritanie", "senegal", "nigeria", "cameroun", "ouganda", "rwanda", "burundi", "congo", "gabon", "egypte", "libye", "tunisie", "algerie"])
export function paysDe(origine?: string | null): string | null {
    const t = (origine || "").trim()
    if (!t) return null
    for (const [re, p] of PAYS) if (re.test(t)) return p
    // sinon, la fin de la localité seulement si c’est un pays connu : un lieu (« Campo Cocucci ») n’est jamais pris pour un pays
    const dernier = t.split(/[\/,:]/).map((s) => s.trim()).filter(Boolean).pop() || ""
    return PAYS_CONNUS.has(dernier.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()) ? dernier : null
}
// pays de la plante : localité, sinon pays d’origine du genre quand il n’y en a qu’un
export const paysPlante = (p: Plante, genres?: Genres) => {
    const d = paysDe(p.origine)
    if (d) return d
    const g = genres?.[p.espece.split(" ")[0]]
    const l = g?.[3] ? g[3].split("|").map((x) => x.trim()).filter(Boolean) : []
    return l[0] || null   // pays du genre (le premier cité) quand la localité n’en donne pas
}

// exposition par défaut d’après le genre (listes du générateur LINAD) si la fiche n’en a pas
const OMBRE = "SCHLUMBERGERA,RHIPSALIS,EPIPHYLLUM,HATIORA,LEPISMIUM,HYLOCEREUS,SELENICEREUS,DISOCACTUS,WEBEROCEREUS,PSEUDORHIPSALIS,WEBERBAUEROCEREUS,DEAMIA,APOROCACTUS,CRYPTOCEREUS,STROPHOCACTUS,WIGGINSIA,PARODIA,NOTOCACTUS".split(",")
const MIOMBRE = "GYMNOCALYCIUM,DISCOCACTUS,MELOCACTUS,BLOSSFELDIA,STROMBOCACTUS,OBREGONIA,AZTEKIUM,EPITHELANTHA,PELECYPHORA,LOPHOPHORA,PTEROCACTUS,HAWORTHIA,HAWORTHIOPSIS,GASTERIA,ALOE,ADROMISCHUS,COTYLEDON,LITHOPS,CONOPHYTUM,DINTERANTHUS,FENESTRARIA,FRITHIA,PLEIOSPILOS,FAUCARIA,TITANOPSIS,ALOINOPSIS,ARGYRODERMA,GIBBAEUM,GLOTTIPHYLLUM,CONICOSIA,LAPIDARIA,CEROPEGIA,CRASSULA".split(",")
export const expoEtiquette = (p: Plante) => {
    if (p.exposition) return normExpo(p.exposition) || "Soleil"
    const g = (p.espece.split(" ")[0] || "").toUpperCase()
    return OMBRE.includes(g) ? "Ombre" : MIOMBRE.includes(g) ? "Mi-ombre" : "Soleil"
}

const PALIERS: [number, string[]][] = [
    [-10, ["ECHINOCEREUS", "ESCOBARIA", "PEDIOCACTUS", "SCLEROCACTUS", "MAIHUENIA", "TEPHROCACTUS"]],
    [-5, ["REBUTIA", "LOBIVIA", "GYMNOCALYCIUM", "ECHINOPSIS", "TRICHOCEREUS", "WEINGARTIA", "ACANTHOCALYCIUM", "SULCOREBUTIA"]],
    [-2, ["ASTROPHYTUM", "MAMMILLARIA", "THELOCACTUS", "TURBINICARPUS", "CORYPHANTHA", "NOTOCACTUS", "FEROCACTUS"]],
    [0, ["FRITHIA", "LITHOPS", "CONOPHYTUM", "TITANOPSIS", "PLEIOSPILOS", "ALOINOPSIS", "COPIAPOA", "ERIOSYCE", "MELOCACTUS", "DISCOCACTUS", "FRAILEA", "PARODIA", "ARIZONOCEREUS", "AEONIUM", "SINNINGIA"]],
]
export const tempEtiquette = (p: Plante): number | null => {
    if (p.t_min != null) return Number(p.t_min)
    const g = (p.espece.split(" ")[0] || "").toUpperCase()
    for (const [t, l] of PALIERS) if (l.includes(g)) return t
    return null
}

const echXml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
// segments du nom : genre/épithètes en italique ; abréviations, ‘cultivars’ et (synonymes) en romain
const segmentsNom = (s: string) => morceauxNom(s).map(([t, it]) => `<tspan font-style="${it ? "italic" : "normal"}">${echXml(t)}</tspan>`).join("")

// ronds chiffrés du substrat : images tirées de la planche InDesign LINAD (rendu Wingdings), 1 à 5
const RONDS: Record<string, string> = {"1": "data:image/png;base64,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", "2": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAKAAAACgCAQAAAAhxq+mAAAV1klEQVR42u1deZhU1ZX/nXNfVe9UV9F008iWAIq04IIJapzRkahxFHEfHTVxwTEmE0wmmYhOvuRTo2TMJBl3o59GTSYmGEREUTHRaFxQI4jEBdQEMQIN3bX0Wl397j3zRy290N31qurVRvLq46Maquu993tnu+f8zrmEwh8MhkCnflY1DRWf0lPURGnCNGowfgTIL9XwkAUCINKPGLopKCEKSStvl91mFz6SbR0hSOpbLAjMoJ8LdFBBz0UgCAwAoGLCZPsAHIhDMQt+ahRf/FLE0eWKoaC0oU3ew0a1RbYEW9EffxgABFI4IKlg51Gw42/Hz5a58k80V2ZQMyXuVJAClgb9GXxI6o+AwKCBD8g2fIjX5SVsDn+U+A4ulDRSQaDTEGC+58M5dJIch4O5MSlHiZuMy2YmRxJKAOAElsZ8QhvwdP9zXe8VDkbKs7WjuK2rm6XOoROxgLyAAAYGnDFoY8FpIFAJICPmZTzR/5vu1oRS5xVEyjd4E2r1SeZMnMpVgAA68T/5OeJQKQJg2vAbXhl8DhqAFdeB8gEwAZ5/ijmLL6a5CamTPEI3XB4JTBCNF839WB0J5U8SKV/uom6WZ4n8C01LWDouqL9PwUgM4E/yoPeB1t0A1KDgqUQBVNCAbzpdQRfTBEA0CIxiHQIDkALMB3RX/wNdbe6DSK4qrkAm1NpfpSvRLIAugtyNZhkVgHfppuD9yessPQAVNMh/Nr5DcwEpFfAGgUgKoHX6hvALAKxkVFoaADIA42/BtXRmCYI3ACKIJWru8Sxv2wmVCt1zlJvcDwsansBS3EuHiwagShK+eLhu4OEF+uTq3b1/gkDlrsrkxkWNn61v4eMB0a48kHw7Fg2LYO6r/vaO9tztocpRfg2k/kv4Jc8rsr/N5JEzDIQP6z+1Ykvfh2BQLhCq3FTX56+6ja5DDXTJKu5oeqPRSOdX2tGXYHJRZZX1JViwa1rUCrUoYffK7WBoMC+snGn9IdaVPYSU9elN/SLcxZOkHx6U6yEwpGSTuSjyZraBjcoyaJHA1+k+8oldxvDF7aFNk+isqrejW7LTIpWN7AGBH+I6kEgZqu4Iqky1OL16V++GbO5GZQ5fc7XnXrqibLyuM5HwYnGlRH+f+R2pjE9V7XmAzivZ1Ua2qmxg6LjK2ui6TEVKZQafr77qV7xYbFj7EHxJa6j56MqG6NrMXKvKBL4JtfIwf0FsWHn2jQPvZFiNjfIKoqYjqib1rs2HBDIMaip+zSflCT5J1DVMqsRE8WPg73iNGCYFKOVDCunwykB0rXNbqJxGi5Or1M9pscvwCQQakgCMiYlBJOhDDzokQiEE0U5hdEkPotBgssDMiYKUTsDtLog2HVlRE13nNLQmOFv4SOBBXOAafElJ40QxPUa9ZhdtlR3UJjvwsW6XMMf67GrNmo1hYxklSldUNpkmTMZ0TMP+aKbaVGnUzXhAoGHJf4VvdJa7JmeCXf8j/g9X4IurqpUo5HbzW/Ih3jIbead3T+tu53LS2BidwkfQZ/AZOhBwuXQgJIC5JPyAEwjJSaY58A38WOwc0wWpWhlguul9ehXrYu90bUfPkEc1iKowTIUGsxVS9bW68RUL9JlyPE8RwCRWSXAh9UqI6sUdz6Rf4FHajItdv5hWwMqpDC4wiWptkDbIankl8mbq2XLCOWSWlxvCs6naz3sOLeE5AtguZYUMGHvk+PCm+MorWwAVdP08WkdNYnJ5tgRAgvgDnjZPRj5KAKWG0DNyIyxpoKkmdgG+SbMEcCetq0nJBvP5SBhjMp5o7KTBtHGRJ+mInC5JQBTCT7Ay+F7SdQxWQtcIczbQ2NT/NVnKdS5lxm2y5BehL47NsFFjZ27pTj4FuTkPIcIHwUt7d4DjeZw8kM/i9tXq7ow+W/V7HEyTXQlwCIYOqeyKvjRWSMNjZSl8l9FFbvhe8VSPA8Pkj6ECQGCDYYVe8R4rt4JdqLkRWAyu8x8JPTpOPLr187fwD+FOwkpYu1FCdGD6bajW7tBS+TrFC+i5l9yq8NPahtGR4tF+sakGd5EPUnZJAw2CFb7ZXCzRtIRXZ9nCudYNMKPhwKPJX9+VdLToImT84n6VE69sgieBhhV+UL4CuGA0lBheUr9oNEfKI/6bXT+PvglTQPjioClYoMRqJf4SABZUhtlHgQ0r8jP6HlmumA7G8tqGkaVQjfhxVXkvzxN3ABQitJn7Yz0jQhCHbYCyayCo9NXVj6uor6n1VdZQdyyVf+GMrkegen9f0cIHIVc9ImhuIh45wUAjBs8X8gOiXUocGGJ5t/+Yrj17FbB5YC0xvo6a9Uw6xMziBpkgteRFBTRi6EQIu+kdvd77zp5dSRaO4xuXCRPtl2m6SI4QCgQxc3Tkjb3XJbQ3oP5xeINmiFsKPBKAA5x9T2CmPkrNlwWYQxUDVyPDL8+YHbROVoefRH8GDD8Ldv0F/KCYnGMJTUoeDy3e+/HR3vLnu1Z910WWy1AA407BAPD4DuITZCEdSg0JyJKqOthxxFU70dYgBs/T8uAzGTBaFBBYh+NcuB8DNmdFVg5/fDScIlk303oVPhcZ9IMBTIS34yfZ/0xn4yiuTRHP0yejEpRdiWF56Hpoh4wWBV1/Kq8UzlmfDLG8xUe3dw99eDzcalhLye9+9CcEBUDD+A7x3a7/qO7hE6hWtGgIFJSD2yMosGhY9L36u+Fx+IgNKPw7eYM4Z2Ivi6F59nnDYxMe8t7UzsH5OZvcEW6eBBrKf7J/Fb2qvkLNYlLQUYZVRBLNl9Rf7zDIEjC68YhrN/I13zDx4qHy5/kK+aHdlj+yKzy+0/3r8DidRl7REHDWeTsCi+b/rD/FYXgigDxtOl0gU7IYPojPHfroaLD8jZuhXkKjy4UaAaEN79HRgIhLNDhDLButf9zT7WixRlD1L/FnXYgrDLG8HjoOg87Lg6Hk86hp9FVfDgvyBjpajBiQSwV5FqFD+06BM2PDsGm9wIVMEIvB4b7jB5+XB6LtuvF0YZ5K1yIG7KplNRA+w+E3EiB/JLe8IfElg/M8PBAveU6h/fOUPnCfhkRCtKB+iiM7KIB8LMaF9BbAIlgY+AxSoTmnkkAw56KcuCygidY0RxojgNqNsCu6RdBUZc4YbgMZ4j8IxwnKhrBGMOLV+zv9eG8YnQRX8uFKQOdMqE36Ck7BeD573Q9gkNe2GUxzSlaq7JZe1x6d0HT7lCR2HBfLwDicCJQbIw1+p5/12m61dsWTtLI4qascV2BpwdzyI+yS44Sb7WYMwEJ0TGBS3IElv3YRrIKUfdxXY0dHXwUqXKUEN+sjE7EzADOtko6lwo5AcacY3OlU17keteJqboQXpdL3kPAc01JGHjgFi9nm9JOqEQEXFwkEyKE+P3SS2nMwjyszBRYwbM9Wx4vJqexxMcYgEdqf5gJghgH4uEzsSYkASGjjbY6u2wB0uNtRKHnpswkAJ9RiDspNgUGQTVO3O0xoWeYo13NMwFEgGAb6Z2CGlJsLEQAvvNHvYH3LkKbZNEfcng8B+rTPB8MA70++slqDAACbHvvR+Bo+/a1GT3T9DhmQWTIz/mZe2cV/mkie6XrXEcNbo4pPzYMKaKpW+8cBnI9yCwBZDN8NcabAgc/RgjytsmYDPLmK9kN5WUBDZF4OPZ0cbJbOVppLUZGfGENaAO7YD4EycyEkhpc7SqUqmMACnJqHOmN8fTN9jpcxAxPKzP4x1oTWgZ3Jn1zF1a7XeZLheWBHM9NUVJSVDybpMNc6Sk4pmPGLaHG+hrEIJKD3Y9XoUqa2cPJ3S2Rjuu6NuPvw+fVyyVdfM0FQy81sJpeRC9GkzGv4H0dFcoKha7gF+WPZamLVzDy1bFyIAZleXhqKOCinK2j/iXRlXmcpESBNLI0oHwAZy4KvOuAHMnRDs9xKnnzfmTSy+MtEfW2y8H/hWxzARyAofRvPyjNJngD4LfjLQgI1WeZV+qojVqCC7buBzsj/KDQB+S2qL4u1h5JP9Jc6Iw68rwXbd4m6xgVar6NI0CqDPKABmS65qHOLg/FMFmz/ibhNCpUerrFQDrlnTZeGf+sMvsAC/AJVUqAOK7G49EtvAL4aWuEMPt988xtpkIKtrMRrlTh8Qkp/K3L3wFYGY8J3GD3Kkwtg/QbipQou8eF0rJdFfuSg6G/B9s3nVTy5wP19wqUtfbgm8t8OJuFbsOuPobU0tdBTXE2MS7doRKyvCi4Hp4GPoGDXL6KV3FhI5U2cvEQBNAAZLI3cBCtNTxKDof1X0EqMF1P4kIz6uQQL6gaMPvxb8FYw7DHhUzDQvhtwBzwwRYloeywJU6DUUlYIm4tCq+FJ43kt2OMC1m2ITzPkokSoQaYgSimhapOST/i08GpY6B/juggKtn8uP4EiDoMkSJARLq2Mi2yiE9qeTyN9BIL2n4yn+AixizbBWgCEmVpLRAIFNlnm6dgJwXegEpucjWb5BPBfhdWY5FpbeLYy2GqZjxkiJRE0W+b+8NfQlSbjF7d8t+B8AUxRSckCcCvzX0tAAg1ASr4fvhhdacqVCrb/IPUkzhcbUuRMkhJj77R0Kxc7oWrA0GZp+I40e3wwAO0/F7dTIO9zXJ3NBOswO1m2o8+NfTVyqW1Ju5wRvgMKZkz4DEzgO/QQAsW2fKl8aqj/Ewsf0m5MkWL63W10QeilNOkqBT2+ztyOC8WUyNYHApJgdCd3fCLFiwRtsmQTf8EJfPXTzGN8YZFC5tGCmL+gnxFFsdyITZZ5Bae2b0kPn7+F19Cxpr/EWoHejhvmN4omfc/rRaHtaeCzoP1H4SnMLcGdI96Lc303F+HU/WTJs/aZne1pcs0W7PHHYhVNLg3HMciFKNNttgIMmK06UmA/bJNHntdnd7Y7CJqPN4+gseS2uzIAvc8fAAxUfMgfFJShpcmS1yrO7gimD5prP6d+Rf4irzhG69L7c6gDzODWbrxdQDdiSOFtOWfXHqgxc5EK2j/X+xAFijLF0Emj2YsQMIMB+V3B6B0GrD+KnRX+KI3yMnRgsqzAlJLcq07Apo9fB2AYAshbEnFlJEP6LkdGUM7peg/WmPAR0FQjP+fZYpdkD7MQ0VZsjgOoQZF35U8FsIICI31yUcdraYvkDBP9IR1bAive0YPoDaEIVLJjvY+eK4AVNKSwNLwmLXwKuv6LfHmJSl/SAq4ZMvaE1oidZ1OtSZkfhe52IH267gC6KbE1AUqT6Gn+qtYnMoJx9hO9i01E7m+gPQS+VeGr09IjCQBZy6kJumR5Y4aEXgjuiEcR8eHsqr0TT+ZX+uRNswT9aWfoM4zvdDqt1NYdw0fw0arkfVDysgNzZAMq8jJ424CxBwtDm53QcydXdr9CB4tB6XImSP4cnofuOFuWkxTG4Dt4hvLRty4QaP3voc1pQpdEuajnX1HK8AGaQL9GdzLsGzR8jH+VFz+sSeEHHU74fQQNr/lySTf+CCzpNisHFh40UCP21fMrNNvlp2+IzbrwImgHO4gwjG8hr8tTZxu7Zs0fDZ0BSuqqNTD3OxL2P4Dlrj59Qyx/4UsQc5TtYRj+EnM+KHfiYqeo3De4HjhkBKhvOr1ME11cFxtiuTx0t8PR2QTynY6pFHPZAjLF5DBa4oKDNMSyPrQQvQPPxBrkK1Vkm3+F2+1RJuh4D3OBRFbmx3TVnexZ4hJ78F70DBYIa6iDtu9QF7o7R1pURt+Wj9WHBZurXNKnN/Hw0F4VHhqvdW7Fg0SuBjOSYcyo8/Jy6Y7MraHIUI3ivYLEWyUIKsNJboUgAGzwrhjeK8XD1wyRP8tPiMuoBbtwnfLSf/2eruEWnfduq/L8r2wh9XcZ3KtTfnXX6r2rOLx3snpPF64dk6Xyt3cISHrNdSPpJY8wIVSFVsjjZOUxuVVuhyHGzZGNI5XBeORdsehqaXccv+378CnZZG4audWWRwwlrOA7+IELe3DsMxYQyyKhkQWKR/kFVXO7PPt3NU6EL3eGnhptOcqjBb9/7bWvkDD4b9yZaFJmg/nu6EVfHlVoVedWudKVkJqK/Mo+OSIg6VFfjoRGHzXKYyyqVPhBuoesHGeAF7+yli2EAkMs17S/PhYJhcfsFWd8S17MzRKSRik0UUiWydP7wzePzeGhdClOfwueoebs89Tymmwjb1FBJInSNDoywxyThpL1fGKwM/stwhOpoLqTrEfgzXanOSohNkaGpYhd/Z/vfjudG1Vp00sqtrUqiFOgs4TQJHYsLO4rsydpQOi2zoi8nr6SSI7KMdp3o7q6ZKk+7nOvBMb+YsdDDiqJDpPcqu+3FdN4fgnTLdzt2lPy7cjdcBR/OK0ScPSpqlk0F/Y+DqFAwzLXh2+Ew/DNeZnF7n28soVbZN+G0JCFn4SXOV+BqQzKPf3RNZWH0Ox9VgoFmiy5PfSNDLbfzQBAASMWfazyQGrZJyGMz6n5cejrmQXeKsM9PPqiq6pm8sGiXdyBuDRIkwKF74eWQWW2blEZb4OiG5/oncTzYfYhCA2YGMtC12eivNkACAg40h99zGvRsUR5oQGhKJNCOuXS8J2ZSh+y6rwVELjv2ardOIGsfSAytMmSXXxuaDWUAwaZCwAm5DD6evWrcgz5y9qhCDRZ5o90Zmg9ssw5qeyJhr3ve9bywfSpxCbzKMNKB5GSn8mF4e0O+WMuAggYWLE91Y/IOCwAlZ0qCwwp9GNZaFlfb/bw5TZ9wIB7o9G13q10JPtQToGNARHLZjkv/BA4t7KFynn8FvdtrlttPk2zqTzkUKBJEcxP5YLIluwch3sAJqxhT3v04YpWOYzHwUBKWg41mFg2y2XhH/dFc1Fd9wCM94FI9DXPGmrgeUQlC6IBiNEjN9uXd2yEcofEp1wr2lixPdGV1ZtkFu1HBLvEPLOBIQWiJ3BZ+L5Yj4O5rCh8yYIBmMlVnZerb2CqAMUbTLfXOpcUIJuxPPRQYu6luFkzhat9ZBrwT8FlWELNgGjXOjSyHuNNCjDv4k75RSSUvEKgVAFM1FAA33S+FOfSTEAMpAitqwINRQTIm/o++WVnu/vg5a/qyPE93xqa7dPpEpof396tYDDGKQFEkD55gX5GTwQ73FbcQpRtE5KIqvrP01lyGo8DBIn9wziPWT0CEwSygx6WR8J/gADuuYxC170pOZfIPxXnyEl0BFWnpNHNnpDU9xEAaTcv4jGsioQSj9HkkxeRf5UauAWuOdA6QS00h/HE+HkleWuZc6hkUOKdKf5ttmzDRlkrL3Z8kDIkJt+kkkKZdoJKqtG4GTSX/oEOxQxMpcHECw0ZAiXtxcxIwkZQAx8ygvfpL+YVs977VtvOwkFXeOpKkq0X94Re/0R9AB+AQ+gANFCD+KEoLYsl9YkYgtQmu/E23pL3Y1t62hJVXJXag6SA3LlCHzwIRgCgugBPoyk0kRrNVJoAP/zip2rxwEteEcQQQ0y6KUghCVErf2zvNjutj2l7sGOIhEuhpG7w8f+nM9Kv9rsOqgAAAABJRU5ErkJggg==", "3": "data:image/png;base64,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", "4": "data:image/png;base64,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", "5": "data:image/png;base64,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"}

export type OptEtq = { debut: number; contours: boolean; titre: string; auteur: string; police?: string; masquer?: string[] }
// infos qu’on peut ne pas imprimer sur les étiquettes
export const INFOS_ETQ: [string, string][] = [["temp", "Température"], ["pays", "Pays"], ["date", "Date"], ["collecte", "N° de collecte"], ["substrat", "Rond du substrat"], ["expo", "Picto d’exposition"]]
// polices proposées pour le texte des étiquettes (le reste du gabarit ne change pas)
export const POLICES_ETQ: [string, string, string][] = [
    ["swiss", "Swiss 721 Light Condensed (gabarit LINAD, si installée)", "'Swis721 LtCn BT', 'Swiss721BT-LightCondensed', 'Swiss 721 Light Condensed', 'Roboto Condensed', 'Arial Narrow', sans-serif"],
    ["roboto", "Roboto Condensed Light", "'Roboto Condensed', 'Arial Narrow', sans-serif"],
    ["narrow", "Arial Narrow", "'Arial Narrow', 'Roboto Condensed', sans-serif"],
    ["arial", "Arial", "Arial, Helvetica, sans-serif"],
]
export type LigneEtq = { p: Plante }

function etiquetteSVG(p: Plante, x0: number, y0: number, droite: boolean, contours: boolean, masquer: string[] = []) {
    const { h, corps, pointe } = ETQ
    const sans = (k: string) => masquer.includes(k)
    // sans le rond du substrat (au début de l’étiquette), tout le texte prend sa place ; le picto d’exposition, lui, suit le texte de la ligne 2
    const sansSub = sans("substrat"), xt = sansSub ? 6 : 28.07
    const [l1, l2] = couperNom(p.espece, sansSub ? 48 : 44)
    const tv = (p as any)._t !== undefined ? (p as any)._t : tempEtiquette(p)
    const t = tv != null ? `(${String(tv).replace("-", "−")}°C)` : "(?°C)"
    const pays = (p as any)._pays || paysDe(p.origine) || "Pays ?"
    const date = p.statut === "semis" ? p.semis || "" : p.acquis ? p.acquis : p.semis || ""
    const expo = expoEtiquette(p)
    // n° du mélange (1 à 6, article « Des substrats à composer ») dans le rond
    const sv = Number((p as any)._sub ?? p.substrat), sub = !sans("substrat") && sv >= 1 && sv <= 5 ? String(sv) : ""
    const forme = `M0,0 L${corps},0 L${pointe},${h / 2} L${corps},${h} L0,${h} Z`
    const tr = droite ? `translate(${(x0).toFixed(2)},${(y0 + h).toFixed(2)}) rotate(180)` : `translate(${x0.toFixed(2)},${y0.toFixed(2)})`
    // mesures relevées sur le PDF du gabarit InDesign (planche LINAD du 18/07/2026)
    return `<g transform="${tr}">
${contours ? `<path d="${forme}" fill="none" stroke="#9a9a9a" stroke-width="0.35"/>` : ""}
${sub ? `<image href="${RONDS[sub]}" x="${(16.95 - 4.3).toFixed(2)}" y="${(16.15 - 4.3).toFixed(2)}" width="8.6" height="8.6" transform="rotate(-90 16.95 16.15)"/>` : ""}
<text class="l1" x="${xt}" y="12.65" font-size="11">${segmentsNom(l1)}</text>
<text class="l2" x="${xt}" y="27.05" font-size="11">${l2 ? `${segmentsNom(l2)}<tspan> </tspan>` : ""}${p.n_collecte && !sans("collecte") ? `<tspan>${echXml(p.n_collecte)} </tspan>` : ""}${sans("temp") ? "" : `<tspan font-size="6">${echXml(t)}</tspan><tspan> </tspan>`}${sans("pays") ? "" : `<tspan>${echXml(pays)}</tspan>`}${date && !sans("date") ? `<tspan font-size="6"> ${echXml(date)}</tspan>` : ""}</text>
${sans("expo") ? "" : `<use class="ico" href="#ico-${expo === "Ombre" ? "ombre" : expo === "Mi-ombre" ? "miombre" : "soleil"}" x="0" y="27.05"/>`}
</g>`
}

export function pagesEtiquettes(plantes: Plante[], o: OptEtq) {
    const { h, page, hautG, hautD, n } = ETQ
    const places: Array<{ x: number; y: number; droite: boolean }> = []
    for (let i = 0; i < n; i++) places.push({ x: 0, y: hautG + i * h, droite: false })
    for (let i = 0; i < n; i++) places.push({ x: page, y: hautD + i * h, droite: true })
    const file: (Plante | null)[] = [...Array(Math.max(0, Math.min(43, o.debut - 1))).fill(null), ...plantes]
    const nbPages = Math.max(1, Math.ceil(file.length / places.length))
    const date = new Date().toLocaleDateString("fr-FR")
    const ico = `<defs>
<!-- pictos de la police MeteoIcons de Florentin Guitton (☀ soleil, ⛅ mi-ombre, ☁ ombre), en tracés -->
<g id="ico-soleil"><path transform="scale(0.012 -0.012)" d="M309 491Q388 570 500 570Q612 570 691 491Q732 450 752 398Q772 346 770.5 295.5Q769 245 749 196.5Q729 148 694.5 111.5Q660 75 609 52.5Q558 30 500 30Q442 30 391 52.5Q340 75 305.5 111.5Q271 148 251 196.5Q231 245 229.5 295.5Q228 346 248 398Q268 450 309 491ZM630 603Q663 588 698 564L725 690ZM500 750 461 628Q500 632 539 628ZM353 596 370 603 275 690 298 582 302 564 353 595ZM197 430Q213 465 236 498L110 525ZM172 261Q168 300 172 339L50 300ZM204 153 197 170 110 75 218 98 236 102 205 153ZM370 -3Q337 12 302 36L275 -90ZM539 -28Q500 -32 461 -28L500 -150ZM647 4 630 -3 725 -90 702 18 698 36 647 5ZM803 170Q785 131 764 102L890 75ZM828 339Q832 300 828 261L950 300ZM796 447 803 430 890 525 782 502 764 498 795 447Z" fill="#111"/></g>
<g id="ico-miombre"><path transform="scale(0.012 -0.012)" d="M569 448Q628 402 647 314Q728 309 774 261Q811 222 817.5 171.5Q824 121 806 78.5Q788 36 746 6.5Q704 -23 651 -23Q610 -23 567 -2Q504 -57 435 -57Q365 -57 302 -2Q260 -23 219 -23Q165 -23 123.5 6.5Q82 36 63.5 78.5Q45 121 52 171.5Q59 222 96 261Q142 309 222 314L225 328Q237 384 275.5 425.5Q314 467 363 484Q412 501 468 492.5Q524 484 569 448ZM699 639Q699 637 698.5 626Q698 615 698.5 611Q699 607 700.5 600Q702 593 706 590.5Q710 588 717 588Q722 588 725.5 589.5Q729 591 731 594.5Q733 598 734.5 601Q736 604 736 609.5Q736 615 736 619Q736 623 736 629.5Q736 636 736 639Q736 657 717.5 657Q699 657 699 639ZM856 589Q854 586 847 579.5Q840 573 837 569.5Q834 566 830.5 560Q827 554 827.5 549.5Q828 545 833 540Q838 535 843 534Q848 533 853.5 536.5Q859 540 862.5 543Q866 546 873 553.5Q880 561 882 563Q895 576 882 588.5Q869 601 856 589ZM882 285Q881 286 873.5 294Q866 302 863 304.5Q860 307 854 311Q848 315 843 314Q838 313 833 308Q828 303 827.5 298Q827 293 830 287.5Q833 282 836.5 278.5Q840 275 846.5 268.5Q853 262 856 259Q869 246 882 259Q895 272 882 285ZM601 566Q599 568 592 575.5Q585 583 582 585.5Q579 588 573 592Q567 596 562.5 595Q558 594 553 589Q548 584 547 579Q546 574 549.5 568.5Q553 563 556 559.5Q559 556 566.5 549Q574 542 576 540Q584 532 594 535.5Q604 539 606 548Q608 557 601 566ZM932 442Q930 442 919.5 442.5Q909 443 905 442.5Q901 442 894 440.5Q887 439 884.5 435Q882 431 882 424Q882 417 884.5 413Q887 409 894 407.5Q901 406 905 405.5Q909 405 919.5 405.5Q930 406 932 406Q950 406 950 424Q950 442 932 442ZM627 442Q663 400 676 348Q701 346 733 333Q773 335 800 363Q847 410 821 472.5Q795 535 728 535Q688 535 659 508Q630 481 627 442Z" fill="#111"/></g>
<g id="ico-ombre"><path transform="scale(0.012 -0.012)" d="M500 633Q409 633 337.5 578Q266 523 242 436Q160 426 105 364.5Q50 303 50 220Q50 163 77 114.5Q104 66 147.5 39Q191 12 245 3.5Q299 -5 352 19Q416 -34 500 -34Q584 -34 648 19Q710 -6 774.5 6.5Q839 19 886 66Q933 113 945 175Q957 237 938 291.5Q919 346 871 387Q823 428 758 436Q734 523 662 578Q590 633 500 633Z" fill="#111"/></g>
</defs>`
    let svg = ""
    for (let pg = 0; pg < nbPages; pg++) {
        const bloc: (Plante | null)[] = file.slice(pg * places.length, (pg + 1) * places.length)
        while (bloc.length < places.length) bloc.push(null)
        svg += `<section class="feuille"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 595.28 841.89" width="210mm" height="297mm">${ico}
<g class="etq" fill="#111" style="font-family: ${(POLICES_ETQ.find((x) => x[0] === o.police) ?? POLICES_ETQ[0])[2].replace(/"/g, "'")}">
<text x="18" y="22" font-size="7" font-weight="700" letter-spacing="0.4">${echXml(o.auteur.toUpperCase())}</text>
<text x="18" y="32" font-size="6.3">${echXml(o.titre)} · ${date}</text>
<line x1="18" y1="36.5" x2="250" y2="36.5" stroke="#111" stroke-width="0.4"/>
<text x="18" y="45" font-size="5.6" fill="#555">Feuille ${pg + 1}/${nbPages} · ${bloc.filter(Boolean).length} étiquette${bloc.filter(Boolean).length > 1 ? "s" : ""}</text>
<text x="576" y="22" font-size="6.3" text-anchor="end" font-weight="700" letter-spacing="0.4">A.C.S. ARMORIQUE CACTUS SUCCULENTES</text>
<text x="576" y="32" font-size="5.6" text-anchor="end" fill="#555">Générateur d’étiquettes LINAD</text>
${bloc.map((p, i) => (p ? etiquetteSVG(p, places[i].x, places[i].y, places[i].droite, o.contours, o.masquer) : o.contours ? etiquetteVide(places[i].x, places[i].y, places[i].droite) : "")).join("\n")}
</g></svg></section>`
    }
    return { svg, nbPages }
}
function etiquetteVide(x0: number, y0: number, droite: boolean) {
    const { h, corps, pointe } = ETQ
    const tr = droite ? `translate(${x0},${y0 + h}) rotate(180)` : `translate(${x0},${y0})`
    return `<g transform="${tr}"><path d="M0,0 L${corps},0 L${pointe},${h / 2} L${corps},${h} L0,${h} Z" fill="none" stroke="#cfcfcf" stroke-width="0.3"/></g>`
}

export function ouvrirImpression(plantes: Plante[], o: OptEtq) {
    const { svg } = pagesEtiquettes(plantes, o)
    const w = window.open("", "_blank")
    if (!w) return false
    w.document.write(`<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Étiquettes ${echXml(o.titre)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Roboto+Condensed:ital,wght@0,300;0,700;1,300&display=swap" rel="stylesheet">
<style>
/* police choisie par le membre (par défaut Swiss 721 Light Condensed du gabarit LINAD si elle est installée,
   sinon Roboto Condensed Light, la plus proche disponible partout) */
.etq { font-weight: 300 } .etq text[font-weight="700"] { font-weight: 700 }
@page { size: A4; margin: 0 }
html, body { margin: 0; padding: 0; background: #e9e5df }
.feuille { width: 210mm; height: 297mm; margin: 10mm auto; background: #fff; box-shadow: 0 2px 12px rgba(0,0,0,.18); page-break-after: always; break-after: page; overflow: hidden }
.feuille svg { display: block }
.barre { position: sticky; top: 0; z-index: 2; display: flex; gap: 12px; align-items: center; justify-content: center; padding: 10px; background: #1d1612; color: #f6f0e6; font: 14px Poppins, Arial, sans-serif }
.barre button { background: #9bbd8a; color: #1d1612; border: 0; padding: 9px 16px; font: 600 14px Poppins, Arial, sans-serif; cursor: pointer }
@media print { html, body { background: #fff } .barre { display: none } .feuille { margin: 0; box-shadow: none } }
</style></head><body>
<div class="barre"><span>Imprimez à 100 % (taille réelle), sans marges ni mise à l’échelle.</span><button id="imprimer">Imprimer</button></div>
${svg}
</body></html>`)
    w.document.close()
    const placer = () => {
        w.document.querySelectorAll("g[transform]").forEach((g: any) => {
            const l1 = g.querySelector("text.l1"), l2 = g.querySelector("text.l2"), ico = g.querySelector("use.ico")
            // le texte reste dans le corps de l'étiquette (avant la pointe) ; la ligne 2 garde la place du picto
            const x0 = Number(l1?.getAttribute("x") || 28.07), gain = 28.07 - x0, max1 = 238 + gain, max2 = 224 + gain
            for (const [t, max] of [[l1, max1], [l2, max2]] as any) if (t && t.getComputedTextLength() > max) { t.setAttribute("textLength", String(max)); t.setAttribute("lengthAdjust", "spacingAndGlyphs") }
            if (l2 && ico) ico.setAttribute("x", String(x0 + Math.min(l2.getComputedTextLength(), max2) + 2))
        })
    }
    try { placer() } catch {}
    const bt = w.document.getElementById("imprimer"); if (bt) bt.addEventListener("click", () => w.print())
    const polices: Promise<any> = (w.document as any).fonts ? (w.document as any).fonts.ready : Promise.resolve()
    Promise.race([polices, new Promise((r) => setTimeout(r, 2500))]).then(() => {
        try { placer() } catch {}
        setTimeout(() => { try { w.focus(); w.print() } catch {} }, 300)
    })
    return true
}

// =====================================================================================
// EXPORT PDF DES LISTES — page imprimable (A4 paysage), enregistrée en PDF par le navigateur
// =====================================================================================
type ColPdf = [string, (p: Plante) => string, number?]
const nomHtml = (s: string) => morceauxNom(s).map(([t, it]) => (it ? `<i>${echXml(t)}</i>` : echXml(t))).join("")
const COLS_PDF: Record<"collection" | "semis" | "rusticite", ColPdf[]> = {
    collection: [["N°", (p) => p.code ?? "", 5.5], ["Espèce", (p) => p.espece, 27], ["Origine", (p) => p.origine ?? "", 15], ["N° collecte", (p) => p.n_collecte ?? "", 9], ["Expo.", (p) => p.exposition ?? "", 7], ["Substrat", (p) => (p.substrat ? `${CERCLES[p.substrat]} ${SUB_COURT[p.substrat] ?? ""}` : ""), 13.5], ["T min", (p) => (p.t_min != null ? `${p.t_min} °C` : ""), 5.5], ["Eau", (p) => p.arrosage ?? "", 6.5], ["Depuis", (p) => p.acquis || p.semis || "", 6], ["Bourse", (p) => [p.a_echanger ? "échange" : "", p.graines_a_donner ? "graines" : ""].filter(Boolean).join(", "), 5]],
    semis: [["N°", (p) => p.code ?? "", 5], ["Espèce", (p) => p.espece, 27], ["Semé le", (p) => p.semis ?? "", 8], ["Méthode", (p) => p.methode ?? "", 11], ["Graines", (p) => (p.nb_graines ?? "") + "", 5.5], ["Levées", (p) => (p.nb_leves ?? "") + "", 5.5], ["%", (p) => (taux(p) != null ? `${taux(p)} %` : ""), 5], ["Vivants", (p) => (p.nb_vivants ?? "") + "", 5.5], ["N° collecte", (p) => p.n_collecte ?? "", 9], ["Réf.", (p) => p.reference ?? "", 9], ["Producteur", (p) => p.fournisseur ?? "", 9.5]],
    rusticite: [["T min", (p) => (p.t_min != null ? `${p.t_min} °C` : "—"), 7], ["Espèce", (p) => p.espece, 36], ["Liste", (p) => (p.statut === "semis" ? "Semis" : "Collection"), 9], ["Expo.", (p) => p.exposition ?? "", 9], ["Eau", (p) => p.arrosage ?? "", 9], ["Substrat", (p) => (p.substrat ? `${CERCLES[p.substrat]} ${SUB_COURT[p.substrat] ?? ""}` : ""), 15], ["Origine", (p) => p.origine ?? "", 15]],
}
export type SectionPdf = { titre: string; vue: "collection" | "semis" | "rusticite"; groupes: [string, Plante[]][] }
export function htmlListes(sections: SectionPdf[], o: { auteur: string; filtre: string }) {
    const date = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })
    const total = (sec: SectionPdf) => sec.groupes.reduce((a, [, l]) => a + l.length, 0)
    const corps = sections.map((sec) => {
        const cols = COLS_PDF[sec.vue]
        const tete = `<tr>${cols.map(([t, , w]) => `<th style="width:${w}%">${echXml(t)}</th>`).join("")}</tr>`
        return `<section class="liste"><h2${sections.length === 1 ? ' class="seul"' : ""}>${echXml(sec.titre)} <span>${total(sec)} ligne${total(sec) > 1 ? "s" : ""}</span></h2>${sec.groupes.map(([g, l]) => `
${g ? `<h3>${echXml(g)} <span>${l.length}</span></h3>` : ""}<table><thead>${tete}</thead><tbody>${l.map((p) => `<tr>${cols.map(([t, f]) => `<td${t === "Espèce" ? ' class="nom"' : ["Origine", "Substrat", "Réf.", "Producteur", "N° collecte", "Bourse", "Méthode"].includes(t) ? "" : ' class="court"'}>${t === "Espèce" ? nomHtml(f(p)) : echXml(f(p))}</td>`).join("")}</tr>`).join("")}</tbody></table>`).join("")}</section>`
    }).join("")
    return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>${echXml(sections.map((s) => s.titre).join(", "))} · ${echXml(o.auteur)}</title>
<style>
@page { size: A4 landscape; margin: 12mm 11mm 14mm }
* { box-sizing: border-box }
body { margin: 0; font: 9pt/1.35 "Helvetica Neue", Arial, sans-serif; color: #1a1a1a; background: #e9e5df }
.page { max-width: 277mm; margin: 0 auto; background: #fff; padding: 12mm 11mm; box-shadow: 0 2px 12px rgba(0,0,0,.15) }
header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 1.2pt solid #1a1a1a; padding-bottom: 4pt; margin-bottom: 10pt }
header h1 { font: 600 16pt/1.1 Georgia, "Times New Roman", serif; margin: 0 }
header p { margin: 2pt 0 0; color: #555; font-size: 8pt }
header .club { text-align: right; font-size: 7.5pt; letter-spacing: .04em; color: #555 }
h2 { font: 600 13pt Georgia, serif; margin: 14pt 0 4pt } h2 span, h3 span { font: 400 8pt Arial, sans-serif; color: #777; margin-left: 4pt }
h3 { font: 600 10pt Georgia, serif; margin: 8pt 0 3pt } h2.seul { font-size: 0; margin: 0 } h2.seul span { font-size: 8pt; margin: 0 }
.liste + .liste { break-before: page; page-break-before: always }
table { width: 100%; border-collapse: collapse; table-layout: fixed; margin-bottom: 4pt }
th { text-align: left; font-size: 7pt; text-transform: uppercase; letter-spacing: .05em; color: #555; border-bottom: .8pt solid #1a1a1a; padding: 3pt 4pt }
td { padding: 2.6pt 4pt; border-bottom: .4pt solid #d6d0c8; vertical-align: top; overflow-wrap: break-word }
tr { break-inside: avoid; page-break-inside: avoid } thead { display: table-header-group }
tbody tr:nth-child(even) td { background: #f3efe9 } td.nom { font-size: 9.2pt } td.court { white-space: nowrap; overflow-wrap: normal }
.barre { position: sticky; top: 0; z-index: 2; display: flex; gap: 12px; align-items: center; justify-content: center; flex-wrap: wrap; padding: 10px; background: #1d1612; color: #f6f0e6; font: 14px Poppins, Arial, sans-serif }
.barre button { background: #9bbd8a; color: #1d1612; border: 0; padding: 9px 16px; font: 600 14px Poppins, Arial, sans-serif; cursor: pointer }
@media print { body { background: #fff } .barre { display: none } .page { box-shadow: none; padding: 0; max-width: none } }
</style></head><body>
<div class="barre"><span>Dans la fenêtre d’impression, choisissez « Enregistrer au format PDF ».</span><button id="imprimer">Enregistrer en PDF</button></div>
<div class="page"><header><div><h1>${echXml(sections.length === 1 ? sections[0].titre : "Ma collection")}</h1><p>${echXml(o.auteur)} · ${date}${o.filtre ? ` · ${echXml(o.filtre)}` : ""}</p></div><div class="club">A.C.S. ARMORIQUE CACTUS SUCCULENTES</div></header>
${corps}</div></body></html>`
}
export function ouvrirListes(sections: SectionPdf[], o: { auteur: string; filtre: string }) {
    const w = window.open("", "_blank")
    if (!w) return false
    w.document.write(htmlListes(sections, o))
    w.document.close()
    const bt = w.document.getElementById("imprimer"); if (bt) bt.addEventListener("click", () => w.print())
    setTimeout(() => { try { w.focus(); w.print() } catch {} }, 400)
    return true
}

// =====================================================================================
// IMPORT DE COMMANDE DE GRAINES — d’après la macro IMPORT_COMMANDE (Florentin Guitton, LINAD 2026)
// Fournisseurs : ADBLPS, SuccSeed, Köhres Kakteen, Cono’s Paradise, Uhlig Kakteen
// =====================================================================================
export type Article = { nom: string; ref: string; collect: string; qte: number; loc: string }
export const FOURNISSEURS = ["ADBLPS", "SuccSeed", "Köhres Kakteen", "Cono’s Paradise", "Uhlig Kakteen"] as const
type Four = (typeof FOURNISSEURS)[number]

const ABRV: Record<string, string> = { "var.": "var.", "v.": "var.", "subsp.": "subsp.", "ssp.": "subsp.", "fma.": "fma.", "fa.": "fma.", "f.": "fma." }
const maj1 = (m: string) => m.charAt(0).toUpperCase() + m.slice(1).toLowerCase()
const espaces = (s: string) => s.replace(/\s+/g, " ").trim()
const nettoyerCollect = (m: string) => espaces(m.replace(/[\[\]]/g, "").replace(/_/g, " "))
const normaliserAbrev = (t: string) => espaces(` ${t} `.replace(/ v\. /g, " var. ").replace(/ ssp\. /g, " subsp. ").replace(/ fa?\. /g, " fma. "))

export function detecterFournisseur(lignes: string[]): Four {
    const sc: Record<Four, number> = { ADBLPS: 0, SuccSeed: 0, "Köhres Kakteen": 0, "Cono’s Paradise": 0, "Uhlig Kakteen": 0 }
    for (const l of lignes.slice(0, 80)) {
        if (/ADBLPS/.test(l)) sc.ADBLPS += 5
        if (/\[[^\]]*\/[^\]]*\]/.test(l) && !/CITES/.test(l)) sc.ADBLPS += 1
        if (/^[A-Z]{5,}\s/.test(l)) sc.ADBLPS += 1
        if (/SuccSeed|succseed\.com/i.test(l)) sc.SuccSeed += 5
        if (/CITES/.test(l)) sc.SuccSeed += 2
        if (/Vat (ex|in)cl/i.test(l)) sc.SuccSeed += 3
        if (/K(ö|oe?)hres/i.test(l)) sc["Köhres Kakteen"] += 5
        if (/Tri:Portion|Menge:Morceau/i.test(l)) sc["Köhres Kakteen"] += 3
        if (/Cono/i.test(l)) sc["Cono’s Paradise"] += 5
        if (/\s[×x]\s*C\w*,\s*\d+\s*S\s*:/.test(l)) sc["Cono’s Paradise"] += 3
        if (/uhlig/i.test(l)) sc["Uhlig Kakteen"] += 5
        if (/\d+\s*Graines\d{5,6}/.test(l)) sc["Uhlig Kakteen"] += 3
        if (/\(Graines\)/.test(l)) sc["Uhlig Kakteen"] += 2
    }
    return (Object.entries(sc).sort((a, b) => b[1] - a[1])[0][0] as Four)
}

// ---------- ADBLPS : « GYMNOCALYCIUM affine RH_3609 > San Francisco [RH/16] » puis « 20 graines »
function parserADBLPS(lignes: string[]): Article[] {
    const out: Article[] = []
    let cur: Article | null = null, epuise = false
    const pousser = () => { if (cur && cur.qte > 0 && !epuise) out.push(cur) }
    for (const brut of lignes) {
        const l = brut.trim()
        if (!l) continue
        const m1 = l.split(" ")[0]
        if (m1.length >= 5 && /^[A-Z]+$/.test(m1)) {
            pousser(); epuise = /[ée]puis[ée]/i.test(l)
            let t = l.replace(/\s*-\s*[ÉEé]puis[ée]?/gi, "")
            let ref = ""
            t = t.replace(/\[([^\]]+)\]/g, (x, c) => (c.includes("/") && c.length > 3 ? ((ref = `[${c}]`), "") : x))
            let loc = ""
            const gt = t.indexOf(" > ")
            if (gt > 0) { loc = t.slice(gt + 3).trim(); t = t.slice(0, gt) }
            const mots = espaces(t).split(" ")
            let collect = ""
            for (let j = mots.length - 1; j > 0; j--) {
                const s = mots[j].replace(/[\[\]]/g, "")
                if (/[A-Za-z]/.test(s) && /\d/.test(s)) { collect = nettoyerCollect(mots[j]); mots.splice(j, 1); break }
            }
            mots[0] = maj1(mots[0])
            const nom = mots.map((m, i) => (i && ["SSP.", "VAR.", "FMA.", "FA."].includes(m) ? (m === "SSP." ? "subsp." : m === "VAR." ? "var." : "fma.") : m)).join(" ")
            cur = { nom: normaliserAbrev(nom), ref, collect, qte: 0, loc }
            continue
        }
        if (!cur) continue
        if (/graines/i.test(l)) { const q = parseFloat(l); if (q > 0) cur.qte = q; continue }
        if (/puis/i.test(l) || (l === "0" && cur.qte > 0)) { epuise = true; continue }
    }
    pousser()
    return out
}

// ---------- SuccSeed : « Ariocarpus retusus SB 310 (Cuesta la Muralla, COA) », 20 graines par sachet
function codeCollect(m: string, suivant?: string, minMaj = 2) {
    const n = (m.match(/^[A-Z]+/) || [""])[0].length
    if (n < minMaj || n > 4) return false
    const suite = m.slice(n)
    return suite === "" ? !!suivant && /^\d/.test(suivant) && !suivant.includes(",") : /^[\d.]/.test(suite)
}
function ligneSuccSeed(l: string): Article {
    let t = l.trim(), loc = ""
    const o = t.indexOf("("), c = t.indexOf(")")
    if (o > 0 && c > o) { loc = t.slice(o + 1, c).trim(); t = t.slice(0, o).trim() }
    const ci = t.indexOf("CITES"); if (ci > 0) t = t.slice(0, ci).trim()
    const mots = t.split(" ").filter(Boolean)
    let fin = mots.length, collect = "", avant = 0
    for (let i = 0; i < mots.length; i++) {
        const m = mots[i]
        if (ABRV[m] || m.startsWith("'")) { avant++; continue }
        if (avant >= 1 && codeCollect(m, mots[i + 1])) { collect = nettoyerCollect(mots.slice(i).join(" ")); fin = i; break }
        avant++
    }
    return { nom: normaliserAbrev(mots.slice(0, fin).join(" ")), ref: "", collect, qte: 20, loc }
}
function parserSuccSeed(lignes: string[]): Article[] {
    const out: Article[] = []
    let dans = false
    for (const brut of lignes) {
        const l = brut.trim(); if (!l) continue
        if (/Quantity/.test(l) && /Article/.test(l)) { dans = true; continue }
        if (/Postage|ORDERED BY|Total/.test(l)) { dans = false; continue }
        const r = l.match(/^\d+\s+(\d{4,6})\s+(.*)$/)
        if (dans && r && /^[A-Z][a-z]+ [a-z]/.test(r[2])) { const a = ligneSuccSeed(r[2]); a.ref = r[1]; out.push(a) }
        else if (dans && /^[A-Z][a-z]+ [a-z]/.test(l)) out.push(ligneSuccSeed(l))
    }
    if (out.length) return out
    let ref = ""
    for (const brut of lignes) {
        const l = brut.trim(); if (!l) continue
        if (/^\d{4,6}$/.test(l)) { ref = l; continue }
        if (/Vat|Postage|CITES|SuccSeed|NORDEA|IBAN/i.test(l)) continue
        if (/^[A-Z][a-z]+ [a-z]/.test(l)) { const a = ligneSuccSeed(l); a.ref = ref; out.push(a); ref = "" }
    }
    return out
}

// ---------- Köhres : « 1 x » / « TITANOPSIS calcarea 10K JAA 2102 » / « 6358 1,50 EUR … »
function nomKohres(ligne: string): [string, string, string] {
    let t = ligne.trim()
    for (const n of [" rote Bluete", " rote Blüte", " weisse Bluete", " weisse Blüte", " gelbe Bluete", " gelbe Blüte", " rosa Bluete", " rosa Blüte", " orange Bluete", " grosse Form", " kleine Form", " Mischung", " Riesen"]) t = t.split(n).join("")
    t = espaces(t.replace(/\b\d+K\b/g, ""))
    let syn = ""
    const tiret = t.indexOf("-")
    if (tiret > 0) {
        const avant = t.slice(0, tiret), apres = t.slice(tiret + 1).trim(), p = apres.split(" ")[0]
        if (/^[A-Z][A-Z]+$/.test(p)) {
            if (avant.includes(" ")) { t = avant; syn = `(=${maj1(p)})` }
            else {
                const ms = apres.split(" "), k = ms.findIndex((m) => /^[a-z]/.test(m))
                if (k >= 0) t = [avant, ...ms.slice(k)].join(" ")
                else { t = avant; syn = `(=${maj1(p)})` }
            }
        }
    }
    const eg = t.indexOf("=")
    if (eg > 0 && !syn) { syn = `(${t.slice(eg + 1).trim().split(" ")[0]})`; t = t.slice(0, eg).trim() }
    const mots = t.split(" ").filter(Boolean), nom: string[] = []
    let fini = false, collect = "", loc: string[] = []
    for (let i = 0; i < mots.length; i++) {
        const m = mots[i]
        if (ABRV[m.toLowerCase()]) { if (!fini) nom.push(ABRV[m.toLowerCase()]); continue }
        if (/^[a-z]/.test(m) && !fini) { nom.push(m); continue }
        if (m.startsWith("'") && !fini) { nom.push(m); continue }
        if (/^[A-Z]/.test(m) && nom.length >= 1) {
            fini = true
            if (!collect && codeCollect(m, mots[i + 1])) { collect = nettoyerCollect(m); if (mots[i + 1] && /^\d/.test(mots[i + 1]) && !/\d/.test(m)) { collect += " " + mots[i + 1]; i++ } continue }
            loc.push(maj1(m)); continue
        }
        if (!nom.length) nom.push(maj1(m.split("-")[0]))
    }
    return [espaces(nom.join(" ") + (syn ? " " + syn : "")), collect, loc.join(" ")]
}
function parserKohres(lignes: string[]): Article[] {
    const out: Article[] = []
    let cur: Article | null = null, attend = false, fois = 1
    for (const brut of lignes) {
        const l = brut.trim(); if (!l) continue
        const q = l.match(/^(\d{1,2})\s*[xX×]$/)
        if (q) { if (cur) out.push(cur); cur = null; fois = Number(q[1]); attend = true; continue }
        if (/^(tri:portion|menge:morceau)$/i.test(l)) continue
        if (/EUR/.test(l)) { if (cur && !cur.ref) cur.ref = (l.split(" ").find((m) => /^\d{4,6}$/.test(m)) || ""); attend = false; continue }
        if (/k(ö|oe?)hres|bestellung|rechnung|versand|gesamtsumme|mwst|datum/i.test(l)) continue
        const g = l.split(" ")[0].split("-")[0]
        if (attend && g.length >= 4 && /^[A-Z]+$/.test(g)) {
            const [nom, collect, loc] = nomKohres(l)
            const k = l.match(/\b(\d{1,3})K\b/)
            cur = { nom, ref: "", collect, loc, qte: fois * (k ? Number(k[1]) : 20) }
            attend = false
        }
    }
    if (cur) out.push(cur)
    return out
}

// ---------- Cono’s Paradise : « 1 × C36A, 20S: Lithops lesliei ssp. lesliei v. lesliei 'Albinica', € 2 »
function parserCono(lignes: string[]): Article[] {
    const out: Article[] = []
    for (const brut of lignes) {
        let t = brut.trim()
        if (!/×|\sx\s/i.test(t) || !t.includes(": ")) continue
        if (!/^[A-Z]/.test(t.slice(t.indexOf(": ") + 2).trim())) continue
        const p = t.indexOf("×"); t = p >= 0 ? t.slice(p + 1).trim() : t.slice(t.toLowerCase().indexOf(" x ") + 3).trim()
        const v = t.indexOf(","); if (v < 0) continue
        const ref = t.slice(0, v).trim(); t = t.slice(v + 1).trim()
        const c = t.indexOf(":"); if (c < 0) continue
        const qte = Number(t.slice(0, c).replace(/s/gi, "").replace(/\s/g, "")) || 20
        t = t.slice(c + 1).trim()
        const e = t.indexOf("€")
        if (e >= 0) { const av = t.slice(0, e); const dv = av.lastIndexOf(","); t = (dv > 0 ? t.slice(0, dv) : av).trim() }
        out.push({ nom: normaliserAbrev(t), ref, collect: "", qte, loc: "" })
    }
    return out
}

// ---------- Uhlig : « Ferocactus chrysacanthus L010 Punta Norte,Isla Cedros,BajaCalifornia,Mexico(Graines) » puis « 20 Graines208717 »
function nomUhlig(ligne: string): [string, string, string] {
    let t = ligne.replace("(Graines)", "").replace(/CITES\s*not\s*outside\s*EU|CITES/g, "")
    t = espaces(t).replace(/,?\s*\d+(-\d+)?\s*m\s*$/i, "").trim()
    const mots = t.split(" "), nom: string[] = []
    let fini = false, collect = "", loc: string[] = []
    for (let i = 0; i < mots.length; i++) {
        const m = mots[i]; if (!m) continue
        if (ABRV[m.toLowerCase()]) { if (!fini) nom.push(ABRV[m.toLowerCase()]); continue }
        if (m.startsWith("'") && !fini) { nom.push(m); continue }
        if (/^[a-z]/.test(m) && !fini) { nom.push(m); continue }
        if (!nom.length && /^[A-Z]/.test(m)) { nom.push(maj1(m)); continue }
        if (nom.length >= 2) {
            fini = true
            if (!collect && codeCollect(m, mots[i + 1], 1)) { collect = nettoyerCollect(m); if (mots[i + 1] && /^\d/.test(mots[i + 1]) && !mots[i + 1].includes(",") && !/\d/.test(m)) { collect += " " + mots[i + 1]; i++ } continue }
            loc.push(m.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/,/g, ", "))
        }
    }
    return [nom.join(" "), collect, espaces(loc.join(" ")).replace(/[,\s]+$/, "").replace(/\s,/g, ",")]
}
function parserUhlig(lignes: string[]): Article[] {
    const out: Article[] = []
    let cur: [string, string, string] | null = null
    for (const brut of lignes) {
        const l = brut.trim(); if (!l) continue
        if (/co[uû]ts de paiement|sous-total/i.test(l)) break
        const q = l.match(/^(\d+)\s*Graines(\d*)/)
        if (cur && q && !l.includes("(Graines)")) { out.push({ nom: cur[0], collect: cur[1], loc: cur[2], qte: Number(q[1]), ref: q[2] || "" }); cur = null; continue }
        if (cur && !q) cur = null
        if (l.includes("(Graines)")) cur = nomUhlig(l)
    }
    return out
}

export function lireCommande(texte: string, force?: Four | ""): { fournisseur: Four; articles: Article[] } {
    const lignes = texte.replace(/\r/g, "").split("\n")
    const fournisseur = force || detecterFournisseur(lignes)
    const articles = fournisseur === "ADBLPS" ? parserADBLPS(lignes) : fournisseur === "Köhres Kakteen" ? parserKohres(lignes) : fournisseur === "Cono’s Paradise" ? parserCono(lignes) : fournisseur === "Uhlig Kakteen" ? parserUhlig(lignes) : parserSuccSeed(lignes)
    return { fournisseur, articles: articles.filter((a) => a.nom && /^[A-Z][a-z]/.test(a.nom)) }
}

// =====================================================================================
// VALIDATION TAXONOMIQUE DES CACTUS — index de Joël Lodé (Taxonomie des Cactaceae, vol. 3 à 6, 2026)
// d’après le module de validation de Florentin Guitton (LINAD 2026, v3.1)
// =====================================================================================
export type Verif = { nom: string; statut: string; libelle: string; proposition: string; note: string; n: number }
const normTaxo = (s: string) => sansAccent(s).replace(/-/g, "").replace(/[^a-z0-9 .]/g, " ").replace(/\s+/g, " ").trim()
const RANGS: Record<string, string> = { "subsp.": "subsp.", "ssp.": "subsp.", "var.": "var.", "v.": "var.", "fma.": "fma.", "f.": "fma.", "fa.": "fma." }
const GROUPES = [["eriosyce", "neoporteria", "guerreroa", "islaya", "thelocephala", "horridocactus", "pyrrhocactus", "rodentiophila"], ["sulcorebutia", "weingartia", "cintia"], ["turbinicarpus", "rapicactus", "gymnocactus", "kadenicarpus"], ["notocactus", "parodia", "eriocephala", "brasiliparodia", "acanthocephala", "wigginsia", "malacocarpus"], ["rebutia", "aylostera", "mediolobivia", "digitorebutia"], ["echinopsis", "lobivia", "trichocereus", "soehrensia", "chamaecereus", "leucostele"], ["echinofossulocactus", "stenocactus"], ["neolloydia", "cumarinia"], ["coryphantha", "lepidocoryphantha", "escobaria", "neobesseya"], ["hamatocactus", "glandulicactus", "ancistrocactus", "sclerocactus", "ferocactus", "thelocactus"]]

type IndexTaxo = { orig: Map<string, string>; taxa: Set<string>; parGenre: Map<string, string[]>; parEpithete: Map<string, string[]>; exGenre: Map<string, string>; exEpithete: Map<string, string>; genres: Map<string, string>; syn: Map<string, string>; nr: Set<string>; complet: boolean }
let INDEX: IndexTaxo | null = null
// clé normalisée « genre espece [subsp. x] » (rangs unifiés)
export const cleTaxo = (nom: string) => normTaxo(nom).split(" ").map((m) => RANGS[m] || m).join(" ")
export function indexLode(genres: Genres, lode?: Lode | null): IndexTaxo {
    if (INDEX && (INDEX.complet || !lode)) return INDEX
    const ix: IndexTaxo = { orig: new Map(), taxa: new Set(), parGenre: new Map(), parEpithete: new Map(), exGenre: new Map(), exEpithete: new Map(), genres: new Map(), syn: new Map(), nr: new Set(), complet: !!lode }
    const ajouter = (gAff: string, gn: string, sp: string, aff: string) => {
        const cle = `${gn} ${sp}`
        if (ix.taxa.has(cle)) return
        ix.taxa.add(cle); ix.orig.set(cle, aff)
        if (!ix.genres.has(gn)) ix.genres.set(gn, gAff)
        ix.parGenre.set(gn, [...(ix.parGenre.get(gn) || []), sp])
        const ep = sp.split(" ")[0]
        if (!sp.includes(" ")) ix.parEpithete.set(ep, [...(ix.parEpithete.get(ep) || []), cle])
        const m = sp.match(/subsp\. (\S+)$/)
        if (m) ix.parEpithete.set("subsp:" + m[1], [...(ix.parEpithete.get("subsp:" + m[1]) || []), cle])
    }
    for (const [g, v] of Object.entries(genres)) {
        if (v[0] !== "Cactus" || !v[1]) continue
        const gn = normTaxo(g)
        ix.genres.set(gn, g)
        for (const brut of v[1].split("|")) {
            const ex = brut.match(/\((?:ex|maintenant)\s+([^)]+)\)/i)
            const sp = normTaxo(brut.replace(/\([^)]*\)/g, ""))
            if (!sp) continue
            const cle = `${gn} ${sp}`
            ajouter(g, gn, sp, `${g} ${brut.replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim()}`)
            if (ex && !/^maintenant/i.test(ex[0].slice(1))) {
                const a = ex[1].trim()
                if (/^[A-Z]/.test(a)) { const ancien = normTaxo(a.replace(/^Ech\.?$/, "Echinopsis")); ix.exGenre.set(`${ancien} ${sp}`, cle) }
                else ix.exEpithete.set(`${gn} ${normTaxo(a)}`, cle)
            }
        }
    }
    // index complet de Lodé (2026.2) : noms acceptés, synonymes et noms non retenus
    if (lode) {
        for (const a of lode.acc) { const k = cleTaxo(a); const [gn, ...r] = k.split(" "); if (gn && r.length) ajouter(a.split(" ")[0], gn, r.join(" "), a) }
        for (const [a, b] of Object.entries(lode.syn)) ix.syn.set(cleTaxo(a), b)
        for (const a of lode.nd) ix.nr.add(cleTaxo(a))
    }
    return (INDEX = ix)
}
const lev = (a: string, b: string) => {
    if (Math.abs(a.length - b.length) > 5) return 99
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
    for (let j = 1; j <= b.length; j++) d[0][j] = j
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    return d[a.length][b.length]
}
const affiche = (ix: IndexTaxo, cle: string) => { if (ix.orig.has(cle)) return ix.orig.get(cle)!; const [g, ...r] = cle.split(" "); return [ix.genres.get(g) || g, ...r].join(" ") }

// décompose « Genre espèce subsp. x 'Cultivar' (=Synonyme) »
function decomposer(nom: string) {
    const annexes: string[] = []
    let t = nom.replace(/\([^)]*\)?/g, (x) => (annexes.push(x.trim()), " ")).replace(/['‘][^'’]*['’]?/g, (x) => (annexes.push(x.trim()), " "))
    const cv = t.search(/\s(cv\.|x\s|×)/i)
    if (cv > 0) { annexes.unshift(t.slice(cv).trim()); t = t.slice(0, cv) }
    const mots = t.trim().split(/\s+/).filter(Boolean)
    const genre = mots[0] || "", espece = (mots[1] || "").toLowerCase()
    const infra: [string, string][] = []
    for (let i = 2; i < mots.length; i++) {
        const r = RANGS[mots[i].toLowerCase()]
        if (r && mots[i + 1]) { infra.push([r, mots[i + 1].toLowerCase()]); i++ }
        else if (/^\(/.test(mots[i])) break
    }
    return { genre, espece, infra, annexes: annexes.filter((a) => !/^\(\s*(\?|subsp\.?|var\.?|ssp\.?)\s*\)$/i.test(a)) }
}

// le nom d’achat est toujours gardé : le nom accepté s’ajoute entre parenthèses, comme dans les tableaux du club
// (thionanthum) = même genre, autre épithète · (=Neoporteria) = même épithète, autre genre · (=Lepidocoryphantha macromeris) = les deux
export function verifierNom(nom: string, ix: IndexTaxo): Omit<Verif, "n"> {
    const v = verifierNomBrut(nom, ix) as Omit<Verif, "n"> & { corrige?: string }
    if (!["SYNONYME", "GENRE", "RANG", "PROCHE", "DOUTE"].includes(v.statut) || !v.proposition) return v
    // faute de frappe probable : on corrige directement, sans parenthèse ; si le nom corrigé est un synonyme, le nom accepté s’ajoute entre parenthèses
    if (v.statut === "PROCHE") {
        const nettoie = (x: string) => x.replace(/\([^)]*\)?/g, " ").replace(/\s+/g, " ").trim()
        if (!v.corrige) return { ...v, libelle: v.libelle + " : à corriger", proposition: nettoie(v.proposition) }
        const w = verifierNom(v.corrige, ix)
        return { ...v, libelle: "Faute probable, puis synonyme", proposition: w.proposition || v.corrige, corrige: undefined } as any
    }
    const sansPar = (x: string) => x.replace(/\([^)]*\)?/g, " ").replace(/\s+/g, " ").trim()
    const A = sansPar(v.proposition), P = sansPar(nom)
    const [ag, ...ar] = A.split(" "), [pg, ...pr] = P.split(" ")
    const nA = cleTaxo(A), nAesp = cleTaxo([ag, ar[0]].join(" "))
    if (!A || nA === cleTaxo(P)) return v
    // Lodé ne distingue pas la variété : même espèce, rien à corriger
    if (normTaxo(ag) === normTaxo(pg) && ar.length === 1 && normTaxo(ar[0]) === normTaxo(pr[0] || "")) return { ...v, statut: "INFRA", libelle: "Variété ou forme non distinguée", proposition: "", note: `${A} chez Lodé` }
    // la correction est-elle déjà notée entre parenthèses ?
    for (const brut of nom.match(/\(([^)]*)\)/g) || []) {
        const x = brut.slice(1, -1).replace(/^\s*=\s*/, "").replace(/\b(ex|cf|aff)\.\s*/gi, "").trim()
        if (!x || /\?/.test(x)) continue
        const t = x.split(/\s+/)
        let gen = pg, reste = t
        if (/^[A-Z]/.test(t[0])) { gen = /\.$/.test(t[0]) && normTaxo(ag).startsWith(normTaxo(t[0]).replace(/\.$/, "")) ? ag : t[0]; reste = t.slice(1).length ? t.slice(1) : pr }
        const cand = cleTaxo([gen, ...reste].join(" ")), candEsp = cleTaxo([gen, reste[0] || ""].join(" "))
        if (cand === nA || cand === nAesp || (ar.length === 1 && candEsp === nA) || (reste.length === 1 && cleTaxo([ag, ar[ar.length - 1]].join(" ")) === cand))
            return { ...v, statut: "OK", libelle: "Nom correct déjà noté", proposition: "", note: `${brut} correspond à ${A} chez Lodé` }
    }
    const memeGenre = normTaxo(ag) === normTaxo(pg), memeReste = normTaxo(ar.join(" ")) === normTaxo(pr.join(" "))
    // simple changement de rang (var. → subsp., même épithète) : on note juste le rang
    const rangSeul = memeGenre && ar.length === 3 && pr.length >= 3 && normTaxo(ar[0]) === normTaxo(pr[0]) && normTaxo(ar[2]) === normTaxo(pr[pr.length - 1]) && RANGS[ar[1]] && RANGS[ar[1]] !== RANGS[pr[pr.length - 2]]
    // sous-espèce devenue espèce : (=E. sharpii)
    const devenueEspece = memeGenre && ar.length === 1 && pr.length >= 3 && normTaxo(pr[pr.length - 1]) === normTaxo(ar[0])
    const annexe = rangSeul ? `(${ar[1]})` : devenueEspece ? `(=${ag.charAt(0)}. ${ar[0]})` : memeGenre ? `(${ar.join(" ")})` : memeReste ? `(=${ag})` : `(=${A})`
    // les notes entre parenthèses du nom sont remplacées par le nom accepté
    const base = nom.replace(/\([^)]*\)?/g, "").replace(/\s+/g, " ").trim()
    return { ...v, proposition: `${base} ${annexe}`, note: `${v.note}${v.note ? " · " : ""}nom d’achat conservé` }
}
function verifierNomBrut(nom: string, ix: IndexTaxo): Omit<Verif, "n"> {
    const { genre, espece, infra, annexes } = decomposer(nom)
    const g = normTaxo(genre), e = normTaxo(espece)
    const base = { nom }
    if (!g || !e || /hybride|^hort/i.test(nom)) return { ...base, statut: "OK", libelle: "", proposition: "", note: "" }
    const recompose = (cle: string, ancienGenre?: string, aff?: string) => {
        const nom2 = aff || affiche(ix, cle)
        const nouveau = sansAccent(nom2.split(" ")[0])
        const nouveauNorm = normTaxo(nom2), nouvelEp = nouveauNorm.split(" ").slice(1)
        const redit = (a: string) => {
            const x = normTaxo(a.replace(/^\(=?|\)$/g, "")); if (!x) return false
            if (x === nouveauNorm || nouvelEp.includes(x) || nouveauNorm.endsWith(" " + x)) return true
            const [g0, ...r] = x.split(" ")   // (=W. mentosa) quand la proposition est Weingartia mentosa subsp. …
            return r.length > 0 && nouveauNorm.startsWith(g0.replace(/\.$/, "")) && r.every((m) => nouvelEp.includes(m))
        }
        const extra = annexes.filter((a) => !redit(a) && !(ancienGenre && sansAccent(a).includes(sansAccent(ancienGenre))) && !(/^\(=/.test(a) && sansAccent(a).startsWith("(=" + nouveau)))
        if (ancienGenre && !annexes.some((a) => sansAccent(a).includes(sansAccent(ancienGenre)))) extra.push(`(=${ancienGenre})`)
        return [nom2, ...extra].join(" ")
    }
    const avecInfra = (cle: string) => {
        // garde la sous-espèce d’origine si elle existe sous le nouveau nom
        const [r, ep] = infra[0] || []
        if (r && ep && ep !== e) { const c2 = `${cle} subsp. ${normTaxo(ep)}`; if (ix.taxa.has(c2)) return c2 }
        return cle
    }
    const cle = `${g} ${e}`
    // synonyme donné par l’index de Lodé
    const parSyn = (cible: string, src: string, garderInfra = false) => {
        const sur = /\?\s*$/.test(cible), c = cible.replace(/\?\s*$/, "").trim()
        const k = cleTaxo(c)
        const k2 = k.split(" ").length === 2 ? avecInfra(k) : k
        let aff = ix.orig.get(k2) ?? (k2 === k ? c : affiche(ix, k2))
        const cibleAff = aff
        // la variété ou forme d’origine est conservée quand Lodé ne rattache que l’espèce
        if (garderInfra && k2 === k && k.split(" ").length === 2 && infra.length) aff += " " + infra.map(([r, x]) => `${r} ${x}`).join(" ")
        const autreGenre = k.split(" ")[0] !== g
        return { ...base, statut: sur ? "DOUTE" : "SYNONYME", libelle: sur ? "Synonyme probable" : autreGenre ? "Synonyme, autre genre" : "Synonyme", proposition: recompose(k2, autreGenre ? maj1(genre) : undefined, aff), note: `${src} = ${cibleAff} chez Lodé${sur ? " (rattachement marqué « ? » dans l’index)" : ""}` }
    }
    const [r0, ep0] = infra[0] || []
    const complet = r0 && ep0 ? `${cle} ${r0} ${normTaxo(ep0)}` : ""
    if (complet && !ix.taxa.has(complet) && ix.syn.has(complet)) return parSyn(ix.syn.get(complet)!, `${maj1(genre)} ${espece} ${r0} ${ep0}`)
    // 1. espèce reconnue
    if (ix.taxa.has(cle)) {
        const [r, ep] = infra[0] || []
        if (!r || normTaxo(ep) === e) return { ...base, statut: "OK", libelle: "", proposition: "", note: "" }
        const cs = `${cle} subsp. ${normTaxo(ep)}`
        if (ix.taxa.has(cs)) return r === "subsp." ? { ...base, statut: "OK", libelle: "", proposition: "", note: "" }
            : { ...base, statut: "RANG", libelle: "Rang différent", proposition: recompose(cs), note: `${r} ${ep} est une sous-espèce chez Lodé` }
        // l’épithète infra est-elle une espèce à part entière ?
        const ce = `${g} ${normTaxo(ep)}`
        if (ix.taxa.has(ce)) return { ...base, statut: "RANG", libelle: "Rang différent", proposition: recompose(ce), note: `${ep} est une espèce à part entière chez Lodé` }
        return { ...base, statut: "INFRA", libelle: "Variété ou forme non retenue", proposition: "", note: `${affiche(ix, cle)} est valide ; ${r} ${ep} n’est pas distingué dans l’index` }
    }
    // 1 ter. synonyme de l’espèce dans l’index de Lodé
    if (ix.syn.has(cle)) return parSyn(ix.syn.get(cle)!, `${maj1(genre)} ${espece}`, true)
    // même nom dans un genre équivalent (Sulcorebutia albissima = Weingartia albissima)
    for (const ga of [...(GROUPES.find((l) => l.includes(g)) || []), ...annexes.map((a) => normTaxo((a.match(/^\(=?\s*([A-Z][a-z]+)/) || [])[1] || ""))]) {
        if (!ga || ga === g) continue
        if (ix.syn.has(`${ga} ${e}`)) return parSyn(ix.syn.get(`${ga} ${e}`)!, `${maj1(genre)} ${espece}`, true)
    }
    // 1 bis. nom indiqué entre parenthèses : (=Eriocephala), (=Sclerocactus papyracanthus)
    for (const a of annexes) {
        const m = a.match(/^\(=?\s*([A-Z][a-z]*)(\.?)(?:\s+([a-z-]+))?/)
        if (!m) continue
        const ep = m[3] ? normTaxo(m[3]) : e
        let gp = normTaxo(m[1])
        if (m[2]) { const c = [...ix.genres.keys()].filter((k) => k.startsWith(gp) && ix.taxa.has(`${k} ${ep}`)); if (c.length !== 1) continue; gp = c[0] }
        else if (m[1].length < 3) continue
        const c = `${gp} ${ep}`
        if (gp !== g && ix.taxa.has(c)) return { ...base, statut: "GENRE", libelle: "Nom accepté entre parenthèses", proposition: recompose(avecInfra(c), maj1(genre) + (m[3] ? " " + espece : "")), note: `${affiche(ix, c)} est le nom retenu par Lodé` }
    }
    // 2. ancienne épithète (ex …) dans le même genre
    const exE = ix.exEpithete.get(cle)
    if (exE) return { ...base, statut: "SYNONYME", libelle: "Synonyme", proposition: recompose(exE), note: `${espece} = ${affiche(ix, exE)}` }
    // 3. genre transféré, indiqué dans l’index (ex Genre)
    const exG = ix.exGenre.get(cle)
    if (exG) return { ...base, statut: "GENRE", libelle: "Genre transféré", proposition: recompose(avecInfra(exG), maj1(genre)), note: `${maj1(genre)} ${espece} est classé en ${affiche(ix, exG).split(" ")[0]}` }
    const genreConnu = ix.parGenre.has(g)
    // 4. épithète devenue sous-espèce dans le même genre (Sulcorebutia candiae -> S. arenacea subsp. candiae)
    const sub = (ix.parEpithete.get("subsp:" + e) || []).filter((c) => c.startsWith(g + " "))
    if (sub.length) return { ...base, statut: "SYNONYME", libelle: "Devenue sous-espèce", proposition: recompose(sub[0]), note: `${espece} est une sous-espèce chez Lodé` }
    // 5. même épithète dans un genre équivalent ou ailleurs dans l’index
    const ailleurs = ix.parEpithete.get(e) || []
    const groupe = GROUPES.find((l) => l.includes(g)) || []
    const choix = ailleurs.find((c) => groupe.includes(c.split(" ")[0]) || annexes.some((a) => sansAccent(a).includes(c.split(" ")[0]))) || ""
    if (choix && choix.split(" ")[0] !== g) return { ...base, statut: "GENRE", libelle: genreConnu ? "Autre genre chez Lodé" : "Genre non retenu", proposition: recompose(avecInfra(choix), maj1(genre)), note: `${espece} est classé en ${affiche(ix, choix).split(" ")[0]}${ailleurs.length > 1 ? ` (aussi : ${ailleurs.filter((c) => c !== choix).map((c) => affiche(ix, c)).join(", ")})` : ""}` }
    // 4 bis. l’espèce n’est pas citée, mais ses variétés le sont, toutes rattachées à la même espèce
    {
        const cibles = new Set<string>()
        for (const ga of [g, ...groupe.filter((x) => x !== g)]) for (const [k, t] of ix.syn) if (k.startsWith(`${ga} ${e} `)) cibles.add(cleTaxo(t.replace(/\?\s*$/, "")).split(" ").slice(0, 2).join(" "))
        if (cibles.size === 1) { const t = [...cibles][0]; const v = parSyn(ix.orig.get(t) ?? affiche(ix, t), `${maj1(genre)} ${espece}`, true); return { ...v, libelle: "Synonyme (d’après ses variétés)", note: `${v.note} · Lodé ne cite que des variétés de ${maj1(genre)} ${espece}` } }
    }
    // 4 ter. même épithète à une terminaison ou une lettre près, dans le genre ou un genre équivalent (winkleri / winklerae, jajoiana / jajoana)
    {
        const radical = (x: string) => x.replace(/(ii|ae|i|a|us|um|is|e|os)$/, "")
        let best = "", d = 99
        for (const ga of [g, ...groupe.filter((x) => x !== g)]) for (const sp of ix.parGenre.get(ga) || []) {
            if (sp.includes(" ") || sp[0] !== e[0]) continue
            const x = radical(sp) === radical(e) ? 0.5 : lev(e, sp)
            if (x < d || (x === d && ga === g)) { d = x; best = `${ga} ${sp}` }
        }
        if (best && d <= 1 && best !== cle) {
            const autre = best.split(" ")[0] !== g
            if (autre) return { ...base, statut: "GENRE", libelle: "Autre genre chez Lodé", proposition: recompose(avecInfra(best), maj1(genre)), note: `${maj1(genre)} ${espece} ≈ ${affiche(ix, best)}` }
            return { ...base, statut: "PROCHE", libelle: d < 1 ? "Terminaison latine différente" : "Orthographe proche", proposition: recompose(avecInfra(best), autre ? maj1(genre) : undefined), note: `vouliez-vous dire ${affiche(ix, best)} ?` }
        }
    }
    // 4 quater. synonyme à une lettre près (Echinopsis eyresii ≈ eyriesii), ou épithète citée comme variété (Eriosyce taltalensis var. pygmaea)
    {
        const radical = (x: string) => x.replace(/(ii|ae|i|a|us|um|is|e|os)$/, "")
        const genresOk = [g, ...groupe.filter((x) => x !== g)]
        let proche: [string, string] | null = null, commeVar: [string, string][] = []
        for (const [k, t] of ix.syn) {
            const [kg, ke, kr, ki] = k.split(" ")
            if (!genresOk.includes(kg)) continue
            if (!kr && ke && ke[0] === e[0] && (radical(ke) === radical(e) || lev(ke, e) <= 1)) { if (!proche || kg === g) proche = [k, t] }
            if (kr && ki === e && RANGS[kr]) commeVar.push([k, t])
        }
        if (proche && proche[0].split(" ")[0] !== g) { const v = parSyn(proche[1], affiche(ix, proche[0]), true); return { ...v, libelle: "Synonyme (graphie voisine)", note: `${maj1(genre)} ${espece} ≈ ${v.note}` } }
        if (proche) { const v = parSyn(proche[1], affiche(ix, proche[0]), true); return { ...v, statut: "PROCHE", libelle: "Orthographe proche d’un synonyme", note: `${maj1(genre)} ${espece} ≈ ${v.note}`, corrige: [ix.orig.get(proche[0]) ?? affiche(ix, proche[0]), ...infra.map(([r, x]) => `${r} ${x}`)].join(" ") } as any }
        const cibles = [...new Set(commeVar.map(([, t]) => t))]
        if (cibles.length === 1) { const v = parSyn(cibles[0], commeVar[0][0], true); return { ...v, libelle: "Cité comme variété", note: `Lodé cite ${commeVar[0][0]} : ${v.note}` } }
    }
    // 5 bis. nom cité par Lodé sans nom de rattachement
    if (ix.nr.has(cle) || (complet && ix.nr.has(complet))) return { ...base, statut: "NONRETENU", libelle: "Nom non retenu", proposition: "", note: `Lodé cite ${maj1(genre)} ${espece}${complet && ix.nr.has(complet) ? ` ${r0} ${ep0}` : ""} sans le rattacher à une espèce acceptée` }
    // 6. faute de frappe probable dans le genre
    if (genreConnu) {
        const max = Math.max(1, Math.floor(e.length / 5))
        let best = "", d = 99
        for (const sp of ix.parGenre.get(g)!) { if (sp.includes(" ") || sp[0] !== e[0]) continue; const x = lev(e, sp); if (x < d) { d = x; best = sp } }
        if (best && d <= max) return { ...base, statut: "PROCHE", libelle: "Orthographe proche", proposition: recompose(avecInfra(`${g} ${best}`)), note: `vouliez-vous dire ${affiche(ix, `${g} ${best}`)} ?` }
        return { ...base, statut: "INCONNUE", libelle: "Espèce absente de l’index", proposition: "", note: `${maj1(genre)} existe, mais pas ${espece}${ailleurs.length ? ` (présent en : ${ailleurs.slice(0, 3).map((c) => affiche(ix, c)).join(", ")})` : ""}` }
    }
    let gBest = "", gd = 99
    for (const k of ix.genres.keys()) { const x = lev(g, k); if (x < gd) { gd = x; gBest = k } }
    if (gBest && gd <= Math.max(2, Math.floor(g.length / 3)) && ix.taxa.has(`${gBest} ${e}`)) return { ...base, statut: "PROCHE", libelle: "Orthographe du genre", proposition: recompose(`${gBest} ${e}`), note: `vouliez-vous dire ${affiche(ix, `${gBest} ${e}`)} ?` }
    return { ...base, statut: "INCONNU", libelle: "Genre absent de l’index", proposition: "", note: ailleurs.length ? `${espece} présent en : ${ailleurs.slice(0, 3).map((c) => affiche(ix, c)).join(", ")}` : gBest && gd <= 2 ? `genre proche : ${ix.genres.get(gBest)}` : "" }
}
