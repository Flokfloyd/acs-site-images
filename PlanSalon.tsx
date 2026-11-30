import * as React from "react"
import { C, font, serif } from "./AcsBase.tsx"
import { box, input, label, btn, small, h2, muted } from "./EspaceMembre.tsx"

// Plan du salon (administration) : construit dans le site, une version par édition.
// Unités : mètres. x, y = centre de l'élément, y vers le bas ; r = angle en degrés (sens horaire).
// Une petite table vaut 1, une grande table 2 (comme pour les tables demandées).

export type El = {
    id: string
    t: "table" | "emp" | "allee" | "allee4" | "salle" | "terrain" | "repere" | "fleche" | "texte" | "trait"
    x?: number; y?: number; w?: number; h?: number; r?: number
    pts?: [number, number][]
    n?: string // numéro de stand (8, 21a…)
    l?: string // libellé (Bar, Petite salle…)
    z?: string // zone d'un emplacement extérieur
}
type Demande = { id: string; nom: string; profil: string; zone_attribuee?: string | null; zone_1?: string; tables?: number | null; tables_attribuees?: number | null; metres?: number | null; metres_attribues?: number | null; stand?: string | null }

const ZONES = ["Petite salle", "Entre les salles", "Grande salle", "Terrain de sport"]
const PETITE = 1.8, GRANDE = 2.25, PROF = 0.8
const REPERES = ["Entrée", "Sortie", "Accueil", "Caisse", "Bar", "Buvette", "Toilettes", "Barnum", "Point d’eau", "Électricité", "Parking exposants"]
const PAS = 0.05

const uid = () => "e" + Math.random().toString(36).slice(2, 9)
const arr = (v: number, p = PAS) => Math.round(v / p) * p
const nf = (v: number, d = 2) => (Math.round(v * 10 ** d) / 10 ** d).toLocaleString("fr-FR")
const valeurTable = (e: El) => ((e.w ?? 0) > 2.05 ? 2 : 1)
const cleStand = (s: string) => { const m = /^(\d+)(.*)$/.exec(s || ""); return m ? [Number(m[1]), m[2]] as const : [9999, s] as const }
const triStand = (a: string, b: string) => { const x = cleStand(a), y = cleStand(b); return x[0] - y[0] || String(x[1]).localeCompare(String(y[1])) }

