// Encyclopedie.tsx — Cultiver › D'où viennent nos plantes › Encyclopédie (réservée aux adhérents connectés).
// Chaque genre de la carte a sa page (données des fiches des genres) ; les espèces ont une fiche détaillée
// quand elle a été rédigée (table « fiches_especes »). La photo et les observations viennent d'iNaturalist,
// chargées à part : si iNaturalist ne répond pas, la fiche s'affiche quand même.
import * as React from "react"
import { sb } from "./AcsBase.tsx"
import { FRONTIERES } from "./Frontieres.tsx"
import type { DonneesCarte } from "./CarteMonde.tsx"
// les outils de carte sont passés par CarteMonde (pas d'import croisé entre les deux fichiers)
type Outils = { COTE_MONDE: string; pt: (lon: number, lat: number) => [number, number]; MELANGES: string[] }

export type FicheEspece = {
    id?: string; genre: string; nom: string; auteur: string; ex_genre: string; couleur: string; badges: string[]; resume: string
    botanique: [string, string][]; formes: string; repartition: { texte?: string; altitude?: string; milieu?: string; points?: [number, number][] }
    culture: { expo?: string; eau?: string; hiver?: string; sol?: string; engrais?: string; multi?: string; froid?: string; plus?: string[] }
    synonymes: string; classement: string; sources: { t: string; u?: string }[]; photo?: { url: string; credit?: string; lien?: string } | null; photos_exclues?: string[]
    courte: boolean; publie: boolean; modifie_le?: string; modifie_par?: string
}

const serif = "'Fraunces', Georgia, serif", sans = "'Poppins', system-ui, sans-serif"
// couleurs : mode clair et mode sombre du site (classe « acs-clair » sur <html>, posée par le sélecteur de thème)
let fondFiche = "#f6f0e6", trait = "rgba(29,22,18,0.16)", trait2 = "rgba(29,22,18,0.22)", voile = "rgba(29,22,18,0.06)", bandeau = "rgba(29,22,18,0.045)", vertFond = "rgba(74,122,54,0.10)", carteFond = "rgba(74,122,54,0.08)", champFond = "#fffaf2"
function appliquerTheme(clair: boolean) {
    if (clair) { fondFiche = "#f6f0e6"; trait = "rgba(29,22,18,0.16)"; trait2 = "rgba(29,22,18,0.22)"; voile = "rgba(29,22,18,0.06)"; bandeau = "rgba(29,22,18,0.045)"; vertFond = "rgba(74,122,54,0.10)"; carteFond = "rgba(74,122,54,0.08)"; champFond = "#fffaf2" }
    else { fondFiche = "#1f1915"; trait = "rgba(246,240,230,0.14)"; trait2 = "rgba(246,240,230,0.24)"; voile = "rgba(246,240,230,0.06)"; bandeau = "rgba(246,240,230,0.035)"; vertFond = "rgba(155,189,138,0.12)"; carteFond = "rgba(155,189,138,0.07)"; champFond = "#16120f" }
}
function useClair(): boolean {
    const lire = () => typeof document !== "undefined" && document.documentElement.classList.contains("acs-clair")
    const [c, setC] = React.useState(lire)
    React.useEffect(() => {
        const o = new MutationObserver(() => setC(lire())); o.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] }); setC(lire())
        return () => o.disconnect()
    }, [])
    return c
}
const sansAccent = (t: string) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
const rangQ = (nom: string, q: string) => { const n = sansAccent(nom); return n.startsWith(q) ? 0 : n.split(/[\s-]+/).some((m) => m.startsWith(q)) ? 1 : 2 }
const triQ = (q: string) => (a: string, b: string) => rangQ(a, q) - rangQ(b, q) || sansAccent(a).localeCompare(sansAccent(b), "fr")
export const epithete = (s: string) => String(s || "").replace(/\s*\(.*\)\s*$/, "").trim()
const BZH = "Les sources annoncent parfois des froids de −10 °C ou plus, valables pour une plante bien sèche et un froid bref et sec. Sous notre climat humide, mieux vaut hiverner à l’abri, au sec et hors gel. À confirmer par les membres qui la cultivent."
const DIFF = ["", "Facile", "Moyenne", "Délicate"]

// ---------- iNaturalist (facultatif, jamais bloquant) ----------
type Inat = { id: number; photo?: string; credit?: string; pts: [number, number][]; obs: number; sous?: string } | "absent" | "erreur" | undefined
const cacheInat = new Map<string, Inat>()
// photo iNaturalist : on privilégie une photo sous licence libre (CC0, CC BY…) plutôt que « tous droits réservés »
const LICENCES_LIBRES = "cc0,cc-by,cc-by-sa,cc-by-nc,cc-by-nc-sa,cc-by-nd,cc-by-nc-nd"
// photo prise dans la nature : observation de qualité « recherche », marquée non cultivée, sous licence libre, la plus appréciée d'abord
// identifiant d'une photo iNaturalist d'après son adresse (…/photos/123456/medium.jpg → « 123456 »)
export const idPhoto = (u?: string) => (String(u || "").match(/\/photos\/(\d+)\//) || [])[1] || ""
async function photoSauvage(id: number, signal?: AbortSignal, exclus: string[] = []): Promise<any> {
    try {
        const d = await (await fetch(`https://api.inaturalist.org/v1/observations?taxon_id=${id}&quality_grade=research&captive=false&photo_license=${LICENCES_LIBRES}&order_by=votes&per_page=${exclus.length ? 20 : 5}`, { signal })).json()
        const p = (d.results || []).flatMap((x: any) => (exclus.length ? x.photos || [] : [x.photos?.[0]])).find((x: any) => x?.url && x.license_code && !exclus.includes(idPhoto(x.url)))
        if (p) return { medium_url: p.url.replace("/square.", "/medium."), attribution: p.attribution, license_code: p.license_code }
    } catch (e) {}
    return null
}
async function photoLibre(tx: any, signal?: AbortSignal, exclus: string[] = []): Promise<any> {
    const sauvage = await photoSauvage(tx.id, signal, exclus)
    // pas de repli sur la photo « par défaut » du taxon : elle peut montrer une plante en pot. Mieux vaut aucune photo.
    return sauvage
}

// photos iNaturalist déjà choisies (licences libres) : liste tenue à jour dans le dépôt, évite les appels à l'API
type PhotoStock = { u: string; c: string; l: string; t: number }
let stockPromesse: Promise<Record<string, PhotoStock>> | null = null
const chargerStock = () => stockPromesse ||= fetch("https://raw.githubusercontent.com/Flokfloyd/acs-site-images/espace-membre/supabase/encyclo/photos-inat.json").then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
if (typeof window !== "undefined") chargerStock()
// textes des genres (une phrase pour l'accueil, quelques lignes pour la page du genre), rédigés par l'ACS d'après Lodé
type TexteGenre = { court?: string; long?: string; alt?: string; src?: string }
let textesPromesse: Promise<Record<string, TexteGenre>> | null = null
const chargerTextes = () => textesPromesse ||= fetch("https://raw.githubusercontent.com/Flokfloyd/acs-site-images/espace-membre/supabase/encyclo/genres-textes.json").then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
function useTextesGenres() {
    const [t, setT] = React.useState<Record<string, TexteGenre>>({})
    React.useEffect(() => { chargerTextes().then(setT) }, [])
    return t
}

// « (c) Jean Dupont, some rights reserved (CC BY-NC) » → « © Jean Dupont · CC BY-NC · iNaturalist »
function creditCourt(a: string) {
    const lic = (a.match(/\(([^()]*CC[^()]*)\)\s*$/) || [])[1] || (/CC0|public domain|no rights/i.test(a) ? "CC0" : "")
    const nom = (a.match(/uploaded by ([^,(]+)/i) || [])[1]?.trim() || a.replace(/^\(c\)\s*/i, "").replace(/,.*$/, "").replace(/\s*\(.*$/, "").trim()
    return ["© " + nom, lic].filter(Boolean).join(" · ")
}

// bandeau de la page d'entrée (ordinateur) : 5 espèces au hasard parmi les fiches publiées, avec photo sous licence libre
type Vignette = { genre: string; nom: string; photo: string; credit: string }
let cacheBandeau: Vignette[] | null = null
function useBandeau(actif: boolean) {
    const [v, setV] = React.useState<Vignette[] | null>(null)
    React.useEffect(() => {
        if (!actif) return
        const c = sb(); if (!c) return
        let fini = false
        ;(async () => {
            const { data } = await c.from("fiches_especes").select("genre,nom,photo,photos_exclues").eq("publie", true).limit(2000)
            const l = ((data || []) as any[]).filter((x) => !/subsp\.|var\./.test(x.nom))
            for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]] }
            const r: Vignette[] = []
            const stock = await chargerStock()
            // un seul par genre, pour varier ; ordre tiré au sort à chaque visite
            // même photo que la fiche : celle choisie dans la fiche, sinon celle du stock si elle n'a pas été écartée
            const ex = (x: any): string[] => x.photos_exclues || []
            for (const x of l) {
                if (r.length >= 5 || r.some((v) => v.genre === x.genre)) continue
                const pf = x.photo?.url && !ex(x).includes(idPhoto(x.photo.url) || x.photo.url) ? x.photo : null
                const ph = stock[`${x.genre} ${x.nom}`]
                if (pf) r.push({ genre: x.genre, nom: x.nom, photo: pf.url, credit: pf.credit || "" })
                else if (ph && !ex(x).includes(idPhoto(ph.u))) r.push({ genre: x.genre, nom: x.nom, photo: ph.u, credit: ph.c })
            }
            for (const x of l.slice(0, 20)) {
                if (r.some((v) => v.genre === x.genre)) continue
                if (r.length >= 5 || fini) break
                try {
                    const nom = `${x.genre} ${x.nom}`
                    const q = await (await fetch(`https://api.inaturalist.org/v1/taxa?q=${encodeURIComponent(nom)}&per_page=5`)).json()
                    const tx = (q.results || []).find((t: any) => sansAccent(t.name) === sansAccent(nom))
                    if (!tx) continue
                    const ph = await photoLibre(tx, undefined, ex(x))
                    if (!ph?.license_code || !ph?.medium_url) continue
                    r.push({ genre: x.genre, nom: x.nom, photo: ph.medium_url, credit: ph.attribution || "" })
                } catch (e) {}
            }
            for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]] }
            if (!fini && r.length >= 3) setV(r)
        })()
        return () => { fini = true }
    }, [actif])
    return v
}

