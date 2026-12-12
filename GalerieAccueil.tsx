// GalerieAccueil.tsx — galerie photo de la page d'accueil, gérée dans l'administration (onglet Galerie).
// Seules les photos cochées « Page d'accueil » sont publiques ; les autres sont réservées aux adhérents.
import * as React from "react"
import { addPropertyControls, ControlType } from "framer"
import { sb, imgLeger, memoLire, memoEcrire, SUPABASE_ANON_KEY } from "./AcsBase.tsx"

export type Photo = { id: string; image_url: string; vignette_url?: string | null; legende?: string | null; album?: string | null; serie?: string | null; accueil?: boolean; ordre?: number; prise_le?: string | null; cree_le?: string; cle?: string | null }
export type Album = { id: string; section: string; nom: string; public: boolean; couverture?: string | null; ordre?: number }

// Les photos sont rangées sur Cloudflare R2 (Europe), servies par le petit programme « acs-galerie » (Worker).
// Les adresses des photos sont impossibles à deviner ; la liste des photos reste protégée par la base (adhérents).
export const R2 = "https://acs-galerie.florentin-guitton.workers.dev"
const enTetesAdmin = async () => { const s = (await sb()!.auth.getSession()).data.session; return { authorization: "Bearer " + (s?.access_token || ""), apikey: SUPABASE_ANON_KEY } }
async function envoyerR2(cle: string, b: Blob) {
    const r = await fetch(`${R2}/p/${cle}`, { method: "PUT", body: b, headers: { ...(await enTetesAdmin()), "content-type": "image/jpeg" } })
    if (!r.ok) throw new Error((await r.json().catch(() => null))?.erreur || `envoi refusé (${r.status})`)
}
async function supprimerR2(cle: string) { await fetch(`${R2}/p/${cle}`, { method: "DELETE", headers: await enTetesAdmin() }).catch(() => null) }
async function placeR2(): Promise<{ octets: number; photos: number } | null> { try { const r = await fetch(`${R2}/usage`, { headers: await enTetesAdmin() }); return r.ok ? await r.json() : null } catch (e) { return null } }
// ordre d'affichage : ordre choisi à la main, puis date de prise de vue, puis la plus récemment envoyée d'abord (comme avant)
export const parOrdre = (a: Photo, b: Photo) => (a.ordre ?? 100) - (b.ordre ?? 100) || String(a.prise_le || "~").localeCompare(String(b.prise_le || "~")) || String(b.cree_le || "").localeCompare(String(a.cree_le || ""))

// date de prise de vue lue dans la photo (EXIF), sinon null
async function datePhoto(f: File): Promise<string | null> {
    try {
        const v = new DataView(await f.slice(0, 196608).arrayBuffer())
        if (v.getUint16(0) !== 0xffd8) return null
        let o = 2
        while (o + 4 < v.byteLength) {
            const m = v.getUint16(o), l = v.getUint16(o + 2)
            if (m === 0xffe1 && v.getUint32(o + 4) === 0x45786966) {
                const t = o + 10, le = v.getUint16(t) === 0x4949
                const u16 = (x: number) => v.getUint16(t + x, le), u32 = (x: number) => v.getUint32(t + x, le)
                const lireIfd = (x: number, tag: number): number | null => { const n = u16(x); for (let i = 0; i < n; i++) { const e = x + 2 + i * 12; if (u16(e) === tag) return u32(e + 8) } return null }
                const ifd0 = u32(4), exif = lireIfd(ifd0, 0x8769)
                const pos = (exif != null ? lireIfd(exif, 0x9003) : null) ?? lireIfd(ifd0, 0x0132)
                if (pos == null) return null
                let txt = ""; for (let i = 0; i < 19; i++) txt += String.fromCharCode(v.getUint8(t + pos + i))
                const mm = txt.match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/)
                return mm && mm[1] !== "0000" ? `${mm[1]}-${mm[2]}-${mm[3]}T${mm[4]}:${mm[5]}:${mm[6]}` : null
            }
            if ((m & 0xff00) !== 0xff00) return null
            o += 2 + l
        }
    } catch (e) {}
    return null
}
// envoie une photo : version d'affichage (2000 px) + vignette (600 px), renvoie les champs à enregistrer
async function preparerEtEnvoyer(f: File | Blob, nom = ""): Promise<{ cle: string; image_url: string; vignette_url: string; prise_le: string | null; octets: number }> {
    const id = (crypto as any).randomUUID()
    const grande = await reduireImage(f as File, 2000, 0.85), petite = await reduireImage(f as File, 600, 0.8)
    await envoyerR2(`g/${id}/d.jpg`, grande)
    try { await envoyerR2(`g/${id}/v.jpg`, petite) } catch (e) { await supprimerR2(`g/${id}/d.jpg`); throw e }
    return { cle: id, image_url: `${R2}/p/g/${id}/d.jpg`, vignette_url: `${R2}/p/g/${id}/v.jpg`, prise_le: f instanceof File ? await datePhoto(f) : null, octets: grande.size + petite.size }
}
async function effacerR2(cle?: string | null) { if (cle) await Promise.all([supprimerR2(`g/${cle}/d.jpg`), supprimerR2(`g/${cle}/v.jpg`)]) }

