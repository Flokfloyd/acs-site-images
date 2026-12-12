// GalerieMembres.tsx — galerie réservée aux adhérents (page Galerie), séparée de l'espace membre
// pour que la page Galerie ne charge pas tout l'espace membre (collection, carte du monde…).
import * as React from "react"
import { sb, C, font, serif, memoLire, memoEcrire, Squelette } from "./AcsBase.tsx"
import { GALERIE, useSections, useVisible, type Photo, type Album } from "./GalerieAccueil.tsx"
export { sb }

export const box: React.CSSProperties = { background: `var(--cb-C-panel, ${C.panel})`, border: `1px solid var(--cl-C-line, ${C.line})`, padding: "clamp(18px, 4vw, 28px)", color: `var(--ct-C-txt, ${C.txt})`, ...font }
export const label: React.CSSProperties = { display: "block", fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase", color: `var(--ct-C-accent, ${C.accent})`, margin: "0 0 6px" }
export const btn = (primary = true): React.CSSProperties => ({ background: primary ? `var(--cb-C-accent, ${C.accent})` : "transparent", color: primary ? `var(--ct-C-accentDark, ${C.accentDark})` : `var(--ct-C-txt, ${C.txt})`, border: primary ? "none" : `1px solid var(--cl-C-line, ${C.line})`, borderRadius: 0, padding: "12px 20px", font: "inherit", fontSize: 15, fontWeight: 600, cursor: "pointer" })
export const small = (danger = false): React.CSSProperties => ({ background: "transparent", color: danger ? `var(--ct-C-danger, ${C.danger})` : `var(--ct-C-txt, ${C.txt})`, border: `1px solid ${danger ? `var(--cl-C-danger, ${C.danger})` : `var(--cl-C-line, ${C.line})`}`, borderRadius: 0, padding: "6px 12px", font: "inherit", fontSize: 13, cursor: "pointer" })
export const h2: React.CSSProperties = { fontFamily: serif, fontSize: 26, lineHeight: 1.2, margin: "0 0 8px", fontWeight: 600 }
export const muted: React.CSSProperties = { color: `var(--ct-C-mute, ${C.mute})`, margin: 0 }

function Suite({ plus }: { plus: () => void }) {
    const [ref, vu] = useVisible("900px")
    React.useEffect(() => { if (vu) plus() }, [vu])
    return <div ref={ref as any} aria-hidden style={{ height: 1 }} />
}

// ---------- Galerie (réservée aux adhérents) ----------
export function GalerieMembres() {
    const client = sb()!
    // photos de la dernière visite d’abord (affichage immédiat), puis la liste à jour
    const [photos, setPhotos] = React.useState<Photo[] | null>(() => memoLire<Photo[]>("galerie"))
    const [albums, setAlbums] = React.useState<Album[]>(() => memoLire<Album[]>("galerie-albums") ?? [])
    const sections = useSections()
    const [vue, setVue] = React.useState<"tout" | "section" | "album">("album")
    const [albumOuvert, setAlbumOuvert] = React.useState<string | null>(null)
    const [ouverte, setOuverte] = React.useState<{ liste: Photo[]; i: number } | null>(null)
    const [combien, setCombien] = React.useState(150)
    React.useEffect(() => {
        client.from("photos").select("id,image_url,vignette_url,legende,album,serie,ordre,prise_le,cree_le").order("ordre").order("cree_le")
            .then(({ data, error }: any) => { if (error) return setPhotos((p) => p ?? GALERIE.SECOURS); const l = (data ?? []).sort(GALERIE.parOrdre); setPhotos(l); memoEcrire("galerie", l) })
        client.from("galerie_albums").select("id,section,nom,public,couverture,ordre").then(({ data, error }: any) => { if (!error && data) { setAlbums(data); memoEcrire("galerie-albums", data) } })
    }, [])
    if (!photos) return <div style={box}><Squelette lignes={6} hauteur={360} /></div>
    const puce = (actif: boolean): React.CSSProperties => ({ ...small(), padding: "8px 14px", fontWeight: 600, background: actif ? `var(--cb-C-accent, ${C.accent})` : "transparent", color: actif ? `var(--ct-C-accentDark, ${C.accentDark})` : `var(--ct-C-txt, ${C.txt})`, borderColor: actif ? `var(--cl-C-accent, ${C.accent})` : `var(--cl-C-line, ${C.line})` })
    const rangSection = (s?: string) => { const i = sections.indexOf(s || ""); return i < 0 ? 999 : i }
    // groupes affichés selon la vue choisie
    const groupes: { cle: string; titre: string; sous?: string; liste: Photo[]; couverture?: Photo }[] =
        vue === "tout" ? [{ cle: "tout", titre: "", liste: photos }]
            : vue === "section" ? [...sections, ...Array.from(new Set(photos.map((p) => GALERIE.categorie(p.album)))).filter((c) => !sections.includes(c))].map((c) => ({ cle: c, titre: c, liste: photos.filter((p) => GALERIE.categorie(p.album) === c) })).filter((g) => g.liste.length)
                : (() => {
                    const cles = Array.from(new Set(photos.map((p) => GALERIE.categorie(p.album) + "\u0001" + (p.serie || "")))) as string[]
                    const g = cles.map((k) => {
                        const [sec, nom] = k.split("\u0001"); const l = photos.filter((p) => GALERIE.categorie(p.album) === sec && (p.serie || "") === nom)
                        const a = albums.find((x) => x.section === sec && x.nom === nom)
                        return { cle: k, titre: nom || "Sans album", sous: sec, liste: l, couverture: (a?.couverture && l.find((p) => p.id === a.couverture)) || l[0], ordre: a?.ordre ?? 100 }
                    })
                    // tri : section, puis ordre et nom d'album (« Sans album » en dernier)
                    return g.sort((x, y) => (x.titre === "Sans album" ? 1 : 0) - (y.titre === "Sans album" ? 1 : 0) || rangSection(x.sous) - rangSection(y.sous) || x.ordre - y.ordre || x.titre.localeCompare(y.titre, "fr"))
                })()
    const grille = (liste: Photo[]) => (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 10 }}>
            {liste.slice(0, combien).map((p, i) => <GALERIE.Vignette key={p.id} p={{ ...p, legende: null }} hauteur="clamp(150px, 20vw, 200px)" onClick={() => setOuverte({ liste, i })} />)}
        </div>
    )
    const changerVue = (v: "tout" | "section" | "album") => { setVue(v); setAlbumOuvert(null); setCombien(150) }
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                {/* téléphone : sans le mot « Affichage », les trois boutons occupent toute la ligne (chacun selon son texte) */}
                <style>{`@media (max-width: 600px){.acs-gal-vues{flex:1 1 100%;flex-wrap:nowrap!important}.acs-gal-vues button{flex:1 1 auto;padding-left:8px!important;padding-right:8px!important}.acs-gal-lib{display:none}}`}</style>
                <div className="acs-gal-vues" style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                    <span className="acs-gal-lib" style={{ fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase", color: `var(--ct-C-mute, ${C.mute})`, marginRight: 4 }}>Affichage</span>
                    <button style={puce(vue === "album")} onClick={() => changerVue("album")}>Par album</button>
                    <button style={puce(vue === "section")} onClick={() => changerVue("section")}>Par section</button>
                    <button style={puce(vue === "tout")} onClick={() => changerVue("tout")}>Tout</button>
                </div>
                <span style={{ ...muted, fontSize: 13 }}>{photos.length} photo{photos.length > 1 ? "s" : ""} · réservées aux adhérents, merci de ne pas les diffuser.</span>
            </div>
            {photos.length > 0 && vue === "album" && !albumOuvert && (
                // vue album : une vignette par album (sa première photo) ; un clic ouvre l'album
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 14 }}>
                    {groupes.map((g) => (
                        <button key={g.cle} onClick={() => { setAlbumOuvert(g.cle); setCombien(150) }} style={{ all: "unset", boxSizing: "border-box", cursor: "pointer", display: "flex", flexDirection: "column", justifyContent: "flex-start", alignItems: "stretch", background: `var(--cb-C-panel, ${C.panel})`, border: `1px solid var(--cl-C-line, ${C.line})` }}>
                            <div role="img" aria-label={g.titre} style={{ height: 170, backgroundColor: "var(--cb-tok-vu8GhVPKL, var(--token-vu8GhVPKL, #2e241e))", backgroundImage: `url("${(g.couverture || g.liste[0]).vignette_url || (g.couverture || g.liste[0]).image_url}")`, backgroundSize: "cover", backgroundPosition: "center", backgroundRepeat: "no-repeat" }} />
                            <div style={{ padding: "10px 12px" }}>
                                <div style={{ fontWeight: 600, fontSize: 15, lineHeight: 1.3 }}>{g.titre}</div>
                                <div style={{ fontSize: 12.5, color: `var(--ct-C-mute, ${C.mute})`, marginTop: 2 }}>{g.sous ? g.sous + " · " : ""}{g.liste.length} photo{g.liste.length > 1 ? "s" : ""}</div>
                            </div>
                        </button>
                    ))}
                </div>
            )}
            {photos.length === 0 ? <div style={{ ...box, ...muted }}>Aucune photo pour l’instant.</div> : (vue === "album" ? (albumOuvert ? groupes.filter((g) => g.cle === albumOuvert) : []) : groupes).map((g) => (
                <div key={g.cle} style={{ display: "grid", gap: 10 }}>
                    {vue === "album" && <div><button style={small()} onClick={() => setAlbumOuvert(null)}>← Tous les albums</button></div>}
                    {g.titre && <h3 style={{ ...h2, fontSize: 22, margin: "8px 0 0", display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>{g.titre}<span style={{ fontFamily: "Poppins, sans-serif", fontSize: 13, fontWeight: 400, color: `var(--ct-C-mute, ${C.mute})` }}>{g.sous ? g.sous + " · " : ""}{g.liste.length} photo{g.liste.length > 1 ? "s" : ""}</span></h3>}
                    {grille(g.liste)}
                </div>
            ))}
            {/* au bas de la page, les photos suivantes s'ajoutent toutes seules : des milliers de photos restent fluides */}
            {(vue === "album" ? (groupes.find((g) => g.cle === albumOuvert)?.liste.length ?? 0) : photos.length) > combien && <Suite key={combien} plus={() => setCombien((n) => n + 150)} />}
            {ouverte && <GALERIE.Diaporama photos={ouverte.liste.map((p) => ({ ...p, album: [GALERIE.categorie(p.album), p.serie].filter(Boolean).join(" · ") }))} index={ouverte.i} fermer={() => setOuverte(null)} />}
        </div>
    )
}
