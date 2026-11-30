import * as React from "react"
import { C } from "./AcsBase.tsx"
import { box, input, label, btn, small, h2, muted } from "./EspaceMembre.tsx"

// Plan du salon (administration) : une version par édition, en mètres (y vers le bas, angles en degrés).
// Les stands ne se dessinent pas : ils se rangent dans des RANGÉES.
//  · en salle, une rangée = une ligne de tables ; un stand = des tables consécutives (petite 1,80 = 1, grande 2,25 = 2) ;
//  · sur le terrain, une rangée longe un côté d'une allée de 4 m ; un stand = façade × profondeur.
// On règle seulement le nombre de tables ou la façade et la profondeur ; les voisins se décalent.
// Les obstacles fixes (arbre, poteau…) restent à leur place dans la rangée. Tout est au 0,5 m.

type Item = { id: string; n?: string; w?: number; h?: number; l?: string; fixe?: number; tables?: ("p" | "g")[] }
export type El = {
    id: string
    t: "table" | "emp" | "allee" | "allee4" | "salle" | "repere" | "fleche" | "texte" | "trait" | "rang" | "origine" | "terrain" | "rail"
    x?: number; y?: number; w?: number; h?: number; r?: number
    pts?: [number, number][]
    n?: string; l?: string; z?: string
    // rangée
    a?: string; c?: 1 | -1; d?: number; e?: number; items?: Item[]; tt?: "p" | "g"
    // calculé pour l'affichage
    rang?: string; item?: string; deb?: boolean; libre?: boolean; seps?: number[]; v?: number; obst?: boolean
}
type Demande = { id: string; nom: string; profil: string; zone_attribuee?: string | null; zone_1?: string; tables?: number | null; tables_attribuees?: number | null; metres?: number | null; metres_attribues?: number | null; stand?: string | null }

const ZONES = ["Petite salle", "Entre les salles", "Grande salle", "Terrain de sport"]
const LONG = { p: 1.8, g: 2.25 }, PROF = 0.8
const REPERES = ["Entrée", "Sortie", "Accueil", "Caisse", "Bar", "Buvette", "Toilettes", "Barnum", "Point d’eau", "Électricité", "Parking exposants"]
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
export function cadreRang(rg: El, els: El[]) {
    if (rg.a) {
        const al = els.find((x) => x.id === rg.a && x.t === "allee4"); if (!al) return null
        const a = rad(al.r), u: [number, number] = [Math.cos(a), Math.sin(a)], n: [number, number] = [-Math.sin(a) * (rg.c ?? 1), Math.cos(a) * (rg.c ?? 1)]
        const s0 = [(al.x ?? 0) - (u[0] * (al.w ?? 0)) / 2, (al.y ?? 0) - (u[1] * (al.w ?? 0)) / 2]
        const S: [number, number] = [s0[0] + u[0] * (rg.d ?? 0) + (n[0] * (al.h ?? 4)) / 2, s0[1] + u[1] * (rg.d ?? 0) + (n[1] * (al.h ?? 4)) / 2]
        return { S, u, n, r: al.r ?? 0, L: rg.w ?? 0, al }
    }
    const a = rad(rg.r), u: [number, number] = [Math.cos(a), Math.sin(a)], n: [number, number] = [-Math.sin(a), Math.cos(a)]
    const S: [number, number] = [(rg.x ?? 0) - (u[0] * (rg.w ?? 0)) / 2 - (n[0] * (rg.h ?? PROF)) / 2, (rg.y ?? 0) - (u[1] * (rg.w ?? 0)) / 2 - (n[1] * (rg.h ?? PROF)) / 2]
    return { S, u, n, r: rg.r ?? 0, L: rg.w ?? 0, al: null as El | null }
}
const tailleItem = (it: Item): [number, number] => (it.tables ? [longueur(it.tables), PROF] : [it.w ?? 3, it.h ?? 3])
// positions le long de la rangée : les obstacles fixes ne bougent pas, les stands passent par-dessus
export function disposer(rg: El) {
    const e = rg.e ?? 0, items = rg.items ?? []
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
    return { out, fin: net(fin), reste: net((rg.w ?? 0) - fin) }
}
// remplace les rangées par leurs stands, pour l'affichage et les calculs
export function deplier(els: El[]): El[] {
    const res: El[] = []
    for (const e of els) {
        if (e.t === "terrain") continue
        if (e.t !== "rang") { res.push(e); continue }
        const f = cadreRang(e, els); if (!f) continue
        const { out, fin } = disposer(e)
        const prof = Math.max(e.a ? 1 : PROF, ...out.map((o) => o.h)), deb = fin > f.L + 0.001
        const rail = (L: number, h: number): El => ({ id: e.id, t: "rail", x: f.S[0] + (f.u[0] * L) / 2 + (f.n[0] * h) / 2, y: f.S[1] + (f.u[1] * L) / 2 + (f.n[1] * h) / 2, w: L, h, r: f.r, deb, z: e.a ? "Terrain de sport" : undefined })
        res.push(rail(Math.max(f.L, 0.5), e.a ? prof : PROF))
        for (const o of out) {
            const it = o.it, cx = f.S[0] + f.u[0] * (o.s + o.w / 2) + (f.n[0] * o.h) / 2, cy = f.S[1] + f.u[1] * (o.s + o.w / 2) + (f.n[1] * o.h) / 2
            const v: El = { id: e.id + "/" + it.id, t: it.tables ? "table" : it.l ? "repere" : "emp", x: cx, y: cy, w: o.w, h: o.h, r: f.r, n: it.n, l: it.l, rang: e.id, item: it.id, z: e.a ? "Terrain de sport" : undefined, deb: deb && o.s + o.w > f.L + 0.001, libre: !it.n && !it.l, obst: !!it.l }
            if (it.tables) { v.v = valeur(it.tables); let s = 0; v.seps = it.tables.slice(0, -1).map((t) => (s = net(s + LONG[t]))) }
            res.push(v)
        }
    }
    return res
}