const sans = "'Poppins', system-ui, sans-serif"
const serif = "'Fraunces', Georgia, serif"

// Les cinq catégories de la galerie (une vignette chacune sur la page d'accueil)
export const CATEGORIES = ["Salon des Plantes", "Sortie", "Voyage", "Plantes", "Semestrielles"]
export const categorie = (album?: string | null) => album || "Plantes"
// sections de la galerie (créées et renommées dans l’administration), mémorisées pour un affichage immédiat
export function useSections(): string[] {
    const [l, setL] = React.useState<string[]>(() => memoLire<string[]>("galerie-sections") ?? CATEGORIES)
    React.useEffect(() => { sb()?.from("galerie_sections").select("nom,ordre").order("ordre").then(({ data, error }: any) => { if (!error && data?.length) { const n = data.map((r: any) => r.nom); setL(n); memoEcrire("galerie-sections", n) } }) }, [])
    return l
}

// photos de secours (avant que l'administration n'en ait ajouté), une par catégorie
const SECOURS: Photo[] = [
    ["EiFCYebHOmQ4xh2kTo7DoCMPVY", "Salon des Plantes"], ["nNFsqvAFZ62Gc4uVcCCjZdkaQ", "Sortie"], ["u24jE1XFwpIS1ZTudAPbwhz8", "Voyage"],
    ["iIVUFH0jRRuu4b6rtMNVIpdowu8", "Plantes"], ["3IFb9YLmwND3KZxWa42klDHQxF4", "Semestrielles"],
].map(([h, a], i) => ({ id: h, image_url: `https://framerusercontent.com/images/${h}.jpg`, album: a, legende: null, ordre: i }))

// Réduit une photo avant envoi (côté le plus long 2000 px, JPEG) pour rester dans l'espace gratuit
async function reduireImage(f: Blob, max = 2000, qualite = 0.85): Promise<Blob> {
    const url = URL.createObjectURL(f)
    try {
        const img = await new Promise<HTMLImageElement>((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url })
        const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
        const c = document.createElement("canvas")
        c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k)
        c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height)
        return await new Promise<Blob>((ok) => c.toBlob((b) => ok(b || f), "image/jpeg", qualite))
    } finally { URL.revokeObjectURL(url) }
}