// chaque fiche affichée s'abonne : une photo arrivée après un changement de fiche ou de page s'affiche quand même
const ecoutesInat = new Set<() => void>()
// synonymes d'une fiche (« Lobivia jajoiana, Echinopsis marsoneri subsp. … ») → noms binomiaux à essayer sur iNaturalist
export function nomsSynonymes(syn: string | undefined, genre: string) {
    const r: string[] = []
    for (const m of String(syn || "").replace(/\([^)]*\)/g, " ").split(/[,;\n]/)) {
        const w = m.trim().split(/\s+/)
        if (w.length < 2) continue
        let g = w[0]; const e = w[1]
        if (/^[A-Z][a-z]?\.$/.test(g)) g = genre.startsWith(g[0]) ? genre : ""
        if (!/^[A-Z][a-z-]+$/.test(g) || !/^[a-z][a-z-]+$/.test(e)) continue
        const n = `${g} ${e}`; if (!r.includes(n)) r.push(n)
    }
    return r.slice(0, 5)
}
function useInatEspece(nom: string | null, exclus: string[] = [], synonymes: string[] = []) {
    const cle = nom ? [nom, ...exclus].join("|") : null
    const [, maj] = React.useState(0)
    React.useEffect(() => { const f = () => maj((x) => x + 1); ecoutesInat.add(f); return () => { ecoutesInat.delete(f) } }, [])
    React.useEffect(() => {
        if (!nom || !cle) return
        if (cacheInat.get(cle) === "erreur") cacheInat.delete(cle) // nouvel essai après un échec réseau
        if (cacheInat.has(cle)) return
        cacheInat.set(cle, undefined)
        const rafraichir = () => ecoutesInat.forEach((f) => f())
        // délai séparé pour chaque appel : sur mobile, les observations (lourdes) ne doivent pas faire perdre la photo
        const appel = async (url: string, ms: number) => {
            const ctl = typeof AbortController !== "undefined" ? new AbortController() : null
            const t = setTimeout(() => ctl?.abort(), ms)
            try { return await (await fetch(url, { signal: ctl?.signal })).json() } finally { clearTimeout(t) }
        }
        ;(async () => {
            let id: number | null = null, nb = 0
            try {
                // 1. photo : d'abord le stock du dépôt (pas d'appel à l'API), sinon iNaturalist
                const st0 = (await chargerStock())[nom]
                const st = st0 && !exclus.includes(idPhoto(st0.u)) ? st0 : null
                if (st) { id = st.t; cacheInat.set(cle, { id, photo: st.u.replace("/medium.", "/large."), credit: st.c, pts: [], obs: 0 }); rafraichir() }
                if (!st) {
                    // taxon sous ce nom (iNaturalist reconnaît aussi ses propres synonymes), sinon sous les synonymes de la fiche
                    const chercher = async (n: string) => {
                        const r = await appel(`https://api.inaturalist.org/v1/taxa?q=${encodeURIComponent(n)}&per_page=10&locale=fr`, 15000)
                        const meme = (x: any) => sansAccent(x.name) === sansAccent(n) || sansAccent(x.matched_term || "") === sansAccent(n)
                        return (r.results || []).find((x: any) => meme(x) && x.iconic_taxon_name === "Plantae" && x.rank !== "genus") || null
                    }
                    let tx = await chercher(nom), sous: string | undefined
                    let ph = tx ? await photoLibre(tx, undefined, exclus) : null
                    for (const n of synonymes) {
                        if (tx && ph) break
                        const t2 = await chercher(n); if (!t2) continue
                        const p2 = await photoLibre(t2, undefined, exclus)
                        if (!tx) { tx = t2; sous = n }
                        if (p2) { ph = p2; sous = n; if (!tx || tx.id !== t2.id) tx = t2 }
                    }
                    if (!tx) { cacheInat.set(cle, "absent"); rafraichir(); return }
                    if (!sous && sansAccent(tx.name) !== sansAccent(nom)) sous = tx.name
                    id = tx.id; nb = tx.observations_count || 0
                    cacheInat.set(cle, { id, photo: ph?.medium_url?.replace("/medium.", "/large."), credit: ph?.attribution, pts: [], obs: nb, sous }); rafraichir()
                }
            } catch (e) { if (!cacheInat.get(cle)) { cacheInat.set(cle, "erreur"); rafraichir() }; return }
            // 2. observations pour la carte, sans bloquer la photo
            try {
                const o = await appel(`https://api.inaturalist.org/v1/observations?taxon_id=${id}&quality_grade=research&captive=false&geo=true&per_page=200&order_by=votes`, 20000)
                const pts: [number, number][] = (o.results || []).map((x: any) => x.geojson?.coordinates).filter(Boolean)
                const cur = cacheInat.get(cle)
                if (cur && typeof cur === "object") { cacheInat.set(cle, { ...cur, pts, obs: cur.obs || o.total_results || 0 }); rafraichir() }
            } catch (e) {}
        })()
    }, [cle])
    return cle ? cacheInat.get(cle) : undefined
}

// ---------- fiches espèces d'un genre (base) ----------
const cacheFiches = new Map<string, FicheEspece[]>()
const ecoutesFiches = new Set<(genre: string) => void>()
// après un enregistrement depuis la page : remplace la fiche dans le cache et rafraîchit l'affichage
function oterFiche(genre: string, nom: string) {
    cacheFiches.set(genre, (cacheFiches.get(genre) || []).filter((x) => sansAccent(x.nom) !== sansAccent(nom))); ecoutesFiches.forEach((e) => e(genre))
}
function majFiche(f: FicheEspece) {
    const l = (cacheFiches.get(f.genre) || []).filter((x) => sansAccent(x.nom) !== sansAccent(f.nom))
    cacheFiches.set(f.genre, [...l, f]); ecoutesFiches.forEach((e) => e(f.genre))
}
// rédacteur = administrateur ou adhérent marqué « rédacteur » (fonction est_redacteur, section 67) ; sans la fonction : non
let cacheRedacteur: Promise<boolean> | null = null
function useRedacteur(email: string) {
    const [ok, setOk] = React.useState(false)
    React.useEffect(() => {
        const c = sb(); if (!c || !email) return
        cacheRedacteur ??= Promise.resolve(c.rpc("est_redacteur")).then(({ data, error }: any) => !error && data === true, () => false)
        cacheRedacteur.then(setOk)
    }, [email])
    return ok
}
function useFiches(genre: string | null) {
    const [l, setL] = React.useState<FicheEspece[] | null>(genre ? cacheFiches.get(genre) ?? null : null)
    React.useEffect(() => { const e = (g: string) => { if (g === genre) setL(cacheFiches.get(g) || []) }; ecoutesFiches.add(e); return () => { ecoutesFiches.delete(e) } }, [genre])
    React.useEffect(() => {
        if (!genre) return
        if (cacheFiches.has(genre)) { setL(cacheFiches.get(genre)!); return }
        setL(null)
        const c = sb(); if (!c) { setL([]); return }
        c.from("fiches_especes").select("*").eq("genre", genre).then(({ data }: any) => { const r = (data || []) as FicheEspece[]; cacheFiches.set(genre, r); setL(r) }, () => setL([]))
    }, [genre])
    return l
}

