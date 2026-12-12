import * as React from "react"
import { C, CH } from "./AcsBase.tsx"
import { box, input, label, btn, small, h2, muted } from "./EspaceMembre.tsx"

// Plan du salon (administration) : une version par édition, en mètres (y vers le bas, angles en degrés).
// Les stands ne se dessinent pas : ils se rangent dans des RANGÉES.
//  · en salle, une rangée = une ligne de tables ; un stand = des tables consécutives (petite 1,80 = 1, grande 2,25 = 2) ;
//  · sur le terrain, une rangée longe un côté d'une allée de 4 m ; un stand = façade × profondeur.
// On règle seulement le nombre de tables ou la façade et la profondeur ; les voisins se décalent.
// Les obstacles fixes (arbre, poteau…) restent à leur place dans la rangée. Tout est au 0,5 m.

type Item = { id: string; n?: string; w?: number; h?: number; l?: string; fixe?: number; tables?: ("p" | "g")[]; vide?: boolean /* place sans table (table manquante) */ }
export type El = {
    id: string
    t: "table" | "emp" | "allee" | "allee4" | "salle" | "repere" | "fleche" | "texte" | "trait" | "rang" | "origine" | "terrain" | "rail"
    x?: number; y?: number; w?: number; h?: number; r?: number
    pts?: [number, number][]
    n?: string; l?: string; z?: string
    // rangée
    a?: string; c?: 1 | -1; cote?: 1 | -1; bout?: 1 | -1; d?: number; e?: number; items?: Item[]; tt?: "p" | "g"
    // calculé pour l'affichage
    maj?: number // version de la disposition (reprises automatiques déjà faites)
    rang?: string; item?: string; deb?: boolean; vide?: boolean; libre?: boolean; seps?: number[]; v?: number; obst?: boolean
}
type Demande = { id: string; nom: string; profil: string; zone_attribuee?: string | null; zone_1?: string; tables?: number | null; tables_attribuees?: number | null; metres?: number | null; metres_attribues?: number | null; stand?: string | null }

const ZONES = ["Petite salle", "Entre les salles", "Grande salle", "Terrain de sport"]
const LONG = { p: 1.8, g: 2.25 }, PROF = 0.8
const REPERES = ["Entrée", "Sortie", "Accueil", "Caisse", "Bar", "Buvette", "Toilettes", "Point d’eau", "Électricité", "Parking exposants"]
const OBSTACLES = ["Arbre", "Poteau", "Regard", "Banc", "Réservé"]

const uid = () => "e" + Math.random().toString(36).slice(2, 9)
const r05 = (v: number) => Math.round(v * 2) / 2
const net = (v: number) => Math.round(v * 100) / 100
const nf = (v: number, d = 1) => (Math.round(v * 10 ** d) / 10 ** d).toLocaleString("fr-FR")
const rad = (d?: number) => ((d ?? 0) * Math.PI) / 180
const cleStand = (s: string) => { const m = /^(\d+)(.*)$/.exec(s || ""); return m ? [Number(m[1]), m[2]] as const : [9999, s] as const }
const triStand = (a: string, b: string) => { const x = cleStand(a), y = cleStand(b); return x[0] - y[0] || String(x[1]).localeCompare(String(y[1])) }
const estSous = (n?: string) => /^\d+[a-z]$/i.test(n ?? "")
const valeur = (t: ("p" | "g")[]) => t.reduce((s, x) => s + (x === "g" ? 2 : 1), 0)
const longueur = (t: ("p" | "g")[]) => net(t.reduce((s, x) => s + LONG[x], 0))
const tablesPour = (n: number, tt: "p" | "g"): ("p" | "g")[] => (tt === "p" ? Array(n).fill("p") : [...Array(Math.floor(n / 2)).fill("g"), ...(n % 2 ? ["p"] : [])])
const besoinTables = (d: Demande) => Math.max(1, Number(d.tables_attribuees ?? d.tables ?? 0) || 1)
const besoinM2 = (d: Demande) => Number(d.metres_attribues ?? d.metres ?? 0) || 9

function coins(e: El): [number, number][] {
    if (e.pts) return e.pts
    const a = rad(e.r), w = (e.w ?? 0) / 2, h = (e.h ?? 0) / 2
    return ([[-w, -h], [w, -h], [w, h], [-w, h]] as [number, number][]).map(([dx, dy]) => [(e.x ?? 0) + dx * Math.cos(a) - dy * Math.sin(a), (e.y ?? 0) + dx * Math.sin(a) + dy * Math.cos(a)])
}
function centre(e: El): [number, number] {
    if (e.pts) { const p = e.pts; return [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length] }
    return [e.x ?? 0, e.y ?? 0]
}
function dansPoly(p: [number, number], poly: [number, number][]) {
    let dedans = false
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i], [xj, yj] = poly[j]
        if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) dedans = !dedans
    }
    return dedans
}
export function zoneDe(e: El, els: El[]): string {
    const c = centre(e)
    for (const s of els) if (s.t === "salle" && s.l && dansPoly(c, coins(s))) return s.l
    return e.z || "Terrain de sport"
}
function boite(els: El[]) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const e of els) for (const [x, y] of coins(e)) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) }
    return isFinite(x0) ? { x0, y0, x1, y1 } : { x0: 0, y0: 0, x1: 60, y1: 40 }
}

// ——— rangées ———
// repère d'une rangée : S = début du bord avant, u = sens de la rangée, nv = vers le fond des stands
export const principale = (els: El[]) => els.find((e) => e.t === "allee4" && /principale/i.test(e.l ?? ""))
// où une allée croise l'allée principale : position (le long de l'allée) et demi-largeur de l'allée principale
export function croisement(al: El, els: El[]) {
    const ca = principale(els); if (!ca || ca.id === al.id) return null
    return croiseAllee(al, ca)
}
// position (le long de « al ») où l'allée « ca » la traverse, et demi-largeur de « ca » le long de « al »
function croiseAllee(al: El, ca: El) {
    const a = rad(al.r), U = [Math.cos(a), Math.sin(a)], b = rad(ca.r), V = [Math.cos(b), Math.sin(b)]
    const cr = U[0] * V[1] - U[1] * V[0]; if (Math.abs(cr) < 0.2) return null
    const s0 = [(al.x ?? 0) - (U[0] * (al.w ?? 0)) / 2, (al.y ?? 0) - (U[1] * (al.w ?? 0)) / 2]
    const t = (((ca.x ?? 0) - s0[0]) * V[1] - ((ca.y ?? 0) - s0[1]) * V[0]) / cr
    if (t <= 0 || t >= (al.w ?? 0)) return null
    return { t, demi: (ca.h ?? 4) / 2 / Math.abs(cr) }
}
// une rangée de terrain part de l'allée principale (l'angle d'accroche) et s'en éloigne jusqu'au bout de l'allée
export function cadreRang(rg: El, els: El[]) {
    if (rg.a) {
        const al = els.find((x) => x.id === rg.a && x.t === "allee4"); if (!al) return null
        const a = rad(al.r), U: [number, number] = [Math.cos(a), Math.sin(a)], n: [number, number] = [-Math.sin(a) * (rg.c ?? 1), Math.cos(a) * (rg.c ?? 1)]
        const s0 = [(al.x ?? 0) - (U[0] * (al.w ?? 0)) / 2, (al.y ?? 0) - (U[1] * (al.w ?? 0)) / 2]
        if (rg.bout) {
            // en bout d'allée : les lots ferment l'allée, centrés sur son axe, le fond vers l'extérieur
            const P = [s0[0] + U[0] * (rg.bout > 0 ? al.w ?? 0 : 0), s0[1] + U[1] * (rg.bout > 0 ? al.w ?? 0 : 0)]
            const o: [number, number] = [U[0] * rg.bout, U[1] * rg.bout], u: [number, number] = [-o[1], o[0]]
            const fin = disposer(rg).fin, L = Math.max(fin, al.h ?? 4)
            return { S: [P[0] - (u[0] * fin) / 2, P[1] - (u[1] * fin) / 2] as [number, number], Sr: [P[0] - (u[0] * L) / 2, P[1] - (u[1] * L) / 2] as [number, number], u, n: o, r: (al.r ?? 0) + 90, L: 1e6, Lr: L, al, accroche: false, P }
        }
        const x = croisement(al, els)
        let t0 = 0, dir = 1, L = al.w ?? 0
        if (x) { if ((rg.cote ?? 1) < 0) { t0 = x.t - x.demi; dir = -1; L = t0 } else { t0 = x.t + x.demi; L = (al.w ?? 0) - t0 } }
        const u: [number, number] = [U[0] * dir, U[1] * dir]
        const S: [number, number] = [s0[0] + U[0] * t0 + (n[0] * (al.h ?? 4)) / 2, s0[1] + U[1] * t0 + (n[1] * (al.h ?? 4)) / 2]
        return { S, Sr: S, u, n, r: al.r ?? 0, L: net(L), Lr: net(L), al, accroche: !!x, P: null as number[] | null }
    }
    const a = rad(rg.r), u: [number, number] = [Math.cos(a), Math.sin(a)], n: [number, number] = [-Math.sin(a), Math.cos(a)]
    const S: [number, number] = [(rg.x ?? 0) - (u[0] * (rg.w ?? 0)) / 2 - (n[0] * (rg.h ?? PROF)) / 2, (rg.y ?? 0) - (u[1] * (rg.w ?? 0)) / 2 - (n[1] * (rg.h ?? PROF)) / 2]
    return { S, Sr: S, u, n, r: rg.r ?? 0, L: rg.w ?? 0, Lr: rg.w ?? 0, al: null as El | null, accroche: false, P: null as number[] | null }
}
const sensTxt = (v: number[], m: boolean) => (Math.abs(v[0]) >= Math.abs(v[1]) ? (v[0] > 0 ? (m ? "la droite" : "droit") : (m ? "la gauche" : "gauche")) : v[1] > 0 ? (m ? "le bas" : "bas") : m ? "le haut" : "haut")
export function libRang(rg: El, els: El[]) {
    const f = cadreRang(rg, els); if (!f) return ""
    const al = f.al, i = els.filter((e) => e.t === "allee4").findIndex((e) => e.id === al?.id)
    const nom = al ? al.l || "Allée " + (i + 1) : "Rangée"
    if (rg.bout) return `${nom} · au bout ${({ droit: "est", gauche: "ouest", haut: "nord", bas: "sud" } as any)[sensTxt(f.n, false)]}`
    return `${nom} · côté ${sensTxt(f.n, false)}${f.accroche ? " · vers " + sensTxt(f.u, true) : ""}`
}
// rangées « en bout » pour chaque extrémité d'allée qui ne touche pas une autre allée
export function boutsManquants(al: El, els: El[]): El[] {
    const autres = els.filter((x) => x.t === "allee4" && x.id !== al.id).map((x) => croiseAllee(al, x)).filter(Boolean)
    const r: El[] = []
    for (const b of [-1, 1] as const) {
        const t = b > 0 ? al.w ?? 0 : 0
        if (autres.some((x) => Math.abs(x!.t - t) < x!.demi + 1)) continue
        if (els.some((e) => e.t === "rang" && e.a === al.id && e.bout === b)) continue
        r.push({ id: uid(), t: "rang", a: al.id, bout: b, e: 0.5, h: 5, items: [] })
    }
    return r
}
// anciennes rangées de terrain (début + longueur) → rangées accrochées à l'allée principale
function migrer(els0: El[]): [El[], boolean] {
    let fait = els0.some((e) => e.t === "origine")
    const els = els0.filter((e) => e.t !== "origine")
    const r = els.map((e) => {
        if (e.t !== "rang" || !e.a || e.cote != null) return e
        fait = true
        const al = els.find((x) => x.id === e.a), x = al && croisement(al, els)
        const cote: 1 | -1 = x && (e.d ?? 0) + (e.w ?? 0) / 2 < x.t ? -1 : 1
        const { d, w, ...reste } = e
        return { ...reste, cote, items: cote < 0 ? [...(e.items ?? [])].reverse() : e.items }
    })
    // reprise du 30/11 : allées 1 et 2 prolongées de 10 m à l'ouest (place pour de nouveaux stands),
    // allée principale arrêtée 4 m avant la première allée qu'elle croise (elle n'entre plus dans la buvette)
    const r2 = r.map((e) => {
        if (e.t !== "allee4" || (e.maj ?? 0) >= 2) return e
        fait = true
        const a = rad(e.r), u = [Math.cos(a), Math.sin(a)]
        if (/^allée [12]$/i.test(e.l ?? "")) {
            const ouest = u[0] >= 0 ? -1 : 1 // le bout ouest de l'allée
            return { ...e, w: (e.w ?? 0) + 10, x: net((e.x ?? 0) + u[0] * ouest * 5), y: net((e.y ?? 0) + u[1] * ouest * 5), maj: 2 }
        }
        if (/principale/i.test(e.l ?? "")) {
            const ts = r.filter((x) => x.t === "allee4" && x.id !== e.id).map((x) => croiseAllee(e, x)).filter(Boolean).map((x) => x!.t - x!.demi)
            const trop = ts.length ? Math.min(...ts) - 4 : 0
            if (trop > 0.25) return { ...e, w: net((e.w ?? 0) - trop), x: net((e.x ?? 0) + (u[0] * trop) / 2), y: net((e.y ?? 0) + (u[1] * trop) / 2), maj: 2 }
        }
        return { ...e, maj: 2 }
    })
    let r3 = r2
    if (r2.some((e) => e.t === "allee4" && (e.maj ?? 0) < 3)) {
        fait = true
        const allees = r2.filter((e) => e.t === "allee4")
        // les petits traits du DXF qui traînent le long des allées (entre deux lots) disparaissent
        r3 = r2.filter((e) => !(e.t === "trait" && e.pts && allees.some((al) => dansPoly(centre(e), coins({ ...al, h: (al.h ?? 4) + 12 })))))
        for (const al of allees) r3 = [...r3, ...boutsManquants(al, r3)]
        r3 = r3.map((e) => (e.t === "allee4" ? { ...e, maj: 3 } : e))
    }
    // petits traits parasites du DXF (moins de 1,5 m), visibles entre les tables
    const court = (e: El) => e.t === "trait" && !!e.pts && e.pts.length === 2 && Math.hypot(e.pts[1][0] - e.pts[0][0], e.pts[1][1] - e.pts[0][1]) < 1.5
    if (r3.some(court)) { fait = true; r3 = r3.filter((e) => !court(e)) }
    if (r3.some((e) => e.t === "repere" && /barnum/i.test(e.l ?? ""))) { fait = true; r3 = r3.filter((e) => !(e.t === "repere" && /barnum/i.test(e.l ?? ""))) }
    return [r3, fait]
}
const tailleItem = (it: Item): [number, number] => (it.tables ? [longueur(it.tables), PROF] : [it.w ?? 3, it.h ?? 3])
// positions le long de la rangée : les obstacles fixes ne bougent pas, les stands passent par-dessus
export function disposer(rg: El, els?: El[]) {
    const e = rg.e ?? 0, items = rg.items ?? []
    const Lr = rg.a && els ? cadreRang(rg, els)?.L ?? 0 : rg.w ?? 0
    const fixes = items.filter((i) => i.fixe != null).map((i) => [i.fixe!, i.fixe! + tailleItem(i)[0]])
    let cur = 0
    const out = items.map((it) => {
        const [w, h] = tailleItem(it)
        if (it.fixe != null) return { it, s: it.fixe, w, h }
        let s = cur, bouge = true
        while (bouge) { bouge = false; for (const [a, b] of fixes) if (s < b - 0.001 && s + w > a + 0.001) { s = b + e; bouge = true } }
        cur = net(s + w + e)
        return { it, s: net(s), w, h }
    })
    const fin = out.reduce((m, o) => Math.max(m, o.s + o.w), 0)
    return { out, fin: net(fin), reste: net(Lr - fin), L: Lr }
}
// remplace les rangées par leurs stands, pour l'affichage et les calculs
export function deplier(els: El[]): El[] {
    const res: El[] = []
    for (const e of els) {
        if (e.t === "terrain") continue
        if (e.t !== "rang") { res.push(e.t === "emp" && !e.n ? { ...e, libre: true } : e); continue }
        const f = cadreRang(e, els); if (!f) continue
        const { out, fin } = disposer(e, els)
        const prof = Math.max(e.a ? 1 : PROF, ...out.map((o) => o.h)), deb = fin > f.L + 0.001
        const rail = (L: number, h: number): El => ({ id: e.id, t: "rail", x: f.Sr[0] + (f.u[0] * L) / 2 + (f.n[0] * h) / 2, y: f.Sr[1] + (f.u[1] * L) / 2 + (f.n[1] * h) / 2, w: L, h, r: f.r, deb, z: e.a ? "Terrain de sport" : undefined })
        res.push(rail(Math.max(f.Lr, 0.5), e.a ? prof : PROF))
        for (const o of out) {
            const it = o.it, cx = f.S[0] + f.u[0] * (o.s + o.w / 2) + (f.n[0] * o.h) / 2, cy = f.S[1] + f.u[1] * (o.s + o.w / 2) + (f.n[1] * o.h) / 2
            const v: El = { id: e.id + "/" + it.id, t: it.tables || it.vide ? "table" : it.l ? "repere" : "emp", vide: it.vide, x: cx, y: cy, w: o.w, h: o.h, r: f.r, n: it.n, l: it.l, rang: e.id, item: it.id, z: e.a ? "Terrain de sport" : undefined, deb: deb && o.s + o.w > f.L + 0.001, libre: !it.n && !it.l, obst: !!it.l }
            if (it.tables) { v.v = valeur(it.tables); let s = 0; v.seps = it.tables.slice(0, -1).map((t) => (s = net(s + LONG[t]))) }
            res.push(v)
        }
    }
    return res
}