function Diaporama({ photos, index, fermer }: { photos: Photo[]; index: number; fermer: () => void }) {
    const [i, setI] = React.useState(index)
    const n = photos.length
    const aller = (d: number) => setI((x) => (x + d + n) % n)
    const debut = React.useRef<number | null>(null)
    React.useEffect(() => {
        const f = (e: KeyboardEvent) => { if (e.key === "Escape") fermer(); if (e.key === "ArrowRight") aller(1); if (e.key === "ArrowLeft") aller(-1) }
        window.addEventListener("keydown", f)
        const o = document.body.style.overflow; document.body.style.overflow = "hidden"
        return () => { window.removeEventListener("keydown", f); document.body.style.overflow = o }
    }, [])
    // la photo suivante et la précédente se chargent d'avance : le défilement est immédiat
    React.useEffect(() => { for (const d of [1, -1, 2]) { const q = photos[(i + d + n) % n]; if (q) { const im = new Image(); im.src = q.image_url } } }, [i])
    const p = photos[i]
    if (!p) return null
    const fleche = (d: number): React.CSSProperties => ({ all: "unset", cursor: "pointer", position: "absolute", top: "50%", [d < 0 ? "left" : "right"]: 8, transform: "translateY(-50%)", width: 48, height: 48, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--ct-tok-E8mvkF4lo, var(--token-E8mvkF4lo, #f6f0e6))", fontSize: 30, background: "var(--cb-rgba-0-0-0-0p35, rgba(0,0,0,0.35))" } as any)
    return (
        <div role="dialog" aria-modal="true" aria-label="Photo agrandie" onClick={fermer}
            onTouchStart={(e) => (debut.current = e.touches[0].clientX)} onTouchEnd={(e) => { if (debut.current == null) return; const dx = e.changedTouches[0].clientX - debut.current; if (Math.abs(dx) > 50) aller(dx < 0 ? 1 : -1); debut.current = null }}
            style={{ position: "fixed", inset: 0, zIndex: 1000, background: "var(--cb-rgba-16-12-10-0p96, rgba(16,12,10,0.96))", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "56px 12px 20px", boxSizing: "border-box" }}>
            <button aria-label="Fermer" onClick={fermer} style={{ all: "unset", cursor: "pointer", position: "absolute", top: 10, right: 16, color: "#f6f0e6", fontSize: 34, lineHeight: 1, padding: 6 }}>×</button>
            <img src={p.image_url} alt={p.legende || ""} onClick={(e) => e.stopPropagation()} style={{ maxWidth: "100%", maxHeight: "calc(100% - 60px)", objectFit: "contain", display: "block" }} />
            <div onClick={(e) => e.stopPropagation()} style={{ marginTop: 14, textAlign: "center", color: "#f6f0e6", fontFamily: sans }}>
                {p.legende && <div style={{ fontFamily: serif, fontSize: 19, fontWeight: 600 }}>{p.legende}</div>}
                <div style={{ fontSize: 12, opacity: 0.6, marginTop: 4, letterSpacing: 0.5 }}>{p.album ? p.album + " · " : ""}{i + 1} / {n}</div>
            </div>
            {n > 1 && <button aria-label="Photo précédente" onClick={(e) => { e.stopPropagation(); aller(-1) }} style={fleche(-1)}>‹</button>}
            {n > 1 && <button aria-label="Photo suivante" onClick={(e) => { e.stopPropagation(); aller(1) }} style={fleche(1)}>›</button>}
        </div>
    )
}

// vrai quand l'élément approche de l'écran : les photos ne se chargent qu'au moment d'être vues
export function useVisible(marge = "600px"): [(el: Element | null) => void, boolean] {
    const [el, setEl] = React.useState<Element | null>(null)
    const [vu, setVu] = React.useState(false)
    React.useEffect(() => {
        if (!el || vu) return
        if (typeof IntersectionObserver === "undefined") return setVu(true)
        const o = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setVu(true); o.disconnect() } }, { rootMargin: marge })
        o.observe(el)
        return () => o.disconnect()
    }, [el, vu])
    return [setEl, vu]
}

function Vignette({ p, onClick, hauteur, sous }: { p: Photo; onClick: () => void; hauteur: number | string; sous?: string }) {
    const [sur, setSur] = React.useState(false)
    const [ref, vu] = useVisible()
    return (
        <button ref={ref as any} onClick={onClick} onMouseEnter={() => setSur(true)} onMouseLeave={() => setSur(false)} aria-label={p.legende ? `Agrandir : ${p.legende}` : "Agrandir la photo"}
            style={{ all: "unset", cursor: "zoom-in", position: "relative", display: "block", height: hauteur, overflow: "hidden", background: "var(--cb-tok-vu8GhVPKL, var(--token-vu8GhVPKL, #2e241e))" }}>
            {/* image en fond (background-size: cover) : remplit toujours la case, quel que soit le navigateur (Safari laissait une bande en haut) */}
            <span aria-hidden style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, display: "block", backgroundImage: vu ? `url("${p.vignette_url || imgLeger(p.image_url).src || ""}")` : "none", backgroundSize: "cover", backgroundPosition: "center", backgroundRepeat: "no-repeat", transform: sur ? "scale(1.04)" : "none", transition: "transform .5s ease" }} />
            {p.legende && (
                <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "56px 16px 16px", background: "linear-gradient(180deg, var(--cb-rgba-0-0-0-0, rgba(0,0,0,0)) 0%, var(--cb-rgba-0-0-0-0p85, rgba(0,0,0,0.85)) 100%)", color: "#f6f0e6", fontFamily: sans, fontWeight: 600, fontSize: 15, textAlign: "center" }}>{p.legende}{sous && <span style={{ display: "block", fontWeight: 400, fontSize: 12, opacity: 0.75, marginTop: 2 }}>{sous}</span>}</div>
            )}
        </button>
    )
}

