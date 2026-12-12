// Depliant.tsx — le dépliant du salon, à déplier comme sur papier
// Trois volets roulés : couverture → volet « Le salon en chiffres » → intérieur complet → dos.
import * as React from "react"
import { createPortal } from "react-dom"
import { addPropertyControls, ControlType } from "framer"

import { sb } from "./AcsBase.tsx"

// Dépliant par défaut : celui de 2026. Si un PDF est publié dans l'administration (onglet Salon),
// il le remplace : page 1 = recto (volets A, B, C de gauche à droite), page 2 = verso (D, E, F).
const BASE = "https://cdn.jsdelivr.net/gh/Flokfloyd/acs-site-images@main/5-depliant-2026/"
const IMG_2026: Record<string, string> = Object.fromEntries([..."ABCDEF"].map((k) => [k, BASE + k + ".jpg"]))
const PDFJS = "https://esm.sh/pdfjs-dist@4.4.168/build/pdf.min.mjs"
const PDFJS_WORKER = "https://esm.sh/pdfjs-dist@4.4.168/build/pdf.worker.min.mjs"
async function voletsDuPdf(url: string): Promise<{ img: Record<string, string>; ratio: number }> {
    const lib: any = await import(/* @vite-ignore */ PDFJS)
    lib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER
    const doc = await lib.getDocument({ url }).promise
    if (doc.numPages < 2) throw new Error("Le dépliant doit avoir 2 pages (recto et verso)")
    const out: Record<string, string> = {}
    let ratio = 0
    for (const [p, cles] of [[1, "ABC"], [2, "DEF"]] as const) {
        const page = await doc.getPage(p)
        const v1 = page.getViewport({ scale: 1 })
        const vp = page.getViewport({ scale: 2400 / v1.width })
        const cv = document.createElement("canvas")
        cv.width = Math.round(vp.width); cv.height = Math.round(vp.height)
        await page.render({ canvasContext: cv.getContext("2d"), viewport: vp }).promise
        const w = cv.width / 3
        ratio = w / cv.height
        ;[...cles].forEach((k, i) => {
            const c = document.createElement("canvas")
            c.width = Math.round(w); c.height = cv.height
            c.getContext("2d")!.drawImage(cv, i * w, 0, w, cv.height, 0, 0, c.width, c.height)
            out[k] = c.toDataURL("image/jpeg", 0.86)
        })
    }
    return { img: out, ratio }
}

// Administration : découpe le PDF une fois pour toutes en 6 images légères, rangées dans le stockage.
// La page Salon n'affiche plus que ces images (environ 1 Mo) au lieu de télécharger le PDF (environ 10 Mo) à chaque visite.
export async function preparerVoletsDepliant(client: any, url: string, edition: number): Promise<{ img: Record<string, string>; ratio: number }> {
    const r = await voletsDuPdf(url)
    // d'abord vers le dépôt d'images du site (servi gratuitement par jsDelivr, hors quota Supabase)
    try {
        const volets = Object.fromEntries([..."ABCDEF"].map((k) => [k, r.img[k].split(",")[1]]))
        const { data, error } = await client.functions.invoke("publier-depliant", { body: { edition, volets } })
        if (!error && data?.img?.A) return { img: data.img, ratio: r.ratio }
    } catch (e) {}
    // sinon (fonction pas encore réglée) : rangement dans le stockage Supabase, comme avant
    const dossier = `depliant/volets-${edition}-${Date.now()}`
    const img: Record<string, string> = {}
    for (const k of "ABCDEF") {
        const blob = await (await fetch(r.img[k])).blob()
        const up = await client.storage.from("semestriels").upload(`${dossier}/${k}.jpg`, blob, { cacheControl: "31536000", contentType: "image/jpeg", upsert: true })
        if (up.error) throw up.error
        img[k] = client.storage.from("semestriels").getPublicUrl(`${dossier}/${k}.jpg`).data.publicUrl
    }
    return { img, ratio: r.ratio }
}
// Recto (page 1, de gauche à droite) : A volet rabattu, B dos, C couverture
// Verso (page 2) : D, E, F — l'intérieur ; C est derrière D, B derrière E, A derrière F
const RATIO_2026 = 280.63 / 595.28
const ETAPES = [
    { titre: "La couverture", vus: ["C"] },
    { titre: "Le salon en chiffres", vus: ["D", "A"] },
    { titre: "Les exposants", vus: ["D", "E", "F"] },
    { titre: "Adhérer", vus: ["B"] },
]
const NOMS: Record<string, string> = { C: "Couverture", D: "Intérieur, volet gauche", A: "Le salon en chiffres", E: "Intérieur, volet central", F: "Intérieur, volet droit", B: "Adhérer" }
const FONT = "Poppins, sans-serif"