function coins(e: El): [number, number][] {
    if (e.pts) return e.pts
    const a = ((e.r ?? 0) * Math.PI) / 180, w = (e.w ?? 0) / 2, h = (e.h ?? 0) / 2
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
// zone d'un élément : la salle qui le contient, sinon la zone notée sur l'emplacement, sinon le terrain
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
// position d'un point dans le repère du terrain de foot (coin haut-gauche, axes du terrain)
function dansTerrain(p: [number, number], t: El) {
    const a = ((t.r ?? 0) * Math.PI) / 180, dx = p[0] - (t.x ?? 0), dy = p[1] - (t.y ?? 0)
    return [dx * Math.cos(a) + dy * Math.sin(a) + (t.w ?? 0) / 2, -dx * Math.sin(a) + dy * Math.cos(a) + (t.h ?? 0) / 2]
}

// ——— dessin (écran sombre ou impression) ———
type Style = { fond: string; trait: string; table: string; allee: string; emp: string; texte: string; discret: string; choix: string; repere: string }
const ECRAN: Style = { fond: "#0b0b0b", trait: "#f2f2f2", table: "rgba(255,255,255,0.10)", allee: "rgba(120,170,230,0.16)", emp: "rgba(255,255,255,0.04)", texte: "#ffffff", discret: "rgba(255,255,255,0.55)", choix: "#9bbd8a", repere: "rgba(255,200,120,0.14)" }
const PAPIER: Style = { fond: "#ffffff", trait: "#111111", table: "#e6e6e6", allee: "#eef3f9", emp: "#ffffff", texte: "#111111", discret: "#555555", choix: "#111111", repere: "#f7efe2" }

function dessin(els: El[], noms: Record<string, string>, s: Style, o: { echelle: number; choisis?: Set<string>; surbrillance?: string | null; cotes?: boolean }) {
    const k = 1 / o.echelle // 1 px écran en mètres
    const out: React.ReactNode[] = []
    const ordre = ["terrain", "salle", "allee4", "allee", "emp", "repere", "table", "trait", "fleche", "texte"]
    const tries = [...els].sort((a, b) => ordre.indexOf(a.t) - ordre.indexOf(b.t))
    for (const e of tries) {
        const ch = o.choisis?.has(e.id), sur = !!o.surbrillance && e.n === o.surbrillance
        const st = ch || sur ? s.choix : s.trait
        const sw = (ch || sur ? 2.2 : e.t === "salle" ? 1.8 : 1) * k
        const pts = coins(e).map((p) => p.join(",")).join(" ")
        if (e.t === "trait") { out.push(<polyline key={e.id} data-id={e.id} points={pts} fill="none" stroke={st} strokeWidth={sw * 1.4} />); continue }
        if (e.t === "fleche") {
            const [a, b] = e.pts ?? [[0, 0], [1, 0]], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), L = 0.9
            out.push(<g key={e.id} data-id={e.id}><line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={st} strokeWidth={sw * 1.6} strokeDasharray={`${0.5} ${0.3}`} />
                <polygon points={[b, [b[0] - L * Math.cos(ang - 0.45), b[1] - L * Math.sin(ang - 0.45)], [b[0] - L * Math.cos(ang + 0.45), b[1] - L * Math.sin(ang + 0.45)]].map((p) => p.join(",")).join(" ")} fill={st} /></g>)
            continue
        }
        if (e.t === "texte") { out.push(<text key={e.id} data-id={e.id} x={e.x} y={e.y} fill={ch ? s.choix : s.texte} fontSize={(e.h || 1.2)} fontFamily="Poppins, sans-serif" textAnchor="middle" dominantBaseline="central" transform={`rotate(${e.r ?? 0} ${e.x} ${e.y})`}>{e.l || "Texte"}</text>); continue }
        const fill = e.t === "table" ? s.table : e.t === "allee" ? s.allee : e.t === "emp" ? s.emp : e.t === "repere" ? s.repere : "none"
        const dash = e.t === "allee4" || e.t === "terrain" ? `${0.6} ${0.4}` : e.t === "allee" ? `${0.25} ${0.2}` : undefined
        out.push(<polygon key={e.id} data-id={e.id} points={pts} fill={fill} stroke={st} strokeWidth={sw} strokeDasharray={dash} />)
    }
    // libellés
    for (const e of tries) {
        if (e.pts || e.t === "texte" || e.t === "trait" || e.t === "fleche") continue
        const [cx, cy] = centre(e), w = e.w ?? 0, h = e.h ?? 0
        const rot = (() => { let r = e.r ?? 0; if (h > w) r += 90; r = ((r + 180) % 360 + 360) % 360 - 180; if (r > 90) r -= 180; if (r < -90) r += 180; return r })()
        if (e.t === "table") {
            if (e.n) out.push(<text key={"n" + e.id} x={cx} y={cy} fill={s.texte} fontSize={0.42} fontWeight={600} fontFamily="Poppins, sans-serif" textAnchor="middle" dominantBaseline="central" transform={`rotate(${rot} ${cx} ${cy})`} style={{ pointerEvents: "none" }}>{e.n}</text>)
            continue
        }
        const lignes: string[] = []
        if (e.t === "emp") { if (e.n) lignes.push(e.n); if (e.n && noms[e.n]) lignes.push(noms[e.n]); if (o.cotes !== false) lignes.push(`${nf(Math.max(w, h), 1)} × ${nf(Math.min(w, h), 1)} m`) }
        else if (e.t === "repere") { lignes.push(e.l || "Repère"); if (e.n) lignes.push(e.n + (noms[e.n] ? " · " + noms[e.n] : "")) }
        else if (e.t === "salle" || e.t === "terrain") { if (!e.l) continue; lignes.push(e.l) }
        else if (e.t === "allee4") lignes.push(e.l || `Allée ${nf(Math.min(w, h), 1)} m`)
        else continue
        const taille = Math.max(0.35, Math.min(0.9, Math.min(Math.max(w, h) / 9, Math.min(w, h) / 3.2)))
        const yy = e.t === "salle" ? cy - 0 : cy
        out.push(<text key={"l" + e.id} x={cx} y={yy} fill={e.t === "salle" || e.t === "terrain" || e.t === "allee4" ? s.discret : s.texte} fontSize={e.t === "salle" ? 1.1 : taille} fontFamily="Poppins, sans-serif" textAnchor="middle" transform={`rotate(${rot} ${cx} ${cy})`} style={{ pointerEvents: "none" }}>
            {lignes.map((t, i) => <tspan key={i} x={cx} dy={i === 0 ? `${-(lignes.length - 1) * 0.6 + 0.35}em` : "1.2em"} fontWeight={i === 0 && e.n ? 700 : 400}>{t}</tspan>)}</text>)
    }
    // nom de l'exposant au milieu de ses tables
    const groupes: Record<string, [number, number][]> = {}
    for (const e of els) if (e.t === "table" && e.n) (groupes[e.n] ??= []).push(centre(e))
    for (const [n, ps] of Object.entries(groupes)) {
        if (!noms[n]) continue
        const xs = ps.map((p) => p[0]), ys = ps.map((p) => p[1])
        const vertical = Math.max(...ys) - Math.min(...ys) > Math.max(...xs) - Math.min(...xs)
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2
        out.push(<text key={"g" + n} x={cx} y={cy} fill={s.discret} fontSize={0.38} fontFamily="Poppins, sans-serif" textAnchor="middle" dominantBaseline="central" transform={vertical ? `rotate(-90 ${cx} ${cy}) translate(0 ${-0.75})` : `translate(0 ${-0.75})`} style={{ pointerEvents: "none" }}>{noms[n]}</text>)
    }
    return out
}