export const GALERIE = { Diaporama, Vignette, reduireImage, SECOURS, CATEGORIES, categorie, preparerEtEnvoyer, effacerR2, placeR2, parOrdre }

/**
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight auto
 */
export default function GalerieAccueil(props: { nombre?: number; lien?: string }) {
    const { lien = "/galerie" } = props
    const [photos, setPhotos] = React.useState<Photo[]>(() => memoLire<Photo[]>("galerie-accueil") ?? [])
    const [publiques, setPubliques] = React.useState<Photo[]>(() => memoLire<Photo[]>("galerie-publique") ?? [])
    const [ouverte, setOuverte] = React.useState<{ liste: Photo[]; i: number } | null>(null)
    const sections = useSections()
    React.useEffect(() => {
        const c = sb()
        if (!c) return
        c.from("photos").select("id,image_url,vignette_url,legende,album,ordre").eq("accueil", true).order("ordre").order("cree_le", { ascending: false }).limit(60)
            .then(({ data, error }: any) => { if (!error && data) { setPhotos(data); memoEcrire("galerie-accueil", data) } })
        // albums ouverts à tous : leurs photos défilent après la couverture quand on clique sur une section
        c.from("galerie_albums").select("section,nom").eq("public", true).then(async ({ data, error }: any) => {
            if (error || !data) return
            if (!data.length) { setPubliques([]); memoEcrire("galerie-publique", []); return }
            const r = await c.from("photos").select("id,image_url,vignette_url,legende,album,serie,ordre,prise_le,cree_le").in("serie", data.map((a: any) => a.nom))
            const l = (r.data ?? []).filter((p: any) => data.some((a: any) => a.section === p.album && a.nom === p.serie)).sort(parOrdre)
            setPubliques(l); memoEcrire("galerie-publique", l)
        })
    }, [])
    // une vignette par section : sa couverture (seule photo publique, sauf albums ouverts à tous)
    const tuiles = sections.map((cat) => {
        const couverture = photos.find((p) => categorie(p.album) === cat) || SECOURS.find((p) => p.album === cat) || publiques.find((p) => p.album === cat)
        if (!couverture) return null
        return { cat, liste: [couverture, ...publiques.filter((p) => p.album === cat && p.id !== couverture.id)] }
    }).filter(Boolean) as { cat: string; liste: Photo[] }[]
    return (
        <div style={{ width: "100%" }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 300px), 1fr))", gap: 16 }}>
                {tuiles.map((t) => <Vignette key={t.cat} p={{ ...t.liste[0], legende: t.cat }} hauteur={210} onClick={() => setOuverte({ liste: t.liste.map((p) => ({ ...p, album: [t.cat, p.serie].filter(Boolean).join(" · ") })), i: 0 })} />)}
                {lien && (
                    // 6e case : accès à la galerie complète, même aspect que le bouton « Connexion »
                    <a href={lien} style={{ height: 210, boxSizing: "border-box", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, border: "1px solid var(--cl-rgba-246-240-230-0p55, rgba(246,240,230,0.55))", color: "var(--ct-tok-E8mvkF4lo, var(--token-E8mvkF4lo, #f6f0e6))", textDecoration: "none", fontFamily: sans, textAlign: "center", padding: 20, transition: "background .2s" }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(246,240,230,0.06)")} onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>
                        <span style={{ fontWeight: 600, fontSize: 18 }}>Toutes les photos →</span>
                        <span style={{ fontSize: 13, opacity: 0.7 }}>réservé aux adhérents</span>
                    </a>
                )}
            </div>
            {ouverte && <Diaporama photos={ouverte.liste} index={ouverte.i} fermer={() => setOuverte(null)} />}
        </div>
    )
}

addPropertyControls(GalerieAccueil, {
    lien: { type: ControlType.String, title: "Lien adhérents", defaultValue: "/galerie" },
})