// ---------- ma collection : espèces que possède la personne connectée ----------
let maCollection: Promise<Set<string>> | null = null
function chargerMaCollection(email: string) {
    if (!maCollection) maCollection = Promise.resolve(sb()?.from("plantes").select("espece,statut,nb_leves,nb_vivants").eq("email", email.toLowerCase())).then((r: any) => {
        const s = new Set<string>()
        for (const p of r?.data || []) {
            if (p.statut === "semis" && (p.nb_vivants ?? p.nb_leves ?? 0) <= 0) continue // semis sans plant vivant : pas de coche
            const mots = sansAccent(epithete(p.espece)).replace(/[«»"']/g, "").split(/\s+/).filter(Boolean)
            if (mots.length >= 2) { s.add(mots.slice(0, 2).join(" ")); s.add(mots.join(" ")) }
        }
        return s
    }).catch(() => new Set<string>())
    return maCollection
}
const possede = (s: Set<string>, genre: string, nom: string) => { const k = sansAccent(`${genre} ${epithete(nom)}`); return s.has(k) || s.has(k.split(" ").slice(0, 2).join(" ")) }

// ---------- petite carte : points de la fiche + observations iNaturalist ----------
// noms de pays affichés sur les cartes de répartition (position approximative de l'étiquette : longitude, latitude)
const PAYS: [string, number, number][] = [ // du plus grand au plus petit : les grands pays ont la priorité d’affichage
    ["États-Unis", -100, 39], ["Mexique", -102, 23.5], ["Brésil", -51, -10], ["Argentine", -65, -35], ["Bolivie", -64.5, -16.8], ["Pérou", -75, -9.5], ["Chili", -70.5, -30], ["Colombie", -73.5, 4], ["Venezuela", -66.5, 7.5], ["Australie", 134, -25.5], ["Chine", 103, 34], ["Inde", 78.9, 22], ["Afrique du Sud", 24.5, -30.5], ["Namibie", 17.5, -22], ["Madagascar", 46.7, -19.4], ["Angola", 17.5, -12.3], ["Botswana", 24.2, -22.3], ["Rép. dém. du Congo", 23.6, -2.9], ["Éthiopie", 39.5, 8.6], ["Arabie saoudite", 44.5, 23.9], ["Algérie", 2.5, 28], ["Égypte", 30, 26.5], ["Maroc", -6.5, 31.8], ["Mozambique", 35.5, -17.3], ["Zambie", 27.8, -13.5], ["Tanzanie", 34.9, -6.3], ["Kenya", 37.9, 0.3], ["Somalie", 46, 6], ["Zimbabwe", 29.8, -19], ["Paraguay", -58.3, -23.3], ["Équateur", -78.3, -1.5], ["Oman", 57, 21], ["Yémen", 47.5, 15.6], ["Turquie", 35, 39], ["Espagne", -3.7, 40.2], ["Guatemala", -90.3, 15.6], ["Honduras", -86.6, 14.8], ["Nicaragua", -85, 12.8], ["Costa Rica", -84.1, 9.9], ["Panamá", -80.1, 8.5], ["Cuba", -78.5, 21.7], ["Haïti", -72.5, 19], ["Rép. dominicaine", -70.4, 18.9], ["Jamaïque", -77.3, 18.1], ["Porto Rico", -66.5, 18.2], ["Uruguay", -56, -32.8], ["Guyane", -53, 4], ["Canaries", -15.5, 28.3], ["Ouganda", 32.4, 1.4], ["Malawi", 34, -13.3], ["Lesotho", 28.2, -29.6], ["Eswatini", 31.5, -26.5], ["Socotra", 53.8, 12.5], ["Sri Lanka", 80.7, 7.8], ["Italie", 12.5, 42.8], ["Grèce", 22, 39.3],
]
// cadrage robuste : les points des sources priment ; les observations éloignées (plantes cultivées, erreurs) ne décentrent plus la carte
function cadrage(pts: [number, number][], obs: [number, number][], pt: Outils["pt"]) {
    const P = pts.map(([lo, la]) => pt(lo, la)), O = obs.map(([lo, la]) => pt(lo, la))
    const q = (l: number[], f: number) => { const t = [...l].sort((a, b) => a - b); return t[Math.min(t.length - 1, Math.max(0, Math.round((t.length - 1) * f)))] }
    let base = P
    if (!P.length && O.length) {
        // sans points de source : on garde le cœur des observations (10 % à 90 %) puis celles qui en restent proches
        const xs = O.map((p) => p[0]), ys = O.map((p) => p[1])
        const [ax, bx, ay, by] = [q(xs, 0.1), q(xs, 0.9), q(ys, 0.1), q(ys, 0.9)]
        const mx = Math.max(40, (bx - ax) * 0.6), my = Math.max(30, (by - ay) * 0.6)
        base = O.filter(([x, y]) => x >= ax - mx && x <= bx + mx && y >= ay - my && y <= by + my)
    } else if (P.length && O.length) {
        let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
        for (const [x, y] of P) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) }
        const mx = Math.max(40, (x1 - x0) * 0.5), my = Math.max(30, (y1 - y0) * 0.5)
        base = [...P, ...O.filter(([x, y]) => x >= x0 - mx && x <= x1 + mx && y >= y0 - my && y <= y1 + my)]
    }
    return base
}

function CarteEspece({ pts, obs, encre, vert, o }: { pts: [number, number][]; obs: [number, number][]; encre: string; vert: string; o: Outils }) {
    const { COTE_MONDE, pt } = o
    const tous = cadrage(pts, obs, pt)
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
    for (const [x, y] of tous) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) }
    if (!tous.length) { x0 = 0; y0 = 0; x1 = 1000; y1 = 520 }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2
    let lw = Math.max(150, (x1 - x0) * 1.8), lh = Math.max(112, (y1 - y0) * 1.8)
    if (lw / lh > 4 / 3) lh = lw * 0.75; else lw = lh * 4 / 3
    const u = lw / 400
    const vx0 = cx - lw / 2, vy0 = cy - lh / 2
    // noms de pays sans chevauchement : on place d'abord les plus grands pays, puis on saute tout nom qui toucherait un nom déjà placé
    const fs = 11 * u, places: [number, number, number, number][] = []
    const noms = PAYS.map(([n, lo, la]) => [n, ...pt(lo, la)] as [string, number, number]).filter(([n, x, y]) => {
        const l = n.length * fs * 0.68 + 6 * u, h = fs * 1.3
        const b: [number, number, number, number] = [x - l / 2, y - h, x + l / 2, y + h * 0.3]
        if (b[0] < vx0 + 4 * u || b[2] > vx0 + lw - 4 * u || b[1] < vy0 + 4 * u || b[3] > vy0 + lh - 4 * u) return false
        if (places.some((q) => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1])) return false
        places.push(b); return true
    })
    return (
        <svg viewBox={`${vx0} ${vy0} ${lw} ${lh}`} role="img" aria-label="Carte de répartition" style={{ display: "block", width: "100%", height: "auto", aspectRatio: "4 / 3", background: carteFond }}>
            <path d={FRONTIERES} fill="none" stroke={encre} strokeOpacity={0.32} strokeWidth={0.8 * u} strokeDasharray={`${2.2 * u} ${2.2 * u}`} strokeLinejoin="round" />
            <path d={COTE_MONDE} fill="none" stroke={encre} strokeOpacity={0.45} strokeWidth={1.1 * u} strokeLinejoin="round" />
            {noms.map(([n, x, y]) => <text key={n} x={x} y={y} textAnchor="middle" fontFamily={sans} fontSize={11 * u} letterSpacing={0.6 * u} fill={encre} fillOpacity={0.5} style={{ textTransform: "uppercase" }}>{n}</text>)}
            {obs.map(([lo, la], i) => { const [x, y] = pt(lo, la); return <circle key={"o" + i} cx={x} cy={y} r={3 * u} fill={vert} fillOpacity={0.35} /> })}
            {pts.map(([lo, la], i) => { const [x, y] = pt(lo, la); return <circle key={"p" + i} cx={x} cy={y} r={6 * u} fill={vert} stroke={fondFiche} strokeWidth={2 * u} /> })}
        </svg>
    )
}

// nombre de fiches détaillées publiées par genre (page d'entrée)
let cacheNb: Record<string, number> | null = null
const nomsFiches: Record<string, string[]> = {} // noms des espèces ayant une fiche, par genre (pour compter les espèces comme dans la page du genre)
function useNbFiches() {
    const [nb, setNb] = React.useState<Record<string, number> | null>(cacheNb)
    React.useEffect(() => {
        if (cacheNb) return
        const c = sb(); if (!c) return
        ;(async () => {
            const t: Record<string, number> = {}
            for (let i = 0; ; i += 1000) {
                const { data, error } = await c.from("fiches_especes").select("genre,nom").eq("publie", true).range(i, i + 999)
                if (error || !data) break
                for (const r of data as any[]) { t[r.genre] = (t[r.genre] || 0) + 1; (nomsFiches[r.genre] ||= []).push(r.nom) }
                if (data.length < 1000) break
            }
            cacheNb = t; setNb(t)
        })()
    }, [])
    return nb
}