// ——— impression A3 paysage ———
function imprimer(els: El[], noms: Record<string, string>, demandes: Demande[], edition: number) {
    const pages: { titre: string; els: El[]; cotes?: boolean }[] = []
    pages.push({ titre: "Vue d’ensemble", els })
    const parZone = (z: string) => els.filter((e) => zoneDe(e, els) === z || (e.t === "salle" && e.l === z))
    const petite = parZone("Petite salle"), entre = els.filter((e) => e.t === "emp" && zoneDe(e, els) === "Entre les salles")
    if (petite.length) pages.push({ titre: "Petite salle et entre les salles", els: [...petite, ...entre] })
    const grande = parZone("Grande salle"); if (grande.length) pages.push({ titre: "Grande salle", els: grande })
    const ter0 = els.find((e) => e.t === "terrain")
    const surTerrain = (e: El) => (ter0 ? dansPoly(centre(e), coins(ter0)) : zoneDe(e, els) === "Terrain de sport")
    const terrain = els.filter((e) => e.t === "terrain" || (e.t !== "salle" && e.t !== "table" && e.t !== "allee" && (e.t === "emp" ? zoneDe(e, els) === "Terrain de sport" : surTerrain(e))))
    if (terrain.length) pages.push({ titre: "Terrain de sport", els: terrain, cotes: true })
    const W = 400, H = 260 // mm utiles (A3 paysage moins les marges)
    const svg = (p: { titre: string; els: El[]; cotes?: boolean }) => {
        const b = boite(p.els), m = 2
        const ech = Math.min(W / (b.x1 - b.x0 + 2 * m), (H - 14) / (b.y1 - b.y0 + 2 * m)) // mm par mètre
        const vb = `${b.x0 - m} ${b.y0 - m} ${b.x1 - b.x0 + 2 * m} ${b.y1 - b.y0 + 2 * m}`
        // grille de 1 m pour mesurer au mètre en salle
        let grille = ""
        for (let x = Math.ceil(b.x0 - m); x <= b.x1 + m; x++) grille += `<line x1="${x}" y1="${b.y0 - m}" x2="${x}" y2="${b.y1 + m}" stroke="${x % 5 ? "#eee" : "#d4d4d4"}" stroke-width="${0.25 / ech}"/>`
        for (let y = Math.ceil(b.y0 - m); y <= b.y1 + m; y++) grille += `<line x1="${b.x0 - m}" y1="${y}" x2="${b.x1 + m}" y2="${y}" stroke="${y % 5 ? "#eee" : "#d4d4d4"}" stroke-width="${0.25 / ech}"/>`
        const corps = svgTexte(dessin(p.els, noms, PAPIER, { echelle: ech * 3.78, cotes: true }))
        // cotes de traçage depuis le bord du terrain de foot
        let cotes = "", tableau = ""
        const ter = els.find((e) => e.t === "terrain")
        if (p.cotes && ter) {
            const tc = coins(ter)
            cotes += `<circle cx="${tc[0][0]}" cy="${tc[0][1]}" r="${2 / ech}" fill="#c0392b"/><text x="${tc[0][0] + 3 / ech}" y="${tc[0][1] - 3 / ech}" font-size="${3.2 / ech}" fill="#c0392b" font-family="Poppins">Origine des cotes</text>`
            const lignes = p.els.filter((e) => e.t === "emp").map((e) => {
                const cs = coins(e).map((q) => dansTerrain(q, ter))
                const xmin = Math.min(...cs.map((q) => q[0])), ymin = Math.min(...cs.map((q) => q[1]))
                const [cx, cy] = centre(e)
                cotes += `<text x="${cx}" y="${cy + Math.min(e.w ?? 0, e.h ?? 0) / 2 - 0.4}" font-size="${2.6 / ech}" fill="#c0392b" text-anchor="middle" font-family="Poppins">↦ ${nf(xmin, 1)} · ↧ ${nf(ymin, 1)}</text>`
                return { n: e.n || "—", nom: e.n ? noms[e.n] || "" : "", x: xmin, y: ymin, w: Math.max(e.w ?? 0, e.h ?? 0), h: Math.min(e.w ?? 0, e.h ?? 0) }
            }).sort((a, b) => triStand(a.n, b.n))
            tableau = `<div class="cotes"><b>Cotes de traçage</b> depuis le coin repère (point rouge) du terrain de foot, le long de ses bords : ↦ distance le long du bord haut, ↧ distance depuis le bord haut, jusqu’au coin le plus proche de l’emplacement.<table><tr><th>Stand</th><th>Exposant</th><th>↦ (m)</th><th>↧ (m)</th><th>Dimensions (m)</th></tr>${lignes.map((l) => `<tr><td>${esc(l.n)}</td><td>${esc(l.nom)}</td><td>${nf(l.x, 1)}</td><td>${nf(l.y, 1)}</td><td>${nf(l.w, 1)} × ${nf(l.h, 1)}</td></tr>`).join("")}</table></div>`
        }
        const barre = `<g transform="translate(${b.x0 - m + 1} ${b.y1 + m - 1})"><rect width="5" height="${0.25}" fill="#111"/><rect x="5" width="5" height="${0.25}" fill="#fff" stroke="#111" stroke-width="${0.15 / ech}"/><text y="${-0.4}" font-size="${3 / ech}" font-family="Poppins">0</text><text x="5" y="${-0.4}" font-size="${3 / ech}" font-family="Poppins" text-anchor="middle">5 m</text><text x="10" y="${-0.4}" font-size="${3 / ech}" font-family="Poppins" text-anchor="middle">10 m</text></g>`
        return `<section><h1>Salon des plantes ${edition} · ${esc(p.titre)}</h1><p class="s">Échelle ≈ 1/${Math.round(1000 / ech)} · grille de 1 m · imprimé le ${new Date().toLocaleDateString("fr-FR")}</p>
<svg viewBox="${vb}" width="${(b.x1 - b.x0 + 2 * m) * ech}mm" height="${(b.y1 - b.y0 + 2 * m) * ech}mm" xmlns="http://www.w3.org/2000/svg">${grille}${corps}${cotes}${barre}</svg>${tableau}</section>`
    }
    const liste = `<section><h1>Salon des plantes ${edition} · Exposants par stand</h1><table class="l"><tr><th>Stand</th><th>Exposant</th><th>Zone</th><th>Tables</th><th>m²</th></tr>${demandes.filter((d) => d.stand).sort((a, b) => triStand(a.stand!, b.stand!)).map((d) => `<tr><td>${esc(d.stand!)}</td><td>${esc(d.nom)}</td><td>${esc(d.zone_attribuee || d.zone_1 || "")}</td><td>${d.tables_attribuees ?? d.tables ?? ""}</td><td>${d.metres_attribues ?? d.metres ?? ""}</td></tr>`).join("")}</table></section>`
    const w = window.open("", "_blank"); if (!w) return
    w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Plan du salon ${edition}</title><style>
@page{size:A3 landscape;margin:10mm} body{margin:0;font-family:Poppins,Arial,sans-serif;color:#111}
section{page-break-after:always;break-after:page} section:last-child{page-break-after:auto}
h1{font-size:16pt;margin:0 0 2mm} .s{font-size:9pt;color:#555;margin:0 0 3mm} svg{display:block;max-width:400mm;max-height:250mm}
.cotes{font-size:8.5pt;margin-top:3mm} table{border-collapse:collapse;width:100%;break-inside:avoid} th,td{border:1px solid #bbb;padding:1mm 2mm;text-align:left;font-size:8.5pt}
table.l td,table.l th{font-size:10pt}
</style></head><body>${pages.map(svg).join("")}${liste}<script>window.onload=function(){setTimeout(function(){window.print()},300)}</script></body></html>`)
    w.document.close()
}
const esc = (s: string) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!))
// transforme les éléments React du dessin en texte SVG (pour la fenêtre d'impression)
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

// ——— répartition automatique ———
// tables d'une zone dans l'ordre de visite : rangée par rangée (rangées = tables alignées)
function tablesEnOrdre(els: El[], zone: string) {
    const ts = els.filter((e) => e.t === "table" && zoneDe(e, els) === zone)
    const verticales = ts.filter((e) => Math.abs(Math.cos(((e.r ?? 0) * Math.PI) / 180)) < 0.5)
    const vert = verticales.length > ts.length / 2
    const cle = (e: El) => (vert ? [arr(e.x ?? 0, 0.5), e.y ?? 0] : [arr(e.y ?? 0, 0.5), e.x ?? 0])
    return ts.sort((a, b) => cle(a)[0] - cle(b)[0] || cle(a)[1] - cle(b)[1])
}
const besoinTables = (d: Demande) => Math.max(1, Number(d.tables_attribuees ?? d.tables ?? 0) || 1)
const besoinM2 = (d: Demande) => Number(d.metres_attribues ?? d.metres ?? 0) || 9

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

    // ——— chargement ———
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
            setVide(!p.data); setEls(e); cadrer(e)
        })()
    }, [edition, client])
    React.useEffect(() => {
        const el = cadreRef.current; if (!el || typeof ResizeObserver === "undefined") return
        const ro = new ResizeObserver(() => setTaille({ w: el.clientWidth, h: el.clientHeight })); ro.observe(el); return () => ro.disconnect()
    }, [els === null])
    const cadrer = (e: El[] = els ?? []) => { const b = boite(e); setVue({ x: b.x0 - 3, y: b.y0 - 3, w: Math.max(20, b.x1 - b.x0 + 6) }) }

    // ——— enregistrement automatique ———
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

    const noms = React.useMemo(() => {
        const m: Record<string, string> = {}
        for (const d of demandes) if (d.stand) m[d.stand] = d.nom
        return m
    }, [demandes])
    const placees = React.useMemo(() => {
        const t: Record<string, number> = {}, s: Record<string, number> = {}
        for (const e of els ?? []) if (e.n) { if (e.t === "table") t[e.n] = (t[e.n] ?? 0) + valeurTable(e); if (e.t === "emp") s[e.n] = (s[e.n] ?? 0) + (e.w ?? 0) * (e.h ?? 0) }
        return { t, s }
    }, [els])

    // ——— numéros de stand : on écrit aussi dans la demande de l'exposant ———
    const majStand = async (d: Demande, stand: string | null) => {
        setDemandes((x) => x.map((y) => (y.id === d.id ? { ...y, stand } : y)))
        const { error } = await client.from("demandes_salon").update({ stand }).eq("id", d.id)
        if (error) setMsg({ t: error.message, err: true })
    }
    const prochainNumero = () => { const pris = new Set([...demandes.map((d) => d.stand), ...(els ?? []).map((e) => e.n)].filter(Boolean).map((s) => cleStand(s!)[0])); let n = 1; while (pris.has(n)) n++; return String(n) }
    const attribuer = async (id: string) => {
        if (!choix.size) return
        if (!id) { changer((e) => e.map((x) => (choix.has(x.id) ? { ...x, n: undefined } : x))); return }
        const d = demandes.find((x) => x.id === id)!; let n = d.stand
        if (!n) { n = prochainNumero(); await majStand(d, n) }
        changer((e) => e.map((x) => (choix.has(x.id) ? { ...x, n: n! } : x)))
    }

    // ——— outils ———
    const centreVue = (): [number, number] => [arr(vue.x + vue.w / 2), arr(vue.y + (vue.w * taille.h) / taille.w / 2)]
    const ajouter = (base: Partial<El>) => {
        const [cx, cy] = centreVue()
        const e: El = { id: uid(), t: "table", x: cx, y: cy, w: PETITE, h: PROF, r: 0, ...base } as El
        if (e.t === "fleche" || e.t === "trait") { e.pts = [[cx - 3, cy], [cx + 3, cy]]; delete e.x; delete e.y; delete e.w; delete e.h; delete e.r }
        changer((x) => [...x, e]); setChoix(new Set([e.id]))
    }
    const dupliquer = (fois = 1) => {
        if (!choix.size) return
        const sel = (els ?? []).filter((e) => choix.has(e.id))
        // les copies se placent bout à bout (dans le sens de la longueur) pour faire une rangée
        const b = boite(sel), seul = sel.length === 1 ? sel[0] : null
        const pas: [number, number] = seul && !seul.pts ? [Math.cos(((seul.r ?? 0) * Math.PI) / 180) * (seul.w ?? 0), Math.sin(((seul.r ?? 0) * Math.PI) / 180) * (seul.w ?? 0)] : [b.x1 - b.x0 + 0.5, 0]
        const nouveaux: El[] = []
        for (let i = 1; i <= fois; i++) for (const e of sel) {
            const c: El = { ...e, id: uid() }
            if (c.pts) c.pts = c.pts.map(([x, y]) => [x + pas[0] * i, y + pas[1] * i])
            else { c.x = arr((c.x ?? 0) + pas[0] * i, 0.01); c.y = arr((c.y ?? 0) + pas[1] * i, 0.01) }
            nouveaux.push(c)
        }
        changer((x) => [...x, ...nouveaux]); setChoix(new Set(nouveaux.slice(-sel.length).map((e) => e.id)))
    }
    const supprimer = () => { if (choix.size) { changer((x) => x.filter((e) => !choix.has(e.id))); setChoix(new Set()) } }
    const deplacer = (dx: number, dy: number, memo = true) => changer((x) => x.map((e) => (choix.has(e.id) ? (e.pts ? { ...e, pts: e.pts.map(([a, b]) => [arr(a + dx, 0.01), arr(b + dy, 0.01)] as [number, number]) } : { ...e, x: arr((e.x ?? 0) + dx, 0.01), y: arr((e.y ?? 0) + dy, 0.01) }) : e)), memo)
    const tourner = (deg: number) => {
        const sel = (els ?? []).filter((e) => choix.has(e.id)); if (!sel.length) return
        const b = boite(sel), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, a = (deg * Math.PI) / 180
        const rp = ([x, y]: [number, number]): [number, number] => [arr(cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), 0.01), arr(cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a), 0.01)]
        changer((x) => x.map((e) => { if (!choix.has(e.id)) return e; if (e.pts) return { ...e, pts: e.pts.map(rp) }; const [nx, ny] = rp([e.x ?? 0, e.y ?? 0]); return { ...e, x: nx, y: ny, r: ((((e.r ?? 0) + deg) % 360) + 360) % 360 } }))
    }

    // ——— automatique ———
    const repartir = () => {
        if (!els) return
        if (!window.confirm("Répartir automatiquement les exposants acceptés sur les tables et les emplacements ? Les numéros déjà posés sur le plan sont remplacés ; les tailles des emplacements extérieurs ne bougent pas.")) return
        // les sous-stands (21a, 21b…) restent où ils sont
        const sousStand = (x: El) => /^\d+[a-z]$/i.test(x.n ?? "")
        let e = els.map((x) => ((x.t === "table" || x.t === "emp") && !sousStand(x) ? { ...x, n: undefined } : x))
        const parZone = (z: string) => demandes.filter((d) => (d.zone_attribuee || d.zone_1) === z).sort((a, b) => (a.stand && b.stand ? triStand(a.stand, b.stand) : a.stand ? -1 : b.stand ? 1 : a.nom.localeCompare(b.nom)))
        const manque: string[] = []
        const numeros = new Map<string, string>()
        let suivant = 1
        const basesSous = new Set(e.filter(sousStand).map((x) => String(cleStand(x.n!)[0])))
        const num = (d: Demande) => { if (!numeros.has(d.id)) { while (basesSous.has(String(suivant))) suivant++; numeros.set(d.id, String(suivant++)) } return numeros.get(d.id)! }
        for (const z of ZONES) {
            const ds = parZone(z)
            if (z === "Petite salle" || z === "Grande salle") {
                const ts = tablesEnOrdre(e, z).filter((t) => !sousStand(t)); let i = 0
                for (const d of ds) {
                    let reste = besoinTables(d); const n = num(d)
                    while (reste > 0 && i < ts.length) { const t = ts[i++]; e = e.map((x) => (x.id === t.id ? { ...x, n } : x)); reste -= valeurTable(t) }
                    if (reste > 0) manque.push(`${d.nom} : ${reste} table(s) manquante(s) en ${z}`)
                }
            } else {
                const libres = e.filter((x) => x.t === "emp" && zoneDe(x, e) === z && !sousStand(x))
                const parTaille = [...ds].sort((a, b) => besoinM2(b) - besoinM2(a))
                for (const d of parTaille) num(d)
                for (const d of parTaille) {
                    const n = num(d), m2 = besoinM2(d)
                    const dispo = libres.filter((x) => !e.find((y) => y.id === x.id)?.n)
                    const bon = dispo.filter((x) => (x.w ?? 0) * (x.h ?? 0) >= m2 - 0.01).sort((a, b) => (a.w! * a.h!) - (b.w! * b.h!))[0]
                    if (bon) e = e.map((x) => (x.id === bon.id ? { ...x, n } : x))
                    else {
                        // emplacement à créer : on le pose à côté, à placer ensuite à la main
                        const prof = m2 >= 20 ? 5 : m2 >= 9 ? 3 : 2, larg = arr(Math.max(2, m2 / prof), 0.5)
                        const b = boite(e)
                        const c: El = { id: uid(), t: "emp", x: b.x1 + 4 + larg / 2, y: b.y0 + 2 + manque.length * (prof + 1), w: larg, h: prof, r: 0, n, z }
                        e = [...e, c]; manque.push(`${d.nom} : emplacement de ${nf(m2, 1)} m² créé à droite du plan, à placer`)
                    }
                }
            }
        }
        // numéros définitifs : dans l'ordre de visite ; les demandes sont mises à jour
        changer(() => e)
        for (const d of demandes) { const n = numeros.get(d.id); if (n && n !== d.stand && !/^\d+[a-z]$/i.test(d.stand ?? "")) majStand(d, n) }
        setMsg({ t: manque.length ? "Répartition faite. À reprendre : " + manque.join(" ; ") : "Répartition faite : chaque exposant accepté a sa place. Ajustez à la main si besoin." , err: !!manque.length })
    }
    const renumeroter = () => {
        if (!els || !window.confirm("Renuméroter les stands dans l’ordre de visite (Petite salle, entre les salles, Grande salle, terrain) ? Les numéros des exposants sont mis à jour.")) return
        const ordre: string[] = []
        for (const z of ZONES) {
            const items = z === "Petite salle" || z === "Grande salle" ? tablesEnOrdre(els, z) : els.filter((x) => x.t === "emp" && zoneDe(x, els) === z).sort((a, b) => (a.y! - b.y!) || (a.x! - b.x!))
            for (const x of items) if (x.n && !/^\d+[a-z]$/i.test(x.n) && !ordre.includes(x.n)) ordre.push(x.n)
        }
        const map = new Map(ordre.map((n, i) => [n, String(i + 1)]))
        changer((x) => x.map((e) => (e.n && map.has(e.n) ? { ...e, n: map.get(e.n) } : e)))
        for (const d of demandes) if (d.stand && map.has(d.stand) && map.get(d.stand) !== d.stand) majStand(d, map.get(d.stand)!)
        setMsg({ t: `${map.size} stands renumérotés de 1 à ${map.size}. Les sous-stands (21a, 21b…) gardent leur numéro.` })
    }
    const copierDepuis = async (ed: number | null) => {
        let e: El[] = []
        if (ed != null) { const p = await client.from("salon_plans").select("elements").eq("edition", ed).maybeSingle(); e = ((p.data?.elements as El[]) ?? []).map((x) => ({ ...x, id: uid(), n: x.t === "repere" && /\d+[a-z]/i.test(x.n ?? "") ? x.n : undefined })) }
        setEls(e); setVide(false); cadrer(e); enregistrer(e)
    }

    // ——— souris ———
    const ech = taille.w / vue.w // px par mètre
    const versPlan = (cx: number, cy: number): [number, number] => { const r = svgRef.current!.getBoundingClientRect(); return [vue.x + (cx - r.left) / ech, vue.y + (cy - r.top) / ech] }
    const glisse = React.useRef<{ mode: "deplace" | "vue" | "point"; x: number; y: number; vx: number; vy: number; fait: number[]; memo: boolean; idx?: number; id?: string } | null>(null)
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
            setChoix(n); glisse.current = { mode: "deplace", x: px, y: py, vx: 0, vy: 0, fait: [0, 0], memo: true }
        } else {
            if (!ev.shiftKey) setChoix(new Set())
            glisse.current = { mode: "vue", x: ev.clientX, y: ev.clientY, vx: vue.x, vy: vue.y, fait: [0, 0], memo: false }
        }
    }
    const move = (ev: React.PointerEvent) => {
        const g = glisse.current; if (!g) return
        if (g.mode === "vue") { setVue((v) => ({ ...v, x: g.vx - (ev.clientX - g.x) / ech, y: g.vy - (ev.clientY - g.y) / ech })); return }
        const [px, py] = versPlan(ev.clientX, ev.clientY)
        const p = ev.altKey ? 0.01 : PAS
        if (g.mode === "point") {
            const nx = arr(px, p), ny = arr(py, p)
            changer((x) => x.map((e) => (e.id === g.id && e.pts ? { ...e, pts: e.pts.map((q, i) => (i === g.idx ? [nx, ny] : q)) as [number, number][] } : e)), g.memo); g.memo = false; return
        }
        const dx = arr(px - g.x, p) - g.fait[0], dy = arr(py - g.y, p) - g.fait[1]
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
        const pas = ev.shiftKey ? 0.5 : PAS
        const k = ev.key
        if (k === "ArrowLeft") deplacer(-pas, 0); else if (k === "ArrowRight") deplacer(pas, 0); else if (k === "ArrowUp") deplacer(0, -pas); else if (k === "ArrowDown") deplacer(0, pas)
        else if (k === "Delete" || k === "Backspace") supprimer()
        else if ((ev.ctrlKey || ev.metaKey) && k.toLowerCase() === "d") dupliquer()
        else if ((ev.ctrlKey || ev.metaKey) && k.toLowerCase() === "z") annuler()
        else if (k.toLowerCase() === "r") tourner(ev.shiftKey ? -90 : 90)
        else if (k === "Escape") setChoix(new Set())
        else return
        ev.preventDefault()
    }

    if (msg?.err && !els) return <div style={box}><p style={muted}>{msg.t}</p></div>
    if (!els || edition == null) return <div style={box}><p style={muted}>Chargement du plan…</p></div>

    const sel = els.filter((e) => choix.has(e.id)), un = sel.length === 1 ? sel[0] : null
    const majUn = (p: Partial<El>) => un && changer((x) => x.map((e) => (e.id === un.id ? { ...e, ...p } : e)))
    const champNum = (lib: string, v: number | undefined, f: (n: number) => void, pas = 0.05) => (
        <label style={{ display: "block" }}><span style={{ ...label, marginBottom: 4 }}>{lib}</span>
            <input type="number" step={pas} value={v == null ? "" : Math.round(v * 100) / 100} onChange={(e) => { const n = parseFloat(e.target.value); if (!isNaN(n)) f(n) }} style={{ ...input, padding: "8px 10px" }} /></label>)
    const groupeBtn: React.CSSProperties = { display: "flex", gap: 6, flexWrap: "wrap" }
    const exposantDe = (n?: string) => (n ? demandes.find((d) => d.stand === n) : undefined)
    const precedente = editions.find((x) => x < edition) ?? (edition - 1)

    return (
        <div style={{ display: "grid", gap: 14 }}>
            <div style={{ ...box, display: "grid", gap: 12 }}>
                <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", justifyContent: "space-between" }}>
                    <div><h2 style={{ ...h2, margin: 0 }}>Plan du salon</h2>
                        <p style={muted}>Construit ici, une version par édition. Fond noir, filaire blanc ; enregistrement automatique. <span style={{ color: C.accent }}>{etat}</span></p></div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                        <select value={edition} onChange={(e) => setEdition(Number(e.target.value))} style={{ ...input, width: "auto", padding: "8px 10px" }}>{[...new Set([...editions, edition + 1])].sort((a, b) => b - a).map((x) => <option key={x} value={x}>Édition {x}</option>)}</select>
                        <button style={small()} onClick={() => imprimer(els, noms, demandes, edition)}>Imprimer (A3 paysage)</button>
                    </div>
                </div>
                {vide && <div style={{ border: `1px dashed ${C.accent}`, padding: 14, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                    <span>Pas encore de plan pour {edition}.</span>
                    <button style={btn()} onClick={() => copierDepuis(precedente)}>Repartir du plan {precedente}</button>
                    <button style={small()} onClick={() => copierDepuis(null)}>Plan vide</button>
                </div>}
                {msg && <p style={{ ...muted, color: msg.err ? C.danger : C.accent }}>{msg.t}</p>}
                <div style={groupeBtn}>
                    <button style={small()} onClick={() => ajouter({ t: "table", w: PETITE, h: PROF })}>+ Petite table 1,80</button>
                    <button style={small()} onClick={() => ajouter({ t: "table", w: GRANDE, h: PROF })}>+ Grande table 2,25</button>
                    <button style={small()} onClick={() => ajouter({ t: "allee", w: 10.8, h: 1.6, l: "Allée vendeurs" })}>+ Allée vendeurs</button>
                    <button style={small()} onClick={() => ajouter({ t: "emp", w: 5, h: 3, z: "Terrain de sport" })}>+ Emplacement</button>
                    <button style={small()} onClick={() => ajouter({ t: "allee4", w: 30, h: 4 })}>+ Allée 4 m</button>
                    <select value="" onChange={(e) => e.target.value && ajouter({ t: "repere", w: 3, h: 2, l: e.target.value })} style={{ ...small(), background: C.bg }}><option value="">+ Repère…</option>{REPERES.map((r) => <option key={r}>{r}</option>)}</select>
                    <button style={small()} onClick={() => ajouter({ t: "fleche" })}>+ Flèche</button>
                    <button style={small()} onClick={() => ajouter({ t: "texte", w: 4, h: 1, l: "Texte" })}>+ Texte</button>
                    {!els.some((e) => e.t === "terrain") && <button style={small()} onClick={() => ajouter({ t: "terrain", w: 90, h: 50, l: "Terrain de foot" })}>+ Terrain de foot (repère des cotes)</button>}
                    <span style={{ flex: 1 }} />
                    <button style={btn()} onClick={repartir}>Répartir les exposants automatiquement</button>
                    <button style={small()} onClick={renumeroter}>Renuméroter dans l’ordre de visite</button>
                </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: etroit ? "1fr" : "minmax(0, 1fr) 320px", gap: 14, alignItems: "start" }}>
                <div ref={cadreRef} tabIndex={0} onKeyDown={clavier} style={{ position: "relative", height: etroit ? 460 : "min(78vh, 820px)", background: ECRAN.fond, border: `1px solid ${C.line}`, outline: "none", overflow: "hidden", touchAction: "none" }}>
                    <svg ref={svgRef} width="100%" height="100%" viewBox={`${vue.x} ${vue.y} ${vue.w} ${(vue.w * taille.h) / taille.w}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={{ display: "block", cursor: glisse.current?.mode === "vue" ? "grabbing" : "default", userSelect: "none" }}>
                        <Grille vue={vue} ratio={taille.h / taille.w} ech={ech} />
                        {dessin(els, noms, ECRAN, { echelle: ech, choisis: choix, surbrillance: surb })}
                        {un?.pts && un.pts.map((p, i) => <circle key={i} data-poignee={i} cx={p[0]} cy={p[1]} r={5 / ech} fill={C.accent} style={{ cursor: "move" }} />)}
                    </svg>
                    <div style={{ position: "absolute", left: 10, bottom: 8, color: "rgba(255,255,255,0.55)", fontSize: 12, fontFamily: "Poppins, sans-serif", pointerEvents: "none" }}>
                        Clic : choisir (Maj : plusieurs) · glisser : déplacer (Alt : au cm) · flèches : 5 cm (Maj : 50 cm) · R : tourner · Ctrl+D : copier bout à bout · Suppr · Ctrl+Z · molette : zoom</div>
                    <div style={{ position: "absolute", right: 8, top: 8, display: "flex", gap: 6 }}>
                        <button style={{ ...small(), background: "#000" }} onClick={() => cadrer()}>Tout voir</button>
                        <button style={{ ...small(), background: "#000" }} onClick={annuler} disabled={!histo.current.length}>Annuler</button>
                    </div>
                </div>

                <div style={{ display: "grid", gap: 14 }}>
                    <div style={{ ...box, padding: 16, display: "grid", gap: 10 }}>
                        {!sel.length && <p style={muted}>Cliquez un élément du plan pour le régler. Pour poser un exposant, choisissez ses tables (Maj + clic) puis l’exposant ci-dessous.</p>}
                        {sel.length > 0 && <>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                                <strong>{un ? { table: valeurTable(un) === 2 ? "Grande table" : "Petite table", emp: "Emplacement", allee: "Allée vendeurs", allee4: "Allée visiteurs", salle: "Salle", terrain: "Terrain de foot", repere: "Repère", fleche: "Flèche", texte: "Texte", trait: "Trait" }[un.t] : `${sel.length} éléments`}</strong>
                                {sel.filter((e) => e.t === "table").length > 1 && <span style={{ fontSize: 13, color: C.mute }}>{sel.filter((e) => e.t === "table").reduce((s, e) => s + valeurTable(e), 0)} table(s)</span>}
                            </div>
                            {sel.some((e) => e.t === "table" || e.t === "emp" || e.t === "repere") && <label style={{ display: "block" }}><span style={label}>Exposant</span>
                                <select value={(un && exposantDe(un.n)?.id) || ""} onChange={(e) => attribuer(e.target.value)} style={{ ...input, padding: "8px 10px" }}>
                                    <option value="">— Aucun —</option>
                                    {[...demandes].sort((a, b) => (a.stand && b.stand ? triStand(a.stand, b.stand) : a.nom.localeCompare(b.nom))).map((d) => <option key={d.id} value={d.id}>{d.stand ? d.stand + " · " : ""}{d.nom}</option>)}
                                </select></label>}
                            {un && (un.t === "table" || un.t === "emp" || un.t === "repere") && <label style={{ display: "block" }}><span style={label}>N° de stand (21a, 21b… pour un sous-stand)</span>
                                <input value={un.n ?? ""} onChange={(e) => majUn({ n: e.target.value.trim() || undefined })} style={{ ...input, padding: "8px 10px" }} /></label>}
                            {un && (un.t === "repere" || un.t === "texte" || un.t === "salle" || un.t === "terrain" || un.t === "allee4" || un.t === "allee") && <label style={{ display: "block" }}><span style={label}>Libellé</span>
                                <input value={un.l ?? ""} onChange={(e) => majUn({ l: e.target.value })} style={{ ...input, padding: "8px 10px" }} /></label>}
                            {un && un.t === "emp" && <label style={{ display: "block" }}><span style={label}>Zone</span>
                                <select value={un.z || "Terrain de sport"} onChange={(e) => majUn({ z: e.target.value })} style={{ ...input, padding: "8px 10px" }}>{["Entre les salles", "Terrain de sport"].map((z) => <option key={z}>{z}</option>)}</select></label>}
                            {un && !un.pts && <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                                {champNum("X (m)", un.x, (v) => majUn({ x: v }))}
                                {champNum("Y (m)", un.y, (v) => majUn({ y: v }))}
                                {un.t !== "texte" && champNum("Longueur (m)", un.w, (v) => majUn({ w: Math.max(0.1, v) }))}
                                {champNum(un.t === "texte" ? "Taille (m)" : "Largeur (m)", un.h, (v) => majUn({ h: Math.max(0.1, v) }))}
                                {champNum("Angle (°)", un.r, (v) => majUn({ r: v }), 1)}
                                {(un.t === "emp" || un.t === "repere") && <div style={{ alignSelf: "end", fontSize: 13, color: C.mute }}>{nf((un.w ?? 0) * (un.h ?? 0), 1)} m²</div>}
                            </div>}
                            {un?.t === "table" && <div style={groupeBtn}>
                                <button style={small()} onClick={() => majUn({ w: PETITE, h: PROF })}>Petite (1,80)</button>
                                <button style={small()} onClick={() => majUn({ w: GRANDE, h: PROF })}>Grande (2,25)</button></div>}
                            <div style={groupeBtn}>
                                <button style={small()} onClick={() => tourner(90)}>Tourner 90°</button>
                                <button style={small()} onClick={() => dupliquer()}>Copier bout à bout</button>
                                <button style={small()} onClick={() => { const n = Number(window.prompt("Combien de copies dans la rangée ?", "5")); if (n > 0 && n < 50) dupliquer(n) }}>Rangée…</button>
                                <button style={small(true)} onClick={supprimer}>Supprimer</button>
                            </div>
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
                                    onClick={() => { if (!d.stand) return; const ids = els.filter((e) => e.n === d.stand).map((e) => e.id); setChoix(new Set(ids)); if (ids.length) { const b = boite(els.filter((e) => ids.includes(e.id))); setVue((v) => ({ ...v, x: (b.x0 + b.x1) / 2 - v.w / 2, y: (b.y0 + b.y1) / 2 - (v.w * taille.h) / taille.w / 2 })) } }}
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
