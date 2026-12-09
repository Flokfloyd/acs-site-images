// Semestriels.tsx — tous les numéros en couvertures, et une liseuse dessous dont les pages se tournent
// Le numéro lu change selon la couverture cliquée (ou le lien /semestriels#n3).
// Les numéros ajoutés par les admins dans l’espace membre viennent de la base et se lisent depuis leur PDF.
import * as React from "react"
import { addPropertyControls, ControlType } from "framer"
import { sb, pagesAcces, estMembre, memoLire, memoEcrire } from "./AcsBase.tsx"
import { useLiensPrives, urlPage, useLienPdf, estPrive, apercuPdf } from "./SemestrielsAcces.tsx"

const APERCU = 5 // pages lisibles sans être adhérent (les suivantes sont dans un espace privé : voir SemestrielsAcces)

type Issue = { n: number; date: string; resume: string; ch: [string, number][]; couv: string; pdf?: string | null; total: number }
const GH = "https://cdn.jsdelivr.net/gh/Flokfloyd/acs-site-images@main/"
const STATIQUES: Issue[] = [
    { n: 1, date: "Mars 2025", resume: "Le programme du salon, débuter en cactées, l’étiquetage, Astrophytum, Pleiospilos et un voyage en Espagne.", ch: [["Salon", 4], ["Programme", 5], ["Débuter", 6], ["Histoire d’une passion", 7], ["Étiquetage", 8], ["Astrophytum", 11], ["Pleiospilos", 12], ["Espagne", 13], ["AG", 15]], couv: GH + "1-couvertures/couverture-n1.jpg", total: 16 },
    { n: 2, date: "Juillet 2025", resume: "Le retour sur le salon, le portrait de Yannick, les substrats et les Aeonium d’Arabie.", ch: [["Salon", 4], ["Yannick", 7], ["Substrats", 9], ["Aeonium d’Arabie", 12], ["Agenda", 16]], couv: GH + "1-couvertures/couverture-n2.jpg", total: 16 },
    { n: 3, date: "Février 2026", resume: "Les Epiphyllum, les semis et le caisson à semis, un voyage à Madère et l’agenda.", ch: [["Epiphyllum", 4], ["Semis", 7], ["Caisson", 9], ["Madère", 10], ["AG / agenda", 16]], couv: GH + "1-couvertures/couverture-n3.jpg", total: 16 },
    { n: 4, date: "Septembre 2026", resume: "L’Ouest américain, le guide des Echeveria, le jardin Majorelle, le bilan du 10ᵉ salon et le Gerrardanthus.", ch: [["L’édito", 2], ["Un printemps et un été haut en couleur", 4], ["Echeveria, débuter leur culture", 6], ["L’Ouest américain", 9], ["Majorelle, jardin d’exception", 12], ["Compte rendu du salon", 15], ["Les fiches : Gerrardanthus", 16]], couv: GH + "1-couvertures/couverture-n4.jpg", total: 16 },
]
const RATIO_IMG = 910 / 1287
void GH
const FONT = "Poppins, sans-serif"
const SERIF = "Fraunces, Georgia, serif"

// ---------- PDF (pdf.js chargé seulement si un numéro vient de la base) ----------
const PDFJS = "https://esm.sh/pdfjs-dist@4.4.168/build/pdf.min.mjs"
const PDFJS_WORKER = "https://esm.sh/pdfjs-dist@4.4.168/build/pdf.worker.min.mjs"
const docs = new Map<string, Promise<any>>()
const rendus = new Map<string, Promise<string>>()
function ouvrirPdf(url: string): Promise<any> {
    if (!docs.has(url)) docs.set(url, (async () => { const lib: any = await import(/* @vite-ignore */ PDFJS); lib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER; return lib.getDocument({ url }).promise })())
    return docs.get(url)!
}
function pagePdf(url: string, p: number): Promise<string> {
    const k = url + "#" + p
    if (!rendus.has(k)) rendus.set(k, (async () => {
        const doc = await ouvrirPdf(url); const page = await doc.getPage(p)
        const v1 = page.getViewport({ scale: 1 }); const vp = page.getViewport({ scale: 1400 / v1.height })
        const cv = document.createElement("canvas"); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height)
        await page.render({ canvasContext: cv.getContext("2d"), viewport: vp }).promise
        return await new Promise<string>((ok) => cv.toBlob((b) => ok(URL.createObjectURL(b!)), "image/jpeg", 0.88))
    })())
    return rendus.get(k)!
}