// ——— dessin ———
type Style = { fond: string; trait: string; table: string; allee: string; emp: string; texte: string; discret: string; choix: string; repere: string; alerte: string }
const ECRAN: Style = { fond: "#0b0b0b", trait: "#f2f2f2", table: "rgba(255,255,255,0.10)", allee: "rgba(120,170,230,0.16)", emp: "rgba(255,255,255,0.05)", texte: "#ffffff", discret: "rgba(255,255,255,0.5)", choix: "#9bbd8a", repere: "rgba(255,200,120,0.14)", alerte: "#e08a73" }
// version du plan à l’écran pour le thème clair (option « Affichage » du profil)
const ECRAN_CLAIR: Style = { fond: "#fbf8f2", trait: "#1d1612", table: "rgba(29,22,18,0.09)", allee: "rgba(70,120,190,0.14)", emp: "rgba(29,22,18,0.04)", texte: "#1d1612", discret: "rgba(29,22,18,0.55)", choix: "#4a6b3b", repere: "rgba(200,140,40,0.16)", alerte: "#b5543a" }
const ecran = (): Style => (typeof document !== "undefined" && document.documentElement.classList.contains("acs-clair") ? ECRAN_CLAIR : ECRAN)
const PAPIER: Style = { fond: "#ffffff", trait: "#111111", table: "#e6e6e6", allee: "#eef3f9", emp: "#ffffff", texte: "#111111", discret: "#555555", choix: "#111111", repere: "#f7efe2", alerte: "#c0392b" }
const ORDRE = ["salle", "allee4", "allee", "rail", "emp", "repere", "table", "trait", "fleche", "texte", "origine"]

function dessin(els: El[], noms: Record<string, string>, s: Style, o: { echelle: number; choisis?: Set<string>; surbrillance?: string | null; papier?: boolean; rails?: boolean }) {
    const k = 1 / o.echelle
    const out: React.ReactNode[] = []
    const tries = [...els].sort((a, b) => ORDRE.indexOf(a.t) - ORDRE.indexOf(b.t))
    let alleesFaites = false
    for (const e of tries) {
        if (e.t === "allee4") {
            // toutes les allées en un seul contour : traits d'abord, puis l'intérieur par-dessus (les traits aux croisements disparaissent)
            if (alleesFaites) continue
            alleesFaites = true
            const al = tries.filter((x) => x.t === "allee4")
            for (const a of al) { const c = o.choisis?.has(a.id); out.push(<polygon key={"c" + a.id} points={coins(a).map((p) => p.join(",")).join(" ")} fill="none" stroke={c ? s.choix : s.trait} strokeWidth={(c ? 4 : 2) * k} strokeDasharray={`${6 * k} ${4 * k}`} style={{ pointerEvents: "none" }} />) }
            for (const a of al) out.push(<polygon key={a.id} data-id={a.id} points={coins(a).map((p) => p.join(",")).join(" ")} fill={o.papier ? "#ffffff" : s.fond} stroke="none" />)
            continue
        }
        const ch = o.choisis?.has(e.id), sur = !!o.surbrillance && e.n === o.surbrillance
        const st = ch || sur ? s.choix : e.deb ? s.alerte : s.trait
        const sw = (ch || sur ? 2.4 : e.t === "salle" ? 1.8 : 1) * k
        const pts = coins(e).map((p) => p.join(",")).join(" ")
        if (e.t === "trait") { out.push(<polyline key={e.id} data-id={e.id} points={pts} fill="none" stroke={st} strokeWidth={sw * 1.4} />); continue }
        if (e.t === "fleche") {
            const [a, b] = e.pts ?? [[0, 0], [1, 0]], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), L = 0.9
            out.push(<g key={e.id} data-id={e.id}><line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={st} strokeWidth={sw * 1.6} strokeDasharray="0.5 0.3" />
                <polygon points={[b, [b[0] - L * Math.cos(ang - 0.45), b[1] - L * Math.sin(ang - 0.45)], [b[0] - L * Math.cos(ang + 0.45), b[1] - L * Math.sin(ang + 0.45)]].map((p) => p.join(",")).join(" ")} fill={st} /></g>)
            continue
        }
        if (e.t === "texte") { out.push(<text key={e.id} data-id={e.id} x={e.x} y={e.y} fill={ch ? s.choix : s.texte} fontSize={e.h || 1.2} fontFamily="Poppins, sans-serif" textAnchor="middle" dominantBaseline="central" transform={`rotate(${e.r ?? 0} ${e.x} ${e.y})`}>{e.l || "Texte"}</text>); continue }
        if (e.t === "rail") {
            // la rangée : discrète, sauf si elle déborde ou si elle est choisie
            out.push(<polygon key={e.id} data-id={e.id} points={pts} fill="transparent" stroke={ch ? s.choix : e.deb ? s.alerte : s.discret} strokeWidth={(ch ? 2 : 0.8) * k} strokeDasharray={`${4 * k} ${4 * k}`} opacity={ch || e.deb ? 1 : o.papier || !o.rails ? 0 : 0.5} />)
            continue
        }
        const fill = e.libre ? "transparent" : e.t === "table" ? s.table : e.t === "allee" ? s.allee : e.t === "emp" ? s.emp : e.t === "repere" ? s.repere : "none"
        const dash = e.t === "allee4" ? "0.6 0.4" : e.t === "allee" ? "0.25 0.2" : e.libre ? `${3 * k} ${3 * k}` : undefined
        out.push(<polygon key={e.id} data-id={e.id} points={pts} fill={e.vide ? "transparent" : fill} stroke={e.libre && !ch ? s.discret : st} strokeWidth={sw} strokeDasharray={dash} opacity={e.vide && !ch ? (o.papier ? 0 : 0.45) : 1} />)
        // limites entre les tables d'un même stand : pointillé
        if (e.seps?.length) {
            const a = rad(e.r), u = [Math.cos(a), Math.sin(a)], n = [-Math.sin(a), Math.cos(a)], h = (e.h ?? 0) / 2
            const x0 = (e.x ?? 0) - (u[0] * (e.w ?? 0)) / 2, y0 = (e.y ?? 0) - (u[1] * (e.w ?? 0)) / 2
            for (const p of e.seps) out.push(<line key={e.id + p} x1={x0 + u[0] * p - n[0] * h} y1={y0 + u[1] * p - n[1] * h} x2={x0 + u[0] * p + n[0] * h} y2={y0 + u[1] * p + n[1] * h} stroke={e.libre ? s.discret : st} strokeWidth={0.8 * k} strokeDasharray={`${2.5 * k} ${2.5 * k}`} style={{ pointerEvents: "none" }} />)
        }
    }
    // libellés
    for (const e of tries) {
        if (e.pts || e.t === "texte" || e.t === "trait" || e.t === "fleche" || e.t === "rail" || e.t === "origine") continue
        const [cx, cy] = centre(e), w = e.w ?? 0, h = e.h ?? 0
        const rot = (() => { let r = e.r ?? 0; if (h > w) r += 90; r = ((r + 180) % 360 + 360) % 360 - 180; if (r > 90) r -= 180; if (r < -90) r += 180; return r })()
        const lignes: string[] = []
        let taille = Math.max(0.35, Math.min(0.9, Math.min(Math.max(w, h) / 9, Math.min(w, h) / 3.2)))
        if (e.t === "table") {
            if (e.libre) { if (o.papier) continue; lignes.push(e.vide ? "sans table" : "libre"); taille = 0.3 }
            else if (e.n) { lignes.push(e.n); taille = 0.45 }
        } else if (e.t === "emp") {
            if (e.n) lignes.push(e.n); if (e.n && noms[e.n]) lignes.push(noms[e.n]); else if (e.libre) lignes.push("libre")
            lignes.push(`${nf(w)} × ${nf(h)} m`)
        } else if (e.t === "repere") { lignes.push(e.l || "Repère"); if (e.n) lignes.push(e.n + (noms[e.n] ? " · " + noms[e.n] : "")) }
        else if (e.t === "salle") { if (!e.l) continue; lignes.push(e.l) }
        else if (e.t === "allee4") {
            const cuts = tries.filter((x) => x.t === "allee4" && x.id !== e.id).map((x) => croiseAllee(e, x)).filter(Boolean).flatMap((x) => [x!.t - x!.demi, x!.t + x!.demi]).sort((a, b) => a - b)
            const bornes = [0, ...cuts, w]
            let m = 0, g = 0; for (let i = 0; i + 1 < bornes.length; i += 2) if (bornes[i + 1] - bornes[i] > g) { g = bornes[i + 1] - bornes[i]; m = (bornes[i] + bornes[i + 1]) / 2 }
            const a = rad(e.r), lx = (e.x ?? 0) + Math.cos(a) * (m - w / 2), ly = (e.y ?? 0) + Math.sin(a) * (m - w / 2)
            out.push(<text key={"l" + e.id} x={lx} y={ly} fill={s.discret} fontSize={0.8} fontFamily="Poppins, sans-serif" textAnchor="middle" dominantBaseline="central" transform={`rotate(${rot} ${lx} ${ly})`} style={{ pointerEvents: "none" }}>{(e.l ? e.l + " · " : "") + `${nf(Math.min(w, h))} m`}</text>)
            continue
        }
        else continue
        if (!lignes.length) continue
        const discret = e.t === "salle" || e.t === "allee4" || e.libre
        out.push(<text key={"l" + e.id} x={cx} y={cy} fill={discret ? s.discret : s.texte} fontSize={e.t === "salle" ? 1.1 : taille} fontFamily="Poppins, sans-serif" textAnchor="middle" transform={`rotate(${rot} ${cx} ${cy})`} style={{ pointerEvents: "none" }}>
            {lignes.map((t, i) => <tspan key={i} x={cx} dy={i === 0 ? `${-(lignes.length - 1) * 0.6 + 0.35}em` : "1.2em"} fontWeight={i === 0 && e.n ? 700 : 400}>{t}</tspan>)}</text>)
    }
    // nom de l'exposant le long de son stand en salle
    for (const e of tries) {
        if (e.t !== "table" || !e.n || !noms[e.n]) continue
        const a = rad(e.r), n = [-Math.sin(a), Math.cos(a)], [cx, cy] = centre(e)
        let rot = e.r ?? 0; rot = ((rot + 180) % 360 + 360) % 360 - 180; const inv = rot > 90 || rot < -90; if (inv) rot += 180
        const x = cx - n[0] * 0.75, y = cy - n[1] * 0.75
        out.push(<text key={"g" + e.id} x={x} y={y} fill={s.discret} fontSize={0.38} fontFamily="Poppins, sans-serif" textAnchor="middle" dominantBaseline="central" transform={`rotate(${rot} ${x} ${y})`} style={{ pointerEvents: "none" }}>{noms[e.n]}</text>)
    }
    return out
}