// ——— dessin ———
type Style = { fond: string; trait: string; table: string; allee: string; emp: string; texte: string; discret: string; choix: string; repere: string; alerte: string }
const ECRAN: Style = { fond: "#0b0b0b", trait: "#f2f2f2", table: "rgba(255,255,255,0.10)", allee: "rgba(120,170,230,0.16)", emp: "rgba(255,255,255,0.05)", texte: "#ffffff", discret: "rgba(255,255,255,0.5)", choix: "#9bbd8a", repere: "rgba(255,200,120,0.14)", alerte: "#e08a73" }
const PAPIER: Style = { fond: "#ffffff", trait: "#111111", table: "#e6e6e6", allee: "#eef3f9", emp: "#ffffff", texte: "#111111", discret: "#555555", choix: "#111111", repere: "#f7efe2", alerte: "#c0392b" }
const ORDRE = ["salle", "allee4", "allee", "rail", "emp", "repere", "table", "trait", "fleche", "texte", "origine"]

function dessin(els: El[], noms: Record<string, string>, s: Style, o: { echelle: number; choisis?: Set<string>; surbrillance?: string | null; papier?: boolean }) {
    const k = 1 / o.echelle
    const out: React.ReactNode[] = []
    const tries = [...els].sort((a, b) => ORDRE.indexOf(a.t) - ORDRE.indexOf(b.t))
    for (const e of tries) {
        const ch = o.choisis?.has(e.id), sur = !!o.surbrillance && e.n === o.surbrillance
        const st = ch || sur ? s.choix : e.deb ? s.alerte : s.trait
        const sw = (ch || sur ? 2.4 : e.t === "salle" ? 1.8 : 1) * k
        const pts = coins(e).map((p) => p.join(",")).join(" ")
        if (e.t === "trait") { out.push(<polyline key={e.id} data-id={e.id} points={pts} fill="none" stroke={st} strokeWidth={sw * 1.4} />); continue }
        if (e.t === "origine") {
            const a = rad(e.r), L = 2, x = e.x ?? 0, y = e.y ?? 0, c = o.papier ? s.alerte : ch ? s.choix : s.trait
            out.push(<g key={e.id} data-id={e.id}><circle cx={x} cy={y} r={Math.max(0.35, 6 * k)} fill="transparent" stroke={c} strokeWidth={sw * 1.5} />
                <line x1={x} y1={y} x2={x + L * Math.cos(a)} y2={y + L * Math.sin(a)} stroke={c} strokeWidth={sw * 1.5} /><line x1={x} y1={y} x2={x - L * Math.sin(a)} y2={y + L * Math.cos(a)} stroke={c} strokeWidth={sw * 1.5} />
                <text x={x + 0.6} y={y - 0.6} fill={c} fontSize={0.7} fontFamily="Poppins, sans-serif" textAnchor="start" style={{ pointerEvents: "none" }}>Origine des cotes (coin du terrain de foot)</text></g>)
            continue
        }
        if (e.t === "fleche") {
            const [a, b] = e.pts ?? [[0, 0], [1, 0]], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), L = 0.9
            out.push(<g key={e.id} data-id={e.id}><line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={st} strokeWidth={sw * 1.6} strokeDasharray="0.5 0.3" />
                <polygon points={[b, [b[0] - L * Math.cos(ang - 0.45), b[1] - L * Math.sin(ang - 0.45)], [b[0] - L * Math.cos(ang + 0.45), b[1] - L * Math.sin(ang + 0.45)]].map((p) => p.join(",")).join(" ")} fill={st} /></g>)
            continue
        }
        if (e.t === "texte") { out.push(<text key={e.id} data-id={e.id} x={e.x} y={e.y} fill={ch ? s.choix : s.texte} fontSize={e.h || 1.2} fontFamily="Poppins, sans-serif" textAnchor="middle" dominantBaseline="central" transform={`rotate(${e.r ?? 0} ${e.x} ${e.y})`}>{e.l || "Texte"}</text>); continue }
        if (e.t === "rail") {
            // la rangée : discrète, sauf si elle déborde ou si elle est choisie
            out.push(<polygon key={e.id} data-id={e.id} points={pts} fill="transparent" stroke={ch ? s.choix : e.deb ? s.alerte : s.discret} strokeWidth={(ch ? 2 : 0.8) * k} strokeDasharray={`${4 * k} ${4 * k}`} opacity={ch || e.deb ? 1 : o.papier ? 0 : 0.45} />)
            continue
        }
        const fill = e.libre ? "transparent" : e.t === "table" ? s.table : e.t === "allee" ? s.allee : e.t === "emp" ? s.emp : e.t === "repere" ? s.repere : "none"
        const dash = e.t === "allee4" ? "0.6 0.4" : e.t === "allee" ? "0.25 0.2" : e.libre ? `${3 * k} ${3 * k}` : undefined
        out.push(<polygon key={e.id} data-id={e.id} points={pts} fill={fill} stroke={e.libre && !ch ? s.discret : st} strokeWidth={sw} strokeDasharray={dash} />)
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
            if (e.libre) { if (o.papier) continue; lignes.push("libre"); taille = 0.3 }
            else if (e.n) { lignes.push(e.n); taille = 0.45 }
        } else if (e.t === "emp") {
            if (e.n) lignes.push(e.n); if (e.n && noms[e.n]) lignes.push(noms[e.n]); else if (e.libre) lignes.push("libre")
            lignes.push(`${nf(w)} × ${nf(h)} m`)
        } else if (e.t === "repere") { lignes.push(e.l || "Repère"); if (e.n) lignes.push(e.n + (noms[e.n] ? " · " + noms[e.n] : "")) }
        else if (e.t === "salle") { if (!e.l) continue; lignes.push(e.l) }
        else if (e.t === "allee4") lignes.push((e.l ? e.l + " · " : "") + `${nf(Math.min(w, h))} m`)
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
    const parZone = (z: string) => visibles.filter((e) => (e.t === "salle" ? e.l === z : zoneDe(e, vus) === z && e.t !== "allee4" && e.t !== "origine"))
    const petite = parZone("Petite salle"), entre = visibles.filter((e) => e.t === "emp" && zoneDe(e, vus) === "Entre les salles")
    if (petite.length) pages.push({ titre: "Petite salle et entre les salles", els: [...petite, ...entre] })
    const grande = parZone("Grande salle"); if (grande.length) pages.push({ titre: "Grande salle", els: grande })
    const surT = visibles.filter((e) => e.z === "Terrain de sport" && (e.rang || e.t === "emp"))
    const bt = boite([...surT, ...els.filter((e) => e.t === "allee4")])
    const terrain = visibles.filter((e) => { if (e.t === "salle" || e.t === "table" || e.t === "allee") return false; const [x, y] = centre(e); return x > bt.x0 - 3 && x < bt.x1 + 3 && y > bt.y0 - 3 && y < bt.y1 + 3 || e.t === "origine" })
    if (surT.length) pages.push({ titre: "Terrain de sport", els: terrain, cotes: true })
    const W = 400, H = 260
    const org = els.find((e) => e.t === "origine")
    const dansOrigine = (p: [number, number]) => { if (!org) return p; const a = rad(org.r), dx = p[0] - org.x!, dy = p[1] - org.y!; return [dx * Math.cos(a) + dy * Math.sin(a), -dx * Math.sin(a) + dy * Math.cos(a)] as [number, number] }
    const svg = (p: { titre: string; els: El[]; cotes?: boolean }) => {
        const b = boite(p.els), m = 2
        const ech = Math.min(W / (b.x1 - b.x0 + 2 * m), (H - 14) / (b.y1 - b.y0 + 2 * m))
        const vb = `${b.x0 - m} ${b.y0 - m} ${b.x1 - b.x0 + 2 * m} ${b.y1 - b.y0 + 2 * m}`
        let grille = ""
        for (let x = Math.ceil(b.x0 - m); x <= b.x1 + m; x++) grille += `<line x1="${x}" y1="${b.y0 - m}" x2="${x}" y2="${b.y1 + m}" stroke="${x % 5 ? "#eee" : "#d4d4d4"}" stroke-width="${0.25 / ech}"/>`
        for (let y = Math.ceil(b.y0 - m); y <= b.y1 + m; y++) grille += `<line x1="${b.x0 - m}" y1="${y}" x2="${b.x1 + m}" y2="${y}" stroke="${y % 5 ? "#eee" : "#d4d4d4"}" stroke-width="${0.25 / ech}"/>`
        const corps = svgTexte(dessin(p.els, noms, PAPIER, { echelle: ech * 3.78, papier: true }))
        let tableau = ""
        if (p.cotes) {
            const allees = els.filter((e) => e.t === "allee4")
            const nomA = (al: El, i: number) => al.l || `Allée ${i + 1}`
            const la = allees.map((al, i) => {
                const a = rad(al.r), u = [Math.cos(a), Math.sin(a)], s0: [number, number] = [al.x! - (u[0] * al.w!) / 2, al.y! - (u[1] * al.w!) / 2]
                const o = dansOrigine(s0)
                return `<tr><td>${esc(nomA(al, i))}</td><td>${nf(r05(o[0]))}</td><td>${nf(r05(o[1]))}</td><td>${nf(al.w!)}</td><td>${nf(al.h!)}</td></tr>`
            }).join("")
            const ls: { n: string; nom: string; al: string; cote: string; de: number; w: number; h: number }[] = []
            for (const rg of els.filter((e) => e.t === "rang" && e.a)) {
                const i = allees.findIndex((x) => x.id === rg.a); if (i < 0) continue
                for (const o of disposer(rg).out) if (!o.it.tables) ls.push({ n: o.it.n || (o.it.l ?? "libre"), nom: o.it.n ? noms[o.it.n] || "" : "", al: nomA(allees[i], i), cote: (rg.c ?? 1) === 1 ? "côté droit" : "côté gauche", de: net((rg.d ?? 0) + o.s), w: o.w, h: o.h })
            }
            ls.sort((a, b) => a.al.localeCompare(b.al) || a.cote.localeCompare(b.cote) || a.de - b.de)
            tableau = `<div class="cotes"><p><b>Traçage.</b> 1) Chaque allée part de l’origine (cercle rouge, coin du terrain de foot) : ↦ le long du bord du terrain, ↧ perpendiculaire, jusqu’au début de l’allée sur son axe. 2) Les stands se mesurent le long du bord de l’allée, depuis son début (côté droit / gauche en marchant du début vers la fin).</p>
<table><tr><th>Allée</th><th>Début ↦ (m)</th><th>Début ↧ (m)</th><th>Longueur (m)</th><th>Largeur (m)</th></tr>${la}</table><br>
<table><tr><th>Stand</th><th>Exposant</th><th>Allée</th><th>Côté</th><th>À partir de (m)</th><th>Façade (m)</th><th>Profondeur (m)</th></tr>${ls.map((l) => `<tr><td>${esc(l.n)}</td><td>${esc(l.nom)}</td><td>${esc(l.al)}</td><td>${l.cote}</td><td>${nf(l.de)}</td><td>${nf(l.w)}</td><td>${nf(l.h)}</td></tr>`).join("")}</table></div>`
        }
        const barre = `<g transform="translate(${b.x0 - m + 1} ${b.y1 + m - 1})"><rect width="5" height="0.25" fill="#111"/><rect x="5" width="5" height="0.25" fill="#fff" stroke="#111" stroke-width="${0.15 / ech}"/><text y="-0.4" font-size="${3 / ech}" font-family="Poppins">0</text><text x="5" y="-0.4" font-size="${3 / ech}" font-family="Poppins" text-anchor="middle">5 m</text><text x="10" y="-0.4" font-size="${3 / ech}" font-family="Poppins" text-anchor="middle">10 m</text></g>`
        return `<section><h1>Salon des plantes ${edition} · ${esc(p.titre)}</h1><p class="s">Échelle ≈ 1/${Math.round(1000 / ech)} · grille de 1 m · cotes au 0,5 m · imprimé le ${new Date().toLocaleDateString("fr-FR")}</p>
<svg viewBox="${vb}" width="${(b.x1 - b.x0 + 2 * m) * ech}mm" height="${(b.y1 - b.y0 + 2 * m) * ech}mm" xmlns="http://www.w3.org/2000/svg">${grille}${corps}${barre}</svg>${tableau}</section>`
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
            const eds = [...new Set([r.data?.[0]?.edition ?? new Date().getFullYear(), ...(p.data ?? []).map((x: any) => x.edition)])].sort((a, b) => b - a)
            setEditions(eds); setEdition(eds[0])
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
            const e = (p.data?.elements as El[]) ?? []
            setVide(!p.data); setEls(e); cadrer(deplier(e))
        })()
    }, [edition, client])
    React.useEffect(() => {
        const el = cadreRef.current; if (!el || typeof ResizeObserver === "undefined") return
        const ro = new ResizeObserver(() => setTaille({ w: el.clientWidth, h: el.clientHeight })); ro.observe(el); return () => ro.disconnect()
    }, [els === null])
    const cadrer = (e: El[] = vus) => { const b = boite(e); setVue({ x: b.x0 - 3, y: b.y0 - 3, w: Math.max(20, b.x1 - b.x0 + 6) }) }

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

    // ——— poser un exposant sur la sélection ———
    const attribuer = async (id: string) => {
        if (!choix.size) return
        const d = id ? demandes.find((x) => x.id === id)! : null
        let n: string | undefined
        if (d) { n = d.stand ?? undefined; if (!n) { n = prochainNumero(); await majStand(d, n) } }
        const choisis = vus.filter((v) => choix.has(v.id))
        changer((x) => {
            let r = x.map((e) => (choix.has(e.id) && !e.items ? { ...e, n } : e))
            for (const rid of new Set(choisis.filter((v) => v.rang).map((v) => v.rang!))) {
                r = r.map((rg) => {
                    if (rg.id !== rid) return rg
                    const ids = new Set(choisis.filter((v) => v.rang === rid).map((v) => v.item!))
                    let items = rg.items!.map((i) => (ids.has(i.id) ? { ...i, n, l: undefined } : i))
                    // en salle : les tables choisies d'une même rangée forment un seul stand
                    const tab = items.filter((i) => ids.has(i.id) && i.tables)
                    if (tab.length > 1) { const fus = { ...tab[0], tables: tab.flatMap((i) => i.tables!) }; items = items.filter((i) => !ids.has(i.id) || i.id === tab[0].id).map((i) => (i.id === tab[0].id ? fus : i)) }
                    // un stand de salle a le nombre de tables demandé : on prend ou rend des tables libres voisines
                    if (d && tab.length && !rg.a) items = ajusterTables(items, tab[0].id, besoinTables(d), rg)
                    return { ...rg, items }
                })
            }
            return r
        })
        if (choisis.length) setChoix(new Set(choisis.filter((v) => !v.rang || v.item === choisis.find((c) => c.rang === v.rang)?.item).map((v) => v.id)))
    }
    // met un stand de salle à n tables (en unités de petites tables), en prenant/rendant des tables libres juste après
    function ajusterTables(items: Item[], iid: string, n: number, rg: El): Item[] {
        const i = items.findIndex((x) => x.id === iid); if (i < 0) return items
        const tables = tablesPour(n, rg.tt ?? "p"), avant = longueur(items[i].tables ?? [])
        let r = items.map((x, k) => (k === i ? { ...x, tables } : x))
        let aRendre = net(longueur(tables) - avant)
        // on consomme les tables libres qui suivent (ou qui précèdent s'il n'y en a pas après)
        const libre = (x: Item) => x.tables && !x.n && !x.l
        while (aRendre > 0.001) {
            let k = r.findIndex((x, j) => j > r.findIndex((y) => y.id === iid) && libre(x))
            if (k < 0) k = r.findIndex((x) => libre(x)); if (k < 0) break
            aRendre = net(aRendre - longueur(r[k].tables!)); r = r.filter((_, j) => j !== k)
        }
        if (aRendre < -0.001) {
            const pos = r.findIndex((y) => y.id === iid) + 1, ajout: Item[] = []
            let manque = -aRendre; const tt = rg.tt ?? "p"
            while (manque >= LONG[tt] - 0.001) { ajout.push({ id: uid(), tables: [tt] }); manque = net(manque - LONG[tt]) }
            if (manque >= LONG.p - 0.001) ajout.push({ id: uid(), tables: ["p"] })
            r = [...r.slice(0, pos), ...ajout, ...r.slice(pos)]
        }
        return r
    }

    // ——— ajout d'éléments ———
    const centreVue = (): [number, number] => [r05(vue.x + vue.w / 2), r05(vue.y + (vue.w * taille.h) / taille.w / 2)]
    const ajouter = (base: Partial<El>) => {
        const [cx, cy] = centreVue()
        const e: El = { id: uid(), t: "emp", x: cx, y: cy, w: 3, h: 3, r: 0, ...base } as El
        if (e.t === "fleche" || e.t === "trait") { e.pts = [[cx - 3, cy], [cx + 3, cy]]; delete e.x; delete e.y; delete e.w; delete e.h; delete e.r }
        if (e.t === "rang") e.items = completer([], e)
        changer((x) => [...x, e]); setChoix(new Set([e.id]))
    }
    const ajouterRang = (al: El, c: 1 | -1) => {
        const e: El = { id: uid(), t: "rang", a: al.id, c, d: 0, w: al.w, e: 0.5, h: 5, items: [] }
        changer((x) => [...x, e]); setChoix(new Set([e.id]))
    }
    const ajouterItem = (rid: string, it: Partial<Item>, apres?: string) => majRang(rid, (its, rg) => {
        const n: Item = { id: uid(), ...(rg.a ? { w: 3, h: rg.h ?? 5 } : { tables: [rg.tt ?? "p"] }), ...it }
        if (it.l) n.fixe = r05(Math.max(0, disposer(rg).fin + (rg.e ?? 0)))
        const k = apres ? its.findIndex((i) => i.id === apres) + 1 : its.length
        return [...its.slice(0, k), n, ...its.slice(k)]
    })

    // ——— déplacer, tourner, supprimer ———
    const deplacer = (dx: number, dy: number, memo = true) => {
        if (!dx && !dy) return
        changer((x) => x.map((e) => {
            if (!choix.has(e.id)) return e
            if (e.t === "rang" && e.a) {
                // une rangée de terrain glisse le long de son allée
                const al = x.find((y) => y.id === e.a); if (!al) return e
                const a = rad(al.r), p = dx * Math.cos(a) + dy * Math.sin(a)
                return { ...e, d: r05((e.d ?? 0) + p) }
            }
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
            for (const rg of rangsEnOrdre(x, z)) for (const o of disposer(rg).out) if (o.it.n && !estSous(o.it.n) && !ordre.includes(o.it.n)) ordre.push(o.it.n)
            for (const e of x.filter((e) => (e.t === "emp" || e.t === "table") && e.n && zoneDe(e, x) === z)) if (!estSous(e.n) && !ordre.includes(e.n!)) ordre.push(e.n!)
        }
        return ordre
    }
    const repartir = () => {
        if (!els) return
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
                        const reste = disposer(rg).reste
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
                    if (!fait) for (const rg of rangs) { const h = rg.h ?? 5, w = Math.max(2, r05(besoinM2(d) / h)); if (disposer(rg).reste >= w + (rg.e ?? 0) - 0.001) { rg.items!.push({ id: uid(), n: cle(d), w, h }); fait = true; break } }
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
            e = ((p.data?.elements as El[]) ?? []).map((x) => ({ ...x, n: garde(x.n), items: x.items?.map((i) => ({ ...i, n: garde(i.n) })) }))
        }
        setEls(e); setVide(false); cadrer(deplier(e)); enregistrer(e)
    }

    // ——— souris ———
    const ech = taille.w / vue.w
    const versPlan = (cx: number, cy: number): [number, number] => { const r = svgRef.current!.getBoundingClientRect(); return [vue.x + (cx - r.left) / ech, vue.y + (cy - r.top) / ech] }
    const glisse = React.useRef<{ mode: "deplace" | "vue" | "point" | "item"; x: number; y: number; vx: number; vy: number; fait: number[]; memo: boolean; idx?: number; id?: string } | null>(null)
    const down = (ev: React.PointerEvent) => {
        if (!els) return
        ;(ev.currentTarget as Element).setPointerCapture(ev.pointerId)
        const id = (ev.target as Element).closest("[data-id]")?.getAttribute("data-id")
        const [px, py] = versPlan(ev.clientX, ev.clientY)
        const poignee = (ev.target as Element).getAttribute("data-poignee")
        if (poignee != null && choix.size === 1) { glisse.current = { mode: "point", x: px, y: py, vx: 0, vy: 0, fait: [0, 0], memo: true, idx: Number(poignee), id: [...choix][0] }; return }
        if (id && ev.button === 0) {
            const n = new Set(choix)
            if (ev.shiftKey || ev.ctrlKey || ev.metaKey) { n.has(id) ? n.delete(id) : n.add(id) } else if (!n.has(id)) { n.clear(); n.add(id) }
            setChoix(n)
            glisse.current = { mode: id.includes("/") ? "item" : "deplace", x: px, y: py, vx: 0, vy: 0, fait: [0, 0], memo: true, id }
        } else {
            if (!ev.shiftKey) setChoix(new Set())
            glisse.current = { mode: "vue", x: ev.clientX, y: ev.clientY, vx: vue.x, vy: vue.y, fait: [0, 0], memo: false }
        }
    }
    const move = (ev: React.PointerEvent) => {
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
            const pos = disposer(rg).out.filter((o) => o.it.id !== iid && o.it.fixe == null)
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
    const up = () => { glisse.current = null }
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
        if (item && (k === "ArrowLeft" || k === "ArrowRight")) decaler(item, k === "ArrowLeft" ? -1 : 1)
        else if (k === "ArrowLeft") deplacer(-pas, 0); else if (k === "ArrowRight") deplacer(pas, 0); else if (k === "ArrowUp") deplacer(0, -pas); else if (k === "ArrowDown") deplacer(0, pas)
        else if (k === "Delete" || k === "Backspace") supprimer()
        else if ((ev.ctrlKey || ev.metaKey) && k.toLowerCase() === "z") annuler()
        else if (k.toLowerCase() === "r") tourner(ev.shiftKey ? -90 : 90)
        else if (k === "Escape") setChoix(new Set())
        else return
        ev.preventDefault()
    }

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
                onChange={(e) => { const n = parseFloat(e.target.value); if (!isNaN(n)) f(o.pas === 1 ? Math.round(n) : Math.max(o.min ?? -1e9, r05(n))) }} style={{ ...input, padding: "8px 10px" }} /></label>)
    const groupe: React.CSSProperties = { display: "flex", gap: 6, flexWrap: "wrap" }
    const exposantDe = (n?: string) => (n ? demandes.find((d) => d.stand === n) : undefined)
    const precedente = editions.find((x) => x < edition) ?? edition - 1
    const terrainRang = !!rangDe?.a
    const infoRang = rangDe ? disposer(rangDe) : null
    const nomType = un ? (un.rang ? (un.obst ? "Obstacle fixe" : un.t === "table" ? (un.libre ? "Table libre" : "Stand (tables)") : un.libre ? "Emplacement libre" : "Stand") : ({ table: "Table", emp: "Emplacement", allee: "Allée vendeurs", allee4: "Allée de 4 m", salle: "Salle", repere: "Repère", fleche: "Flèche", texte: "Texte", trait: "Trait", rail: terrainRang ? "Rangée le long de l’allée" : "Rangée de tables", origine: "Origine des cotes" } as any)[un.t]) : ""

    return (
        <div style={{ display: "grid", gap: 14 }}>
            <div style={{ ...box, display: "grid", gap: 12 }}>
                <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", justifyContent: "space-between" }}>
                    <div><h2 style={{ ...h2, margin: 0 }}>Plan du salon</h2>
                        <p style={muted}>Les stands se rangent dans les rangées : on règle les tables, la façade et la profondeur, tout au 0,5 m. <span style={{ color: C.accent }}>{etat}</span></p></div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                        <select value={edition} onChange={(e) => setEdition(Number(e.target.value))} style={{ ...input, width: "auto", padding: "8px 10px" }}>{[...new Set([...editions, edition + 1])].sort((a, b) => b - a).map((x) => <option key={x} value={x}>Édition {x}</option>)}</select>
                        <button style={small()} onClick={() => imprimer(els, vus, noms, demandes, edition)}>Imprimer (A3 paysage)</button>
                    </div>
                </div>
                {vide && <div style={{ border: `1px dashed ${C.accent}`, padding: 14, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                    <span>Pas encore de plan pour {edition}.</span>
                    <button style={btn()} onClick={() => copierDepuis(precedente)}>Repartir du plan {precedente}</button>
                    <button style={small()} onClick={() => copierDepuis(null)}>Plan vide</button>
                </div>}
                {msg && <p style={{ ...muted, color: msg.err ? C.danger : C.accent }}>{msg.t}</p>}
                <div style={groupe}>
                    <button style={btn()} onClick={repartir}>Répartir les exposants automatiquement</button>
                    <button style={small()} onClick={renumeroter}>Renuméroter dans l’ordre de visite</button>
                    <span style={{ flex: 1 }} />
                    <select value="" onChange={(e) => {
                        const v = e.target.value; e.target.value = ""
                        if (v === "rangp") ajouter({ t: "rang", w: 10.8, h: PROF, tt: "p", e: 0 })
                        else if (v === "rangg") ajouter({ t: "rang", w: 9, h: PROF, tt: "g", e: 0 })
                        else if (v === "allee") ajouter({ t: "allee", w: 10.5, h: 1.5 })
                        else if (v === "allee4") ajouter({ t: "allee4", w: 30, h: 4 })
                        else if (v === "emp") ajouter({ t: "emp", w: 8, h: 5, r: 90, z: "Entre les salles" })
                        else if (v === "fleche") ajouter({ t: "fleche" })
                        else if (v === "texte") ajouter({ t: "texte", w: 4, h: 1, l: "Texte" })
                        else if (v === "origine") ajouter({ t: "origine" })
                        else if (v) ajouter({ t: "repere", w: 3, h: 2, l: v })
                    }} style={{ ...small(), background: C.bg }}>
                        <option value="">+ Ajouter…</option>
                        <optgroup label="Salles"><option value="rangp">Rangée de petites tables (1,80)</option><option value="rangg">Rangée de grandes tables (2,25)</option><option value="allee">Allée vendeurs</option></optgroup>
                        <optgroup label="Terrain"><option value="allee4">Allée de 4 m (puis ses rangées)</option>{!els.some((e) => e.t === "origine") && <option value="origine">Origine des cotes (coin du terrain de foot)</option>}</optgroup>
                        <optgroup label="Entre les salles"><option value="emp">Emplacement</option></optgroup>
                        <optgroup label="Repères">{REPERES.map((r) => <option key={r}>{r}</option>)}<option value="fleche">Flèche (cheminement)</option><option value="texte">Texte</option></optgroup>
                    </select>
                </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: etroit ? "1fr" : "minmax(0, 1fr) 330px", gap: 14, alignItems: "start" }}>
                <div ref={cadreRef} tabIndex={0} onKeyDown={clavier} style={{ position: "relative", height: etroit ? 460 : "min(78vh, 820px)", background: ECRAN.fond, border: `1px solid ${C.line}`, outline: "none", overflow: "hidden", touchAction: "none" }}>
                    <svg ref={svgRef} width="100%" height="100%" viewBox={`${vue.x} ${vue.y} ${vue.w} ${(vue.w * taille.h) / taille.w}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={{ display: "block", userSelect: "none" }}>
                        <Grille vue={vue} ratio={taille.h / taille.w} ech={ech} />
                        {dessin(vus, noms, ECRAN, { echelle: ech, choisis: choix, surbrillance: surb })}
                        {un?.pts && un.pts.map((p, i) => <circle key={i} data-poignee={i} cx={p[0]} cy={p[1]} r={5 / ech} fill={C.accent} style={{ cursor: "move" }} />)}
                    </svg>
                    <div style={{ position: "absolute", left: 10, bottom: 8, right: 10, color: "rgba(255,255,255,0.55)", fontSize: 12, fontFamily: "Poppins, sans-serif", pointerEvents: "none" }}>
                        Clic : choisir (Maj : plusieurs) · glisser un stand : le changer de place dans sa rangée · flèches : 0,5 m · R : tourner · Suppr · Ctrl+Z · molette : zoom</div>
                    <div style={{ position: "absolute", right: 8, top: 8, display: "flex", gap: 6 }}>
                        <button style={{ ...small(), background: "#000" }} onClick={() => cadrer()}>Tout voir</button>
                        <button style={{ ...small(), background: "#000" }} onClick={annuler} disabled={!histo.current.length}>Annuler</button>
                    </div>
                </div>

                <div style={{ display: "grid", gap: 14 }}>
                    <div style={{ ...box, padding: 16, display: "grid", gap: 10 }}>
                        {!sel.length && <p style={muted}>Cliquez une table, un stand ou une allée. Pour poser un exposant : cliquez ses tables (Maj + clic) ou un emplacement libre, puis choisissez-le ci-dessous ; le nombre de tables s’ajuste tout seul.</p>}
                        {sel.length > 0 && <>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                                <strong>{un ? nomType : `${sel.length} éléments`}</strong>
                                {sel.some((e) => e.t === "table") && <span style={{ fontSize: 13, color: C.mute }}>{sel.reduce((s, e) => s + (e.t === "table" ? e.v ?? 1 : 0), 0)} table(s)</span>}
                            </div>
                            {(sel.some((e) => e.t === "table" || e.t === "emp") || itemDe?.l) && !un?.obst && <label style={{ display: "block" }}><span style={label}>Exposant</span>
                                <select value={(un && exposantDe(un.n)?.id) || ""} onChange={(e) => attribuer(e.target.value)} style={{ ...input, padding: "8px 10px" }}>
                                    <option value="">— Aucun (libre) —</option>
                                    {[...demandes].sort((a, b) => (a.stand && b.stand ? triStand(a.stand, b.stand) : a.nom.localeCompare(b.nom))).map((d) => <option key={d.id} value={d.id}>{d.stand ? d.stand + " · " : ""}{d.nom}</option>)}
                                </select></label>}
                            {un && (un.t === "table" || un.t === "emp" || un.t === "repere") && !un.libre && !un.obst && <label style={{ display: "block" }}><span style={label}>N° de stand (21a, 21b… pour un sous-stand)</span>
                                <input value={un.n ?? ""} onChange={(e) => { const n = e.target.value.trim() || undefined; itemDe ? majItem(rangDe!.id, itemDe.id, { n }) : majUn({ n }) }} style={{ ...input, padding: "8px 10px" }} /></label>}

                            {itemDe?.tables && !un?.libre && <div style={{ display: "grid", gap: 6 }}>
                                <span style={label}>Tables du stand : {itemDe.tables.map((t) => (t === "g" ? "G" : "P")).join(" + ")} = {valeur(itemDe.tables)} (petite = 1, grande = 2)</span>
                                <div style={groupe}>
                                    <button style={small()} onClick={() => majRang(rangDe!.id, (its) => ajusterTables(its, itemDe.id, valeur(itemDe.tables!) + 1, rangDe!))}>+ 1 table</button>
                                    <button style={small()} disabled={valeur(itemDe.tables) <= 1} onClick={() => majRang(rangDe!.id, (its) => ajusterTables(its, itemDe.id, valeur(itemDe.tables!) - 1, rangDe!))}>− 1 table</button>
                                    <button style={small()} onClick={() => majItem(rangDe!.id, itemDe.id, { tables: itemDe.tables!.map((t) => (t === "g" ? "p" : "g")) })}>Petites ⇄ grandes</button>
                                </div></div>}
                            {itemDe && !itemDe.tables && <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                                {champ("Façade (m)", itemDe.w, (v) => majItem(rangDe!.id, itemDe.id, { w: v }), { min: 0.5 })}
                                {champ("Profondeur (m)", itemDe.h, (v) => majItem(rangDe!.id, itemDe.id, { h: v }), { min: 0.5 })}
                                {itemDe.l && <label style={{ display: "block" }}><span style={label}>Obstacle</span><input value={itemDe.l} onChange={(e) => majItem(rangDe!.id, itemDe.id, { l: e.target.value })} style={{ ...input, padding: "8px 10px" }} /></label>}
                                {itemDe.l && champ("Position (m depuis le début)", itemDe.fixe, (v) => majItem(rangDe!.id, itemDe.id, { fixe: v }), { min: 0 })}
                                {!itemDe.l && <div style={{ alignSelf: "end", fontSize: 13, color: C.mute }}>{nf((itemDe.w ?? 0) * (itemDe.h ?? 0))} m²</div>}
                            </div>}
                            {un?.rang && <div style={groupe}>
                                <button style={small()} onClick={() => decaler(un, -1)}>◀ Avant</button>
                                <button style={small()} onClick={() => decaler(un, 1)}>Après ▶</button>
                                {!un.obst && <button style={small()} onClick={() => ajouterItem(rangDe!.id, terrainRang ? { w: itemDe!.w, h: itemDe!.h } : { tables: [rangDe!.tt ?? "p"] }, itemDe!.id)}>Insérer {terrainRang ? "un emplacement" : "une table"} après</button>}
                                <button style={small(true)} onClick={supprimer}>{un.t === "table" && !un.libre ? "Libérer les tables" : "Supprimer"}</button>
                            </div>}

                            {rangDe && infoRang && <div style={{ borderTop: `1px solid ${C.line}`, paddingTop: 10, display: "grid", gap: 8 }}>
                                <span style={label}>{terrainRang ? "Rangée le long de l’allée" : "Rangée de tables"} · {nf(infoRang.fin)} / {nf(rangDe.w ?? 0)} m utilisés</span>
                                {infoRang.reste < -0.001 && <p style={{ ...muted, color: C.danger, margin: 0 }}>Ça déborde de {nf(-infoRang.reste)} m : réduisez une façade ou rallongez la rangée.</p>}
                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                                    {champ("Longueur (m)", rangDe.w, (v) => changer((x) => x.map((e) => (e.id === rangDe.id ? { ...e, w: v, items: e.a ? e.items : completer(e.items!, { ...e, w: v }) } : e))), { min: 0.5 })}
                                    {terrainRang && champ("Début (m depuis le début de l’allée)", rangDe.d, (v) => majRang(rangDe.id, () => undefined, { d: v }), { min: 0 })}
                                    {terrainRang && champ("Écart entre stands (m)", rangDe.e, (v) => majRang(rangDe.id, () => undefined, { e: v }), { min: 0 })}
                                    {terrainRang && champ("Profondeur par défaut (m)", rangDe.h, (v) => majRang(rangDe.id, () => undefined, { h: v }), { min: 0.5 })}
                                    {!terrainRang && <label style={{ display: "block" }}><span style={label}>Tables</span><select value={rangDe.tt ?? "p"} onChange={(e) => majRang(rangDe.id, (its, rg) => completer(its, { ...rg, tt: e.target.value as any }), { tt: e.target.value as any })} style={{ ...input, padding: "8px 10px" }}><option value="p">Petites (1,80)</option><option value="g">Grandes (2,25)</option></select></label>}
                                    {!terrainRang && champ("Angle (°)", rangDe.r, (v) => majRang(rangDe.id, () => undefined, { r: v }), { pas: 1 })}
                                </div>
                                <div style={groupe}>
                                    {terrainRang && <button style={small()} onClick={() => ajouterItem(rangDe.id, {})}>+ Emplacement au bout</button>}
                                    <select value="" onChange={(e) => e.target.value && ajouterItem(rangDe.id, terrainRang ? { l: e.target.value, w: 1, h: 1 } : { l: e.target.value, w: 1, h: PROF, tables: undefined })} style={{ ...small(), background: C.bg }}><option value="">+ Obstacle fixe…</option>{OBSTACLES.map((o) => <option key={o}>{o}</option>)}</select>
                                    {un?.t === "rail" && <button style={small(true)} onClick={supprimer}>Supprimer la rangée</button>}
                                </div>
                            </div>}

                            {stocke?.t === "allee4" && <div style={{ display: "grid", gap: 8 }}>
                                <label style={{ display: "block" }}><span style={label}>Nom</span><input value={stocke.l ?? ""} placeholder="Allée principale…" onChange={(e) => majUn({ l: e.target.value })} style={{ ...input, padding: "8px 10px" }} /></label>
                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                                    {champ("Longueur (m)", stocke.w, (v) => majUn({ w: v }), { min: 1 })}
                                    {champ("Largeur (m)", stocke.h, (v) => majUn({ h: v }), { min: 1 })}
                                    {champ("Angle (°)", stocke.r, (v) => majUn({ r: v }), { pas: 1 })}
                                </div>
                                <p style={{ ...muted, fontSize: 12, margin: 0 }}>Les stands se rangent le long des bords de l’allée : déplacez l’allée, ses rangées suivent.</p>
                                <div style={groupe}>
                                    <button style={small()} onClick={() => ajouterRang(stocke, -1)}>+ Rangée côté gauche</button>
                                    <button style={small()} onClick={() => ajouterRang(stocke, 1)}>+ Rangée côté droit</button>
                                    <button style={small(true)} onClick={supprimer}>Supprimer l’allée et ses rangées</button>
                                </div>
                            </div>}
                            {stocke && !rangDe && stocke.t !== "allee4" && !stocke.pts && <div style={{ display: "grid", gap: 8 }}>
                                {(stocke.t === "repere" || stocke.t === "texte" || stocke.t === "salle" || stocke.t === "allee") && <label style={{ display: "block" }}><span style={label}>Libellé</span><input value={stocke.l ?? ""} onChange={(e) => majUn({ l: e.target.value })} style={{ ...input, padding: "8px 10px" }} /></label>}
                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                                    {stocke.t !== "texte" && stocke.t !== "origine" && champ(stocke.t === "emp" ? "Façade (m)" : "Longueur (m)", stocke.w, (v) => majUn({ w: v }), { min: 0.5 })}
                                    {stocke.t !== "origine" && champ(stocke.t === "texte" ? "Taille (m)" : stocke.t === "emp" ? "Profondeur (m)" : "Largeur (m)", stocke.h, (v) => majUn({ h: v }), { min: 0.5 })}
                                    {champ("Angle (°)", stocke.r, (v) => majUn({ r: v }), { pas: 1 })}
                                    {stocke.t === "emp" && <div style={{ alignSelf: "end", fontSize: 13, color: C.mute }}>{nf((stocke.w ?? 0) * (stocke.h ?? 0))} m²</div>}
                                </div>
                                {stocke.t === "origine" && <p style={{ ...muted, fontSize: 12, margin: 0 }}>Posez-la sur le coin du terrain de foot, l’angle dans le sens du bord. Les allées se tracent depuis ce point.</p>}
                                <div style={groupe}><button style={small()} onClick={() => tourner(90)}>Tourner 90°</button><button style={small(true)} onClick={supprimer}>Supprimer</button></div>
                            </div>}
                            {sel.length > 1 && <div style={groupe}><button style={small(true)} onClick={supprimer}>Supprimer / libérer</button></div>}
                        </>}
                    </div>

                    <div style={{ ...box, padding: 16 }}>
                        <span style={label}>Exposants acceptés ({demandes.length})</span>
                        {!demandes.length && <p style={muted}>Aucun exposant accepté pour {edition}. Acceptez les demandes dans « Exposants et réglages ».</p>}
                        <div style={{ display: "grid", gap: 2, maxHeight: etroit ? undefined : "46vh", overflowY: "auto" }}>
                            {[...demandes].sort((a, b) => (a.stand && b.stand ? triStand(a.stand, b.stand) : a.stand ? -1 : b.stand ? 1 : a.nom.localeCompare(b.nom))).map((d) => {
                                const z = d.zone_attribuee || d.zone_1 || "", dedans = z === "Petite salle" || z === "Grande salle"
                                const voulu = dedans ? besoinTables(d) : besoinM2(d), pose = d.stand ? (dedans ? placees.t[d.stand] ?? 0 : placees.s[d.stand] ?? 0) : 0
                                const ok = dedans ? pose === voulu : pose >= voulu - 0.01 && pose > 0
                                return <button key={d.id} onMouseEnter={() => setSurb(d.stand ?? null)} onMouseLeave={() => setSurb(null)}
                                    onClick={() => { if (!d.stand) return; const ids = vus.filter((e) => e.n === d.stand).map((e) => e.id); setChoix(new Set(ids)); if (ids.length) { const b = boite(vus.filter((e) => ids.includes(e.id))); setVue((v) => ({ ...v, x: (b.x0 + b.x1) / 2 - v.w / 2, y: (b.y0 + b.y1) / 2 - (v.w * taille.h) / taille.w / 2 })) } }}
                                    style={{ display: "grid", gridTemplateColumns: "40px 1fr auto", gap: 8, alignItems: "baseline", textAlign: "left", background: "transparent", border: "none", borderBottom: `1px solid ${C.line}`, padding: "7px 2px", color: C.txt, font: "inherit", fontSize: 13, cursor: d.stand ? "pointer" : "default" }}>
                                    <strong>{d.stand || "—"}</strong>
                                    <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{d.nom}<span style={{ color: C.mute }}> · {z || "zone ?"}</span></span>
                                    <span style={{ color: ok ? C.accent : C.danger, whiteSpace: "nowrap" }}>{dedans ? `${pose}/${voulu} t.` : `${nf(pose, 0)}/${nf(voulu, 0)} m²`}</span>
                                </button>
                            })}
                        </div>
                        <p style={{ ...muted, fontSize: 12, marginTop: 8 }}>Tables : une grande compte pour deux petites. En vert : la place correspond à la demande.</p>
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