// liens : pages 6+ d'un numéro en images (liens temporaires) ; pdfUrl : PDF lisible ; apercu : visiteur d'un PDF privé
function Page({ it, p, style, liens, pdfUrl, apercu }: { it: Issue; p: number | null; style: React.CSSProperties; liens: Record<number, string>; pdfUrl: string | null; apercu: boolean }) {
    const [s, setS] = React.useState<string | null>(null)
    React.useEffect(() => {
        if (!p || !it.pdf || !pdfUrl) return
        let vivant = true; setS(null); pagePdf(pdfUrl, p).then((u) => vivant && setS(u)).catch(() => {}); return () => { vivant = false }
    }, [pdfUrl, p])
    if (!p) return <div style={{ ...style, background: "transparent" }} />
    const src = it.pdf ? (pdfUrl ? s : apercu ? apercuPdf(it.n, p) : null) : urlPage(it.n, p, liens)
    return src ? <img src={src} alt={`Semestriel N°${it.n}, page ${p}`} draggable={false} style={{ ...style, objectFit: "cover", background: "var(--cb-tok-m5lT7anRs, var(--token-m5lT7anRs, #fffdf9))" }} />
        : <div style={{ ...style, background: "var(--cb-tok-m5lT7anRs, var(--token-m5lT7anRs, #fffdf9))", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--ct-8a7c6c, #8a7c6c)", font: `500 13px ${FONT}` }}>Chargement…</div>
}

export default function Semestriels(props: { hauteurMax: number }) {
    const ref = React.useRef<HTMLDivElement>(null)
    const lecteur = React.useRef<HTMLDivElement>(null)
    const [W, setW] = React.useState(1000)
    const [vh, setVh] = React.useState(900)
    const [pret, setPret] = React.useState(false)
    const [issues, setIssues] = React.useState<Issue[]>(STATIQUES)
    const [sel, setSel] = React.useState(STATIQUES.length - 1)
    const [s, setS] = React.useState(0) // double page : n° de planche ; page simple : n° de page - 1
    const [flip, setFlip] = React.useState<null | { dir: 1 | -1; a: number }>(null)
    const [toc, setToc] = React.useState(false)
    const [plein, setPlein] = React.useState(false)
    const [ratioPdf, setRatioPdf] = React.useState<Record<string, number>>({})
    const [bord, setBord] = React.useState({ g: 0, l: 0 }) // décalage gauche et largeur de la fenêtre, pour un fond pleine largeur
    // visiteur non connecté : aperçu des 5 premières pages (page « Semestriels » réglable dans l'admin)
    const [limite, setLimite] = React.useState<number | null>(APERCU)
    const [bloque, setBloque] = React.useState(false)
    React.useEffect(() => {
        const c = sb(); if (!c) return
        if (memoLire("porte:semestriels-lecture")) setLimite(null)
        const verifier = async (se: any) => {
            const a = (await pagesAcces()).find((r) => r.page === "semestriels")
            if (a && a.reserve === false) { memoEcrire("porte:semestriels-lecture", 1); return setLimite(null) }
            if (!se) { memoEcrire("porte:semestriels-lecture", null); return setLimite(APERCU) }
            const ok = await estMembre(String(se.user?.email || ""))
            memoEcrire("porte:semestriels-lecture", ok ? 1 : null)
            setLimite(ok ? null : APERCU)
        }
        c.auth.getSession().then(({ data }: any) => verifier(data.session))
        const { data } = c.auth.onAuthStateChange((_e: any, se: any) => verifier(se))
        return () => data.subscription.unsubscribe()
    }, [])
    const issuesRef = React.useRef(issues); issuesRef.current = issues

    React.useEffect(() => {
        const el = ref.current; if (!el) return
        const maj = () => { setW(el.clientWidth); setVh(window.innerHeight); const r = el.getBoundingClientRect(); setBord({ g: r.left, l: document.documentElement.clientWidth }) }
        const ro = new ResizeObserver(maj)
        ro.observe(el); maj(); setPret(true); window.addEventListener("resize", maj)
        const fs = () => setPlein(!!document.fullscreenElement); document.addEventListener("fullscreenchange", fs)
        return () => { ro.disconnect(); window.removeEventListener("resize", maj); document.removeEventListener("fullscreenchange", fs) }
    }, [])

    // numéros de la base (ajoutés par les admins)
    React.useEffect(() => {
        const client = sb(); if (!client) return
        client.from("semestriels").select("numero,date_label,resume,sommaire,pdf_url,couverture_url,nb_pages,publie").eq("publie", true).order("numero", { ascending: true })
            .then(({ data, error }: any) => {
                if (error || !data || !data.length) return
                const parN = new Map<number, Issue>(STATIQUES.map((x) => [x.n, x]))
                for (const r of data) {
                    const base = parN.get(r.numero)
                    const ch = Array.isArray(r.sommaire) && r.sommaire.length ? r.sommaire : base?.ch || []
                    if (base) parN.set(r.numero, { ...base, date: r.date_label || base.date, resume: r.resume || base.resume, ch })
                    else if (r.pdf_url) parN.set(r.numero, { n: r.numero, date: r.date_label, resume: r.resume || "", ch, couv: r.couverture_url || apercuPdf(r.numero, 1), pdf: r.pdf_url, total: r.nb_pages || 16 })
                }
                const l = Array.from(parN.values()).sort((a, b) => a.n - b.n)
                setIssues(l)
                if (!/^#n\d/.test(location.hash)) setSel(l.length - 1)
            })
    }, [])

    // choix du numéro par le lien (#n3) ou la couverture
    const choisir = React.useCallback((i: number, defiler = true) => {
        setSel(i); setS(0); setFlip(null); setToc(false); setBloque(false)
        if (defiler && lecteur.current) setTimeout(() => lecteur.current!.scrollIntoView({ behavior: "smooth", block: "start" }), 60)
    }, [])
    React.useEffect(() => {
        const lire = () => { const m = /^#n(\d{1,3})$/.exec(location.hash); if (!m) return; const i = issuesRef.current.findIndex((x) => x.n === Number(m[1])); if (i >= 0) choisir(i, true) }
        lire(); const t = setTimeout(lire, 1600)
        window.addEventListener("hashchange", lire)
        return () => { clearTimeout(t); window.removeEventListener("hashchange", lire) }
    }, [])

    const it = issues[Math.min(sel, issues.length - 1)]
    const total = it.total
    const liens = useLiensPrives(it.n, total, limite === null && !it.pdf)
    const pdfPrive = estPrive(it.pdf)
    const pdfUrl = useLienPdf(it.pdf, !!it.pdf && (limite === null || !pdfPrive))
    const apercu = pdfPrive && !!limite
    React.useEffect(() => {
        if (!it.pdf || !pdfUrl) return
        const url = it.pdf
        ouvrirPdf(pdfUrl).then(async (doc) => {
            const p1 = await doc.getPage(1); const v = p1.getViewport({ scale: 1 })
            setRatioPdf((r) => ({ ...r, [url]: v.width / v.height }))
            if (doc.numPages && doc.numPages !== total) setIssues((l) => l.map((x) => (x.pdf === url ? { ...x, total: doc.numPages } : x)))
        }).catch(() => {})
    }, [it.pdf, pdfUrl])

    // géométrie
    const simple = W < 760
    const ratio = it.pdf ? ratioPdf[it.pdf] || RATIO_IMG : RATIO_IMG
    // plein écran : le titre, les commandes, les marges et le sommaire ouvert doivent tenir dans l’écran avec le livre
    const hMax = plein ? (typeof window !== "undefined" ? window.innerHeight - 164 - (toc ? 52 : 0) : 800) : Math.min(props.hauteurMax || 820, vh * 0.8)
    const largeur = plein && typeof window !== "undefined" ? window.innerWidth - 32 : W
    const pw = Math.min(simple ? largeur : largeur / 2, hMax * ratio)
    const ph = pw / ratio
    const maxS = simple ? total - 1 : Math.floor(total / 2)
    const L = (k: number) => (simple ? null : k === 0 ? null : 2 * k <= total ? 2 * k : null)
    const R = (k: number) => (simple ? k + 1 : k === 0 ? 1 : 2 * k + 1 <= total ? 2 * k + 1 : null)

    // tourner une page : 1) on pose la feuille, 2) on la fait pivoter, 3) on valide
    const tourner = (dir: 1 | -1) => {
        if (flip) return
        if (dir === 1 && s >= maxS) return
        if (dir === 1 && limite) { const premiere = simple ? s + 2 : (L(s + 1) || R(s + 1) || 0); if (premiere > limite) { setBloque(true); return } }
        if (dir === -1 && s <= 0) return
        setFlip({ dir, a: simple && dir === -1 ? -180 : 0 })
    }
    React.useEffect(() => {
        if (!flip || (flip.a !== 0 && flip.a !== -180)) return
        const cible = flip.dir === 1 ? -180 : simple ? 0 : 180
        if (flip.a === cible) return
        const t1 = setTimeout(() => setFlip((f) => (f ? { ...f, a: cible } : f)), 30)
        const t2 = setTimeout(() => { setS((x) => x + flip.dir); setFlip(null) }, 760)
        return () => { clearTimeout(t1); clearTimeout(t2) }
    }, [flip && flip.dir])

    // clavier, quand la liseuse est survolée ou active
    const actif = React.useRef(false)
    React.useEffect(() => {
        const h = (e: KeyboardEvent) => { if (!actif.current && !plein) return; if (e.key === "ArrowRight") { e.preventDefault(); tourner(1) } else if (e.key === "ArrowLeft") { e.preventDefault(); tourner(-1) } }
        window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h)
    })

    // balayage
    const debut = React.useRef<{ x: number; y: number } | null>(null)
    const onDown = (e: React.PointerEvent) => { debut.current = { x: e.clientX, y: e.clientY } }
    const onUp = (e: React.PointerEvent) => {
        const d = debut.current; debut.current = null; if (!d) return
        const dx = e.clientX - d.x, dy = e.clientY - d.y
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { tourner(dx < 0 ? 1 : -1); return }
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); tourner(e.clientX - r.left < r.width / 2 ? -1 : 1) }
    }
    // zoom : molette en plein écran, Ctrl + molette (ou pincement du pavé tactile) sinon, pincement à deux doigts sur téléphone.
    // Zoomé, on se déplace en glissant ; les boutons et les flèches tournent toujours les pages (le zoom revient alors à 100 %).
    const [zoom, setZoom] = React.useState({ z: 1, x: 0, y: 0 })
    const zoomRef = React.useRef(zoom); zoomRef.current = zoom
    const vueLivre = React.useRef<HTMLDivElement>(null)
    const [aideZoom, setAideZoom] = React.useState(false)
    const ZMAX = 3
    const borne = (z: number, x: number, y: number, lw: number, lh: number) => ({ z, x: Math.min(0, Math.max(lw - lw * z, x)), y: Math.min(0, Math.max(lh - lh * z, y)) })
    const zoomerEn = (f: number, cx: number, cy: number) => setZoom((o) => {
        const z = Math.min(ZMAX, Math.max(1, o.z * f))
        if (z === 1) return { z: 1, x: 0, y: 0 }
        const lw = simple ? pw : 2 * pw
        return borne(z, cx - (cx - o.x) * (z / o.z), cy - (cy - o.y) * (z / o.z), lw, ph)
    })
    React.useEffect(() => { setZoom({ z: 1, x: 0, y: 0 }) }, [s, sel, simple, plein, W])
    React.useEffect(() => {
        const el = vueLivre.current; if (!el) return
        let tAide: any
        const roue = (e: WheelEvent) => {
            if (!plein && !e.ctrlKey && !e.metaKey) { if (zoomRef.current.z === 1) { setAideZoom(true); clearTimeout(tAide); tAide = setTimeout(() => setAideZoom(false), 1600) } return }
            e.preventDefault()
            const r = el.getBoundingClientRect()
            zoomerEn(Math.exp(-e.deltaY * (e.ctrlKey ? 0.004 : 0.0016)), e.clientX - r.left, e.clientY - r.top)
        }
        // pincement à deux doigts
        let pince: { d: number; cx: number; cy: number } | null = null
        const ecart = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
        const tDebut = (e: TouchEvent) => { if (e.touches.length === 2) { const r = el.getBoundingClientRect(); pince = { d: ecart(e.touches), cx: (e.touches[0].clientX + e.touches[1].clientX) / 2 - r.left, cy: (e.touches[0].clientY + e.touches[1].clientY) / 2 - r.top }; pinceEnCours.current = true } }
        const tBouge = (e: TouchEvent) => {
            if (e.touches.length === 2 && pince) { e.preventDefault(); const d = ecart(e.touches); zoomerEn(d / pince.d, pince.cx, pince.cy); pince.d = d }
            else if (e.touches.length === 1 && zoomRef.current.z > 1) e.preventDefault() // zoomé : le doigt déplace la page au lieu de faire défiler
        }
        const tFin = (e: TouchEvent) => { if (e.touches.length < 2) pince = null; if (e.touches.length === 0) setTimeout(() => (pinceEnCours.current = false), 50) }
        el.addEventListener("wheel", roue, { passive: false })
        el.addEventListener("touchstart", tDebut, { passive: true })
        el.addEventListener("touchmove", tBouge, { passive: false })
        el.addEventListener("touchend", tFin); el.addEventListener("touchcancel", tFin)
        return () => { clearTimeout(tAide); el.removeEventListener("wheel", roue); el.removeEventListener("touchstart", tDebut); el.removeEventListener("touchmove", tBouge); el.removeEventListener("touchend", tFin); el.removeEventListener("touchcancel", tFin) }
    }, [plein, simple, pw, ph])
    const pinceEnCours = React.useRef(false)
    const glisse = React.useRef<{ x: number; y: number; ox: number; oy: number; id: number } | null>(null)
    const pDown = (e: React.PointerEvent) => {
        if (zoomRef.current.z > 1) { glisse.current = { x: e.clientX, y: e.clientY, ox: zoomRef.current.x, oy: zoomRef.current.y, id: e.pointerId }; try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) } catch (er) {} }
        onDown(e)
    }
    const pMove = (e: React.PointerEvent) => {
        const g = glisse.current; if (!g || g.id !== e.pointerId || pinceEnCours.current) return
        const z = zoomRef.current.z
        setZoom(borne(z, g.ox + e.clientX - g.x, g.oy + e.clientY - g.y, simple ? pw : 2 * pw, ph))
    }
    const pUp = (e: React.PointerEvent) => {
        const g = glisse.current; glisse.current = null
        if (pinceEnCours.current || g || zoomRef.current.z > 1) { debut.current = null; return } // zoomé : on se déplace, on ne tourne pas la page
        onUp(e)
    }
    const pleinEcran = () => { const el: any = lecteur.current; if (!el) return; if (document.fullscreenElement) document.exitFullscreen(); else if (el.requestFullscreen) el.requestFullscreen().catch(() => {}) }

    // préchargement des pages voisines
    React.useEffect(() => {
        const pages = simple ? [s + 2, s + 3, s] : [2 * s + 2, 2 * s + 3, 2 * s + 4, 2 * s - 1, 2 * s - 2]
        pages.filter((p) => p >= 1 && p <= total).forEach((p) => { if (it.pdf) { if (pdfUrl) pagePdf(pdfUrl, p).catch(() => {}) } else { const u = urlPage(it.n, p, liens); if (u) { const i = new Image(); i.src = u } } })
    }, [s, sel, simple, pdfUrl, liens])

    // ce qui est affiché sous la feuille qui tourne
    const fd = flip?.dir
    const baseL = simple ? null : fd === 1 ? L(s) : fd === -1 ? L(s - 1) : L(s)
    const baseR = simple ? (fd === 1 ? R(s + 1) : fd === -1 ? R(s) : R(s)) : fd === 1 ? R(s + 1) : fd === -1 ? R(s) : R(s)
    const pageStyle: React.CSSProperties = { width: pw, height: ph, display: "block" }
    const face = (dos: boolean): React.CSSProperties => ({ position: "absolute", inset: 0, backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden", transform: dos ? "rotateY(180deg)" : "none" })
    const reflet = (sens: "g" | "d", fort: number): React.CSSProperties => ({ position: "absolute", inset: 0, pointerEvents: "none", background: `linear-gradient(${sens === "d" ? "90deg" : "270deg"}, rgba(0,0,0,${0.18 * fort}) 0%, var(--cb-rgba-0-0-0-0, rgba(0,0,0,0)) 22%)` })
    const ombreAnim = flip ? Math.sin((Math.abs(flip.a) / 180) * Math.PI) : 0

    const libelle = simple ? `Page ${s + 1} / ${total}` : (() => { const a = L(s), b = R(s); return a && b ? `Pages ${a}–${b} / ${total}` : `Page ${a || b} / ${total}` })()
    const aller = (p: number) => { if (limite && p > limite) { setToc(false); setBloque(true); return } setFlip(null); setS(simple ? p - 1 : Math.floor(p / 2)); setToc(false) }

    const btn = (plein_: boolean): React.CSSProperties => ({ font: `600 14px ${FONT}`, color: plein_ ? "var(--ct-tok-SyM5YMWPl, var(--token-SyM5YMWPl, #1d1612))" : "var(--ct-tok-E8mvkF4lo, var(--token-E8mvkF4lo, #f6f0e6))", background: plein_ ? "var(--cb-tok-MiHhg4nfF, var(--token-MiHhg4nfF, #9bbd8a))" : "transparent", border: `1px solid ${plein_ ? "var(--cl-tok-MiHhg4nfF, var(--token-MiHhg4nfF, #9bbd8a))" : "var(--cl-rgba-246-240-230-0p3, rgba(246,240,230,0.3))"}`, borderRadius: 0, padding: "0 14px", height: 44, minWidth: 44, cursor: "pointer", textDecoration: "none", display: "inline-flex", alignItems: "center", justifyContent: "center" })
    const largeurLivre = simple ? pw : 2 * pw
    const sCible = flip ? s + flip.dir : s
    const decal = simple ? 0 : sCible <= 0 ? -pw / 2 : R(sCible) === null ? pw / 2 : 0 // couverture et dernière page centrées

    return (
        <div ref={ref} style={{ width: "100%", fontFamily: FONT, opacity: pret ? 1 : 0, transition: "opacity 300ms" }}>
            {/* les numéros */}
            <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fill, minmax(${W < 500 ? 140 : 200}px, 1fr))`, gap: W < 500 ? 14 : 24 }}>
                {[...issues].reverse().map((x) => {
                    const i = issues.indexOf(x); const choisi = i === sel
                    return (
                        <button key={x.n} onClick={() => choisir(i)} style={{ all: "unset", cursor: "pointer", display: "flex", flexDirection: "column", gap: 10, color: "var(--ct-tok-SyM5YMWPl, var(--token-SyM5YMWPl, #1d1612))" }} aria-label={`Lire le semestriel N°${x.n}`}>
                            <div style={{ position: "relative", width: "100%", aspectRatio: String(RATIO_IMG), background: "var(--cb-ddd2c0, #ddd2c0)", outline: choisi ? "3px solid var(--cl-tok-pNfoNdE3R, var(--token-pNfoNdE3R, #3f6b2c))" : "1px solid var(--cl-rgba-29-22-18-0p12, rgba(29,22,18,0.12))", outlineOffset: choisi ? 3 : 0, boxShadow: "0 10px 26px rgba(29,22,18,0.16)", transition: "transform 250ms, box-shadow 250ms", transform: choisi ? "translateY(-4px)" : "none" }}>
                                {x.couv ? <img src={x.couv} alt={`Couverture du N°${x.n}`} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /> : <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", font: `600 28px ${SERIF}` }}>N°{x.n}</div>}
                                {choisi && <span style={{ position: "absolute", left: 0, bottom: 0, background: "var(--cb-tok-pNfoNdE3R, var(--token-pNfoNdE3R, #3f6b2c))", color: "var(--ct-tok-sMPcRCxvG, var(--token-sMPcRCxvG, #fbf7f0))", font: `600 12px ${FONT}`, padding: "6px 10px", letterSpacing: "0.04em" }}>EN LECTURE</span>}
                            </div>
                            <div>
                                <div style={{ font: `600 20px/1.2 ${SERIF}` }}>N°{x.n} <span style={{ font: `500 14px ${FONT}`, color: "var(--ct-5e5247, #5e5247)" }}>· {x.date}</span></div>
                                {W >= 500 && x.resume && <div style={{ font: `400 14px/1.5 ${FONT}`, color: "var(--ct-tok-jU_1uxxJ6, var(--token-jU_1uxxJ6, #3a3027))", marginTop: 6, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{x.resume}</div>}
                            </div>
                        </button>
                    )
                })}
            </div>

            {/* la liseuse */}
            <div ref={lecteur} onMouseEnter={() => (actif.current = true)} onMouseLeave={() => (actif.current = false)} style={{ marginTop: W < 500 ? 36 : 56, background: "var(--cb-tok-eCQx0pVz6, var(--token-eCQx0pVz6, #1f1915))", marginLeft: plein || !bord.l ? 0 : -bord.g, width: plein || !bord.l ? "auto" : bord.l, padding: plein ? "16px" : W < 500 ? "24px 10px 28px" : "48px 24px 56px", scrollMarginTop: 90, display: "flex", flexDirection: "column", alignItems: "center", gap: 16, color: "var(--ct-tok-E8mvkF4lo, var(--token-E8mvkF4lo, #f6f0e6))", height: plein ? "100vh" : "auto", boxSizing: "border-box", justifyContent: plein ? "center" : "flex-start" }}>
                <div style={{ width: "100%", display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, flexWrap: "wrap", maxWidth: Math.max(largeurLivre, 320) }}>
                    <div style={{ font: `600 22px/1.2 ${SERIF}` }}>Semestriel N°{it.n} <span style={{ font: `500 14px ${FONT}`, color: "var(--ct-b9ab98, #b9ab98)" }}>· {it.date}</span></div>
                    <div style={{ display: "flex", gap: 8 }}>
                        {it.ch.length > 0 && <button style={btn(toc)} onClick={() => setToc((t) => !t)}>Sommaire</button>}
                        {it.pdf && !limite && pdfUrl && <a style={btn(false)} href={pdfUrl} target="_blank" rel="noreferrer">PDF</a>}
                        {zoom.z > 1 && <button style={btn(false)} onClick={() => setZoom({ z: 1, x: 0, y: 0 })} title="Revenir à la taille normale">{Math.round(zoom.z * 100)} %</button>}
                        <button style={{ ...btn(false), display: "inline-flex", alignItems: "center", justifyContent: "center" }} onClick={pleinEcran} aria-label={plein ? "Quitter le plein écran" : "Plein écran"} title={plein ? "Quitter le plein écran" : "Plein écran"}>{plein ? <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" style={{ display: "block" }}><path d="M6 1v5H1M10 1v5h5M6 15v-5H1M10 15v-5h5" /></svg> : <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" style={{ display: "block" }}><path d="M1 6V1h5M15 6V1h-5M1 10v5h5M15 10v5h-5" /></svg>}</button>
                    </div>
                </div>
                {toc && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, maxWidth: Math.max(largeurLivre, 320), width: "100%" }}>
                        {it.ch.map(([t, p]) => (<button key={t + p} style={{ ...btn(false), height: 36, font: `500 13px ${FONT}` }} onClick={() => aller(p)}>{t} · p.{p}</button>))}
                    </div>
                )}
                {/* le livre */}
                <div ref={vueLivre} onPointerDown={pDown} onPointerMove={pMove} onPointerUp={pUp} onPointerCancel={() => { glisse.current = null; debut.current = null }}
                    style={{ position: "relative", width: largeurLivre, height: ph, overflow: zoom.z > 1 ? "hidden" : "visible", touchAction: zoom.z > 1 ? "none" : "pan-y", cursor: zoom.z > 1 ? "grab" : "pointer", userSelect: "none" }}>
                <div style={{ width: largeurLivre, height: ph, transformOrigin: "0 0", transform: zoom.z > 1 ? `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.z})` : "none" }}>
                <div style={{ position: "relative", width: largeurLivre, height: ph, perspective: 2600, transform: `translateX(${decal}px)`, transition: "transform 700ms cubic-bezier(.45,.05,.3,1)" }}>
                    {/* pages fixes */}
                    {!simple && <div style={{ position: "absolute", left: 0, top: 0, width: pw, height: ph, boxShadow: baseL ? "0 18px 40px rgba(0,0,0,0.45)" : "none" }}><Page liens={liens} pdfUrl={pdfUrl} apercu={apercu} it={it} p={baseL} style={pageStyle} />{baseL && <div style={reflet("g", 1)} />}</div>}
                    <div style={{ position: "absolute", left: simple ? 0 : pw, top: 0, width: pw, height: ph, boxShadow: baseR ? "0 18px 40px rgba(0,0,0,0.45)" : "none" }}><Page liens={liens} pdfUrl={pdfUrl} apercu={apercu} it={it} p={baseR} style={pageStyle} />{baseR && !simple && <div style={reflet("d", 1)} />}</div>
                    {/* la feuille qui tourne */}
                    {flip && (() => {
                        const avant = !simple && flip.dir === -1
                        const recto = simple ? (flip.dir === 1 ? R(s) : R(s - 1)) : flip.dir === 1 ? R(s) : L(s)
                        const verso = simple ? null : flip.dir === 1 ? L(s + 1) : R(s - 1)
                        return (
                            <div style={{ position: "absolute", top: 0, left: simple ? 0 : avant ? 0 : pw, width: pw, height: ph, transformStyle: "preserve-3d", transformOrigin: avant ? "100% 50%" : "0 50%", transform: `rotateY(${flip.a}deg)`, transition: "transform 700ms cubic-bezier(.45,.05,.3,1)", zIndex: 3 }}>
                                <div style={face(false)}><Page liens={liens} pdfUrl={pdfUrl} apercu={apercu} it={it} p={recto} style={pageStyle} /><div style={{ ...reflet(avant ? "g" : "d", 1 + ombreAnim * 2) }} /></div>
                                {/* sur téléphone (une page à la fois), le dos de la feuille n'est pas dessiné : plus de bande grise à gauche pendant qu'elle tourne */}
                                {!simple && <div style={face(true)}><Page liens={liens} pdfUrl={pdfUrl} apercu={apercu} it={it} p={verso} style={pageStyle} /><div style={reflet(avant ? "d" : "g", 1 + ombreAnim * 2)} /></div>}
                            </div>
                        )
                    })()}
                    {/* fin de l'aperçu pour les visiteurs */}
                    {bloque && (
                        <div onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} style={{ position: "absolute", inset: 0, zIndex: 5, display: "flex", alignItems: "center", justifyContent: "center", background: "var(--cb-rgba-21-16-13-0p9, rgba(21,16,13,0.9))", padding: 16, cursor: "default" }}>
                            <div style={{ background: "var(--cb-tok-JbaoOeCjO, var(--token-JbaoOeCjO, #241c17))", border: "1px solid var(--cl-tok-sFXcVgPbv, var(--token-sFXcVgPbv, rgba(246,240,230,0.16)))", padding: "24px 22px", maxWidth: 420, textAlign: "center", font: `400 15px/1.55 ${FONT}`, color: "var(--ct-tok-E8mvkF4lo, var(--token-E8mvkF4lo, #f6f0e6))" }}>
                                <div style={{ font: `600 12px ${FONT}`, letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--ct-tok-MiHhg4nfF, var(--token-MiHhg4nfF, #9bbd8a))" }}>Fin de l’aperçu</div>
                                <div style={{ font: `600 23px/1.2 ${SERIF}`, margin: "8px 0 10px" }}>La suite est réservée aux adhérents</div>
                                <p style={{ margin: "0 0 18px", color: "var(--ct-b9ab98, #b9ab98)" }}>Vous avez lu les {limite} premières pages. Connectez-vous pour lire le numéro en entier, ou adhérez à l’association (20 € par an).</p>
                                <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
                                    <button style={btn(true)} onClick={() => { try { sessionStorage.setItem("acs-retour", location.pathname + "#n" + it.n) } catch (e) {} ; location.href = "/espace-membre" }}>Se connecter</button>
                                    <a href="/adhesion" style={btn(false)}>Adhérer</a>
                                </div>
                                <button onClick={() => setBloque(false)} style={{ marginTop: 14, background: "transparent", border: "none", color: "var(--ct-b9ab98, #b9ab98)", font: `500 13px ${FONT}`, cursor: "pointer", textDecoration: "underline" }}>Revenir à l’aperçu</button>
                            </div>
                        </div>
                    )}
                    {/* pli central */}
                    {!simple && baseL && baseR && <div style={{ position: "absolute", left: pw - 1, top: 0, width: 2, height: ph, background: "var(--cb-rgba-0-0-0-0p25, rgba(0,0,0,0.25))", zIndex: 2, pointerEvents: "none" }} />}
                </div>
                </div>
                {aideZoom && !plein && <div style={{ position: "absolute", left: "50%", bottom: 14, transform: "translateX(-50%)", background: "rgba(22,18,15,0.85)", color: "#f6f0e6", font: `500 13px ${FONT}`, padding: "6px 12px", pointerEvents: "none", whiteSpace: "nowrap", zIndex: 6 }}>Ctrl + molette pour zoomer</div>}
                </div>
                {/* commandes */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12 }}>
                    <button style={{ ...btn(false), opacity: s <= 0 ? 0.35 : 1 }} onClick={() => tourner(-1)} aria-label="Page précédente">‹</button>
                    <span style={{ font: `500 14px ${FONT}`, color: "var(--ct-tok-L1a5QpvCb, var(--token-L1a5QpvCb, #d8cdbb))", minWidth: 130, textAlign: "center" }}>{libelle}{limite ? ` · aperçu de ${limite} pages` : ""}</span>
                    <button style={{ ...btn(true), opacity: s >= maxS ? 0.35 : 1 }} onClick={() => tourner(1)} aria-label="Page suivante">›</button>
                </div>
            </div>
        </div>
    )
}

Semestriels.defaultProps = { hauteurMax: 820 }
addPropertyControls(Semestriels, { hauteurMax: { type: ControlType.Number, title: "Hauteur max", min: 400, max: 1200, step: 10, defaultValue: 820 } })