// ——— impression A3 paysage ———
function imprimer(els: El[], vus: El[], noms: Record<string, string>, demandes: Demande[], edition: number) {
    const pages: { titre: string; els: El[]; cotes?: boolean }[] = []
    const visibles = vus.filter((e) => e.t !== "rail" && !(e.libre && e.t === "emp"))
    pages.push({ titre: "Vue d’ensemble", els: visibles })
    const parZone = (z: string) => visibles.filter((e) => (e.t === "salle" ? e.l === z : zoneDe(e, vus) === z && e.t !== "allee4"))
    const petite = parZone("Petite salle"), entre = visibles.filter((e) => e.t === "emp" && zoneDe(e, vus) === "Entre les salles")
    if (petite.length) pages.push({ titre: "Petite salle et entre les salles", els: [...petite, ...entre] })
    const grande = parZone("Grande salle"); if (grande.length) pages.push({ titre: "Grande salle", els: grande })
    const surT = visibles.filter((e) => e.z === "Terrain de sport" && (e.rang || e.t === "emp"))
    const bt = boite([...surT, ...els.filter((e) => e.t === "allee4")])
    const terrain = visibles.filter((e) => { if (e.t === "salle" || e.t === "table" || e.t === "allee") return false; const [x, y] = centre(e); return x > bt.x0 - 3 && x < bt.x1 + 3 && y > bt.y0 - 3 && y < bt.y1 + 3 })
    if (surT.length) pages.push({ titre: "Terrain de sport", els: terrain, cotes: true })
    const W = 400, H = 260
    const svg = (p: { titre: string; els: El[]; cotes?: boolean }) => {
        const b = boite(p.els), m = 2
        const ech = Math.min(W / (b.x1 - b.x0 + 2 * m), (H - 14) / (b.y1 - b.y0 + 2 * m))
        const vb = `${b.x0 - m} ${b.y0 - m} ${b.x1 - b.x0 + 2 * m} ${b.y1 - b.y0 + 2 * m}`
        let grille = ""
        for (let x = Math.ceil(b.x0 - m); x <= b.x1 + m; x++) grille += `<line x1="${x}" y1="${b.y0 - m}" x2="${x}" y2="${b.y1 + m}" stroke="${x % 5 ? "#eee" : "#d4d4d4"}" stroke-width="${0.25 / ech}"/>`
        for (let y = Math.ceil(b.y0 - m); y <= b.y1 + m; y++) grille += `<line x1="${b.x0 - m}" y1="${y}" x2="${b.x1 + m}" y2="${y}" stroke="${y % 5 ? "#eee" : "#d4d4d4"}" stroke-width="${0.25 / ech}"/>`
        const corps = svgTexte(dessin(p.els, noms, PAPIER, { echelle: ech * 3.78, papier: true }))
        let tableau = "", points = ""
        if (p.cotes) {
            const allees = els.filter((e) => e.t === "allee4")
            const nomA = (al: El, i: number) => al.l || `Allée ${i + 1}`
            const ls: { n: string; nom: string; al: string; cote: string; de: number; w: number; h: number }[] = []
            for (const rg of els.filter((e) => e.t === "rang" && e.a)) {
                const i = allees.findIndex((x) => x.id === rg.a), f = cadreRang(rg, els); if (i < 0 || !f) continue
                const lib = libRang(rg, els).split(" · ").slice(1).join(" · ")
                for (const o of disposer(rg, els).out) {
                    if (o.it.tables || (!o.it.n && !o.it.l)) continue
                    ls.push({ n: o.it.n || o.it.l!, nom: o.it.n ? noms[o.it.n] || "" : "", al: nomA(allees[i], i), cote: lib, de: rg.bout ? -1 : o.s, w: o.w, h: o.h })
                    if (rg.bout) continue
                    // point d'accroche du lot : son angle côté allée principale, au bord de l'allée
                    const px = f.S[0] + f.u[0] * o.s, py = f.S[1] + f.u[1] * o.s
                    points += `<circle cx="${px}" cy="${py}" r="0.3" fill="#c0392b"/><text x="${px + f.u[0] * 0.5 - f.n[0] * 0.5}" y="${py + f.u[1] * 0.5 - f.n[1] * 0.5}" font-size="0.6" fill="#c0392b" font-family="Poppins" text-anchor="middle" dominant-baseline="central">${nf(o.s)}</text>`
                }
                if (rg.bout && f.P && disposer(rg).out.some((o) => o.it.n || o.it.l)) points += `<circle cx="${f.P[0]}" cy="${f.P[1]}" r="0.3" fill="#c0392b"/><text x="${f.P[0] - f.n[0] * 0.8}" y="${f.P[1] - f.n[1] * 0.8}" font-size="0.6" fill="#c0392b" font-family="Poppins" text-anchor="middle" dominant-baseline="central">axe</text>`
            }
            ls.sort((a, b) => a.al.localeCompare(b.al) || a.cote.localeCompare(b.cote) || a.de - b.de)
            tableau = `<div class="cotes"><p><b>Traçage.</b> Chaque lot s’accroche par son angle côté allée principale (point rouge sur le plan) : on mesure le long du bord de l’allée depuis le bord de l’allée principale, puis la façade en s’éloignant, et la profondeur vers l’extérieur. Un lot en bout d’allée se centre sur l’axe de l’allée (point « axe »).</p>
<table><tr><th>Stand</th><th>Exposant</th><th>Allée</th><th>Côté</th><th>Accroche : à … m de l’allée principale</th><th>Façade (m)</th><th>Profondeur (m)</th></tr>${ls.map((l) => `<tr><td>${esc(l.n)}</td><td>${esc(l.nom)}</td><td>${esc(l.al)}</td><td>${l.cote}</td><td>${l.de < 0 ? "en bout, centré sur l’axe" : nf(l.de)}</td><td>${nf(l.w)}</td><td>${nf(l.h)}</td></tr>`).join("")}</table></div>`
        }
        const barre = `<g transform="translate(${b.x0 - m + 1} ${b.y1 + m - 1})"><rect width="5" height="0.25" fill="#111"/><rect x="5" width="5" height="0.25" fill="#fff" stroke="#111" stroke-width="${0.15 / ech}"/><text y="-0.4" font-size="${3 / ech}" font-family="Poppins">0</text><text x="5" y="-0.4" font-size="${3 / ech}" font-family="Poppins" text-anchor="middle">5 m</text><text x="10" y="-0.4" font-size="${3 / ech}" font-family="Poppins" text-anchor="middle">10 m</text></g>`
        return `<section><h1>Salon des plantes ${edition} · ${esc(p.titre)}</h1><p class="s">Échelle ≈ 1/${Math.round(1000 / ech)} · grille de 1 m · cotes au 0,5 m · imprimé le ${new Date().toLocaleDateString("fr-FR")}</p>
<svg viewBox="${vb}" width="${(b.x1 - b.x0 + 2 * m) * ech}mm" height="${(b.y1 - b.y0 + 2 * m) * ech}mm" xmlns="http://www.w3.org/2000/svg">${grille}${corps}${points}${barre}</svg>${tableau}</section>`
    }
    const liste = `<section><h1>Salon des plantes ${edition} · Exposants par stand</h1><table class="l"><tr><th>Stand</th><th>Exposant</th><th>Zone</th><th>Tables</th><th>m²</th></tr>${demandes.filter((d) => d.stand).sort((a, b) => triStand(a.stand!, b.stand!)).map((d) => `<tr><td>${esc(d.stand!)}</td><td>${esc(d.nom)}</td><td>${esc(d.zone_attribuee || d.zone_1 || "")}</td><td>${d.tables_attribuees ?? d.tables ?? ""}</td><td>${d.metres_attribues ?? d.metres ?? ""}</td></tr>`).join("")}</table></section>`
    const w = window.open("", "_blank"); if (!w) return
    w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Plan du salon ${edition}</title><style>
@page{size:A3 landscape;margin:10mm} body{margin:0;font-family:Poppins,Arial,sans-serif;color:#111}
section{page-break-after:always;break-after:page} section:last-child{page-break-after:auto}
h1{font-size:16pt;margin:0 0 2mm} .s{font-size:9pt;color:#555;margin:0 0 3mm} svg{display:block;max-width:400mm;max-height:250mm}
.cotes{font-size:8.5pt;margin-top:3mm} table{border-collapse:collapse;width:100%} tr{break-inside:avoid} th,td{border:1px solid #bbb;padding:1mm 2mm;text-align:left;font-size:8.5pt}
table.l td,table.l th{font-size:10pt}
</style></head><body>${pages.map(svg).join("")}${liste}<script>window.onload=function(){setTimeout(function(){window.print()},300)}</script></body></html>`)
    w.document.close()
}
const esc = (s: string) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!))
function svgTexte(nodes: React.ReactNode[]): string {
    const attr = (k: string) => ({ strokeWidth: "stroke-width", strokeDasharray: "stroke-dasharray", fontSize: "font-size", fontFamily: "font-family", fontWeight: "font-weight", textAnchor: "text-anchor", dominantBaseline: "dominant-baseline" } as any)[k] ?? k
    const un = (n: any): string => {
        if (n == null || n === false) return ""
        if (typeof n === "string" || typeof n === "number") return esc(String(n))
        if (Array.isArray(n)) return n.map(un).join("")
        const { children, style, ...p } = n.props ?? {}
        const a = Object.entries(p).filter(([k, v]) => v !== undefined && k !== "data-id").map(([k, v]) => `${attr(k)}="${esc(String(v))}"`).join(" ")
        return `<${n.type} ${a}>${un(children)}</${n.type}>`
    }
    return nodes.map(un).join("")
}

// rangées d'une zone, dans l'ordre de visite
function rangsEnOrdre(els: El[], zone: string) {
    const vus = deplier(els)
    const rails = vus.filter((v) => v.t === "rail" && zoneDe(v, vus) === zone)
    if (zone === "Terrain de sport") {
        const al = els.filter((e) => e.t === "allee4").map((e) => e.id)
        return rails.map((v) => els.find((e) => e.id === v.id)!).sort((a, b) => al.indexOf(a.a!) - al.indexOf(b.a!) || (a.c ?? 1) - (b.c ?? 1) || (a.d ?? 0) - (b.d ?? 0))
    }
    const vert = rails.filter((v) => Math.abs(Math.cos(rad(v.r))) < 0.5).length > rails.length / 2
    const cle = (v: El) => (vert ? [Math.round(v.x! / 2), v.y!] : [Math.round(v.y! / 2), v.x!])
    return rails.sort((a, b) => cle(a)[0] - cle(b)[0] || cle(a)[1] - cle(b)[1]).map((v) => els.find((e) => e.id === v.id)!)
}
// remplit le reste d'une rangée de salle avec des tables libres
function completer(items: Item[], rg: El): Item[] {
    const tt = rg.tt ?? "p", base = items.filter((i) => !(i.tables && !i.n && !i.l))
    const tmp = { ...rg, items: base }
    let reste = disposer(tmp).reste
    const libres: Item[] = []
    while (reste >= LONG[tt] - 0.001) { libres.push({ id: uid(), tables: [tt] }); reste = net(reste - LONG[tt]) }
    if (reste >= LONG.p - 0.001) libres.push({ id: uid(), tables: ["p"] })
    return [...base, ...libres]
}

export default function PlanSalon({ client, etroit }: { client: any; etroit: boolean }) {
    const [edition, setEdition] = React.useState<number | null>(null)
    const [editions, setEditions] = React.useState<number[]>([])
    const [els, setEls] = React.useState<El[] | null>(null)
    const [vide, setVide] = React.useState(false)
    const [demandes, setDemandes] = React.useState<Demande[]>([])
    const [choix, setChoix] = React.useState<Set<string>>(new Set())
    const [surb, setSurb] = React.useState<string | null>(null)
    const [msg, setMsg] = React.useState<{ t: string; err?: boolean } | null>(null)
    const [etat, setEtat] = React.useState("")
    const [vue, setVue] = React.useState({ x: -2, y: -2, w: 110 })
    const [mode, setMode] = React.useState<"placer" | "disposer">("placer")
    const [plein, setPlein] = React.useState(false)
    const [aPlacer, setAPlacer] = React.useState<string | null>(null)
    const [nsExp, setNsExp] = React.useState("") // nouveau stand : exposant choisi
    const [nsNb, setNsNb] = React.useState(1) // nouveau stand : nombre de tables
    const pleinRef = React.useRef<HTMLDivElement>(null)
    const histo = React.useRef<El[][]>([])
    const svgRef = React.useRef<SVGSVGElement>(null)
    const cadreRef = React.useRef<HTMLDivElement>(null)
    const [taille, setTaille] = React.useState({ w: 900, h: 600 })
    const minuterie = React.useRef<any>(null)

    React.useEffect(() => {
        ;(async () => {
            const r = await client.from("salon_reglages").select("edition").order("edition", { ascending: false }).limit(1)
            const p = await client.from("salon_plans").select("edition").order("edition", { ascending: false })
            if (p.error) return setMsg({ t: "Le plan n’est pas encore activé dans la base : " + p.error.message, err: true })
            // le plan suit l'édition en cours du salon (la plus récente des réglages) ; les plans des années passées restent consultables
            const encours = r.data?.[0]?.edition ?? new Date().getFullYear()
            const eds = [...new Set([encours, ...(p.data ?? []).map((x: any) => x.edition).filter((e: number) => e <= encours)])].sort((a, b) => b - a)
            setEditions(eds); setEdition(encours)
        })()
    }, [client])
    React.useEffect(() => {
        if (edition == null) return
        setEls(null); setChoix(new Set()); histo.current = []
        ;(async () => {
            const [p, d] = await Promise.all([
                client.from("salon_plans").select("elements").eq("edition", edition).maybeSingle(),
                client.from("demandes_salon").select("id,nom,profil,zone_attribuee,zone_1,tables,tables_attribuees,metres,metres_attribues,stand").eq("edition", edition).eq("statut", "acceptee").order("nom"),
            ])
            setDemandes(d.data ?? [])
            const [e, migre] = migrer((p.data?.elements as El[]) ?? [])
            setVide(!p.data); setEls(e); cadrer(deplier(e))
            if (migre) enregistrer(e)
        })()
    }, [edition, client])
    React.useEffect(() => {
        const el = cadreRef.current; if (!el || typeof ResizeObserver === "undefined") return
        const ro = new ResizeObserver(() => setTaille({ w: el.clientWidth, h: el.clientHeight })); ro.observe(el); return () => ro.disconnect()
    }, [els === null])
    const basculerPlein = () => {
        const el: any = pleinRef.current, doc: any = document
        if (!plein) { setPlein(true); try { el?.requestFullscreen?.().catch(() => {}) } catch {} }
        else { setPlein(false); try { if (doc.fullscreenElement) doc.exitFullscreen?.() } catch {} }
    }
    React.useEffect(() => { const f = () => { if (!(document as any).fullscreenElement) setPlein((p) => p && false) }; document.addEventListener("fullscreenchange", f); return () => document.removeEventListener("fullscreenchange", f) }, [])
    const tailleRef = React.useRef(taille); tailleRef.current = taille
    const cadrer = (e: El[] = vus) => {
        const b = boite(e), t = tailleRef.current, ratio = t.h / Math.max(1, t.w)
        const w = Math.max(20, b.x1 - b.x0 + 6, (b.y1 - b.y0 + 6) / ratio)
        setVue({ x: (b.x0 + b.x1) / 2 - w / 2, y: (b.y0 + b.y1) / 2 - (w * ratio) / 2, w })
    }
    // le plan est recentré à l'ouverture, au plein écran et quand la fenêtre change de taille
    React.useEffect(() => { if (!els) return; const t = setTimeout(() => cadrer(), 120); return () => clearTimeout(t) }, [plein, taille.w, taille.h, els === null, edition])

    const enregistrer = (e: El[]) => {
        clearTimeout(minuterie.current); setEtat("Modifications…")
        minuterie.current = setTimeout(async () => {
            const { error } = await client.from("salon_plans").upsert({ edition, elements: e, maj_le: new Date().toISOString() })
            setEtat(error ? "Erreur d’enregistrement : " + error.message : "Enregistré"); if (!error) setVide(false)
        }, 700)
    }
    const changer = (f: (e: El[]) => El[], memo = true) => {
        setEls((av) => { if (!av) return av; if (memo) { histo.current.push(av); if (histo.current.length > 60) histo.current.shift() } const n = f(av); enregistrer(n); return n })
    }
    const annuler = () => { const p = histo.current.pop(); if (p) { setEls(p); enregistrer(p) } }
    const majRang = (id: string, f: (items: Item[], rg: El) => Item[] | void, p: Partial<El> = {}, memo = true) =>
        changer((x) => x.map((e) => { if (e.id !== id) return e; const it = f([...(e.items ?? [])], e); return { ...e, ...p, items: it ?? e.items } }), memo)
    const majItem = (rid: string, iid: string, p: Partial<Item>) => majRang(rid, (its) => its.map((i) => (i.id === iid ? { ...i, ...p } : i)))

    const vus = React.useMemo(() => deplier(els ?? []), [els])
    const noms = React.useMemo(() => { const m: Record<string, string> = {}; for (const d of demandes) if (d.stand) m[d.stand] = d.nom; return m }, [demandes])
    const placees = React.useMemo(() => {
        const t: Record<string, number> = {}, s: Record<string, number> = {}
        for (const e of vus) if (e.n) { if (e.t === "table") t[e.n] = (t[e.n] ?? 0) + (e.v ?? ((e.w ?? 0) > 2.05 ? 2 : 1)); if (e.t === "emp") s[e.n] = (s[e.n] ?? 0) + (e.w ?? 0) * (e.h ?? 0) }
        return { t, s }
    }, [vus])

    const majStand = async (d: Demande, stand: string | null) => {
        setDemandes((x) => x.map((y) => (y.id === d.id ? { ...y, stand } : y)))
        const { error } = await client.from("demandes_salon").update({ stand }).eq("id", d.id)
        if (error) setMsg({ t: error.message, err: true })
    }
    const prochainNumero = () => { const pris = new Set([...demandes.map((d) => d.stand), ...vus.map((e) => e.n)].filter(Boolean).map((s) => cleStand(s!)[0])); let n = 1; while (pris.has(n)) n++; return String(n) }
    const mapNumeros = (f: (n: string) => string | undefined) => changer((x) => x.map((e) => ({ ...e, n: e.n ? f(e.n) : e.n, items: e.items?.map((i) => ({ ...i, n: i.n ? f(i.n) : i.n })) })))

    // ——— poser un exposant sur des places (tables, emplacements) ———
    // s'il était déjà placé ailleurs, son ancienne place redevient libre
    const attribuer = async (id: string, cibles: Set<string> = choix, nbTables?: number) => {
        if (!cibles.size) return
        const d = id ? demandes.find((x) => x.id === id)! : null
        let n: string | undefined
        if (d) { n = d.stand ?? undefined; if (!n) { n = prochainNumero(); await majStand(d, n) } }
        const choisis = vus.filter((v) => cibles.has(v.id))
        const libererAilleurs = (its: Item[]) => n ? its.flatMap((i): Item[] => (i.n === n && !choisis.some((c) => c.item === i.id) ? (i.tables ? i.tables.map((t) => ({ id: uid(), tables: [t] })) : [{ ...i, n: undefined }]) : [i])) : its
        changer((x) => {
            let r = x.map((e) => (cibles.has(e.id) && !e.items ? { ...e, n, w: d && e.t === "emp" ? Math.max(2, r05(besoinM2(d) / (e.h || 5))) : e.w } : n && e.n === n && !cibles.has(e.id) && e.t === "emp" ? { ...e, n: undefined } : e))
            r = r.map((rg) => {
                if (rg.t !== "rang") return rg
                const ids = new Set(choisis.filter((v) => v.rang === rg.id).map((v) => v.item!))
                let items = libererAilleurs(rg.items ?? [])
                if (!ids.size) return { ...rg, items }
                items = items.map((i) => (!ids.has(i.id) ? i : i.vide ? { id: i.id, n, tables: [(i.w ?? 0) >= LONG.g - 0.001 ? "g" : "p"] as ("p" | "g")[] } : { ...i, n, l: undefined, w: d && !i.tables ? Math.max(2, r05(besoinM2(d) / (i.h || rg.h || 5))) : i.w }))
                // en salle : les tables choisies d'une même rangée forment un seul stand
                const tab = items.filter((i) => ids.has(i.id) && i.tables)
                if (tab.length > 1) { const fus = { ...tab[0], tables: tab.flatMap((i) => i.tables!) }; items = items.filter((i) => !ids.has(i.id) || i.id === tab[0].id).map((i) => (i.id === tab[0].id ? fus : i)) }
                // le stand prend le nombre de tables demandé (tables libres voisines prises ou rendues)
                if (d && tab.length && !rg.a) items = ajusterTables(items, tab[0].id, nbTables ?? besoinTables(d), rg)
                // sans exposant : les tables redeviennent des tables libres séparées
                if (!d) items = items.flatMap((i) => (ids.has(i.id) && i.tables ? i.tables.map((t) => ({ id: uid(), tables: [t] })) : [i]))
                return { ...rg, items }
            })
            return r
        })
        if (choisis.length && d) setChoix(new Set(choisis.filter((v) => !v.rang || v.item === choisis.find((c) => c.rang === v.rang)?.item).map((v) => v.id)))
        else setChoix(new Set())
    }
    // place l'exposant choisi dans la liste à l'endroit cliqué
    const placerSur = (v: El, clic?: [number, number]) => {
        const d = demandes.find((x) => x.id === aPlacer); if (!d) return
        if (v.t === "rail") {
            const rg = els!.find((e) => e.id === v.id)
            if (!rg?.a) { setMsg({ t: "En salle, cliquez une table libre.", err: true }); return }
            ;(async () => {
                let n = d.stand ?? undefined; if (!n) { n = prochainNumero(); await majStand(d, n) }
                const h = rg.h ?? 5, it: Item = { id: uid(), n, w: Math.max(2, r05(besoinM2(d) / h)), h }
                changer((x) => x.map((e) => {
                    const items = e.items?.flatMap((i): Item[] => (i.n === n ? (i.tables ? i.tables.map((t) => ({ id: uid(), tables: [t] })) : [{ ...i, n: undefined }]) : [i]))
                    if (e.id === rg.id) {
                        // inséré là où l'on a cliqué dans la rangée
                        const f = cadreRang(e, x), its = items ?? []
                        let k = its.length
                        if (f && clic) { const sc = (clic[0] - f.S[0]) * f.u[0] + (clic[1] - f.S[1]) * f.u[1]; const av = disposer({ ...e, items: its }, x).out.filter((o) => o.it.fixe == null && o.s + o.w / 2 < sc).length; const mob = its.filter((i) => i.fixe == null); k = av >= mob.length ? its.length : its.indexOf(mob[av]) }
                        return { ...e, items: [...its.slice(0, k), it, ...its.slice(k)] }
                    }
                    return { ...e, n: e.t === "emp" && e.n === n ? undefined : e.n, items }
                }))
                setChoix(new Set([rg.id + "/" + it.id]))
            })()
            setAPlacer(null); return
        }
        if (v.obst || (v.t !== "table" && v.t !== "emp")) return
        attribuer(d.id, new Set([v.id])); setAPlacer(null)
    }
    // met un stand de salle à n tables (en unités de petites tables), en prenant/rendant des tables libres juste après
    // met un stand de salle à n tables (en petites tables) en prenant les tables libres ou les places vides de la rangée,
    // ou en rendant des tables libres ; la rangée ne dépasse jamais son emprise (il prend ce qui tient)
    const manqueRef = React.useRef(0)
    function ajusterTables(items: Item[], iid: string, n: number, rg: El): Item[] {
        for (let m = n; m >= 1; m--) {
            const r = essaiTables(items, iid, m, rg)
            if (disposer({ ...rg, items: r }).fin <= (rg.w ?? 0) + 0.001 || m === 1) { manqueRef.current = n - m; return r }
        }
        return items
    }
    // nombre de tables (en petites) que le stand peut avoir à sa place, sans toucher aux voisins
    function maxTables(items: Item[], iid: string, rg: El): number {
        let m = 1
        for (let k = 1; k <= 40; k++) { const r = essaiTables(items, iid, k, rg); if (disposer({ ...rg, items: r }).fin <= (rg.w ?? 0) + 0.001) m = k; else break }
        return m
    }
    function essaiTables(items: Item[], iid: string, n: number, rg: El): Item[] {
        const i = items.findIndex((x) => x.id === iid); if (i < 0) return items
        const tables = tablesPour(n, rg.tt ?? "p"), avant = longueur(items[i].tables ?? [])
        let r = items.map((x, k) => (k === i ? { ...x, tables, vide: undefined } : x))
        let aRendre = net(longueur(tables) - avant)
        const prenable = (x: Item) => (x.tables && !x.n && !x.l) || x.vide
        const lg = (x: Item) => (x.vide ? x.w ?? LONG.p : longueur(x.tables!))
        // il ne prend que les places libres collées à lui (d'abord après, puis avant) : les autres stands ne bougent pas
        while (aRendre > 0.001) {
            const pos = r.findIndex((y) => y.id === iid)
            const k = r[pos + 1] && prenable(r[pos + 1]) ? pos + 1 : r[pos - 1] && prenable(r[pos - 1]) ? pos - 1 : -1
            if (k < 0) break
            aRendre = net(aRendre - lg(r[k])); r = r.filter((_, j) => j !== k)
        }
        if (aRendre < -0.001) {
            const pos = r.findIndex((y) => y.id === iid) + 1, ajout: Item[] = []
            let manque = -aRendre; const tt = rg.tt ?? "p"
            while (manque >= LONG[tt] - 0.001) { ajout.push({ id: uid(), tables: [tt] }); manque = net(manque - LONG[tt]) }
            if (manque >= LONG.p - 0.001) { ajout.push({ id: uid(), tables: ["p"] }); manque = net(manque - LONG.p) }
            if (manque > 0.001) ajout.push({ id: uid(), vide: true, w: manque, h: PROF })
            r = [...r.slice(0, pos), ...ajout, ...r.slice(pos)]
        }
        return r
    }
    React.useEffect(() => { if (manqueRef.current > 0) { setMsg({ t: `Plus de place dans cette rangée : il manque ${manqueRef.current} table(s). Libérez ou retirez des tables, ou mettez l’exposant ailleurs.`, err: true }); manqueRef.current = 0 } }, [els])
    // retirer / remettre une table (la place reste dans l'emprise de la rangée)
    const retirerTable = (v: El) => majRang(v.rang!, (its) => its.map((i) => (i.id === v.item ? { id: i.id, vide: true, w: longueur(i.tables ?? ["p"]), h: PROF } : i)))
    const remettreTable = (v: El, t: "p" | "g") => majRang(v.rang!, (its) => its.flatMap((i): Item[] => {
        if (i.id !== v.item) return [i]
        const place = i.w ?? LONG.p, reste = net(place - LONG[t])
        return [{ id: i.id, tables: [t] }, ...(reste > 0.001 ? [{ id: uid(), vide: true, w: reste, h: PROF }] : [])]
    }))

    // ——— ajout d'éléments ———
    const centreVue = (): [number, number] => [r05(vue.x + vue.w / 2), r05(vue.y + (vue.w * taille.h) / taille.w / 2)]
    const ajouter = (base: Partial<El>) => {
        const [cx, cy] = centreVue()
        const e: El = { id: uid(), t: "emp", x: cx, y: cy, w: 3, h: 3, r: 0, ...base } as El
        if (e.t === "fleche" || e.t === "trait") { e.pts = [[cx - 3, cy], [cx + 3, cy]]; delete e.x; delete e.y; delete e.w; delete e.h; delete e.r }
        if (e.t === "rang") e.items = completer([], e)
        changer((x) => [...x, e]); setChoix(new Set([e.id]))
    }
    // crée les rangées manquantes des deux côtés d'une allée (de part et d'autre de l'allée principale)
    const creerRangees = (al: El) => {
        const x = croisement(al, els ?? []), nouvelles: El[] = []
        for (const c of [-1, 1] as const) for (const cote of (x ? [-1, 1] : [1]) as (1 | -1)[])
            if (!(els ?? []).some((e) => e.t === "rang" && e.a === al.id && !e.bout && (e.c ?? 1) === c && (e.cote ?? 1) === cote)) nouvelles.push({ id: uid(), t: "rang", a: al.id, c, cote, e: 0.5, h: 5, items: [] })
        nouvelles.push(...boutsManquants(al, els ?? []))
        if (nouvelles.length) changer((y) => [...y, ...nouvelles])
        setMsg({ t: nouvelles.length ? `${nouvelles.length} rangée(s) créée(s) le long de l’allée.` : "Cette allée a déjà ses rangées." })
    }
    const ajouterItem = (rid: string, it: Partial<Item>, apres?: string) => majRang(rid, (its, rg) => {
        const n: Item = { id: uid(), ...(rg.a ? { w: 3, h: rg.h ?? 5 } : { tables: [rg.tt ?? "p"] }), ...it }
        if (it.l) n.fixe = r05(Math.max(0, disposer(rg, els ?? []).fin + (rg.e ?? 0)))
        const k = apres ? its.findIndex((i) => i.id === apres) + 1 : its.length
        return [...its.slice(0, k), n, ...its.slice(k)]
    })

    // ——— déplacer, tourner, supprimer ———
    const deplacer = (dx: number, dy: number, memo = true) => {
        if (!dx && !dy) return
        changer((x) => x.map((e) => {
            if (!choix.has(e.id)) return e
            if (e.t === "rang" && e.a) return e // une rangée de terrain suit son allée
            if (e.pts) return { ...e, pts: e.pts.map(([a, b]) => [net(a + dx), net(b + dy)] as [number, number]) }
            return { ...e, x: net((e.x ?? 0) + dx), y: net((e.y ?? 0) + dy) }
        }), memo)
    }
    const decaler = (v: El, sens: number) => majRang(v.rang!, (its) => {
        const i = its.findIndex((x) => x.id === v.item); const it = its[i]
        if (it.fixe != null) return its.map((x) => (x.id === it.id ? { ...x, fixe: Math.max(0, r05(it.fixe! + sens * 0.5)) } : x))
        let j = i + sens; while (j >= 0 && j < its.length && its[j].fixe != null) j += sens
        if (j < 0 || j >= its.length) return its
        const r = [...its]; r.splice(i, 1); r.splice(j, 0, it); return r
    })
    const tourner = (deg: number) => {
        const sel = (els ?? []).filter((e) => choix.has(e.id) && !(e.t === "rang" && e.a)); if (!sel.length) return
        const b = boite(sel), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, a = rad(deg)
        const rp = ([x, y]: [number, number]): [number, number] => [net(cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a)), net(cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a))]
        changer((x) => x.map((e) => { if (!choix.has(e.id) || (e.t === "rang" && e.a)) return e; if (e.pts) return { ...e, pts: e.pts.map(rp) }; const [nx, ny] = rp([e.x ?? 0, e.y ?? 0]); return { ...e, x: nx, y: ny, r: ((((e.r ?? 0) + deg) % 360) + 360) % 360 } }))
    }
    const supprimer = () => {
        if (!choix.size) return
        const items = vus.filter((v) => choix.has(v.id) && v.rang)
        changer((x) => {
            const sup = new Set([...choix].filter((id) => !id.includes("/")))
            for (const e of x) if (e.t === "rang" && e.a && sup.has(e.a)) sup.add(e.id)
            return x.filter((e) => !sup.has(e.id)).map((e) => {
                const ids = new Set(items.filter((v) => v.rang === e.id).map((v) => v.item))
                if (!ids.size) return e
                // en salle, un stand supprimé redevient des tables libres
                if (!e.a) return { ...e, items: e.items!.flatMap((i) => (ids.has(i.id) ? (i.tables ? i.tables.map((t) => ({ id: uid(), tables: [t] })) : []) : [i])) }
                return { ...e, items: e.items!.filter((i) => !ids.has(i.id)) }
            })
        })
        setChoix(new Set())
    }

    // ——— automatique ———
    const ordreVisite = (x: El[]) => {
        const ordre: string[] = []
        for (const z of ZONES) {
            if (z === "Entre les salles") { for (const e of x.filter((e) => e.t === "emp" && zoneDe(e, x) === z).sort((a, b) => a.y! - b.y! || a.x! - b.x!)) if (e.n && !estSous(e.n) && !ordre.includes(e.n)) ordre.push(e.n); continue }
            for (const rg of rangsEnOrdre(x, z)) for (const o of disposer(rg, x).out) if (o.it.n && !estSous(o.it.n) && !ordre.includes(o.it.n)) ordre.push(o.it.n)
            for (const e of x.filter((e) => (e.t === "emp" || e.t === "table") && e.n && zoneDe(e, x) === z)) if (!estSous(e.n) && !ordre.includes(e.n!)) ordre.push(e.n!)
        }
        return ordre
    }
    const repartir = () => {
        if (!els) return
        setAPlacer(null)
        if (!window.confirm("Répartir automatiquement les exposants acceptés ? Ceux qui ont déjà une place la gardent (redimensionnée à leur demande), les autres sont ajoutés dans les places libres, puis tout est numéroté dans l’ordre de visite.")) return
        let x = els.map((e) => ({ ...e, items: e.items?.map((i) => ({ ...i })) }))
        const manque: string[] = []
        const dejaPlace = new Set<string>()
        const zoneD = (d: Demande) => d.zone_attribuee || d.zone_1 || ""
        const cle = (d: Demande) => "D:" + d.id // numéro provisoire = la demande
        const parStand = new Map(demandes.filter((d) => d.stand).map((d) => [d.stand!, d]))
        // 1. on garde les places existantes des exposants acceptés (même zone), on libère les autres
        for (const rg of x.filter((e) => e.t === "rang")) {
            const z = zoneDe(deplier(x).find((v) => v.id === rg.id)!, deplier(x))
            rg.items = rg.items!.flatMap((i): Item[] => {
                if (!i.n || estSous(i.n)) return [i]
                const d = parStand.get(i.n)
                if (d && zoneD(d) === z && !dejaPlace.has(d.id)) {
                    dejaPlace.add(d.id)
                    if (i.tables) return [{ ...i, n: cle(d), tables: tablesPour(besoinTables(d), rg.tt ?? "p") }]
                    return [{ ...i, n: cle(d), w: Math.max(2, r05(besoinM2(d) / (i.h || 5))) }]
                }
                return i.tables ? i.tables.map((t) => ({ id: uid(), tables: [t] })) : [{ ...i, n: undefined }]
            })
        }
        for (const e of x) if (e.t === "emp" && e.n && !estSous(e.n)) { const d = parStand.get(e.n); if (d && zoneD(d) === zoneDe(e, x) && !dejaPlace.has(d.id)) { dejaPlace.add(d.id); e.n = cle(d) } else e.n = undefined }
        // 2. les autres exposants
        for (const z of ZONES) {
            const ds = demandes.filter((d) => zoneD(d) === z && !dejaPlace.has(d.id)).sort((a, b) => a.nom.localeCompare(b.nom))
            if (z === "Entre les salles") {
                const libres = x.filter((e) => e.t === "emp" && !e.n && zoneDe(e, x) === z)
                for (const d of ds) { const l = libres.shift(); if (l) { l.n = cle(d); l.w = Math.max(2, r05(besoinM2(d) / (l.h || 5))) } else manque.push(`${d.nom} : pas d’emplacement libre entre les salles`) }
                continue
            }
            const rangs = rangsEnOrdre(x, z).map((r) => x.find((e) => e.id === r.id)!)
            if (z === "Terrain de sport") {
                for (const d of [...ds].sort((a, b) => besoinM2(b) - besoinM2(a))) {
                    let fait = false
                    // a) un emplacement libre déjà tracé
                    // (celui qui change le moins de taille, sans faire déborder sa rangée)
                    let mieux: { it: Item; w: number; ecart: number } | null = null
                    for (const rg of rangs) {
                        const reste = disposer(rg, x).reste
                        for (const it of rg.items!) {
                            if (it.n || it.l || it.tables) continue
                            const w = Math.max(2, r05(besoinM2(d) / (it.h || 5)))
                            if (w - (it.w ?? 0) > reste + 0.001) continue
                            const ecart = Math.abs(w - (it.w ?? 0))
                            if (!mieux || ecart < mieux.ecart) mieux = { it, w, ecart }
                        }
                    }
                    if (mieux) { mieux.it.n = cle(d); mieux.it.w = mieux.w; fait = true }
                    // b) sinon au bout d'une rangée qui a la place
                    if (!fait) for (const rg of rangs.filter((r) => !r.bout)) { const h = rg.h ?? 5, w = Math.max(2, r05(besoinM2(d) / h)); if (disposer({ ...rg, items: rg.items!.filter((i) => i.n || i.l) }, x).reste >= w + (rg.e ?? 0) - 0.001) { rg.items!.push({ id: uid(), n: cle(d), w, h }); fait = true; break } }
                    if (!fait) manque.push(`${d.nom} (${nf(besoinM2(d), 0)} m²) : plus de place le long des allées`)
                }
            } else {
                for (const d of ds) {
                    const n = besoinTables(d); let fait = false
                    for (const rg of rangs) {
                        const tables = tablesPour(n, rg.tt ?? "p"), L = longueur(tables)
                        // une suite de tables libres assez longue
                        const its = rg.items!; let deb = -1, lg = 0
                        for (let k = 0; k < its.length; k++) {
                            const lib = its[k].tables && !its[k].n && !its[k].l
                            if (!lib) { deb = -1; lg = 0; continue }
                            if (deb < 0) deb = k; lg = net(lg + longueur(its[k].tables!))
                            if (lg >= L - 0.001) {
                                rg.items = [...its.slice(0, deb), { id: uid(), n: cle(d), tables }, ...its.slice(k + 1)]
                                rg.items = completer(rg.items, rg); fait = true; break
                            }
                        }
                        if (fait) break
                    }
                    if (!fait) manque.push(`${d.nom} : ${n} table(s), plus de place en ${z}`)
                }
            }
        }
        for (const rg of x.filter((e) => e.t === "rang" && !e.a)) rg.items = completer(rg.items!, rg)
        // sur le terrain, les lots restés libres sont retirés : les stands se resserrent contre l'allée principale
        for (const rg of x.filter((e) => e.t === "rang" && e.a)) rg.items = rg.items!.filter((i) => i.n || i.l)
        // 3. numéros dans l'ordre de visite (en sautant les numéros des sous-stands)
        const ordre = ordreVisite(x).filter((n) => n.startsWith("D:"))
        const bases = new Set(x.flatMap((e) => [e.n, ...(e.items ?? []).map((i) => i.n)]).filter((n) => estSous(n)).map((n) => cleStand(n!)[0]))
        const num = new Map<string, string>(); let k = 1
        for (const c of ordre) { while (bases.has(k)) k++; num.set(c, String(k++)) }
        const f = (n: string) => (n.startsWith("D:") ? num.get(n) : n)
        x = x.map((e) => ({ ...e, n: e.n ? f(e.n) : e.n, items: e.items?.map((i) => ({ ...i, n: i.n ? f(i.n) : i.n })) }))
        changer(() => x)
        for (const d of demandes) { const n = num.get(cle(d)) ?? null; if (n !== d.stand && !estSous(d.stand ?? "")) majStand(d, n) }
        setMsg({ t: manque.length ? "Répartition faite. À reprendre : " + manque.join(" ; ") : "Répartition faite : chaque exposant accepté a sa place. Ajustez à la main si besoin.", err: !!manque.length })
    }
    const renumeroter = () => {
        if (!els || !window.confirm("Renuméroter les stands dans l’ordre de visite (Petite salle, entre les salles, Grande salle, terrain) ? Les numéros des exposants sont mis à jour.")) return
        const ordre = ordreVisite(els)
        const bases = new Set(vus.map((e) => e.n).filter((n) => estSous(n)).map((n) => cleStand(n!)[0]))
        const map = new Map<string, string>(); let k = 1
        for (const n of ordre) { while (bases.has(k)) k++; map.set(n, String(k++)) }
        mapNumeros((n) => map.get(n) ?? n)
        for (const d of demandes) if (d.stand && map.has(d.stand) && map.get(d.stand) !== d.stand) majStand(d, map.get(d.stand)!)
        setMsg({ t: `${map.size} stands renumérotés dans l’ordre de visite. Les sous-stands (21a, 21b…) gardent leur numéro.` })
    }
    const copierDepuis = async (ed: number | null) => {
        let e: El[] = []
        if (ed != null) {
            const p = await client.from("salon_plans").select("elements").eq("edition", ed).maybeSingle()
            const garde = (n?: string) => (estSous(n) ? n : undefined)
            e = migrer((p.data?.elements as El[]) ?? [])[0].map((x) => ({ ...x, n: garde(x.n), items: x.items?.map((i) => ({ ...i, n: garde(i.n) })) }))
        }
        setEls(e); setVide(false); cadrer(deplier(e)); enregistrer(e)
    }

    // ——— souris ———
    const ech = taille.w / vue.w
    const versPlan = (cx: number, cy: number): [number, number] => { const r = svgRef.current!.getBoundingClientRect(); return [vue.x + (cx - r.left) / ech, vue.y + (cy - r.top) / ech] }
    const glisse = React.useRef<{ mode: "deplace" | "vue" | "point" | "item"; x: number; y: number; vx: number; vy: number; fait: number[]; memo: boolean; idx?: number; id?: string } | null>(null)
    // deux doigts sur téléphone ou tablette : pincer pour zoomer, glisser pour se déplacer
    const doigts = React.useRef(new Map<number, [number, number]>())
    const pince = React.useRef<{ d: number; w: number; px: number; py: number } | null>(null)
    const debutPince = () => {
        const [a, b] = [...doigts.current.values()], r = svgRef.current!.getBoundingClientRect()
        const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2
        pince.current = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, w: vue.w, px: vue.x + ((mx - r.left) / r.width) * vue.w, py: vue.y + ((my - r.top) / r.width) * vue.w }
        glisse.current = null
    }
    const zoomer = (f: number) => setVue((v) => { const w = Math.min(400, Math.max(6, v.w * f)), r = (taille.h / taille.w), cx = v.x + v.w / 2, cy = v.y + (v.w * r) / 2; return { x: cx - w / 2, y: cy - (w * r) / 2, w } })
    const down = (ev: React.PointerEvent) => {
        if (!els) return
        try { (ev.currentTarget as Element).setPointerCapture(ev.pointerId) } catch {}
        if (ev.pointerType === "touch") {
            doigts.current.set(ev.pointerId, [ev.clientX, ev.clientY])
            if (doigts.current.size === 2) { debutPince(); return }
            if (doigts.current.size > 2) return
        }
        let id = (ev.target as Element).closest("[data-id]")?.getAttribute("data-id")
        const [px, py] = versPlan(ev.clientX, ev.clientY)
        const poignee = (ev.target as Element).getAttribute("data-poignee")
        if (poignee != null && choix.size === 1) { glisse.current = { mode: "point", x: px, y: py, vx: 0, vy: 0, fait: [0, 0], memo: true, idx: Number(poignee), id: [...choix][0] }; return }
        if (mode === "placer") {
            // en placement, seuls les stands et les places libres réagissent ; le reste du plan est verrouillé
            const v = id ? vus.find((x) => x.id === id) : undefined
            if (aPlacer && v && ev.button === 0) { placerSur(v, [px, py]); return }
            if (!(v && ((v.rang && !v.obst && v.t !== "rail") || v.t === "emp"))) id = null
        }
        if (id && ev.button === 0) {
            const n = new Set(choix)
            if (ev.shiftKey || ev.ctrlKey || ev.metaKey) { n.has(id) ? n.delete(id) : n.add(id) } else if (!n.has(id)) { n.clear(); n.add(id) }
            setChoix(n)
            glisse.current = mode === "placer" && !id.includes("/") ? { mode: "vue", x: ev.clientX, y: ev.clientY, vx: vue.x, vy: vue.y, fait: [0, 0], memo: false }
                : { mode: id.includes("/") ? "item" : "deplace", x: px, y: py, vx: 0, vy: 0, fait: [0, 0], memo: true, id }
        } else {
            if (!ev.shiftKey) setChoix(new Set())
            glisse.current = { mode: "vue", x: ev.clientX, y: ev.clientY, vx: vue.x, vy: vue.y, fait: [0, 0], memo: false }
        }
    }
    const move = (ev: React.PointerEvent) => {
        if (doigts.current.has(ev.pointerId)) doigts.current.set(ev.pointerId, [ev.clientX, ev.clientY])
        const pc = pince.current
        if (pc && doigts.current.size >= 2) {
            const [a, b] = [...doigts.current.values()], r = svgRef.current!.getBoundingClientRect()
            const w = Math.min(400, Math.max(6, (pc.w * pc.d) / (Math.hypot(a[0] - b[0], a[1] - b[1]) || 1)))
            const fx = ((a[0] + b[0]) / 2 - r.left) / r.width, fy = ((a[1] + b[1]) / 2 - r.top) / r.width
            setVue({ x: pc.px - fx * w, y: pc.py - fy * w, w }); return
        }
        const g = glisse.current; if (!g) return
        if (g.mode === "vue") { setVue((v) => ({ ...v, x: g.vx - (ev.clientX - g.x) / ech, y: g.vy - (ev.clientY - g.y) / ech })); return }
        const [px, py] = versPlan(ev.clientX, ev.clientY)
        if (g.mode === "point") {
            const nx = r05(px), ny = r05(py)
            changer((x) => x.map((e) => (e.id === g.id && e.pts ? { ...e, pts: e.pts.map((q, i) => (i === g.idx ? [nx, ny] : q)) as [number, number][] } : e)), g.memo); g.memo = false; return
        }
        if (g.mode === "item") {
            // glisser un stand dans sa rangée : on change son ordre (un obstacle, lui, se déplace au 0,5 m)
            const [rid, iid] = g.id!.split("/"), rg = els!.find((e) => e.id === rid), f = rg && cadreRang(rg, els!); if (!rg || !f) return
            const s = (px - f.S[0]) * f.u[0] + (py - f.S[1]) * f.u[1]
            const it = rg.items!.find((i) => i.id === iid)!
            if (it.fixe != null) { const nf_ = Math.max(0, r05(s - tailleItem(it)[0] / 2)); if (nf_ !== it.fixe) { majRang(rid, (its) => its.map((i) => (i.id === iid ? { ...i, fixe: nf_ } : i)), {}, g.memo); g.memo = false } return }
            const pos = disposer(rg, els!).out.filter((o) => o.it.id !== iid && o.it.fixe == null)
            const k = pos.filter((o) => o.s + o.w / 2 < s).length
            const autres = rg.items!.filter((i) => i.id !== iid), mobiles = autres.filter((i) => i.fixe == null)
            const avant = mobiles[k - 1]?.id, idx = avant ? autres.findIndex((i) => i.id === avant) + 1 : autres.findIndex((i) => i.fixe == null) < 0 ? autres.length : autres.findIndex((i) => i.fixe == null)
            const nv = [...autres.slice(0, idx), it, ...autres.slice(idx)]
            if (nv.map((i) => i.id).join() !== rg.items!.map((i) => i.id).join()) { majRang(rid, () => nv, {}, g.memo); g.memo = false }
            return
        }
        const dx = r05(px - g.x) - g.fait[0], dy = r05(py - g.y) - g.fait[1]
        if (dx || dy) { deplacer(dx, dy, g.memo); g.memo = false; g.fait = [g.fait[0] + dx, g.fait[1] + dy] }
    }
    const up = (ev?: React.PointerEvent) => {
        if (ev) doigts.current.delete(ev.pointerId)
        if (doigts.current.size < 2) pince.current = null
        glisse.current = null
    }
    React.useEffect(() => {
        const el = svgRef.current; if (!el) return
        const roue = (ev: WheelEvent) => {
            ev.preventDefault()
            const r = el.getBoundingClientRect(), f = Math.exp(ev.deltaY * 0.0015)
            setVue((v) => { const w = Math.min(400, Math.max(6, v.w * f)), mx = v.x + ((ev.clientX - r.left) / r.width) * v.w, my = v.y + ((ev.clientY - r.top) / r.width) * v.w; return { x: mx - ((mx - v.x) * w) / v.w, y: my - ((my - v.y) * w) / v.w, w } })
        }
        el.addEventListener("wheel", roue, { passive: false }); return () => el.removeEventListener("wheel", roue)
    }, [els === null])
    const clavier = (ev: React.KeyboardEvent) => {
        const t = (ev.target as HTMLElement).tagName; if (t === "INPUT" || t === "SELECT" || t === "TEXTAREA") return
        const k = ev.key, pas = ev.shiftKey ? 2.5 : 0.5
        const item = choix.size === 1 ? vus.find((v) => choix.has(v.id) && v.rang) : undefined
        if (k === "Escape") { if (aPlacer) setAPlacer(null); else if (choix.size) setChoix(new Set()); else if (plein) basculerPlein(); }
        else if (item && (k === "ArrowLeft" || k === "ArrowRight")) decaler(item, k === "ArrowLeft" ? -1 : 1)
        else if (mode === "placer") { if (k === "Delete" || k === "Backspace") attribuer(""); else if ((ev.ctrlKey || ev.metaKey) && k.toLowerCase() === "z") annuler(); else return }
        else if (k === "ArrowLeft") deplacer(-pas, 0); else if (k === "ArrowRight") deplacer(pas, 0); else if (k === "ArrowUp") deplacer(0, -pas); else if (k === "ArrowDown") deplacer(0, pas)
        else if (k === "Delete" || k === "Backspace") supprimer()
        else if ((ev.ctrlKey || ev.metaKey) && k.toLowerCase() === "z") annuler()
        else if (k.toLowerCase() === "r") tourner(ev.shiftKey ? -90 : 90)
        else return
        ev.preventDefault()
    }

    const cleChoix = [...choix].join()
    React.useEffect(() => { setNsExp(""); setNsNb(1) }, [cleChoix])
    if (msg?.err && !els) return <div style={box}><p style={muted}>{msg.t}</p></div>
    if (!els || edition == null) return <div style={box}><p style={muted}>Chargement du plan…</p></div>

    const sel = vus.filter((e) => choix.has(e.id)), un = sel.length === 1 ? sel[0] : null
    const stocke = un ? els.find((e) => e.id === un.id) : undefined
    const rangDe = un?.rang ? els.find((e) => e.id === un.rang) : stocke?.t === "rang" ? stocke : undefined
    const itemDe = un?.item && rangDe ? rangDe.items!.find((i) => i.id === un.item) : undefined
    const majUn = (p: Partial<El>) => stocke && changer((x) => x.map((e) => (e.id === stocke.id ? { ...e, ...p } : e)))
    const champ = (lib: string, v: number | undefined, f: (n: number) => void, o: { pas?: number; min?: number } = {}) => (
        <label style={{ display: "block" }}><span style={{ ...label, marginBottom: 4 }}>{lib}</span>
            <input type="number" step={o.pas ?? 0.5} min={o.min} value={v == null ? "" : Math.round(v * 100) / 100}
                onChange={(e) => { const n = parseFloat(e.target.value); if (!isNaN(n)) f(o.pas === 1 ? Math.round(n) : Math.max(o.min ?? -1e9, r05(n))) }} style={{ ...input, padding: "8px 10px", fontSize: 14 }} /></label>)
    const groupe: React.CSSProperties = { display: "flex", gap: 6, flexWrap: "wrap" }
    const exposantDe = (n?: string) => (n ? demandes.find((d) => d.stand === n) : undefined)
    const precedente = editions.find((x) => x < edition) ?? edition - 1
    const terrainRang = !!rangDe?.a
    const infoRang = rangDe ? disposer(rangDe, els) : null
    const nomType = un ? (un.rang ? (un.obst ? "Obstacle fixe" : un.t === "table" ? (un.vide ? "Place sans table" : un.libre ? "Table libre" : "Stand (tables)") : un.libre ? "Emplacement libre" : "Stand") : ({ table: "Table", emp: "Emplacement", allee: "Allée vendeurs", allee4: "Allée de 4 m", salle: "Salle", repere: "Repère", fleche: "Flèche", texte: "Texte", trait: "Trait", rail: terrainRang ? "Rangée le long de l’allée" : "Rangée de tables" } as any)[un.t]) : ""

    const nomExp = (n?: string) => (n ? noms[n] : undefined)
    const exposantsTries = [...demandes].sort((a, b) => (a.stand && b.stand ? triStand(a.stand, b.stand) : a.stand ? -1 : b.stand ? 1 : a.nom.localeCompare(b.nom)))
    const enCours = aPlacer ? demandes.find((d) => d.id === aPlacer) : null
    // typographie des panneaux : titre 16, texte 14, informations 12,5 en gris
    const T = { titre: { fontSize: 16, fontWeight: 600, color: C.txt } as React.CSSProperties, corps: { fontSize: 14, color: C.txt } as React.CSSProperties, info: { fontSize: 12.5, color: C.mute, lineHeight: 1.45, margin: 0 } as React.CSSProperties }
    // les cases de la barre de commandes : même hauteur, même police
    const case_: React.CSSProperties = { ...small(), height: 32, boxSizing: "border-box", display: "inline-flex", alignItems: "center", padding: "0 12px", lineHeight: 1, whiteSpace: "nowrap" }
    const caseActive: React.CSSProperties = { ...case_, background: `var(--cb-C-accent, ${C.accent})`, color: `var(--ct-C-accentDark, ${C.accentDark})`, borderColor: `var(--cl-C-accent, ${C.accent})`, fontWeight: 600 }
    // en salle : combien de tables le stand choisi peut avoir ici ; pour une place libre, combien un nouveau stand peut en avoir
    const maxIci = itemDe?.tables && rangDe && !rangDe.a && !un?.libre ? maxTables(rangDe.items!, itemDe.id, rangDe) : 0
    const nouveauIci = un && un.libre && un.t === "table" && rangDe && !rangDe.a && itemDe
        ? { max: maxTables(rangDe.items!.map((i) => (i.id === itemDe.id ? { id: i.id, n: "?", tables: [i.vide ? ((i.w ?? 0) >= LONG.g - 0.001 ? "g" : "p") : (i.tables?.[0] ?? "p")] as ("p" | "g")[] } : i)), itemDe.id, rangDe) } : null
    const hauteur = plein ? "calc(100vh - 200px)" : etroit ? 460 : "min(78vh, 820px)"

    return (
        <div ref={pleinRef} style={plein ? { position: "fixed", inset: 0, zIndex: 3000, background: C.bg, padding: 12, overflow: "auto", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 10, alignContent: "start" } : { display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14, minWidth: 0 }}>
            <div style={{ ...box, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14, minWidth: 0 }}>
                <div><h2 style={{ ...h2, margin: 0 }}>Plan du salon</h2>
                    <p style={muted}>Placez les exposants sur les tables et le long des allées ; tout est au 0,5 m. <span style={{ color: `var(--ct-C-accent, ${C.accent})` }}>{etat}</span></p></div>
                {vide && <div style={{ border: `1px dashed var(--cl-C-accent, ${C.accent})`, padding: 14, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                    <span>Pas encore de plan pour {edition}.</span>
                    <button style={caseActive} onClick={() => copierDepuis(precedente)}>Repartir du plan {precedente}</button>
                    <button style={case_} onClick={() => copierDepuis(null)}>Plan vide</button>
                </div>}
                {msg && <p style={{ ...muted, margin: 0, color: msg.err ? `var(--ct-C-danger, ${C.danger})` : `var(--ct-C-accent, ${C.accent})` }}>{msg.t}</p>}
                {/* une seule ligne de commandes, toutes à la même hauteur */}
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <select value={edition} onChange={(e) => setEdition(Number(e.target.value))} style={{ ...case_, paddingRight: 8, background: `var(--cb-C-bg, ${C.bg})`, colorScheme: "var(--cs-plan, dark)" as any }}>{editions.map((x, i) => <option key={x} value={x}>{x}{i === 0 ? " (en cours)" : ""}</option>)}</select>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", maxWidth: "100%" }}>
                        <button title="Placer les exposants" style={mode === "placer" ? caseActive : case_} onClick={() => { setMode("placer"); setChoix(new Set()); setAPlacer(null) }}>Placer les exposants</button>
                        <button title="Modifier la disposition (allées, rangées, repères)" style={mode === "disposer" ? caseActive : case_} onClick={() => { setMode("disposer"); setChoix(new Set()); setAPlacer(null) }}>Modifier la disposition</button>
                    </div>
                    <span aria-hidden style={{ width: 1, height: 20, background: `var(--cb-C-line, ${C.line})`, margin: "0 4px" }} />
                    {mode === "placer" && <button style={case_} title="Placer automatiquement tous les exposants" onClick={repartir}>Tout placer</button>}
                    {mode === "disposer" && <select value="" onChange={(e) => {
                        const v = e.target.value; e.target.value = ""
                        if (v === "rangp") ajouter({ t: "rang", w: 10.8, h: PROF, tt: "p", e: 0 })
                        else if (v === "rangg") ajouter({ t: "rang", w: 9, h: PROF, tt: "g", e: 0 })
                        else if (v === "allee") ajouter({ t: "allee", w: 10.5, h: 1.5 })
                        else if (v === "allee4") ajouter({ t: "allee4", w: 30, h: 4 })
                        else if (v === "emp") ajouter({ t: "emp", w: 8, h: 5, r: 90, z: "Entre les salles" })
                        else if (v === "fleche") ajouter({ t: "fleche" })
                        else if (v === "texte") ajouter({ t: "texte", w: 4, h: 1, l: "Texte" })
                        else if (v) ajouter({ t: "repere", w: 3, h: 2, l: v })
                    }} style={{ ...case_, background: `var(--cb-C-bg, ${C.bg})`, colorScheme: "var(--cs-plan, dark)" as any }}>
                        <option value="">+ Ajouter…</option>
                        <optgroup label="Salles"><option value="rangp">Rangée de petites tables (1,80)</option><option value="rangg">Rangée de grandes tables (2,25)</option><option value="allee">Allée vendeurs</option></optgroup>
                        <optgroup label="Terrain"><option value="allee4">Allée de 4 m</option></optgroup>
                        <optgroup label="Entre les salles"><option value="emp">Emplacement</option></optgroup>
                        <optgroup label="Repères">{REPERES.map((r) => <option key={r}>{r}</option>)}<option value="fleche">Flèche (cheminement)</option><option value="texte">Texte</option></optgroup>
                    </select>}
                    {mode === "disposer" && <button style={case_} onClick={renumeroter}>Renuméroter</button>}
                    <span style={{ flex: 1 }} />
                    <button style={case_} title="Imprimer en A3 paysage" onClick={() => imprimer(els, vus, noms, demandes, edition)}>Imprimer</button>
                    <button style={{ ...case_, width: 32, padding: 0, justifyContent: "center" }} title={plein ? "Quitter le plein écran" : "Plein écran"} aria-label={plein ? "Quitter le plein écran" : "Plein écran"} onClick={basculerPlein}>
                        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">{plein
                            ? <path d="M6 1v5H1M10 1v5h5M6 15v-5H1M10 15v-5h5" />
                            : <path d="M1 6V1h5M15 6V1h-5M1 10v5h5M15 10v5h-5" />}</svg></button>
                </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: etroit ? "minmax(0, 1fr)" : "minmax(0, 1fr) 320px", gap: 12, alignItems: "start" }}>
                <div ref={cadreRef} tabIndex={0} onKeyDown={clavier} style={{ position: "relative", height: hauteur, background: ecran().fond, border: `1px solid var(--cl-C-line, ${C.line})`, outline: "none", overflow: "hidden", touchAction: "none" }}>
                    <svg ref={svgRef} width="100%" height="100%" viewBox={`${vue.x} ${vue.y} ${vue.w} ${(vue.w * taille.h) / taille.w}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={{ display: "block", userSelect: "none", cursor: aPlacer ? "crosshair" : "default" }}>
                        {mode === "disposer" && <Grille vue={vue} ratio={taille.h / taille.w} ech={ech} />}
                        {dessin(vus, noms, ecran(), { echelle: ech, choisis: choix, surbrillance: surb, rails: mode === "disposer" || !!aPlacer })}
                        {un?.pts && un.pts.map((p, i) => <circle key={i} data-poignee={i} cx={p[0]} cy={p[1]} r={5 / ech} fill={CH.accent} style={{ cursor: "move" }} />)}
                    </svg>
                    {enCours && <div style={{ position: "absolute", left: 10, top: 10, right: 10, background: `var(--cb-C-accent, ${C.accent})`, color: `var(--ct-C-bg, ${C.bg})`, padding: "8px 12px", fontSize: 13, fontFamily: "Poppins, sans-serif", display: "flex", gap: 10, alignItems: "center" }}>
                        <span style={{ flex: 1 }}>Placer <b>{enCours.nom}</b> : cliquez une table libre en salle ou une rangée le long d’une allée du terrain.</span>
                        <button onClick={() => setAPlacer(null)} style={{ ...small(), background: `var(--cb-C-bg, ${C.bg})`, color: `var(--ct-C-txt, ${C.txt})` }}>Annuler</button></div>}
                    <div style={{ position: "absolute", left: 10, bottom: 8, right: 10, color: "var(--ct-rgba-255-255-255-0p5, rgba(255,255,255,0.5))", fontSize: 12, fontFamily: "Poppins, sans-serif", pointerEvents: "none" }}>
                        {mode === "placer" ? "Choisissez un exposant à droite puis cliquez sa place · glisser un stand : le changer de place dans sa rangée · molette, pincement ou + − : zoom · glisser le fond : se déplacer"
                            : "Disposition : déplacer les allées, rangées et repères (au 0,5 m) · Maj + clic : plusieurs · R : tourner · Suppr · Ctrl+Z"}</div>
                    <div style={{ position: "absolute", right: 8, top: enCours ? 54 : 8, display: "flex", gap: 6 }}>
                        <button style={{ ...small(), background: "var(--cb-plan-bouton, #000)", width: 34, padding: 0 }} onClick={() => zoomer(1 / 1.4)} aria-label="Zoomer">+</button>
                        <button style={{ ...small(), background: "var(--cb-plan-bouton, #000)", width: 34, padding: 0 }} onClick={() => zoomer(1.4)} aria-label="Dézoomer">−</button>
                        <button style={{ ...small(), background: "var(--cb-plan-bouton, #000)" }} onClick={() => cadrer()}>Tout voir</button>
                        <button style={{ ...small(), background: "var(--cb-plan-bouton, #000)" }} onClick={annuler} disabled={!histo.current.length}>Défaire</button>
                    </div>
                </div>

                <div style={{ display: "grid", gap: 12, maxHeight: plein ? "calc(100vh - 200px)" : undefined, overflowY: plein ? "auto" : undefined }}>
                    {sel.length > 0 && <div style={{ ...box, padding: 16, display: "grid", gap: 12 }}>
                        <div style={{ display: "grid", gap: 4 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                                <span style={T.titre}>{un ? (un.n ? `Stand ${un.n}` : nomType) : `${sel.length} éléments`}</span>
                                <button onClick={() => setChoix(new Set())} aria-label="Fermer" style={{ background: "none", border: "none", color: `var(--ct-C-mute, ${C.mute})`, cursor: "pointer", fontSize: 14 }}>✕</button>
                            </div>
                            {un?.n && nomExp(un.n) && <span style={T.corps}>{nomExp(un.n)}</span>}
                            {un?.rang && rangDe && <p style={T.info}>{terrainRang ? libRang(rangDe, els) : "Rangée de " + ((rangDe.tt ?? "p") === "g" ? "grandes" : "petites") + " tables"}{terrainRang && infoRang && itemDe && (() => { const o = infoRang.out.find((x) => x.it.id === itemDe.id); return o && !rangDe.bout ? ` · accroche à ${nf(o.s)} m de l’allée principale` : "" })()}</p>}
                        </div>

                        {(sel.some((e) => e.t === "table" || e.t === "emp") && !un?.obst && !nouveauIci) && <label style={{ display: "block" }}><span style={label}>Exposant</span>
                            <select value={(un && exposantDe(un.n)?.id) || ""} onChange={(e) => attribuer(e.target.value)} style={{ ...input, padding: "8px 10px", fontSize: 14 }}>
                                <option value="">— Libre —</option>
                                {exposantsTries.map((d) => <option key={d.id} value={d.id}>{d.stand ? d.stand + " · " : ""}{d.nom}</option>)}
                            </select></label>}

                        {itemDe?.tables && !un?.libre && <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                            <button style={small()} disabled={valeur(itemDe.tables) <= 1} onClick={() => majRang(rangDe!.id, (its) => ajusterTables(its, itemDe.id, valeur(itemDe.tables!) - 1, rangDe!))}>−</button>
                            <span style={{ ...T.titre, minWidth: 18, textAlign: "center" }}>{valeur(itemDe.tables)}</span><span style={T.info}>table{valeur(itemDe.tables) > 1 ? "s" : ""}</span>
                            <button style={small()} disabled={valeur(itemDe.tables) >= maxIci} onClick={() => majRang(rangDe!.id, (its) => ajusterTables(its, itemDe.id, valeur(itemDe.tables!) + 1, rangDe!))}>+</button>
                            <span style={T.info}>{valeur(itemDe.tables) >= maxIci ? "rangée pleine ici" : `jusqu’à ${maxIci} ici`}{un?.n && exposantDe(un.n) ? ` · demandé : ${besoinTables(exposantDe(un.n)!)}` : ""}</span>
                        </div>}
                        {nouveauIci && <div style={{ display: "grid", gap: 10, borderTop: `1px solid var(--cl-C-line, ${C.line})`, paddingTop: 12 }}>
                            <span style={T.corps}>Nouveau stand ici <span style={T.info}>· jusqu’à {nouveauIci.max} table{nouveauIci.max > 1 ? "s" : ""} à cet endroit</span></span>
                            <select value={nsExp} onChange={(e) => { setNsExp(e.target.value); const d = demandes.find((x) => x.id === e.target.value); if (d) setNsNb(Math.min(nouveauIci.max, besoinTables(d))) }} style={{ ...input, padding: "8px 10px", fontSize: 14 }}>
                                <option value="">Choisir l’exposant…</option>
                                {[...demandes].filter((d) => (d.zone_attribuee || d.zone_1) === zoneDe(un!, vus)).sort((a, b) => Number(!!(a.stand && placees.t[a.stand])) - Number(!!(b.stand && placees.t[b.stand])) || a.nom.localeCompare(b.nom)).map((d) => <option key={d.id} value={d.id}>{d.nom}{d.stand && placees.t[d.stand] ? ` (déjà au ${d.stand} : il sera déplacé)` : ` · ${besoinTables(d)} table(s) demandée(s)`}</option>)}
                                <optgroup label="Autres zones">{demandes.filter((d) => (d.zone_attribuee || d.zone_1) !== zoneDe(un!, vus)).map((d) => <option key={d.id} value={d.id}>{d.nom} · {d.zone_attribuee || d.zone_1 || "zone ?"}</option>)}</optgroup>
                            </select>
                            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                                <button style={small()} disabled={nsNb <= 1} onClick={() => setNsNb(nsNb - 1)}>−</button>
                                <span style={{ ...T.titre, minWidth: 18, textAlign: "center" }}>{nsNb}</span><span style={T.info}>table{nsNb > 1 ? "s" : ""}</span>
                                <button style={small()} disabled={nsNb >= nouveauIci.max} onClick={() => setNsNb(nsNb + 1)}>+</button>
                                <span style={{ flex: 1 }} />
                                <button style={{ ...small(), background: `var(--cb-C-accent, ${C.accent})`, color: `var(--ct-C-accentDark, ${C.accentDark})`, borderColor: `var(--cl-C-accent, ${C.accent})` }} disabled={!nsExp} onClick={() => { attribuer(nsExp, new Set([un!.id]), nsNb); setNsExp("") }}>Créer le stand</button>
                            </div>
                        </div>}
                        {itemDe && !itemDe.tables && <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                            {champ("Façade (m)", itemDe.w, (v) => majItem(rangDe!.id, itemDe.id, { w: v }), { min: 0.5 })}
                            {champ("Profondeur (m)", itemDe.h, (v) => majItem(rangDe!.id, itemDe.id, { h: v }), { min: 0.5 })}
                            {itemDe.l && <label style={{ display: "block" }}><span style={label}>Obstacle</span><input value={itemDe.l} onChange={(e) => majItem(rangDe!.id, itemDe.id, { l: e.target.value })} style={{ ...input, padding: "8px 10px" }} /></label>}
                            {itemDe.l && champ("À … m de l’accroche", itemDe.fixe, (v) => majItem(rangDe!.id, itemDe.id, { fixe: v }), { min: 0 })}
                            {!itemDe.l && <div style={{ ...T.info, gridColumn: "1 / -1" }}>{nf((itemDe.w ?? 0) * (itemDe.h ?? 0))} m²{un?.n && exposantDe(un.n) ? ` (demandé : ${nf(besoinM2(exposantDe(un.n)!), 0)} m²)` : ""}</div>}
                        </div>}
                        {stocke?.t === "emp" && <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                            {champ("Façade (m)", stocke.w, (v) => majUn({ w: v }), { min: 0.5 })}
                            {champ("Profondeur (m)", stocke.h, (v) => majUn({ h: v }), { min: 0.5 })}
                        </div>}
                        {infoRang && infoRang.reste < -0.001 && <p style={{ ...T.info, color: `var(--ct-C-danger, ${C.danger})` }}>La rangée déborde de {nf(-infoRang.reste)} m : réduisez une façade ou déplacez un stand.</p>}
                        {un?.rang && <div style={groupe}>
                            <button style={small()} title="Vers l’allée principale / le début de la rangée" onClick={() => decaler(un, -1)}>◀</button>
                            <button style={small()} title="Vers le bout de la rangée" onClick={() => decaler(un, 1)}>▶</button>
                            {un.n && exposantDe(un.n) && <button style={small()} onClick={() => { setAPlacer(exposantDe(un.n)!.id); setChoix(new Set()) }}>Déplacer ailleurs</button>}
                            {!un.libre && !un.obst && <button style={small(true)} onClick={() => attribuer("")}>Libérer</button>}
                            {un.libre && un.t === "table" && !un.vide && <button style={small()} onClick={() => retirerTable(un)}>Retirer la table (manquante)</button>}
                            {un.vide && <><button style={small()} disabled={(un.w ?? 0) < LONG.p - 0.001} onClick={() => remettreTable(un, "p")}>Remettre une petite table</button>{(un.w ?? 0) >= LONG.g - 0.001 && <button style={small()} onClick={() => remettreTable(un, "g")}>Remettre une grande table</button>}</>}
                            {(un.obst || (un.libre && !un.tables && un.t === "emp")) && <button style={small(true)} onClick={supprimer}>Supprimer</button>}
                        </div>}

                        {mode === "disposer" && <>
                            {rangDe && <div style={{ borderTop: `1px solid var(--cl-C-line, ${C.line})`, paddingTop: 10, display: "grid", gap: 8 }}>
                                <span style={label}>{terrainRang ? libRang(rangDe, els) : "Rangée de tables"} · {nf(infoRang!.fin)} / {nf(infoRang!.L)} m</span>
                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                                    {!terrainRang && champ("Longueur (m)", rangDe.w, (v) => changer((x) => x.map((e) => (e.id === rangDe.id ? { ...e, w: v, items: completer(e.items!, { ...e, w: v }) } : e))), { min: 0.5 })}
                                    {!terrainRang && <label style={{ display: "block" }}><span style={label}>Tables</span><select value={rangDe.tt ?? "p"} onChange={(e) => majRang(rangDe.id, (its, rg) => completer(its, { ...rg, tt: e.target.value as any }), { tt: e.target.value as any })} style={{ ...input, padding: "8px 10px" }}><option value="p">Petites (1,80)</option><option value="g">Grandes (2,25)</option></select></label>}
                                    {terrainRang && champ("Profondeur des nouveaux lots (m)", rangDe.h, (v) => majRang(rangDe.id, () => undefined, { h: v }), { min: 0.5 })}
                                    {terrainRang && champ("Écart entre lots (m)", rangDe.e, (v) => majRang(rangDe.id, () => undefined, { e: v }), { min: 0 })}
                                </div>
                                <div style={groupe}>
                                    {terrainRang && <button style={small()} onClick={() => ajouterItem(rangDe.id, {})}>+ Lot libre</button>}
                                    <select value="" onChange={(e) => e.target.value && ajouterItem(rangDe.id, terrainRang ? { l: e.target.value, w: 1, h: 1 } : { l: e.target.value, w: 1, h: PROF, tables: undefined })} style={{ ...small(), background: `var(--cb-C-bg, ${C.bg})` }}><option value="">+ Obstacle fixe…</option>{OBSTACLES.map((o) => <option key={o}>{o}</option>)}</select>
                                    {un?.t === "rail" && <button style={small(true)} onClick={supprimer}>Supprimer la rangée</button>}
                                </div>
                            </div>}
                            {stocke?.t === "allee4" && <div style={{ display: "grid", gap: 8 }}>
                                <label style={{ display: "block" }}><span style={label}>Nom</span><input value={stocke.l ?? ""} placeholder="Allée 1, Allée principale…" onChange={(e) => majUn({ l: e.target.value })} style={{ ...input, padding: "8px 10px" }} /></label>
                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                                    {champ("Longueur (m)", stocke.w, (v) => majUn({ w: v }), { min: 1 })}
                                    {champ("Largeur (m)", stocke.h, (v) => majUn({ h: v }), { min: 1 })}
                                    {champ("Angle (°)", stocke.r, (v) => majUn({ r: v }), { pas: 1 })}
                                </div>
                                <p style={{ ...muted, fontSize: 12, margin: 0 }}>L’allée nommée « Allée principale » sert d’accroche : les lots des autres allées partent de son bord. Déplacez une allée, ses rangées suivent.</p>
                                {(() => { const a = rad(stocke.r), u = [Math.cos(a), Math.sin(a)]
                                    const bout = (sens: -1 | 1, dl: number) => majUn({ w: Math.max(4, (stocke.w ?? 0) + dl), x: net((stocke.x ?? 0) + (u[0] * sens * dl) / 2), y: net((stocke.y ?? 0) + (u[1] * sens * dl) / 2) })
                                    return ([-1, 1] as const).map((sens) => <div key={sens} style={{ display: "flex", gap: 6, alignItems: "center" }}>
                                        <span style={{ fontSize: 13, color: `var(--ct-C-mute, ${C.mute})`, flex: 1 }}>Bout côté {sensTxt([u[0] * sens, u[1] * sens], false)}</span>
                                        <button style={small()} onClick={() => bout(sens, -1)}>− 1 m</button><button style={small()} onClick={() => bout(sens, 1)}>+ 1 m</button></div>) })()}
                                <div style={groupe}><button style={small()} onClick={() => creerRangees(stocke)}>Créer ses rangées</button><button style={small(true)} onClick={supprimer}>Supprimer l’allée</button></div>
                            </div>}
                            {stocke && !rangDe && stocke.t !== "allee4" && !stocke.pts && stocke.t !== "emp" && <div style={{ display: "grid", gap: 8 }}>
                                {(stocke.t === "repere" || stocke.t === "texte" || stocke.t === "salle" || stocke.t === "allee") && <label style={{ display: "block" }}><span style={label}>Libellé</span><input value={stocke.l ?? ""} onChange={(e) => majUn({ l: e.target.value })} style={{ ...input, padding: "8px 10px" }} /></label>}
                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                                    {stocke.t !== "texte" && champ("Longueur (m)", stocke.w, (v) => majUn({ w: v }), { min: 0.5 })}
                                    {champ(stocke.t === "texte" ? "Taille (m)" : "Largeur (m)", stocke.h, (v) => majUn({ h: v }), { min: 0.5 })}
                                    {champ("Angle (°)", stocke.r, (v) => majUn({ r: v }), { pas: 1 })}
                                </div>
                            </div>}
                            {stocke && !rangDe && stocke.t !== "allee4" && <div style={groupe}><button style={small()} onClick={() => tourner(90)}>Tourner 90°</button><button style={small(true)} onClick={supprimer}>Supprimer</button></div>}
                        </>}
                    </div>}

                    <div style={{ ...box, padding: 16, display: "grid", gap: 10 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                            <span style={T.titre}>Exposants</span>
                            <span style={T.info}>{demandes.filter((d) => d.stand && (placees.t[d.stand] || placees.s[d.stand])).length} placés sur {demandes.length}</span>
                        </div>
                        {!demandes.length && <p style={T.info}>Aucun exposant accepté pour {edition}. Acceptez les demandes dans « Exposants et réglages ».</p>}
                        <div style={{ display: "grid", gap: 12, maxHeight: plein ? undefined : etroit ? undefined : "56vh", overflowY: "auto" }}>
                            {[...ZONES, ""].map((zone) => {
                                const ds = exposantsTries.filter((d) => (ZONES.includes(d.zone_attribuee || d.zone_1 || "") ? (d.zone_attribuee || d.zone_1) : "") === zone)
                                if (!ds.length) return null
                                return <div key={zone || "autre"} style={{ display: "grid" }}>
                                    <span style={{ ...label, marginBottom: 4 }}>{zone || "Zone à préciser"}</span>
                                    {ds.map((d) => {
                                        const dedans = zone === "Petite salle" || zone === "Grande salle"
                                        const voulu = dedans ? besoinTables(d) : besoinM2(d), pose = d.stand ? (dedans ? placees.t[d.stand] ?? 0 : placees.s[d.stand] ?? 0) : 0
                                        const ok = dedans ? pose === voulu : pose >= voulu - 0.01 && pose > 0
                                        const actif = aPlacer === d.id
                                        return <button key={d.id} onMouseEnter={() => setSurb(d.stand ?? null)} onMouseLeave={() => setSurb(null)}
                                            onClick={() => {
                                                if (!pose) { setMode("placer"); setChoix(new Set()); setAPlacer(actif ? null : d.id); return }
                                                const ids = vus.filter((e) => e.n === d.stand && e.t !== "rail").map((e) => e.id); setChoix(new Set(ids)); setAPlacer(null)
                                                if (ids.length) { const b = boite(vus.filter((e) => ids.includes(e.id))); setVue((v) => ({ ...v, x: (b.x0 + b.x1) / 2 - v.w / 2, y: (b.y0 + b.y1) / 2 - (v.w * taille.h) / taille.w / 2 })) }
                                            }}
                                            style={{ display: "grid", gridTemplateColumns: "34px minmax(0, 1fr) auto", gap: 8, alignItems: "center", textAlign: "left", background: actif ? `var(--cb-C-accent, ${C.accent})` : "transparent", border: "none", borderBottom: `1px solid var(--cl-C-line, ${C.line})`, padding: "8px 4px", color: actif ? `var(--ct-C-bg, ${C.bg})` : `var(--ct-C-txt, ${C.txt})`, font: "inherit", fontSize: 14, cursor: "pointer" }}>
                                            <span style={{ fontWeight: 600, fontSize: 13, color: actif ? `var(--ct-C-bg, ${C.bg})` : pose ? `var(--ct-C-txt, ${C.txt})` : `var(--ct-C-mute, ${C.mute})` }}>{pose ? d.stand : "—"}</span>
                                            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{d.nom}</span>
                                            <span style={{ fontSize: 12.5, whiteSpace: "nowrap", color: actif ? `var(--ct-C-bg, ${C.bg})` : !pose ? `var(--ct-C-mute, ${C.mute})` : ok ? `var(--ct-C-accent, ${C.accent})` : `var(--ct-C-danger, ${C.danger})` }}>{pose ? (dedans ? `${pose}/${voulu} table${voulu > 1 ? "s" : ""}` : `${nf(pose, 0)}/${nf(voulu, 0)} m²`) : actif ? "cliquez sa place" : "à placer"}</span>
                                        </button>
                                    })}
                                </div>
                            })}
                        </div>
                        <p style={T.info}>Cliquez un exposant « à placer », puis sa place sur le plan. Une grande table compte pour deux petites. En vert : la place correspond à la demande.</p>
                    </div>
                </div>
            </div>
        </div>
    )
}

function Grille({ vue, ratio, ech }: { vue: { x: number; y: number; w: number }; ratio: number; ech: number }) {
    const h = vue.w * ratio, lignes: React.ReactNode[] = []
    const pas = ech > 12 ? 1 : 5
    for (let x = Math.floor(vue.x / pas) * pas; x <= vue.x + vue.w; x += pas) lignes.push(<line key={"x" + x} x1={x} y1={vue.y} x2={x} y2={vue.y + h} stroke={x % 5 === 0 ? "rgba(255,255,255,0.09)" : "rgba(255,255,255,0.04)"} strokeWidth={1 / ech} />)
    for (let y = Math.floor(vue.y / pas) * pas; y <= vue.y + h; y += pas) lignes.push(<line key={"y" + y} x1={vue.x} y1={y} x2={vue.x + vue.w} y2={y} stroke={y % 5 === 0 ? "rgba(255,255,255,0.09)" : "rgba(255,255,255,0.04)"} strokeWidth={1 / ech} />)
    return <g style={{ pointerEvents: "none" }}>{lignes}</g>
}
