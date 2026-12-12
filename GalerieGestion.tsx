// GalerieGestion.tsx — administration de la galerie (onglet Site › Galerie), sur le modèle de Google Photos :
// des sections (renommables, on peut en créer), des albums dans chaque section, et les photos qu'on glisse dans un album.
// Les photos sont stockées sur Cloudflare R2 (voir GalerieAccueil.tsx) ; la base Supabase ne garde que leur fiche.
import * as React from "react"
import { C, font, serif } from "./AcsBase.tsx"
import { sb, box, btn, small, h2, muted, label } from "./GalerieMembres.tsx"
import { GALERIE, type Album } from "./GalerieAccueil.tsx"

type Ph = { id: string; image_url: string; vignette_url?: string | null; legende?: string | null; album?: string | null; serie?: string | null; accueil?: boolean; ordre?: number; prise_le?: string | null; cree_le?: string; cle?: string | null; ancienne_image?: string | null; ancienne_vignette?: string | null }
type Section = { nom: string; ordre: number }

const LIMITE = 10e9 // 10 Go gratuits chez Cloudflare R2
const go = (o: number) => o >= 1e9 ? `${(o / 1e9).toLocaleString("fr-FR", { maximumFractionDigits: 2 })} Go` : `${Math.round(o / 1e6).toLocaleString("fr-FR")} Mo`
const txt = `var(--ct-C-txt, ${C.txt})`, mute = `var(--ct-C-mute, ${C.mute})`, ligne = `var(--cl-C-line, ${C.line})`, accent = `var(--ct-C-accent, ${C.accent})`
const champ: React.CSSProperties = { boxSizing: "border-box", height: 40, padding: "0 12px", background: `var(--cb-C-bg, ${C.bg})`, color: txt, border: `1px solid ${ligne}`, borderRadius: 0, font: "inherit", fontSize: 14, minWidth: 0 }
const sur = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`
const fichierSupabase = (u?: string | null) => typeof u === "string" && u.includes("/object/public/semestriels/") ? decodeURIComponent(u.split("/object/public/semestriels/")[1].split("?")[0]) : null

// petit formulaire en ligne : un champ et deux boutons (Entrée valide, Échap annule)
function Saisie({ valeur, place, ok, annuler, texteOk = "Valider", enPlus }: { valeur: string; place: string; ok: (v: string) => void; annuler: () => void; texteOk?: string; enPlus?: React.ReactNode }) {
    const [v, setV] = React.useState(valeur)
    return (
        <form onSubmit={(e) => { e.preventDefault(); if (v.trim()) ok(v.trim()) }} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <input autoFocus value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") annuler() }} placeholder={place} aria-label={place} style={{ ...champ, flex: "1 1 240px" }} />
            {enPlus}
            <button type="submit" style={{ ...btn(), padding: "0 16px", height: 40 }} disabled={!v.trim()}>{texteOk}</button>
            <button type="button" onClick={annuler} style={{ ...small(), height: 40 }}>Annuler</button>
        </form>
    )
}

export default function GalerieGestion() {
    const client = sb()!
    const [sections, setSections] = React.useState<Section[] | null>(null)
    const [albums, setAlbums] = React.useState<Album[]>([])
    const [photos, setPhotos] = React.useState<Ph[]>([])
    const [place, setPlace] = React.useState<{ octets: number; photos: number } | null>(null)
    const [sec, setSec] = React.useState<string>("")
    const [albId, setAlbId] = React.useState<string | null>(null)
    const [sel, setSel] = React.useState<Set<string>>(new Set())
    const [dernier, setDernier] = React.useState<number | null>(null)
    const [msg, setMsg] = React.useState<{ t: string; err: boolean } | null>(null)
    const [envoi, setEnvoi] = React.useState<{ fait: number; total: number; erreurs: number } | null>(null)
    const [edition, setEdition] = React.useState<"" | "nouvelleSection" | "renommerSection" | "nouvelAlbum" | "renommerAlbum" | "legende" | "deplacer">("")
    const [voir, setVoir] = React.useState<number | null>(null)
    const [glisse, setGlisse] = React.useState<string | null>(null)
    const [survolFichiers, setSurvolFichiers] = React.useState(false)
    const [cible, setCible] = React.useState("")

    const charger = React.useCallback(async () => {
        const [s, a, p] = await Promise.all([
            client.from("galerie_sections").select("nom,ordre").order("ordre"),
            client.from("galerie_albums").select("*").order("ordre").order("nom"),
            client.from("photos").select("id,image_url,vignette_url,legende,album,serie,accueil,ordre,prise_le,cree_le,cle,ancienne_image,ancienne_vignette"),
        ])
        const err = s.error || a.error || p.error
        if (err) setMsg({ t: /galerie_|schema cache|column/i.test(err.message) ? "La base n’est pas encore prête pour la nouvelle galerie." : err.message, err: true })
        const l: Section[] = s.data ?? []
        setSections(l); setAlbums(a.data ?? []); setPhotos((p.data ?? []).sort(GALERIE.parOrdre))
        setSec((x) => x && l.some((y) => y.nom === x) ? x : l[0]?.nom || "")
    }, [])
    React.useEffect(() => { charger(); GALERIE.placeR2().then(setPlace) }, [])
    if (!sections) return <div style={box}><p style={muted}>Chargement…</p></div>

    const album = albums.find((a) => a.id === albId) || null
    const albumsSec = albums.filter((a) => a.section === sec)
    const photosDe = (a: Album) => photos.filter((p) => p.album === a.section && p.serie === a.nom)
    const photosSec = photos.filter((p) => p.album === sec)
    const couvertureAccueil = photosSec.find((p) => p.accueil)
    const liste = album ? photosDe(album) : []
    const nbPhotos = place?.photos ?? photos.filter((p) => p.cle).length
    const dire = (t: string, err = false) => setMsg({ t, err })
    const finir = async (t: string) => { setSel(new Set()); setEdition(""); await charger(); dire(t) }
    const ouvrirSection = (n: string) => { setSec(n); setAlbId(null); setSel(new Set()); setEdition(""); setMsg(null) }
    const ouvrirAlbum = (a: Album) => { setAlbId(a.id); setSel(new Set()); setEdition(""); setMsg(null) }

    // ---- sections ----
    const creerSection = async (nom: string) => {
        if (sections.some((s) => s.nom.toLowerCase() === nom.toLowerCase())) return dire("Cette section existe déjà.", true)
        const { error } = await client.from("galerie_sections").insert({ nom, ordre: Math.max(0, ...sections.map((s) => s.ordre)) + 1 })
        if (error) return dire(error.message, true)
        await finir(`Section « ${nom} » créée.`); ouvrirSection(nom)
    }
    const renommerSection = async (nom: string) => {
        if (nom === sec) return setEdition("")
        if (sections.some((s) => s.nom.toLowerCase() === nom.toLowerCase())) return dire("Une section porte déjà ce nom.", true)
        const { error } = await client.rpc("galerie_renommer_section", { ancien: sec, nouveau: nom })
        if (error) return dire(error.message, true)
        setSec(nom); await finir(`Section renommée « ${nom} ».`)
    }
    const deplacerSection = async (d: number) => {
        const i = sections.findIndex((s) => s.nom === sec), j = i + d
        if (j < 0 || j >= sections.length) return
        const l = [...sections]; [l[i], l[j]] = [l[j], l[i]]
        await Promise.all(l.map((s, k) => client.from("galerie_sections").update({ ordre: k + 1 }).eq("nom", s.nom)))
        await finir("Ordre des sections enregistré (c’est aussi l’ordre des vignettes de l’accueil).")
    }
    const supprimerSection = async () => {
        if (albumsSec.length || photosSec.length) return dire("On ne peut supprimer qu’une section vide : déplacez d’abord ses albums.", true)
        if (!window.confirm(`Supprimer la section « ${sec} » ?`)) return
        const { error } = await client.from("galerie_sections").delete().eq("nom", sec)
        if (error) return dire(error.message, true)
        setSec(""); await finir("Section supprimée.")
    }

    // ---- albums ----
    const creerAlbum = async (nom: string) => {
        if (albumsSec.some((a) => a.nom.toLowerCase() === nom.toLowerCase())) return dire("Cet album existe déjà dans la section.", true)
        const { data, error } = await client.from("galerie_albums").insert({ section: sec, nom }).select().single()
        if (error) return dire(error.message, true)
        await finir(`Album « ${nom} » créé : glissez-y vos photos.`); if (data) setAlbId(data.id)
    }
    const renommerAlbum = async (nom: string) => {
        if (!album) return
        const versSec = cible || album.section
        if ((nom !== album.nom || versSec !== album.section) && albums.some((a) => a.section === versSec && a.nom.toLowerCase() === nom.toLowerCase() && a.id !== album.id)) return dire("Un album porte déjà ce nom dans cette section.", true)
        const { error } = await client.rpc("galerie_renommer_album", { section_actuelle: album.section, ancien: album.nom, nouveau: nom, nouvelle_section: versSec })
        if (error) return dire(error.message, true)
        // une photo qui change de section n'est plus la couverture de l'accueil de l'ancienne
        if (versSec !== album.section) { const ids = photosDe(album).filter((p) => p.accueil).map((p) => p.id); if (ids.length) await client.from("photos").update({ accueil: false }).in("id", ids) }
        if (versSec !== sec) setSec(versSec)
        await finir(versSec !== album.section ? `Album « ${nom} » déplacé dans « ${versSec} ».` : `Album renommé « ${nom} ».`)
    }
    const visibilite = async (pub: boolean) => {
        if (!album) return
        const { error } = await client.from("galerie_albums").update({ public: pub }).eq("id", album.id)
        if (error) return dire(error.message, true)
        await finir(pub ? "Album visible par tous : ses photos défilent sur l’accueil quand on clique sur la section." : "Album réservé aux adhérents.")
    }
    const supprimerAlbum = async () => {
        if (!album) return
        if (liste.length) return dire("Videz d’abord l’album (supprimez ses photos ou déplacez-les).", true)
        const { error } = await client.from("galerie_albums").delete().eq("id", album.id)
        if (error) return dire(error.message, true)
        setAlbId(null); await finir("Album supprimé.")
    }

    // ---- photos ----
    const envoyer = async (fichiers: File[]) => {
        if (!album) return
        const l = fichiers.filter((f) => f.type.startsWith("image/"))
        if (!l.length) return dire("Ces fichiers ne sont pas des photos.", true)
        setMsg(null); let fait = 0, erreurs = 0, derniereErreur = ""
        setEnvoi({ fait, total: l.length, erreurs })
        const file = [...l]
        const ouvrier = async () => {
            for (let f = file.shift(); f; f = file.shift()) {
                try {
                    const r = await GALERIE.preparerEtEnvoyer(f)
                    const legende = f.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").replace(/^(img|dsc|pxl|photo|p|dscn|dscf)\s*\d.*$/i, "").trim() || null
                    const ins = await client.from("photos").insert({ image_url: r.image_url, vignette_url: r.vignette_url, cle: r.cle, prise_le: r.prise_le, octets: r.octets, legende, album: album.section, serie: album.nom, accueil: false, ordre: 100 })
                    if (ins.error) { await GALERIE.effacerR2(r.cle); throw ins.error }
                    fait++
                } catch (e) { erreurs++; derniereErreur = `${f.name} : ${String((e as any)?.message || e)}` }
                setEnvoi({ fait, total: l.length, erreurs })
            }
        }
        await Promise.all([ouvrier(), ouvrier(), ouvrier()]) // trois envois à la fois
        setEnvoi(null); await charger(); GALERIE.placeR2().then(setPlace)
        dire(erreurs ? `${sur(fait, "photo")} ajoutée${fait > 1 ? "s" : ""}, ${erreurs} en échec (${derniereErreur}).` : `${sur(fait, "photo")} ajoutée${fait > 1 ? "s" : ""} à « ${album.nom} ».`, erreurs > 0)
    }
    const choisir = (i: number, maj: boolean) => {
        const p = liste[i]
        setSel((s) => {
            const n = new Set(s)
            if (maj && dernier != null) { const [a, b] = [Math.min(dernier, i), Math.max(dernier, i)]; for (let k = a; k <= b; k++) n.add(liste[k].id) }
            else n.has(p.id) ? n.delete(p.id) : n.add(p.id)
            return n
        })
        setDernier(i)
    }
    const majSel = async (champs: any, t: string) => {
        const { error } = await client.from("photos").update(champs).in("id", [...sel])
        if (error) return dire(error.message, true)
        await finir(t)
    }
    const deplacerVers = async (id: string) => {
        const a = albums.find((x) => x.id === id); if (!a) return
        await majSel(a.section !== album?.section ? { album: a.section, serie: a.nom, accueil: false } : { serie: a.nom }, `${sur(sel.size, "photo")} déplacée${sel.size > 1 ? "s" : ""} dans « ${a.nom} ».`)
    }
    const couvertureAlbum = async () => {
        if (!album || sel.size !== 1) return dire("Sélectionnez une seule photo.", true)
        const { error } = await client.from("galerie_albums").update({ couverture: [...sel][0] }).eq("id", album.id)
        if (error) return dire(error.message, true)
        await finir("Couverture de l’album changée.")
    }
    const couvertureAccueilChoisie = async () => {
        if (sel.size !== 1) return dire("Sélectionnez une seule photo.", true)
        const id = [...sel][0]
        const autres = photosSec.filter((p) => p.accueil && p.id !== id).map((p) => p.id)
        if (autres.length) await client.from("photos").update({ accueil: false }).in("id", autres)
        const { error } = await client.from("photos").update({ accueil: true }).eq("id", id)
        if (error) return dire(error.message, true)
        await finir(`Nouvelle couverture de « ${sec} » sur l’accueil (visible par tous).`)
    }
    const supprimer = async () => {
        const choisies = photos.filter((p) => sel.has(p.id))
        if (!window.confirm(`Supprimer définitivement ${sur(choisies.length, "photo")} ? Elles disparaîtront du site.`)) return
        const { error } = await client.from("photos").delete().in("id", choisies.map((p) => p.id))
        if (error) return dire(error.message, true)
        await Promise.all(choisies.map((p) => GALERIE.effacerR2(p.cle)))
        const anciens = choisies.flatMap((p) => [p.image_url, p.vignette_url, p.ancienne_image, p.ancienne_vignette]).map(fichierSupabase).filter(Boolean) as string[]
        if (anciens.length) await client.storage.from("semestriels").remove(anciens)
        GALERIE.placeR2().then(setPlace)
        await finir(`${sur(choisies.length, "photo")} supprimée${choisies.length > 1 ? "s" : ""}.`)
    }
    // glisser une photo sur une autre pour changer l'ordre de l'album
    const reordonner = async (de: string, vers: string) => {
        if (de === vers) return
        const l = [...liste]; const i = l.findIndex((p) => p.id === de), j = l.findIndex((p) => p.id === vers)
        if (i < 0 || j < 0) return
        const [x] = l.splice(i, 1); l.splice(j, 0, x)
        const changes = l.map((p, k) => ({ id: p.id, ordre: (k + 1) * 10 })).filter((c) => photos.find((p) => p.id === c.id)?.ordre !== c.ordre)
        setPhotos((ph) => ph.map((p) => { const c = changes.find((y) => y.id === p.id); return c ? { ...p, ordre: c.ordre } : p }).sort(GALERIE.parOrdre))
        for (let k = 0; k < changes.length; k += 10) await Promise.all(changes.slice(k, k + 10).map((c) => client.from("photos").update({ ordre: c.ordre }).eq("id", c.id)))
        dire("Ordre enregistré.")
    }

    // ---- affichage ----
    const sousTitre: React.CSSProperties = { fontSize: 11, letterSpacing: "0.16em", textTransform: "uppercase", color: mute }
    const badge = (plein: boolean): React.CSSProperties => ({ display: "inline-block", fontSize: 11, letterSpacing: "0.14em", textTransform: "uppercase", padding: plein ? "3px 8px" : "2px 8px", fontWeight: 600, background: plein ? `var(--cb-C-accent, ${C.accent})` : "transparent", color: plein ? `var(--ct-C-accentDark, ${C.accentDark})` : accent, border: `1px solid var(--cl-C-accent, ${C.accent})` })
    const fond = "var(--cb-tok-vu8GhVPKL, var(--token-vu8GhVPKL, #2e241e))"
    const image = (p?: Ph | null, h: number | string = 150): React.CSSProperties => ({ height: h, backgroundColor: fond, backgroundImage: p ? `url("${p.vignette_url || p.image_url}")` : "none", backgroundSize: "cover", backgroundPosition: "center" })
    const couvAlbum = (a: Album) => { const l = photosDe(a); return l.find((p) => p.id === a.couverture) || l[0] }
    const pc = place ? Math.min(100, (place.octets / LIMITE) * 100) : 0

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 16, color: txt, ...font }}>
            {/* place utilisée */}
            <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
                <span style={{ fontSize: 13, color: mute, whiteSpace: "nowrap" }}>{place ? `${sur(nbPhotos, "photo")} · ${go(place.octets)} sur 10 Go gratuits` : `${sur(photos.length, "photo")}`}</span>
                <div role="meter" aria-label="Place utilisée" aria-valuenow={Math.round(pc)} aria-valuemin={0} aria-valuemax={100} style={{ flex: "1 1 200px", height: 6, background: "var(--cb-rgba-246-240-230-0p12, rgba(246,240,230,0.12))" }}>
                    <div style={{ width: `${Math.max(pc, place && place.octets ? 0.6 : 0)}%`, height: 6, background: pc > 85 ? `var(--cb-C-danger, ${C.danger})` : `var(--cb-C-accent, ${C.accent})` }} />
                </div>
            </div>

            {/* 1 · les sections */}
            <div style={{ ...box, padding: "16px 18px 18px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 10, flexWrap: "wrap" }}>
                    <span style={sousTitre}>1 · Les sections de la galerie</span>
                    {edition !== "nouvelleSection" && <button onClick={() => setEdition("nouvelleSection")} style={{ ...small(), height: 36, borderStyle: "dashed" }}>+ Nouvelle section</button>}
                </div>
                {edition === "nouvelleSection" && <div style={{ marginBottom: 12 }}><Saisie valeur="" place="Nom de la nouvelle section" texteOk="Créer la section" ok={creerSection} annuler={() => setEdition("")} /></div>}
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {sections.map((s) => {
                        const actif = s.nom === sec
                        const couv = photos.find((p) => p.album === s.nom && p.accueil)
                        const nbA = albums.filter((a) => a.section === s.nom).length, nbP = photos.filter((p) => p.album === s.nom).length
                        return (
                            <button key={s.nom} onClick={() => ouvrirSection(s.nom)} aria-pressed={actif}
                                style={{ display: "flex", gap: 10, alignItems: "center", minHeight: 52, padding: "8px 14px 8px 8px", cursor: "pointer", font: "inherit", textAlign: "left", color: txt, border: actif ? `2px solid var(--cl-C-accent, ${C.accent})` : `1px solid ${ligne}`, background: actif ? "var(--cb-rgba-155-189-138-0p14, rgba(155,189,138,0.14))" : "transparent" }}>
                                <span aria-hidden style={{ flex: "0 0 34px", ...image(couv, 34) }} />
                                <span>
                                    <span style={{ display: "block", fontSize: 14, fontWeight: 600 }}>{s.nom}</span>
                                    <span style={{ display: "block", fontSize: 11.5, color: mute }}>{sur(nbA, "album")} · {sur(nbP, "photo")}</span>
                                </span>
                            </button>
                        )
                    })}
                </div>
            </div>

            {/* fil d'Ariane : où l'on se trouve */}
            {sec && (
                <nav aria-label="Vous êtes ici" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, fontSize: 15 }}>
                    <span style={{ color: mute }}>Galerie</span><span aria-hidden style={{ color: mute }}>›</span>
                    {album ? <>
                        <button onClick={() => { setAlbId(null); setSel(new Set()); setEdition("") }} style={{ padding: 0, background: "none", border: "none", color: accent, font: "inherit", fontSize: 15, textDecoration: "underline", cursor: "pointer" }}>Section {sec}</button>
                        <span aria-hidden style={{ color: mute }}>›</span><strong style={{ fontWeight: 600 }}>Album {album.nom}</strong>
                    </> : <strong style={{ fontWeight: 600 }}>Section {sec}</strong>}
                </nav>
            )}

            {msg && <div role="status" style={{ padding: "10px 14px", border: `1px solid ${msg.err ? `var(--cl-C-danger, ${C.danger})` : `var(--cl-C-accent, ${C.accent})`}`, color: msg.err ? `var(--ct-C-danger, ${C.danger})` : txt, fontSize: 14 }}>{msg.t}</div>}

            {/* 2 · vue d'une section : ses albums */}
            {sec && !album && (
                <>
                    <div style={{ border: `1px solid var(--cl-C-accent, ${C.accent})`, background: "var(--cb-rgba-155-189-138-0p07, rgba(155,189,138,0.07))", padding: "18px 20px", display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 16, alignItems: "center" }}>
                        <div style={{ minWidth: 0, flex: "1 1 320px" }}>
                            <span style={badge(true)}>Section</span>
                            {edition === "renommerSection"
                                ? <div style={{ marginTop: 10 }}><Saisie valeur={sec} place="Nouveau nom de la section" texteOk="Renommer" ok={renommerSection} annuler={() => setEdition("")} /></div>
                                : <h3 style={{ margin: "8px 0 4px", fontFamily: serif, fontWeight: 500, fontSize: 28 }}>{sec}</h3>}
                            <p style={{ ...muted, fontSize: 13 }}>{sur(albumsSec.length, "album")} · {sur(photosSec.length, "photo")} · {couvertureAccueil ? "sa couverture est la vignette publique de l’accueil" : "pas encore de couverture sur l’accueil"}</p>
                        </div>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                            {couvertureAccueil && <span title="Couverture sur l’accueil" aria-label="Couverture sur l’accueil" style={{ width: 64, height: 44, ...image(couvertureAccueil, 44) }} />}
                            {edition !== "renommerSection" && <button style={{ ...small(), height: 40 }} onClick={() => setEdition("renommerSection")}>Renommer la section</button>}
                            <button style={{ ...small(), height: 40 }} onClick={() => deplacerSection(-1)} disabled={sections[0]?.nom === sec} aria-label="Placer la section plus tôt">← Avant</button>
                            <button style={{ ...small(), height: 40 }} onClick={() => deplacerSection(1)} disabled={sections[sections.length - 1]?.nom === sec} aria-label="Placer la section plus loin">Après →</button>
                            {!albumsSec.length && !photosSec.length && <button style={{ ...small(true), height: 40 }} onClick={supprimerSection}>Supprimer</button>}
                        </div>
                    </div>
                    <span style={sousTitre}>2 · Les albums de la section {sec}</span>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))", gap: 14 }}>
                        {edition === "nouvelAlbum"
                            ? <div style={{ ...box, padding: 14, display: "flex", flexDirection: "column", justifyContent: "center", gap: 10, minHeight: 200 }}>
                                <span style={label}>Nouvel album dans {sec}</span>
                                <Saisie valeur="" place="Ex. Sortie à Brest · mars 2027" texteOk="Créer" ok={creerAlbum} annuler={() => setEdition("")} />
                            </div>
                            : <button onClick={() => setEdition("nouvelAlbum")} style={{ minHeight: 200, border: `1px dashed var(--cl-C-accent, ${C.accent})`, background: "var(--cb-rgba-155-189-138-0p06, rgba(155,189,138,0.06))", color: txt, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, font: "inherit", fontSize: 14, cursor: "pointer" }}>
                                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden style={{ color: accent }}><path d="M12 5v14M5 12h14" /></svg>
                                <span style={{ fontWeight: 600 }}>Nouvel album dans {sec}</span>
                                <span style={{ fontSize: 12, color: mute }}>puis glissez-y vos photos</span>
                            </button>}
                        {albumsSec.map((a) => {
                            const n = photosDe(a).length
                            return (
                                <button key={a.id} onClick={() => ouvrirAlbum(a)} style={{ padding: 0, border: `1px solid ${ligne}`, background: `var(--cb-C-panel, ${C.panel})`, color: txt, textAlign: "left", position: "relative", font: "inherit", cursor: "pointer" }}>
                                    <div style={image(couvAlbum(a), 150)} />
                                    <span style={{ position: "absolute", top: 10, left: 10, fontSize: 11, padding: "3px 8px", background: a.public ? `var(--cb-C-accent, ${C.accent})` : "var(--cb-tok-SyM5YMWPl, var(--token-SyM5YMWPl, #1d1612))", color: a.public ? `var(--ct-C-accentDark, ${C.accentDark})` : "var(--ct-tok-E8mvkF4lo, var(--token-E8mvkF4lo, #f6f0e6))" }}>Album · {a.public ? "Public" : "Adhérents"}</span>
                                    <span style={{ display: "block", padding: "10px 12px 12px" }}>
                                        <span style={{ display: "block", fontSize: 14, fontWeight: 500, lineHeight: 1.3 }}>{a.nom}</span>
                                        <span style={{ display: "block", fontSize: 12, color: mute, marginTop: 3 }}>{sur(n, "photo")}</span>
                                    </span>
                                </button>
                            )
                        })}
                    </div>
                </>
            )}

            {/* 3 · vue d'un album : ses photos */}
            {album && (
                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}
                    onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); setSurvolFichiers(true) } }}
                    onDragLeave={(e) => { if (e.currentTarget === e.target) setSurvolFichiers(false) }}
                    onDrop={(e) => { if (e.dataTransfer.files.length) { e.preventDefault(); setSurvolFichiers(false); envoyer(Array.from(e.dataTransfer.files)) } }}>
                    <div style={{ ...box, borderLeft: `4px solid var(--cl-C-accent, ${C.accent})`, padding: "18px 20px", display: "flex", flexWrap: "wrap", gap: 18, justifyContent: "space-between", alignItems: "flex-start" }}>
                        <div style={{ minWidth: 0, flex: "1 1 340px" }}>
                            <span style={badge(false)}>Album de la section {album.section}</span>
                            {edition === "renommerAlbum"
                                ? <div style={{ marginTop: 10 }}><Saisie valeur={album.nom} place="Nom de l’album" texteOk="Enregistrer" ok={renommerAlbum} annuler={() => setEdition("")}
                                    enPlus={<select aria-label="Section de l’album" value={cible || album.section} onChange={(e) => setCible(e.target.value)} style={{ ...champ, flex: "0 1 200px" }}>{sections.map((s) => <option key={s.nom} value={s.nom}>Section {s.nom}</option>)}</select>} /></div>
                                : <h3 style={{ margin: "8px 0 4px", fontFamily: serif, fontWeight: 400, fontSize: 26 }}>{album.nom}</h3>}
                            <p style={{ ...muted, fontSize: 13 }}>{sur(liste.length, "photo")}{edition !== "renommerAlbum" && <> · <button onClick={() => { setCible(album.section); setEdition("renommerAlbum") }} style={{ padding: 0, background: "none", border: "none", color: accent, font: "inherit", textDecoration: "underline", cursor: "pointer" }}>Renommer ou changer de section</button></>}{!liste.length && <> · <button onClick={supprimerAlbum} style={{ padding: 0, background: "none", border: "none", color: `var(--ct-C-danger, ${C.danger})`, font: "inherit", textDecoration: "underline", cursor: "pointer" }}>Supprimer l’album</button></>}</p>
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-end" }}>
                            <div role="group" aria-label="Visibilité de l’album" style={{ display: "flex", border: `1px solid ${ligne}` }}>
                                {([[false, "Adhérents seulement"], [true, "Public"]] as const).map(([v, t]) => <button key={t} onClick={() => album.public !== v && visibilite(v)} aria-pressed={album.public === v} style={{ height: 40, padding: "0 14px", border: "none", font: "inherit", fontSize: 13, fontWeight: album.public === v ? 600 : 400, cursor: "pointer", background: album.public === v ? `var(--cb-C-accent, ${C.accent})` : "transparent", color: album.public === v ? `var(--ct-C-accentDark, ${C.accentDark})` : txt }}>{t}</button>)}
                            </div>
                            <span style={{ fontSize: 12, color: mute, maxWidth: 320, textAlign: "right" }}>{album.public ? "Visible par tous les visiteurs : jamais de personne reconnaissable." : "Réservé aux adhérents connectés."}</span>
                        </div>
                    </div>

                    {/* zone d'envoi */}
                    <label style={{ border: `${survolFichiers ? 2 : 1}px dashed var(--cl-C-accent, ${C.accent})`, background: survolFichiers ? "var(--cb-rgba-155-189-138-0p14, rgba(155,189,138,0.14))" : "var(--cb-rgba-155-189-138-0p06, rgba(155,189,138,0.06))", padding: "18px 22px", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16, cursor: envoi ? "progress" : "pointer" }}>
                        <span style={{ display: "flex", alignItems: "center", gap: 14 }}>
                            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden style={{ color: accent, flex: "0 0 auto" }}><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></svg>
                            <span>
                                <span style={{ display: "block", fontWeight: 600 }}>{envoi ? `Envoi en cours : ${envoi.fait + envoi.erreurs} / ${envoi.total}…` : "Glissez vos photos ici pour les ajouter à cet album"}</span>
                                <span style={{ display: "block", fontSize: 12, color: mute }}>{envoi ? "Gardez cette page ouverte jusqu’à la fin." : "Autant que vous voulez d’un coup · réduites automatiquement avant l’envoi · la date est lue dans la photo"}</span>
                            </span>
                        </span>
                        <span style={{ ...small(), height: 44, display: "inline-flex", alignItems: "center", padding: "0 16px" }}>Choisir des photos</span>
                        <input type="file" accept="image/*" multiple disabled={!!envoi} style={{ display: "none" }} onChange={(e) => { const f = Array.from(e.target.files || []); e.target.value = ""; envoyer(f) }} />
                        {envoi && <span style={{ flex: "1 1 100%", height: 4, background: "var(--cb-rgba-246-240-230-0p12, rgba(246,240,230,0.12))" }}><span style={{ display: "block", height: 4, width: `${((envoi.fait + envoi.erreurs) / envoi.total) * 100}%`, background: `var(--cb-C-accent, ${C.accent})`, transition: "width .3s" }} /></span>}
                    </label>

                    {/* actions sur la sélection */}
                    {sel.size > 0 && (
                        <div style={{ position: "sticky", top: 8, zIndex: 3, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, background: `var(--cb-C-panel2, ${C.panel2})`, border: `1px solid var(--cl-C-accent, ${C.accent})`, borderLeft: `4px solid var(--cl-C-accent, ${C.accent})`, padding: "10px 12px", boxShadow: "0 6px 18px rgba(0,0,0,0.18)" }}>
                            <strong style={{ fontWeight: 600, marginRight: 8 }}>{sur(sel.size, "photo")} sélectionnée{sel.size > 1 ? "s" : ""}</strong>
                            {edition === "deplacer" ? (
                                <select autoFocus aria-label="Album de destination" defaultValue="" onChange={(e) => e.target.value && deplacerVers(e.target.value)} style={{ ...champ, flex: "1 1 260px" }}>
                                    <option value="">Déplacer vers l’album…</option>
                                    {sections.map((s) => <optgroup key={s.nom} label={`Section ${s.nom}`}>{albums.filter((a) => a.section === s.nom && a.id !== album.id).map((a) => <option key={a.id} value={a.id}>{a.nom}</option>)}</optgroup>)}
                                </select>
                            ) : edition === "legende" ? (
                                <div style={{ flex: "1 1 360px" }}><Saisie valeur={sel.size === 1 ? liste.find((p) => sel.has(p.id))?.legende || "" : ""} place="Légende (ex. Aloe polyphylla)" texteOk="Mettre la légende" ok={(v) => majSel({ legende: v }, "Légende enregistrée.")} annuler={() => setEdition("")} /></div>
                            ) : <>
                                <button style={{ ...small(), height: 40 }} onClick={() => setEdition("deplacer")}>Déplacer vers un album…</button>
                                <button style={{ ...small(), height: 40 }} onClick={() => setEdition("legende")}>Légende</button>
                                {sel.size === 1 && <button style={{ ...small(), height: 40 }} onClick={couvertureAlbum}>Couverture de l’album</button>}
                                {sel.size === 1 && <button style={{ ...small(), height: 40 }} onClick={couvertureAccueilChoisie}>Couverture de « {sec} » sur l’accueil</button>}
                                <button style={{ ...small(true), height: 40 }} onClick={supprimer}>Supprimer</button>
                            </>}
                            <button onClick={() => { setSel(new Set()); setEdition("") }} style={{ marginLeft: "auto", height: 40, padding: "0 12px", background: "transparent", border: "none", color: mute, font: "inherit", fontSize: 13, cursor: "pointer" }}>Annuler la sélection</button>
                        </div>
                    )}

                    {liste.length === 0 ? <p style={{ ...muted, fontSize: 14 }}>Cet album est vide : glissez des photos dans le cadre ci-dessus.</p> : (
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 12 }}>
                            {liste.map((p, i) => {
                                const choisie = sel.has(p.id)
                                const estCouv = album.couverture ? album.couverture === p.id : i === 0
                                return (
                                    <div key={p.id} draggable onDragStart={(e) => { setGlisse(p.id); e.dataTransfer.effectAllowed = "move" }} onDragEnd={() => setGlisse(null)}
                                        onDragOver={(e) => { if (glisse) e.preventDefault() }} onDrop={(e) => { if (glisse) { e.preventDefault(); e.stopPropagation(); reordonner(glisse, p.id); setGlisse(null) } }}
                                        style={{ position: "relative", border: choisie ? `2px solid var(--cl-C-accent, ${C.accent})` : `1px solid ${ligne}`, background: `var(--cb-C-panel, ${C.panel})`, opacity: glisse === p.id ? 0.4 : 1 }}>
                                        <button onClick={(e) => choisir(i, e.shiftKey)} aria-pressed={choisie} aria-label={`${choisie ? "Désélectionner" : "Sélectionner"} ${p.legende || "la photo " + (i + 1)}`} style={{ display: "block", width: "100%", padding: 0, border: "none", background: "none", cursor: "pointer", color: txt, font: "inherit", textAlign: "left" }}>
                                            <div style={image(p, 118)} />
                                            <span style={{ display: "block", padding: "7px 9px 9px" }}>
                                                <span style={{ display: "block", fontSize: 12, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.legende || <i style={{ color: mute }}>sans légende</i>}</span>
                                                <span style={{ display: "block", fontSize: 11, color: mute }}>{p.prise_le ? new Date(p.prise_le).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" }) : " "}</span>
                                            </span>
                                        </button>
                                        <span style={{ position: "absolute", top: 8, left: 8, right: 36, display: "flex", flexWrap: "wrap", gap: 4, pointerEvents: "none", whiteSpace: "nowrap" }}>
                                            {estCouv && <span style={{ background: "var(--cb-tok-SyM5YMWPl, var(--token-SyM5YMWPl, #1d1612))", color: "var(--ct-9bbd8a, #9bbd8a)", fontSize: 11, padding: "3px 7px" }}>Couverture</span>}
                                            {p.accueil && <span title="Couverture de la section sur l’accueil" style={{ background: "var(--cb-f3c86b, #f3c86b)", color: "var(--ct-tok-SyM5YMWPl, var(--token-SyM5YMWPl, #1d1612))", fontSize: 11, padding: "3px 7px" }}>★ Accueil</span>}
                                        </span>
                                        {choisie && <span aria-hidden style={{ position: "absolute", top: 8, right: 8, width: 24, height: 24, background: `var(--cb-C-accent, ${C.accent})`, color: `var(--ct-C-accentDark, ${C.accentDark})`, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 14 }}>✓</span>}
                                        <button onClick={() => setVoir(i)} title="Agrandir" aria-label="Agrandir la photo" style={{ position: "absolute", right: 6, top: 88, border: "none", background: "var(--cb-rgba-0-0-0-0p45, rgba(0,0,0,0.45))", color: "var(--ct-ffffff, #fff)", width: 26, height: 26, cursor: "zoom-in", fontSize: 13 }}>⤢</button>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                    {liste.length > 1 && <p style={{ ...muted, fontSize: 12 }}>Cliquez sur une photo pour la sélectionner (Maj + clic pour en prendre plusieurs à la suite) · glissez une photo sur une autre pour changer l’ordre.</p>}
                </div>
            )}
            {voir != null && album && <GALERIE.Diaporama photos={liste.map((p) => ({ ...p, album: [album.section, album.nom].filter(Boolean).join(" · ") }))} index={voir} fermer={() => setVoir(null)} />}
        </div>
    )
}