export default function Encyclopedie({ donnees, outils, genreInitial, especeInitiale, email, auteur, onFermer, encre = "#1d1612", vert = "#4a7a36", etroit = false, large = true }: {
    donnees: DonneesCarte; outils: Outils; genreInitial?: string | null; especeInitiale?: string | null; email: string; auteur?: string | null; onFermer: () => void; encre?: string; vert?: string; etroit?: boolean; large?: boolean
}) {
    const clair = useClair(); appliquerTheme(clair)
    if (!clair) { encre = "#f6f0e6"; vert = "#9bbd8a" }
    const { GENRES, LODE, AUTRES, CULTURE, BOTA, FICHE_COMME, famille } = donnees
    const MELANGES_SUBSTRAT = outils.MELANGES
    const defaut = GENRES.find((x) => x.n === genreInitial)?.n || null
    const [genre, setGenre] = React.useState<string | null>(defaut)
    const [cat, setCat] = React.useState<string>("Tous")
    const nbFiches = useNbFiches()
    const textes = useTextesGenres()
    const [esp, setEsp] = React.useState<string | null>(especeInitiale || null)
    const [q, setQ] = React.useState("")
    const [suggOuv, setSuggOuv] = React.useState(false)
    const [qEsp, setQEsp] = React.useState("")
    const [mes, setMes] = React.useState<Set<string>>(new Set())
    const haut = React.useRef<HTMLDivElement>(null), ficheRef = React.useRef<HTMLDivElement>(null)
    React.useEffect(() => { if (email) chargerMaCollection(email).then(setMes) }, [email])
    React.useEffect(() => { try { history.replaceState(null, "", !genre ? "#encyclopedie" : `#encyclopedie-${genre}${esp ? "-" + epithete(esp).replace(/\s+/g, "_") : ""}`) } catch (e) {} }, [genre, esp])
    const fiches = useFiches(genre)
    const redacteur = useRedacteur(email)
    const [edition, setEdition] = React.useState(false)
    React.useEffect(() => setEdition(false), [genre, esp])
    const g = GENRES.find((x) => x.n === genre)!
    const ref = !genre ? "" : CULTURE[genre] || BOTA[genre] ? genre : FICHE_COMME[genre] || genre
    const cul = CULTURE[ref], bot = BOTA[ref]
    const listeGenre = !genre ? [] : LODE[genre]?.[3] ? LODE[genre][3].split("|") : AUTRES[genre] ? AUTRES[genre][1].split("|") : []
    const especes = React.useMemo(() => {
        const vus = new Map<string, { nom: string; ex: string; f?: FicheEspece }>()
        for (const s of listeGenre) { const n = epithete(s); const ex = (s.match(/\((.*)\)\s*$/) || [])[1] || ""; vus.set(sansAccent(n), { nom: n, ex }) }
        for (const f of fiches || []) { const k = sansAccent(f.nom); vus.set(k, { nom: f.nom, ex: f.ex_genre || vus.get(k)?.ex || "", f }) }
        const l = [...vus.values()]
        return l.sort((a, b) => (b.f ? 1 : 0) - (a.f ? 1 : 0) || a.nom.localeCompare(b.nom, "fr"))
    }, [genre, fiches])
    const especesTriees = React.useMemo(() => (qEsp.trim() ? [...especes].sort((a, b) => triQ(sansAccent(qEsp.trim()))(a.nom, b.nom)) : especes), [especes, qEsp])
    const choisie = esp ? especes.find((x) => sansAccent(x.nom) === sansAccent(epithete(esp))) : null
    const nomComplet = choisie ? `${genre} ${choisie.nom}` : null
    // espèce sans fiche : une fiche existe peut-être sous un autre nom dont celui-ci est synonyme (ou l'inverse)
    const [autreNom, setAutreNom] = React.useState<{ pour: string; genre: string; nom: string } | null>(null)
    React.useEffect(() => {
        if (!nomComplet || choisie?.f) return
        const c = sb(); if (!c) return
        let fini = false
        const ep = nomComplet.split(" ")[1] || ""
        c.from("fiches_especes").select("genre,nom,synonymes").eq("publie", true).ilike("synonymes", `%${ep}%`).limit(20).then(({ data }: any) => {
            if (fini) return
            const hit = (data || []).find((x: any) => nomsSynonymes(x.synonymes, x.genre).some((n) => sansAccent(n) === sansAccent(nomComplet)) && `${x.genre} ${x.nom}` !== nomComplet)
            setAutreNom(hit ? { pour: nomComplet, genre: hit.genre, nom: hit.nom } : null)
        })
        return () => { fini = true }
    }, [nomComplet, choisie?.f])
    const renvoi = autreNom && autreNom.pour === nomComplet ? autreNom : null
    const exclus = choisie?.f?.photos_exclues || []
    const inat = useInatEspece(nomComplet, exclus, nomsSynonymes(choisie?.f?.synonymes, genre))
    // « Ajouter à ma collection » : crée la plante dans la collection de l'adhérent (à compléter ensuite dans « Ma collection »)
    const [ajout, setAjout] = React.useState<{ nom: string; etat: "envoi" | "ok" | "erreur" } | null>(null)
    const ajouter = async () => {
        const c = sb(); if (!c || !nomComplet || !email) return
        setAjout({ nom: nomComplet, etat: "envoi" })
        const { error } = await c.from("plantes").insert({ email: email.toLowerCase(), espece: nomComplet, genre, statut: "collection", auteur: auteur || null })
        if (error) return setAjout({ nom: nomComplet, etat: "erreur" })
        maCollection = null
        const k = sansAccent(nomComplet); setMes((m) => new Set([...m, k, k.split(" ").slice(0, 2).join(" ")]))
        setAjout({ nom: nomComplet, etat: "ok" })
    }

    const qq = sansAccent(q.trim())
    const sugg = qq ? GENRES.filter((x) => sansAccent(x.n).includes(qq)).sort((a, b) => triQ(qq)(a.n, b.n)).slice(0, 8) : []
    const allerGenre = (n: string | null) => { setGenre(n); setEsp(null); setQ(""); setSuggOuv(false); setQEsp(""); haut.current?.scrollIntoView?.({ behavior: "smooth", block: "start" }) }
    const ouvrirEsp = (n: string) => { setEsp(n); if (etroit) setTimeout(() => ficheRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" }), 30) }

    const etiq = (t: string) => <div style={{ fontSize: 11.5, fontWeight: 600, letterSpacing: 1.4, textTransform: "uppercase", color: vert }}>{t}</div>
    const rub = (lignes: [string, React.ReactNode, boolean?][]) => (
        <div>{lignes.filter(([, v]) => v).map(([k, v, propre]) => (
            <div key={k} style={{ display: "grid", gridTemplateColumns: etroit ? "6.8em minmax(0,1fr)" : "8em minmax(0,1fr)", gap: 12, padding: "8px 0", borderTop: `1px solid ${trait}` }}>
                <span style={{ fontSize: 11.5, fontWeight: 600, letterSpacing: 0.4, color: vert, paddingTop: 2 }}>{k}</span>
                <span style={{ fontSize: 14.5, lineHeight: 1.5 }}>{v}{propre && <span style={{ display: "inline-block", maxWidth: "100%", boxSizing: "border-box", marginLeft: 6, fontSize: 10.5, lineHeight: 1.6, verticalAlign: "1px", color: vert, border: `1px solid ${vert}`, padding: "0 4px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>propre à l’espèce</span>}</span>
            </div>))}</div>)
    const bloc = (titre: string, contenu: React.ReactNode) => (
        <section style={{ background: fondFiche, border: `1px solid ${trait}`, padding: etroit ? "14px 16px" : "18px 20px", minWidth: 0 }}>
            <h3 style={{ fontFamily: serif, fontWeight: 600, fontSize: 21, margin: "0 0 10px" }}>{titre}</h3>{contenu}</section>)
    const uneCol = etroit || !large
    const grille2: React.CSSProperties = { display: "grid", gridTemplateColumns: etroit || !large ? "1fr" : "minmax(0,1fr) minmax(0,1fr)", gap: etroit ? 14 : 22 }

    // ----- en-tête du genre -----
    const faits: [string, string][] = [
        ["Origine", g?.zone || ""], ["Altitude", textes[genre]?.alt || bot?.[3] || ""],
        ["Espèces", especes.length ? `${especes.length} taxon${especes.length > 1 ? "s" : ""}${LODE[genre] ? " (Lodé)" : ""}` : ""],
        ["CITES", bot?.[4] || ""], ["Difficulté", cul ? DIFF[cul[8]] || "" : ""], ["Floraison", cul?.[7] || ""],
    ].filter(([, v]) => v) as [string, string][]
    const tete = (
        <div style={{ background: bandeau, borderBottom: `1px solid ${trait}`, padding: etroit ? "20px 16px" : "28px 28px 26px", display: "grid", gridTemplateColumns: etroit ? "minmax(0,1fr)" : "minmax(0,1.5fr) minmax(0,1fr)", gap: etroit ? 18 : 32, alignItems: "end" }}>
            <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13, opacity: 0.7, marginBottom: 6 }}><span style={{ color: vert, fontWeight: 500 }}>{g?.c === "Succulentes" ? famille(genre) || "Succulentes" : g?.c}</span>{g?.pays?.length ? ` · ${g.pays.join(", ")}` : ""}</div>
                <h2 style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 600, fontSize: etroit ? Math.max(24, Math.min(38, Math.floor(560 / Math.max(genre.length, 1)))) : 52, lineHeight: 1.05, margin: 0, overflowWrap: "break-word" }}>{genre}</h2>
                {textes[genre]?.long ? <><p style={{ fontSize: 15.5, lineHeight: 1.6, margin: "12px 0 0", maxWidth: "68ch" }}>{textes[genre].long}</p><p style={{ fontSize: 11.5, opacity: 0.6, margin: "6px 0 0" }}>{textes[genre].src || "D’après Lodé, Taxonomie des Cactaceae (texte de l’ACS)."}</p></> : g?.note ? <p style={{ fontSize: 16, lineHeight: 1.6, margin: "12px 0 0", maxWidth: "62ch" }}>{g.note}</p> : null}
            </div>
            {faits.length > 0 && <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", border: `1px solid ${trait}`, background: fondFiche }}>
                {faits.map(([k, v], i) => <div key={k} style={{ padding: "9px 12px", borderRight: i % 2 === 0 ? `1px solid ${trait}` : "none", borderBottom: i < faits.length - (faits.length % 2 === 0 ? 2 : 1) ? `1px solid ${trait}` : "none" }}>
                    <div style={{ fontSize: 11.5, opacity: 0.65 }}>{k}</div><div style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.35 }}>{v}</div></div>)}
            </div>}
        </div>)

    // ----- liste des espèces -----
    const qe = sansAccent(qEsp.trim())
    const liste = (
        <nav aria-label="Espèces" style={{ border: `1px solid ${trait}`, background: fondFiche, alignSelf: "start", position: etroit ? "static" : "sticky", top: 96 }}>
            <p style={{ margin: 0, padding: "10px 14px", fontSize: 12, lineHeight: 1.5, opacity: 0.75, borderBottom: `1px solid ${trait}` }}>{fiches === null ? "Chargement des fiches…" : `${especes.filter((x) => x.f).length} fiche${especes.filter((x) => x.f).length > 1 ? "s" : ""} détaillée${especes.filter((x) => x.f).length > 1 ? "s" : ""} sur ${especes.length}.`} Le carré donne la couleur de la fleur, la coche les espèces de votre collection.</p>
            {especes.length > 14 && <div style={{ padding: "8px 10px", borderBottom: `1px solid ${trait}` }}><input value={qEsp} onChange={(e) => setQEsp(e.target.value)} placeholder="Chercher une espèce" aria-label="Chercher une espèce" style={{ width: "100%", boxSizing: "border-box", fontFamily: sans, fontSize: 16, padding: "7px 10px", border: `1px solid ${trait2}`, background: champFond, color: encre, borderRadius: 0 }} /></div>}
            <div style={{ maxHeight: etroit ? 320 : 620, overflowY: "auto" }}>
                {especesTriees.filter((x) => !qe || sansAccent(x.nom).includes(qe)).map((x) => {
                    const actif = choisie?.nom === x.nom, mien = possede(mes, genre, x.nom)
                    return (
                        <button key={x.nom} onClick={() => ouvrirEsp(x.nom)} aria-current={actif}
                            style={{ all: "unset", boxSizing: "border-box", cursor: "pointer", display: "flex", alignItems: "center", gap: 10, width: "100%", minHeight: 42, padding: "8px 12px", borderBottom: `1px solid ${trait}`, borderLeft: `3px solid ${actif ? vert : "transparent"}`, background: actif ? vertFond : "transparent" }}>
                            <span style={{ width: 11, height: 11, flex: "none", background: x.f?.couleur || "transparent", border: x.f?.couleur ? `1px solid ${trait}` : `1px dashed ${trait2}` }} />
                            <span style={{ flex: 1, minWidth: 0, fontFamily: serif, fontStyle: "italic", fontSize: 15.5, opacity: x.f ? 1 : 0.6 }}>{x.nom}{x.ex && <span style={{ fontFamily: sans, fontStyle: "normal", fontSize: 11, opacity: 0.7 }}> · {x.ex}</span>}</span>
                            {mien && <span title="Dans ma collection" aria-label="Dans ma collection" style={{ width: 12, height: 12, flex: "none", background: vert, display: "grid", placeItems: "center" }}><svg width="9" height="9" viewBox="0 0 12 12"><path d="M2.5 6.2l2.3 2.3 4.7-5" fill="none" stroke={fondFiche} strokeWidth={2} strokeLinecap="square" /></svg></span>}
                        </button>)
                })}
                {!especes.length && <p style={{ margin: 0, padding: 14, fontSize: 13, opacity: 0.7 }}>Pas encore de liste d’espèces pour ce genre.</p>}
            </div>
        </nav>)

    // ----- photo iNaturalist -----
    const photoFiche = choisie?.f?.photo?.url && !exclus.includes(idPhoto(choisie.f.photo.url) || choisie.f.photo.url) ? choisie.f.photo : null
    const photoUrl = photoFiche?.url || (inat && typeof inat === "object" ? inat.photo : undefined)
    const credit = photoFiche ? photoFiche.credit : inat && typeof inat === "object" ? inat.credit : undefined
    const sousNom = !photoFiche && inat && typeof inat === "object" ? inat.sous : undefined
    // la photo ouvre le bloc Classification, le crédit posé en bas de l'image
    const photo = photoUrl ? (
        <figure style={{ margin: "0 0 12px", position: "relative", aspectRatio: "4 / 3", background: voile, overflow: "hidden" }}>
            <img src={photoUrl} alt={nomComplet || ""} loading="lazy" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            {credit && <figcaption style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "5px 8px", fontSize: 10.5, lineHeight: 1.35, color: "#f6f0e6", background: "rgba(29,22,18,0.62)" }}>{credit}{!photoFiche && " — via iNaturalist"}{sousNom && <> · sous le nom <i>{sousNom}</i></>}</figcaption>}
        </figure>) : inat === undefined && nomComplet ? <div style={{ aspectRatio: "4 / 3", background: voile, marginBottom: 12 }} /> : null

    // « Ajouter à ma collection » : le bouton occupe tout le rectangle ; une fois ajoutée, le rectangle en pointillé l'indique
    const blocCollection = (mien: boolean) => mien
        ? <div style={{ border: `1px dashed ${trait2}`, padding: "12px 14px", fontSize: 13.5, lineHeight: 1.55, marginTop: 14, textAlign: "center" }}><b style={{ color: vert }}>Dans votre collection</b></div>
        : <div style={{ marginTop: 14 }}>
            <button onClick={ajouter} disabled={ajout?.nom === nomComplet && ajout.etat === "envoi"}
                style={{ all: "unset", boxSizing: "border-box", cursor: "pointer", display: "block", width: "100%", textAlign: "center", fontFamily: sans, fontSize: 14, fontWeight: 600, lineHeight: 1.55, padding: "12px 14px", border: `1px solid ${encre}`, background: encre, color: fondFiche }}>
                {ajout?.nom === nomComplet && ajout.etat === "envoi" ? "Ajout…" : "Ajouter à ma collection"}</button>
            {ajout?.nom === nomComplet && ajout.etat === "erreur" && <div style={{ fontSize: 13, marginTop: 6, textAlign: "center" }}>L’ajout n’a pas abouti, réessayez.</div>}
        </div>

    // ----- fiche de l'espèce -----
    let ficheVue: React.ReactNode = null
    if (!choisie) {
        ficheVue = (
            <div style={{ border: `1px dashed ${trait2}`, padding: 24, fontSize: 15, lineHeight: 1.6 }}>
                <div style={{ fontFamily: serif, fontSize: 22, fontWeight: 600, marginBottom: 6 }}>Choisissez une espèce</div>
                {especes.some((x) => x.f) ? "Les espèces en tête de liste ont une fiche détaillée ; les autres affichent leur photo et leurs observations sur iNaturalist." : "Les fiches détaillées de ce genre sont en cours de rédaction ; chaque espèce affiche déjà sa photo et ses observations sur iNaturalist."}
                {cul && <div style={{ marginTop: 18 }}>{etiq("Culture du genre")}{rub([["Exposition", cul[2]], ["Arrosage", cul[4]], ["Repos", cul[1]], ["Minimum", cul[3]], ["Substrat", MELANGES_SUBSTRAT[cul[5]] || ""], ["Multiplication", cul[6]]])}</div>}
            </div>)
    } else {
        const f = choisie.f, mien = possede(mes, genre, choisie.nom)
        const obs = inat && typeof inat === "object" ? inat.pts : []
        const pts = f?.repartition?.points?.length ? f.repartition.points : obs.length ? [] : (g?.pts || [])
        const c = f?.culture || {}
        const CG = { expo: cul?.[2], eau: cul?.[4], hiver: [cul?.[1], cul?.[3]].filter(Boolean).join(" · "), sol: cul ? MELANGES_SUBSTRAT[cul[5]] : "", engrais: "", multi: cul?.[6] }
        const lienInat = inat && typeof inat === "object" ? `https://www.inaturalist.org/taxa/${inat.id}` : null
        const entete = (
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-end", gap: "8px 18px", borderBottom: `1px solid ${trait}`, paddingBottom: 14 }}>
                <div style={{ minWidth: 0 }}>
                    <h3 style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 600, fontSize: etroit ? 28 : 38, lineHeight: 1.1, margin: 0 }}>{genre} {choisie.nom}</h3>
                    <div style={{ fontSize: 13.5, opacity: 0.65, marginTop: 4 }}>{[f?.auteur, choisie.ex].filter(Boolean).join(" · ")}</div>
                </div>
                {(redacteur || f?.badges?.length) ? <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8, marginLeft: "auto" }}>
                    {redacteur && <button onClick={() => setEdition(true)} style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", fontSize: 13, fontWeight: 600, padding: "7px 12px", border: `1px solid ${vert}`, color: vert }}>{f ? "Modifier la fiche" : "Rédiger la fiche"}</button>}
                    {f?.badges?.length ? <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>{f.badges.map((b, i) => <span key={b} style={{ fontSize: 12, padding: "3px 8px", border: `1px solid ${i === 0 ? vert : trait2}`, color: i === 0 ? vert : encre }}>{b}</span>)}</div> : null}
                </div> : null}
            </div>)
        const resume = (txt: string) => <p style={{ margin: "18px 0", fontSize: 16.5, lineHeight: 1.6, padding: etroit ? "14px 18px" : "18px 24px", background: vertFond, borderLeft: `3px solid ${vert}` }}>{txt}</p>
        const sources = (l: { t: string; u?: string }[]) => bloc("Sources",
            <ol style={{ margin: 0, paddingLeft: 20, fontSize: 13.5, lineHeight: 1.6 }}>
                {l.map((s, i) => <li key={i} style={{ padding: "3px 0" }}>{s.u ? <a href={s.u} target="_blank" rel="noopener" style={{ color: vert }}>{s.t}</a> : s.t}</li>)}
                {lienInat && <li style={{ padding: "3px 0" }}><a href={lienInat} target="_blank" rel="noopener" style={{ color: vert }}>iNaturalist – photo et observations</a></li>}
            </ol>)
        const carte = (pts.length || obs.length) ? <CarteEspece pts={pts} obs={obs} encre={encre} vert={vert} o={outils} /> : null
        if (!f || f.courte) {
            ficheVue = <>
                {entete}
                {renvoi && !f ? <div style={{ margin: "18px 0 0", padding: "12px 16px", border: `1px solid ${vert}`, fontSize: 15, lineHeight: 1.55, display: "flex", flexWrap: "wrap", gap: "8px 16px", alignItems: "center", justifyContent: "space-between" }}>
                    <span>Ce nom est un synonyme : la fiche est rédigée sous <i>{renvoi.genre} {renvoi.nom}</i>.</span>
                    <button onClick={() => { setGenre(renvoi.genre); setEsp(renvoi.nom); haut.current?.scrollIntoView?.({ behavior: "smooth", block: "start" }) }} style={{ all: "unset", cursor: "pointer", fontSize: 13.5, fontWeight: 600, padding: "7px 12px", background: vert, color: fondFiche }}>Voir la fiche</button>
                </div> : null}
                {resume(f?.resume || "Fiche détaillée à venir. En attendant, la photo et la carte viennent des observations publiées sur iNaturalist.")}
                <div style={grille2}>
                    {bloc("Répartition", <>{photo}{f?.repartition?.texte && <p style={{ fontSize: 15, fontWeight: 500, lineHeight: 1.45, margin: "0 0 10px" }}>{f.repartition.texte}</p>}{carte}{obs.length ? <p style={{ fontSize: 12, opacity: 0.6, margin: "6px 0 0" }}>Points clairs : {obs.length} observations iNaturalist dans la nature.</p> : null}</>)}
                    <div style={{ display: "flex", flexDirection: "column", gap: etroit ? 14 : 22, minWidth: 0 }}>
                        {bloc("Culture du genre", rub([["Exposition", CG.expo], ["Arrosage", CG.eau], ["Hiver", CG.hiver], ["Substrat", CG.sol], ["Multiplication", CG.multi]]))}
                        {sources(f?.sources || [])}
                    </div>
                </div>
                {blocCollection(mien)}
            </>
        } else {
            ficheVue = <>
                {entete}
                {resume(f.resume)}
                <div style={grille2}>
                    <div style={{ display: "flex", flexDirection: "column", gap: etroit ? 14 : 22, minWidth: 0 }}>
                        {bloc("Botanique", <>{rub(f.botanique.map(([k, v]) => [k, v] as [string, string]))}{f.formes && <p style={{ fontSize: 13, lineHeight: 1.55, opacity: 0.8, margin: "10px 0 0" }}>{f.formes}</p>}</>)}
                        {bloc("Culture", <>
                        {(Array.isArray(c.plus) ? c.plus : c.plus ? [String(c.plus)] : []).map((x: string) => <p key={x} style={{ margin: "0 0 8px", fontWeight: 500, fontSize: 15 }}>{x}</p>)}
                        {rub([["Exposition", c.expo || CG.expo, !!c.expo], ["Arrosage", c.eau || CG.eau, !!c.eau], ["Hiver", c.hiver || CG.hiver, !!c.hiver], ["Substrat", c.sol || CG.sol, !!c.sol], ["Engrais", c.engrais || CG.engrais, !!c.engrais], ["Multiplication", c.multi || CG.multi, !!c.multi], ["Froid", c.froid]])}
                    </>)}
                        {!uneCol && sources(f.sources)}
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: etroit ? 14 : 22, minWidth: 0 }}>
                        {bloc("Classification", <>{photo}{rub([["Synonymes", f.synonymes ? <i>{f.synonymes}</i> : ""], ["Classement", f.classement], ["CITES", bot?.[4] || ""]])}{blocCollection(mien)}</>)}
                        {bloc("Répartition", <>{f.repartition.texte && <p style={{ fontSize: 15, fontWeight: 500, lineHeight: 1.45, margin: "0 0 10px" }}>{f.repartition.texte}</p>}{carte}
                        {rub([["Altitude", f.repartition.altitude], ["Milieu", f.repartition.milieu]])}
                        {obs.length ? <p style={{ fontSize: 12, opacity: 0.6, margin: "6px 0 0" }}>Points foncés : provinces citées par les sources · points clairs : {obs.length} observations iNaturalist.</p> : null}</>)}
                    </div>
                </div>
                {uneCol && sources(f.sources)}
            </>
        }
    }

    if (edition && choisie && genre) ficheVue = <EditeurFiche genre={genre} nom={choisie.nom} ex={choisie.ex} f={choisie.f} photo={photoUrl ? { url: photoUrl, credit } : null} encre={encre} vert={vert} etroit={etroit} onFin={() => setEdition(false)} />

    // ----- page d'entrée : tous les genres, de A à Z -----
    const CATS = ["Tous", ...Array.from(new Set(GENRES.map((x) => x.c)))]
    const tous = GENRES.filter((x) => cat === "Tous" || x.c === cat).slice().sort((a, b) => a.n.localeCompare(b.n, "fr"))
    const lettres: [string, typeof tous][] = []
    for (const x of tous) { const l = sansAccent(x.n).charAt(0).toUpperCase(); const d = lettres[lettres.length - 1]; if (d && d[0] === l) d[1].push(x); else lettres.push([l, [x]]) }
    const colonnes = etroit ? 1 : large ? 3 : 2
    const vignettes = useBandeau(!genre && !etroit)
    const accueil = !genre ? (
        <div style={{ display: "flex", flexDirection: "column", gap: etroit ? 16 : 22 }}>
            {!etroit && vignettes && <div style={{ display: "grid", gridTemplateColumns: `repeat(${vignettes.length}, minmax(0,1fr))`, gap: 10 }}>
                {vignettes.map((x) => (
                    <figure key={x.genre + x.nom} style={{ margin: 0, minWidth: 0 }}>
                        <button onClick={() => { setGenre(x.genre); setEsp(x.nom); haut.current?.scrollIntoView?.({ behavior: "smooth", block: "start" }) }} style={{ all: "unset", cursor: "pointer", display: "block", width: "100%" }} aria-label={`${x.genre} ${x.nom}`}>
                            <div style={{ aspectRatio: "1 / 1", background: carteFond, overflow: "hidden", border: `1px solid ${trait}` }}><img src={x.photo} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /></div>
                            <div style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 600, fontSize: 16, lineHeight: 1.2, marginTop: 7, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.genre} {x.nom}</div>
                        </button>
                        <figcaption style={{ fontSize: 11.5, opacity: 0.65, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={x.credit}>{creditCourt(x.credit)}</figcaption>
                    </figure>))}
            </div>}
            <div style={{ display: "flex", flexWrap: "wrap", gap: "10px 18px", alignItems: "center", justifyContent: "space-between", borderTop: `1px solid ${trait}`, paddingTop: 14 }}>
                <div role="tablist" aria-label="Catégories" style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {CATS.map((c) => <button key={c} role="tab" aria-selected={cat === c} onClick={() => setCat(c)} style={{ all: "unset", cursor: "pointer", boxSizing: "border-box", fontSize: 13.5, fontWeight: 500, padding: "6px 12px", border: `1px solid ${cat === c ? encre : trait2}`, background: cat === c ? encre : "transparent", color: cat === c ? fondFiche : encre }}>{c}</button>)}
                </div>
                <span style={{ fontSize: 13, opacity: 0.65 }}>{tous.length} genres · {Object.values(nbFiches || {}).reduce((a, b) => a + b, 0) || "…"} fiches d’espèces</span>
            </div>
            {!etroit && <nav aria-label="Lettres" style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>{lettres.map(([l]) => <a key={l} href={`#lettre-${l}`} onClick={(e) => { e.preventDefault(); document.getElementById(`lettre-${l}`)?.scrollIntoView({ behavior: "smooth", block: "start" }) }} style={{ fontFamily: serif, fontSize: 16, fontWeight: 600, padding: "2px 8px", color: vert, textDecoration: "none", border: `1px solid ${trait}` }}>{l}</a>)}</nav>}
            {lettres.map(([l, xs]) => (
                <section key={l} id={`lettre-${l}`} style={{ scrollMarginTop: 96 }}>
                    <h2 style={{ fontFamily: serif, fontSize: 26, fontWeight: 600, margin: "0 0 8px", color: vert }}>{l}</h2>
                    <div style={{ display: "grid", gridTemplateColumns: `repeat(${colonnes}, minmax(0,1fr))`, gap: 10 }}>
                        {xs.map((x) => { const n = nbFiches?.[x.n] || 0; return (
                            <div key={x.n} style={{ border: `1px solid ${trait}`, background: fondFiche, padding: "12px 14px", display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
                                <button onClick={() => allerGenre(x.n)} style={{ all: "unset", cursor: "pointer", display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
                                    <span style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 600, fontSize: 20, lineHeight: 1.15 }}>{x.n}</span>
                                    <span style={{ fontSize: 11.5, fontWeight: 600, whiteSpace: "nowrap" }}>{(() => { const l = LODE[x.n]?.[3] ? LODE[x.n][3].split("|") : AUTRES[x.n] ? AUTRES[x.n][1].split("|") : []; const ne = new Set([...l.map((v) => sansAccent(epithete(v))), ...(nomsFiches[x.n] || []).map((v) => sansAccent(v))]).size; return <><span style={{ opacity: 0.5 }}>{ne ? `${ne} espèce${ne > 1 ? "s" : ""}` : x.c === "Succulentes" ? famille(x.n) || "Succulente" : x.c}</span>{n ? <span style={{ color: vert }}>{` · ${n} fiche${n > 1 ? "s" : ""}`}</span> : null}</> })()}</span>
                                </button>
                                {textes[x.n]?.court || x.note ? <button onClick={() => allerGenre(x.n)} style={{ all: "unset", cursor: "pointer", fontSize: 13.5, lineHeight: 1.5, opacity: 0.85, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" } as any}>{textes[x.n]?.court || x.note}</button> : null}
                                <div style={{ display: "flex", gap: 16, marginTop: "auto", paddingTop: 4, fontSize: 12.5, fontWeight: 500 }}>
                                    <button onClick={() => allerGenre(x.n)} style={{ all: "unset", cursor: "pointer", color: encre }}>Ouvrir le genre</button>
                                    <a href={`/cultiver#carte-${x.n}`} style={{ color: vert, textDecoration: "none" }}>Sur la carte →</a>
                                </div>
                            </div>) })}
                    </div>
                </section>))}
        </div>) : null

    return (
        <div ref={haut} style={{ fontFamily: sans, color: encre, display: "flex", flexDirection: "column", gap: etroit ? 16 : 22, scrollMarginTop: 90 }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: etroit ? "18px 10px" : "16px 24px", alignItems: "flex-end", justifyContent: "space-between" }}>
                <div style={{ display: "flex", flexDirection: "column", gap: etroit ? 16 : 24, minWidth: 0 }}>
                    <p style={{ margin: 0, fontFamily: sans, fontSize: 12, fontWeight: 600, lineHeight: 1.2, letterSpacing: 1.68, textTransform: "uppercase", color: clair ? "#4a6b3b" : "#b9d4a8" }}>Genres et espèces</p>
                    <h1 style={{ margin: 0, fontFamily: serif, fontSize: etroit ? 36 : 48, fontWeight: 600, lineHeight: 1.05, letterSpacing: etroit ? -0.72 : -0.96, color: encre }}>Encyclopédie</h1>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 22px", width: etroit ? "100%" : "auto", justifyContent: etroit ? "flex-start" : "flex-end" }}>
                {genre ? <>
                    <button onClick={() => allerGenre(null)} style={{ all: "unset", cursor: "pointer", fontSize: 14, fontWeight: 500, padding: "8px 0", color: encre }}>← Tous les genres</button>
                    <a href={`/cultiver#carte-${genre}`} style={{ fontSize: 14, fontWeight: 500, padding: "8px 0", color: vert, textDecoration: "none" }}>Voir sur la carte →</a>
                </> : <button onClick={onFermer} style={{ all: "unset", cursor: "pointer", fontSize: 14, fontWeight: 500, padding: "8px 0", color: encre }}>← Revenir à la carte</button>}
                <div style={{ position: "relative", width: etroit ? "100%" : 320 }}>
                    <input value={q} onChange={(e) => { setQ(e.target.value); setSuggOuv(true) }} onFocus={() => setSuggOuv(true)} onKeyDown={(e) => { if (e.key === "Enter" && sugg[0]) allerGenre(sugg[0].n); if (e.key === "Escape") setSuggOuv(false) }}
                        placeholder="Aller à un genre" aria-label="Aller à un genre" style={{ width: "100%", boxSizing: "border-box", fontFamily: sans, fontSize: 16, padding: "9px 12px", border: `1px solid ${trait2}`, background: fondFiche, color: encre, borderRadius: 0 }} />
                    {suggOuv && sugg.length > 0 && <div role="listbox" style={{ position: "absolute", left: 0, right: 0, top: "calc(100% + 4px)", zIndex: 6, background: fondFiche, border: `1px solid ${trait2}` }}>
                        {sugg.map((x) => <button key={x.n} role="option" onClick={() => allerGenre(x.n)} style={{ all: "unset", boxSizing: "border-box", cursor: "pointer", display: "flex", justifyContent: "space-between", width: "100%", padding: "9px 12px", borderBottom: `1px solid ${trait}`, fontSize: 14 }}><span style={{ fontFamily: serif, fontStyle: "italic", fontSize: 15.5 }}>{x.n}</span><span style={{ opacity: 0.55, fontSize: 12 }}>{x.c === "Succulentes" ? "Succulente" : x.c}</span></button>)}
                    </div>}
                </div>
                </div>
            </div>
            {!genre ? accueil : <>
            <div style={{ border: `1px solid ${trait}`, background: fondFiche }}>
                {tete}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: etroit ? "1fr" : "280px minmax(0,1fr)", gap: etroit ? 18 : 26 }}>
                {liste}
                <article ref={ficheRef} style={{ minWidth: 0, scrollMarginTop: 90 }}>{ficheVue}</article>
            </div></>}
            <p style={{ margin: 0, fontSize: 12, lineHeight: 1.55, opacity: 0.6 }}>Fiches rédigées par l’ACS à partir des sources citées : les faits (tailles, altitudes, températures) en sont repris, les textes sont les nôtres. Photos et observations : iNaturalist, sous les licences indiquées par leurs auteurs.</p>
        </div>
    )
}


// ---------- édition d'une fiche directement sur la page (administrateurs et rédacteurs) ----------
const lignes = (t: string) => t.split("\n").map((x) => x.trim()).filter(Boolean)
function EditeurFiche({ genre, nom, ex, f, photo, encre, vert, etroit, onFin }: { genre: string; nom: string; ex: string; f?: FicheEspece; photo?: { url: string; credit?: string } | null; encre: string; vert: string; etroit: boolean; onFin: () => void }) {
    // photos écartées (ne montrant pas la plante : paysage, étiquette…) : la suivante d'iNaturalist s'affichera
    const [exclues, setExclues] = React.useState<string[]>(f?.photos_exclues || [])
    const idCourant = photo ? idPhoto(photo.url) || photo.url : ""
    const ecartee = !!idCourant && exclues.includes(idCourant)
    const c0 = f?.culture || {}, r0 = f?.repartition || {}
    const [v, setV] = React.useState<Record<string, string>>(() => ({
        auteur: f?.auteur || "", ex_genre: f?.ex_genre || ex || "", badges: (f?.badges || []).join(", "), resume: f?.resume || "",
        botanique: (f?.botanique || []).map(([k, x]) => `${k} : ${x}`).join("\n"), formes: f?.formes || "",
        rep_texte: r0.texte || "", altitude: r0.altitude || "", milieu: r0.milieu || "",
        expo: c0.expo || "", eau: c0.eau || "", hiver: c0.hiver || "", sol: c0.sol || "", engrais: c0.engrais || "", multi: c0.multi || "", froid: c0.froid || "", plus: (Array.isArray(c0.plus) ? c0.plus : c0.plus ? [String(c0.plus)] : []).join("\n"),
        synonymes: f?.synonymes || "", classement: f?.classement || "", sources: (f?.sources || []).map((x) => (x.u ? `${x.t} | ${x.u}` : x.t)).join("\n"),
    }))
    const [courte, setCourte] = React.useState(!!f?.courte), [publie, setPublie] = React.useState(f ? f.publie : true)
    const [etat, setEtat] = React.useState<{ t: "envoi" | "erreur"; m?: string } | null>(null)
    const ch = (k: string) => (e: any) => setV((o) => ({ ...o, [k]: e.target.value }))
    const champ: React.CSSProperties = { width: "100%", boxSizing: "border-box", fontFamily: sans, fontSize: 15, lineHeight: 1.5, padding: "8px 10px", border: `1px solid ${trait2}`, background: champFond, color: encre, borderRadius: 0 }
    const zone = (k: string, titre: string, aide?: string, h = 2) => (
        <label key={k} style={{ display: "grid", gap: 4 }}>
            <span style={{ fontSize: 11.5, fontWeight: 600, letterSpacing: 0.4, color: vert }}>{titre}{aide && <span style={{ fontWeight: 400, opacity: 0.7, color: encre }}> · {aide}</span>}</span>
            {h > 1 ? <textarea value={v[k]} onChange={ch(k)} rows={h} style={{ ...champ, resize: "vertical" }} /> : <input value={v[k]} onChange={ch(k)} style={champ} />}
        </label>)
    const bloc = (titre: string, contenu: React.ReactNode) => (
        <section style={{ background: fondFiche, border: `1px solid ${trait}`, padding: etroit ? "14px 16px" : "18px 20px", display: "grid", gap: 12, alignContent: "start", minWidth: 0 }}>
            <h3 style={{ fontFamily: serif, fontWeight: 600, fontSize: 21, margin: 0 }}>{titre}</h3>{contenu}</section>)
    const grille: React.CSSProperties = { display: "grid", gridTemplateColumns: etroit ? "1fr" : "1fr 1fr", gap: 12 }
    const selon = /\bselon\b|sources divergent/i.test(Object.values(v).join(" ")) // rappel de la règle de style
    const enregistrer = async () => {
        const c = sb(); if (!c) return
        if (!v.resume.trim()) return setEtat({ t: "erreur", m: "Le résumé est obligatoire." })
        setEtat({ t: "envoi" })
        const cult: any = {}; for (const k of ["expo", "eau", "hiver", "sol", "engrais", "multi", "froid"]) if (v[k].trim()) cult[k] = v[k].trim()
        if (lignes(v.plus).length) cult.plus = lignes(v.plus)
        const fiche: any = {
            genre, nom, auteur: v.auteur.trim(), ex_genre: v.ex_genre.trim(), couleur: f?.couleur || "",
            badges: v.badges.split(",").map((x) => x.trim()).filter(Boolean), resume: v.resume.trim(),
            botanique: lignes(v.botanique).map((l) => { const i = l.indexOf(":"); return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : ["", l] }),
            formes: v.formes.trim(), repartition: { ...r0, texte: v.rep_texte.trim() || undefined, altitude: v.altitude.trim() || undefined, milieu: v.milieu.trim() || undefined },
            culture: cult, synonymes: v.synonymes.trim(), classement: v.classement.trim(),
            sources: lignes(v.sources).map((l) => { const [t, u] = l.split("|").map((x) => x.trim()); return u ? { t, u } : { t } }),
            photo: f?.photo ?? null, photos_exclues: exclues, courte, publie,
        }
        const { data, error } = await c.from("fiches_especes").upsert(fiche, { onConflict: "genre,nom" }).select("*").single()
        if (error) return setEtat({ t: "erreur", m: /row-level|permission/i.test(error.message) ? "Vous n’avez pas les droits de rédaction." : error.message })
        majFiche(data as FicheEspece); onFin()
    }
    // version précédente (chaque enregistrement en garde une copie) et suppression (administrateurs seulement)
    const fid = (f as any)?.id
    const revenir = async () => {
        const c = sb(); if (!c || !fid) return
        const { data } = await c.from("fiches_especes_versions").select("contenu,le").eq("fiche", fid).order("le", { ascending: false }).limit(1).maybeSingle()
        if (!data) return setEtat({ t: "erreur", m: "Aucune version précédente." })
        if (!window.confirm(`Remettre la fiche telle qu’elle était le ${new Date(data.le).toLocaleDateString("fr-FR")} ?`)) return
        const x = { ...data.contenu }; delete x.id; delete x.modifie_le; delete x.modifie_par
        const r = await c.from("fiches_especes").update(x).eq("id", fid).select("*").single()
        if (r.error) return setEtat({ t: "erreur", m: r.error.message })
        majFiche(r.data as FicheEspece); onFin()
    }
    const supprimer = async () => {
        const c = sb(); if (!c || !fid) return
        if (!window.confirm(`Supprimer la fiche de ${genre} ${nom} ? Une copie reste dans l’historique.`)) return
        const r = await c.from("fiches_especes").delete().eq("id", fid).select("id")
        if (r.error || !r.data?.length) return setEtat({ t: "erreur", m: "La suppression est réservée aux administrateurs." })
        oterFiche(genre, nom); onFin()
    }
    const bouton = (plein: boolean): React.CSSProperties => ({ all: "unset", cursor: "pointer", boxSizing: "border-box", fontSize: 14, fontWeight: 600, padding: "10px 18px", border: `1px solid ${vert}`, background: plein ? vert : "transparent", color: plein ? fondFiche : vert })
    return (
        <div style={{ display: "grid", gap: etroit ? 14 : 18 }}>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-end", gap: 12, borderBottom: `1px solid ${trait}`, paddingBottom: 14 }}>
                <div>
                    <div style={{ fontSize: 11.5, fontWeight: 600, letterSpacing: 1.4, textTransform: "uppercase", color: vert }}>{f ? "Modifier la fiche" : "Nouvelle fiche"}</div>
                    <h3 style={{ fontFamily: serif, fontStyle: "italic", fontWeight: 600, fontSize: etroit ? 26 : 34, lineHeight: 1.1, margin: "4px 0 0" }}>{genre} {nom}</h3>
                    {f?.modifie_le && <div style={{ fontSize: 12.5, opacity: 0.6, marginTop: 4 }}>Dernière modification le {new Date(f.modifie_le).toLocaleDateString("fr-FR")}{f.modifie_par ? ` · ${f.modifie_par}` : ""}</div>}
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                    <button onClick={onFin} style={bouton(false)}>Annuler</button>
                    <button onClick={enregistrer} disabled={etat?.t === "envoi"} style={bouton(true)}>{etat?.t === "envoi" ? "Enregistrement…" : "Enregistrer"}</button>
                </div>
            </div>
            <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55, padding: "10px 14px", background: vertFond, borderLeft: `3px solid ${vert}` }}>
                Rédigez à partir des sources citées, de façon concise. Pas de « selon tel site » dans les cases : les sources vont dans la case Sources. Si les sources ne concordent pas, gardez la plus sérieuse ou n’écrivez rien.
            </p>
            {selon && <p style={{ margin: 0, fontSize: 13.5, color: "#b5452f" }}>Le texte contient « selon » : à retirer des cases (les sources suffisent).</p>}
            {etat?.t === "erreur" && <p style={{ margin: 0, fontSize: 14, color: "#b5452f" }}>{etat.m}</p>}
            {bloc("Photo", <div style={{ display: "grid", gridTemplateColumns: etroit ? "1fr" : "minmax(0,240px) minmax(0,1fr)", gap: 14, alignItems: "start" }}>
                {photo ? <div style={{ position: "relative", aspectRatio: "4 / 3", overflow: "hidden", background: trait, opacity: ecartee ? 0.35 : 1 }}><img src={photo.url} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} /></div> : <div style={{ fontSize: 13.5, opacity: 0.7 }}>Aucune photo affichée.</div>}
                <div style={{ display: "grid", gap: 8, fontSize: 13.5, lineHeight: 1.5 }}>
                    <span>Si la photo ne montre pas la plante (paysage, étiquette, pot…), écartez-la : la photo suivante d’iNaturalist s’affichera après l’enregistrement.</span>
                    {photo && <button onClick={() => setExclues((l) => (ecartee ? l.filter((x) => x !== idCourant) : [...l, idCourant]))} style={{ ...bouton(false), justifySelf: "start", padding: "7px 12px", fontSize: 13 }}>{ecartee ? "Garder cette photo" : "Écarter cette photo"}</button>}
                    {exclues.length > 0 && <span style={{ opacity: 0.7 }}>{exclues.length} photo{exclues.length > 1 ? "s" : ""} écartée{exclues.length > 1 ? "s" : ""} · <button onClick={() => setExclues([])} style={{ all: "unset", cursor: "pointer", color: vert, textDecoration: "underline" }}>tout rétablir</button></span>}
                </div>
            </div>)}
            {bloc("Présentation", <>{zone("resume", "Résumé", "2 ou 3 phrases", 3)}<div style={grille}>{zone("auteur", "Auteur du nom", "", 1)}{zone("ex_genre", "Ancien genre", "", 1)}</div>{zone("badges", "Repères", "séparés par des virgules", 1)}</>)}
            <div style={grille}>
                {bloc("Botanique", <>{zone("botanique", "Caractères", "une ligne par caractère, « Tige : … »", 7)}{zone("formes", "Formes et variétés", "", 2)}</>)}
                {bloc("Culture", <>{zone("plus", "Points clés", "une ligne par point", 2)}{zone("expo", "Exposition", "", 2)}{zone("eau", "Arrosage", "", 2)}{zone("hiver", "Hiver", "", 2)}{zone("sol", "Substrat", "", 2)}{zone("engrais", "Engrais", "", 2)}{zone("multi", "Multiplication", "", 2)}{zone("froid", "Froid", "", 2)}</>)}
                {bloc("Répartition", <>{zone("rep_texte", "Aire naturelle", "", 2)}{zone("altitude", "Altitude", "", 2)}{zone("milieu", "Milieu", "", 2)}<span style={{ fontSize: 12, opacity: 0.6 }}>Les points de la carte sont conservés.</span></>)}
                {bloc("Classification et sources", <>{zone("synonymes", "Synonymes", "", 2)}{zone("classement", "Classement", "", 2)}{zone("sources", "Sources", "une par ligne, « Titre | adresse »", 4)}</>)}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 18, fontSize: 14 }}>
                <label style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer" }}><input type="checkbox" checked={publie} onChange={(e) => setPublie(e.target.checked)} />Publiée (visible des adhérents)</label>
                <label style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer" }}><input type="checkbox" checked={courte} onChange={(e) => setCourte(e.target.checked)} />Fiche courte</label>
                {fid && <span style={{ display: "flex", gap: 18, marginLeft: "auto", flexWrap: "wrap" }}>
                    <button onClick={revenir} style={{ all: "unset", cursor: "pointer", color: vert, textDecoration: "underline" }}>Revenir à la version précédente</button>
                    <button onClick={supprimer} style={{ all: "unset", cursor: "pointer", color: "#b5452f", textDecoration: "underline" }}>Supprimer la fiche</button>
                </span>}
            </div>
        </div>)
}