export default function Depliant(props: { hauteurMax: number; fondClair: boolean }) {
    const ref = React.useRef<HTMLDivElement>(null)
    const [W, setW] = React.useState(900)
    const [vh, setVh] = React.useState(900)
    const [etape, setEtape] = React.useState(0)
    const [plein, setPlein] = React.useState(false)
    const [pret, setPret] = React.useState(false)
    const [vw, setVw] = React.useState(1200)
    const overlay = React.useRef<HTMLDivElement>(null)
    // lecture en grand, comme la liseuse des semestriels : zoom, déplacement, plein écran
    const [zoom, setZoom] = React.useState(1)
    const [nat, setNat] = React.useState(false)
    const scene2 = React.useRef<HTMLDivElement>(null)
    const [taille, setTaille] = React.useState({ w: 1000, h: 700 })
    const ptrs = React.useRef(new Map<number, { x: number; y: number }>())
    const glisse = React.useRef({ x: 0, y: 0, sl: 0, st: 0, moved: false, pinch: 0, z0: 1 })
    const [img, setImg] = React.useState<Record<string, string>>(IMG_2026)
    const [RATIO, setRatio] = React.useState(RATIO_2026)
    React.useEffect(() => {
        const client = sb()
        if (!client) return
        client.from("salon_reglages").select("depliant_url,depliant_volets").eq("depliant_publie", true).not("depliant_url", "is", null).order("edition", { ascending: false }).limit(1)
            .then(({ data }: any) => {
                const v = data?.[0]?.depliant_volets
                if (v?.img && v?.ratio) { setImg(v.img); setRatio(v.ratio); return }
                // volets pas encore préparés par l'administration : lecture du PDF (plus lourd)
                const url = data?.[0]?.depliant_url
                if (url) voletsDuPdf(url).then((r) => { setImg(r.img); setRatio(r.ratio) }).catch(() => {})
            })
    }, [])
    React.useEffect(() => {
        const el = ref.current
        if (!el) return
        const maj = () => { setW(el.clientWidth); setVh(window.innerHeight); setVw(window.innerWidth) }
        const ro = new ResizeObserver(maj)
        ro.observe(el); maj(); setPret(true)
        window.addEventListener("resize", maj)
        const fs = () => setNat(!!document.fullscreenElement)
        document.addEventListener("fullscreenchange", fs)
        return () => { ro.disconnect(); window.removeEventListener("resize", maj); document.removeEventListener("fullscreenchange", fs) }
    }, [])
    React.useEffect(() => { [..."ABCDEF"].forEach((k) => { const i = new Image(); i.src = img[k] }) }, [img])
    // en zoomant, la vue reste centrée sur ce que l'on regardait
    const centre = React.useRef({ x: 0.5, y: 0.5 })
    React.useLayoutEffect(() => {
        const el = scene2.current
        if (!el) return
        el.scrollLeft = centre.current.x * el.scrollWidth - el.clientWidth / 2
        el.scrollTop = centre.current.y * el.scrollHeight - el.clientHeight / 2
    }, [zoom])
    React.useEffect(() => {
        const el = scene2.current
        if (!plein || !el) return
        const ro = new ResizeObserver(() => setTaille({ w: el.clientWidth, h: el.clientHeight }))
        ro.observe(el); setTaille({ w: el.clientWidth, h: el.clientHeight })
        return () => ro.disconnect()
    }, [plein])
    React.useEffect(() => {
        if (!plein) return
        const h = (e: KeyboardEvent) => {
            if (e.key === "Escape" && !document.fullscreenElement) fermer()
            else if (e.key === "ArrowRight") { setZoom(1); suivant() }
            else if (e.key === "ArrowLeft") { setZoom(1); precedent() }
            else if (e.key === "+" || e.key === "=") setZoom((z) => Math.min(4, +(z + 0.5).toFixed(1)))
            else if (e.key === "-") setZoom((z) => Math.max(1, +(z - 0.5).toFixed(1)))
            else if (e.key === "f" || e.key === "F") basculerPleinEcran()
        }
        window.addEventListener("keydown", h)
        const o = document.body.style.overflow; document.body.style.overflow = "hidden"
        return () => { window.removeEventListener("keydown", h); document.body.style.overflow = o }
    }, [plein])

    const coul = props.fondClair
        ? { txt: "#1d1612", mut: "#5e5247", line: "rgba(29,22,18,0.25)", acc: "#3f6b2c", accTxt: "#fbf7f0" }
        : { txt: "var(--ct-C-txt, #f6f0e6)", mut: "var(--ct-d8cdbb, #d8cdbb)", line: "var(--cl-rgba-246-240-230-0p35, rgba(246,240,230,0.35))", acc: "var(--cb-depl-acc, #9bbd8a)", accTxt: "var(--ct-depl-acctxt, #1d1612)" }

    const ouvertCouv = etape === 1 || etape === 2
    const ouvertVolet = etape === 2
    const retourne = etape === 3
    const anim = "transform 950ms cubic-bezier(.62,.04,.24,1)"
    // au dos, les volets repliés passent derrière : on les masque une fois retournés (évite un liseré)
    const cache: React.CSSProperties = { opacity: retourne ? 0 : 1, transition: retourne ? `${anim}, opacity 0s linear 950ms` : anim }
    const face = (k: string, dos = false): React.CSSProperties => ({ position: "absolute", inset: 0, backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden", transform: dos ? "rotateY(180deg)" : "none", backgroundImage: `url(${img[k]})`, backgroundSize: "cover", backgroundPosition: "center", backgroundColor: "var(--cb-3c4a3a, #3c4a3a)" })
    const ombre = (actif: boolean, sens: "g" | "d"): React.CSSProperties => ({ position: "absolute", inset: 0, pointerEvents: "none", background: `linear-gradient(${sens === "g" ? "90deg" : "270deg"}, var(--cb-rgba-0-0-0-0, rgba(0,0,0,0)) 70%, var(--cb-rgba-0-0-0-0p22, rgba(0,0,0,0.22)))`, opacity: actif ? 1 : 0, transition: "opacity 950ms" })

    const suivant = () => setEtape((e) => (e + 1) % 4)
    const precedent = () => setEtape((e) => (e + 3) % 4)
    const ouvrir = () => {
        setZoom(1); setPlein(true)
        // plein écran réel dès l'ouverture quand l'appareil le permet (sinon la lecture occupe toute la fenêtre)
        setTimeout(() => { const el: any = overlay.current; el?.focus(); if (el && el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(() => {}) }, 30)
    }
    const fermer = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); setPlein(false); setZoom(1) }
    const basculerPleinEcran = () => {
        const el: any = overlay.current
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
        else if (el && el.requestFullscreen) el.requestFullscreen().catch(() => {})
    }

    // la scène, dimensionnée pour une largeur et une hauteur données
    const scene = (largeur: number, hauteurMax: number, clic = true) => {
        const pw0 = largeur / 3
        const ph0 = pw0 / RATIO
        const n = etape === 2 ? 3 : etape === 1 ? 2 : 1
        const echelle = Math.min(largeur / (n * pw0), hauteurMax / ph0)
        const H = ph0 * echelle
        const decal = etape === 1 ? pw0 / 2 : 0
        return (
            <div onClick={clic ? suivant : undefined} title={clic ? "Cliquer pour déplier" : undefined} style={{ position: "relative", width: largeur, height: H, perspective: 2400, cursor: clic ? "pointer" : "inherit", opacity: pret ? 1 : 0, transition: "height 950ms cubic-bezier(.62,.04,.24,1), opacity 400ms" }}>
                <div style={{ position: "absolute", left: "50%", top: 0, width: 3 * pw0, height: ph0, marginLeft: -1.5 * pw0, transformStyle: "preserve-3d", transformOrigin: "50% 0", transform: `scale(${echelle}) translateX(${decal}px) rotateY(${retourne ? 180 : 0}deg)`, transition: anim }}>
                    <div style={{ position: "absolute", left: pw0, top: 0, width: pw0, height: ph0, transformStyle: "preserve-3d", boxShadow: retourne ? "none" : "0 22px 50px rgba(0,0,0,0.35)" }}>
                        <div style={face("E")} />
                        <div style={face("B", true)} />
                    </div>
                    <div style={{ position: "absolute", left: 2 * pw0, top: 0, width: pw0, height: ph0, transformStyle: "preserve-3d", transformOrigin: "0 50%", transform: `rotateY(${ouvertVolet ? 0 : -180}deg) translateZ(-1px)`, ...cache }}>
                        <div style={face("F")}><div style={ombre(!ouvertVolet, "d")} /></div>
                        <div style={face("A", true)} />
                    </div>
                    <div style={{ position: "absolute", left: 0, top: 0, width: pw0, height: ph0, transformStyle: "preserve-3d", transformOrigin: "100% 50%", transform: `rotateY(${ouvertCouv ? 0 : 180}deg) translateZ(-2px)`, ...cache }}>
                        <div style={face("D")}><div style={ombre(!ouvertCouv, "g")} /></div>
                        <div style={face("C", true)} />
                    </div>
                </div>
            </div>
        )
    }

    const bouton = (plein_: boolean, sombre = false): React.CSSProperties => ({ font: `600 14px ${FONT}`, color: plein_ ? coul.accTxt : sombre ? "var(--ct-tok-E8mvkF4lo, var(--token-E8mvkF4lo, #f6f0e6))" : coul.txt, background: plein_ ? coul.acc : "transparent", border: `1px solid ${plein_ ? coul.acc : sombre ? "var(--cl-rgba-246-240-230-0p35, rgba(246,240,230,0.35))" : coul.line}`, borderRadius: 0, padding: "10px 16px", cursor: "pointer", minHeight: 44 })
    const commandes = (sombre: boolean) => (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, flexWrap: "wrap" }}>
            <button style={{ ...bouton(false, sombre), width: 44, padding: 0 }} aria-label="Étape précédente" onClick={precedent}>‹</button>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", minWidth: 180 }}>
                <span style={{ fontSize: 15, fontWeight: 600, color: sombre ? "var(--ct-tok-E8mvkF4lo, var(--token-E8mvkF4lo, #f6f0e6))" : coul.txt }}>{ETAPES[etape].titre}</span>
                <span style={{ display: "flex", gap: 6, marginTop: 6 }}>{ETAPES.map((_, i) => <span key={i} onClick={() => setEtape(i)} style={{ width: 22, height: 3, background: i === etape ? coul.acc : sombre ? "var(--cb-rgba-246-240-230-0p35, rgba(246,240,230,0.35))" : coul.line, cursor: "pointer" }} />)}</span>
            </div>
            <button style={{ ...bouton(true), width: 44, padding: 0 }} aria-label="Étape suivante" onClick={suivant}>›</button>
            {sombre ? <button style={bouton(false, true)} onClick={fermer}>Fermer</button> : <button style={bouton(false)} onClick={ouvrir}>Voir en grand</button>}
        </div>
    )

    // ---------- lecture en grand (même présentation que la liseuse des semestriels) ----------
    const L = { bg: "var(--cb-C-bg, #15100d)", panel: "var(--cb-C-panel, #241c17)", line: "var(--cl-C-line, rgba(246,240,230,0.16))", txt: "var(--ct-C-txt, #f6f0e6)", mut: "var(--ct-C-mut, #b9ab98)", acc: "var(--cb-C-acc, #9bbd8a)", accTxt: "var(--ct-C-accTxt, #1d1612)" }
    const puce = (actif: boolean): React.CSSProperties => ({ font: `500 13px ${FONT}`, color: actif ? L.accTxt : L.txt, background: actif ? L.acc : "transparent", border: `1px solid ${actif ? "var(--cl-C-acc, #9bbd8a)" : L.line}`, borderRadius: 0, padding: "8px 12px", cursor: "pointer", whiteSpace: "nowrap", flex: "0 0 auto" })
    const ico: React.CSSProperties = { font: `500 18px ${FONT}`, color: L.txt, background: "transparent", border: `1px solid ${L.line}`, borderRadius: 0, width: 44, height: 44, cursor: "pointer", flex: "0 0 auto", display: "inline-flex", alignItems: "center", justifyContent: "center" }
    const aller = (i: number) => { setZoom(1); setEtape(i) }
    React.useEffect(() => { if (zoom <= 1) centre.current = { x: 0.5, y: 0.5 } }, [zoom])
    const etroit = taille.w < 640
    const onDown = (e: React.PointerEvent) => {
        const el = scene2.current; if (!el) return
        ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        const d = glisse.current
        d.x = e.clientX; d.y = e.clientY; d.sl = el.scrollLeft; d.st = el.scrollTop; d.moved = false
        if (ptrs.current.size === 2) { const [a, b] = Array.from(ptrs.current.values()); d.pinch = Math.hypot(a.x - b.x, a.y - b.y); d.z0 = zoom }
    }
    const onMove = (e: React.PointerEvent) => {
        const el = scene2.current; if (!el || !ptrs.current.has(e.pointerId)) return
        ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
        const d = glisse.current
        if (ptrs.current.size === 2 && d.pinch > 0) { const [a, b] = Array.from(ptrs.current.values()); setZoom(Math.max(1, Math.min(4, +(d.z0 * Math.hypot(a.x - b.x, a.y - b.y) / d.pinch).toFixed(2)))); d.moved = true; return }
        const dx = e.clientX - d.x, dy = e.clientY - d.y
        if (Math.abs(dx) > 5 || Math.abs(dy) > 5) d.moved = true
        if (zoom > 1) { el.scrollLeft = d.sl - dx; el.scrollTop = d.st - dy }
    }
    const onUp = (e: React.PointerEvent) => {
        const d = glisse.current, etait = ptrs.current.has(e.pointerId)
        ptrs.current.delete(e.pointerId)
        if (ptrs.current.size < 2) d.pinch = 0
        if (!etait || zoom > 1.05) return
        const dx = e.clientX - d.x
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(e.clientY - d.y)) { dx < 0 ? suivant() : precedent(); return }
        if (!d.moved) { const r = scene2.current!.getBoundingClientRect(), rel = (e.clientX - r.left) / r.width; if (rel < 0.3) precedent(); else if (rel > 0.7) suivant() }
    }
    const lecteur = () => {
        const pad = 16
        const lw = Math.max(200, taille.w - pad * 2) * zoom, lh = Math.max(200, taille.h - pad * 2) * zoom
        const fleche = (cote: "g" | "d"): React.CSSProperties => ({ position: "absolute", [cote === "g" ? "left" : "right"]: 8, top: "50%", transform: "translateY(-50%)", color: L.txt, background: "var(--cb-rgba-21-16-13-0p55, rgba(21,16,13,0.55))", width: 40, height: 56, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26, pointerEvents: "none" })
        return (
            <div ref={overlay} tabIndex={0} role="dialog" aria-label="Dépliant du salon" style={{ position: "fixed", top: 0, left: 0, width: "100vw", height: "100dvh", zIndex: 99999, background: L.bg, color: L.txt, fontFamily: FONT, display: "flex", flexDirection: "column", overflow: "hidden", outline: "none", touchAction: "manipulation" }}>
                {/* barre du haut : les étapes du dépliant, plein écran, fermer */}
                <div style={{ display: "flex", gap: 8, alignItems: "center", padding: "10px 12px", background: L.panel, borderBottom: `1px solid ${L.line}`, overflowX: "auto", scrollbarWidth: "none" }}>
                    {ETAPES.map((x, i) => <button key={i} style={puce(i === etape)} onClick={() => aller(i)}>{etroit ? i + 1 : x.titre}</button>)}
                    <span style={{ flex: 1 }} />
                    <button style={ico} aria-label={nat ? "Quitter le plein écran" : "Plein écran"} title={nat ? "Quitter le plein écran" : "Plein écran"} onClick={basculerPleinEcran}>{nat
                        ? <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" style={{ display: "block" }}><path d="M6 1v5H1M10 1v5h5M6 15v-5H1M10 15v-5h5" /></svg>
                        : <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" style={{ display: "block" }}><path d="M1 6V1h5M15 6V1h-5M1 10v5h5M15 10v5h-5" /></svg>}</button>
                    <button style={ico} aria-label="Fermer" onClick={fermer}>✕</button>
                </div>
                {/* scène : cliquer à droite ou balayer pour déplier, double-clic ou pincer pour zoomer */}
                <div ref={scene2} onScroll={(e) => { const el = e.currentTarget; if (el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight) centre.current = { x: (el.scrollLeft + el.clientWidth / 2) / el.scrollWidth, y: (el.scrollTop + el.clientHeight / 2) / el.scrollHeight } }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
                    onDoubleClick={() => setZoom((z) => (z > 1 ? 1 : 2))}
                    onWheel={(e) => { if (e.ctrlKey || e.metaKey) { e.preventDefault(); setZoom((z) => Math.max(1, Math.min(4, +(z - e.deltaY * 0.01).toFixed(2)))) } }}
                    style={{ position: "relative", flex: 1, minHeight: 0, overflow: zoom > 1 ? "auto" : "hidden", cursor: zoom > 1 ? "grab" : "zoom-in", touchAction: "none", userSelect: "none", scrollbarWidth: "none" }}>
                    <div style={{ minWidth: "100%", minHeight: "100%", width: lw + pad * 2, height: lh + pad * 2, display: "flex", alignItems: "center", justifyContent: "center" }}>
                        {scene(lw, lh, false)}
                    </div>
                    {zoom <= 1.05 && <div aria-hidden style={fleche("g")}>‹</div>}
                    {zoom <= 1.05 && <div aria-hidden style={fleche("d")}>›</div>}
                </div>
                {/* barre du bas : précédent, suivant, étape, zoom */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "8px 12px", background: L.panel, borderTop: `1px solid ${L.line}` }}>
                    <div style={{ display: "flex", gap: 8 }}>
                        <button style={ico} aria-label="Étape précédente" onClick={() => { setZoom(1); precedent() }}>‹</button>
                        <button style={ico} aria-label="Étape suivante" onClick={() => { setZoom(1); suivant() }}>›</button>
                    </div>
                    <span style={{ font: `500 13px ${FONT}`, color: L.mut, textAlign: "center" }}>{etroit ? `${etape + 1} / ${ETAPES.length}` : `${ETAPES[etape].titre} · ${etape + 1} / ${ETAPES.length}`}</span>
                    <div style={{ display: "flex", gap: 8 }}>
                        <button style={ico} aria-label="Zoom arrière" onClick={() => setZoom((z) => Math.max(1, +(z - 0.5).toFixed(1)))}>−</button>
                        <button style={ico} aria-label="Zoom avant" onClick={() => setZoom((z) => Math.min(4, +(z + 0.5).toFixed(1)))}>+</button>
                    </div>
                </div>
            </div>
        )
    }

    return (
        <div ref={ref} style={{ width: "100%", fontFamily: FONT, color: coul.txt, userSelect: "none" }}>
            {scene(W, Math.min(props.hauteurMax || 760, vh * 0.78))}
            <div style={{ marginTop: 22 }}>{commandes(false)}</div>
            {plein && typeof document !== "undefined" && createPortal(lecteur(), document.body)}
        </div>
    )
}

Depliant.defaultProps = { hauteurMax: 760, fondClair: false }
addPropertyControls(Depliant, {
    hauteurMax: { type: ControlType.Number, title: "Hauteur max", min: 300, max: 1200, step: 10, defaultValue: 760 },
    fondClair: { type: ControlType.Boolean, title: "Fond clair", defaultValue: false },
})
