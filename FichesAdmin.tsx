// FichesAdmin.tsx — administration des fiches des genres de la carte Cultiver (Site › Fiches).
// Les fiches sont dans la table « fiches_genres » ; chaque enregistrement garde l'ancienne version (table « fiches_genres_versions »)
// et la carte du site se met à jour d'elle-même (voir chargerDonneesCarte dans CarteMonde.tsx).
import * as React from "react"
import { C, font, serif } from "./AcsBase.tsx"
import { sb, box, btn, small, muted } from "./GalerieMembres.tsx"
import { COTE_MONDE, pt, MELANGES_SUBSTRAT, type LigneFiche } from "./CarteMonde.tsx"

const CATS: [LigneFiche["categorie"], string][] = [["Cactées", "Cactées"], ["Mésembs", "Mésembs (Aizoacées)"], ["Caudex", "Caudex"], ["Bulbes", "Bulbes"], ["Succulentes", "Autres succulentes"]]
const CHAMPS_CULTURE: [number, string][] = [[0, "Croissance"], [1, "Repos"], [2, "Exposition"], [3, "Température min. en hiver"], [4, "Arrosage"], [6, "Multiplication"], [7, "Floraison"]]
const CHAMPS_BOTA = ["Milieu", "Climat", "Températures", "Altitude", "CITES", "Populations"]
const txt = `var(--ct-C-txt, ${C.txt})`, mute = `var(--ct-C-mute, ${C.mute})`, ligne = `var(--cl-C-line, ${C.line})`, accent = `var(--ct-C-accent, ${C.accent})`
const champ: React.CSSProperties = { boxSizing: "border-box", width: "100%", height: 40, padding: "0 10px", background: `var(--cb-C-bg, ${C.bg})`, color: txt, border: `1px solid ${ligne}`, borderRadius: 0, font: "inherit", fontSize: 14, minWidth: 0 }
const titreBloc: React.CSSProperties = { fontSize: 11, letterSpacing: "0.16em", textTransform: "uppercase", color: mute }
const etiq: React.CSSProperties = { fontSize: 12, color: mute }
const bloc: React.CSSProperties = { ...box, padding: "16px 18px", display: "flex", flexDirection: "column", gap: 12 }
const dateFr = (d?: string) => (d ? new Date(d).toLocaleString("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "")
const vide = (): LigneFiche => ({ nom: "", ordre: 10000, categorie: "Cactées", famille: null, note: "", points: [], zone: "", pays: [], culture: null, bota: null, fiche_comme: null, especes: [], especes_ref: null, especes_nb: null, especes_source: "", observe: false, publie: false })

// point de la carte → longitude, latitude (projection inverse de pt(), par approximations successives)
function versLonLat(x: number, y: number): [number, number] {
    let lon = (x - 500) / 182.79 / 0.8707 * 180 / Math.PI + 10, lat = (259.998 - y) / 182.79 / 1.0072 * 180 / Math.PI
    for (let i = 0; i < 25; i++) {
        const [x0, y0] = pt(lon, lat), [x1] = pt(lon + 0.01, lat), [, y1] = pt(lon, lat + 0.01)
        lon += (x - x0) / ((x1 - x0) / 0.01 || 1); lat += (y - y0) / ((y1 - y0) / 0.01 || -1)
        lat = Math.max(-85, Math.min(85, lat))
    }
    return [Math.round(lon * 10) / 10, Math.round(lat * 10) / 10]
}

function Champ({ t, v, set, place, italique }: { t: string; v: string; set: (v: string) => void; place?: string; italique?: boolean }) {
    return <label style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}><span style={etiq}>{t}</span><input value={v ?? ""} placeholder={place} onChange={(e) => set(e.target.value)} style={{ ...champ, fontStyle: italique ? "italic" : undefined }} /></label>
}

export default function FichesAdmin() {
    const client = sb()!
    const [lignes, setLignes] = React.useState<LigneFiche[] | null>(null)
    const [selNom, setSelNom] = React.useState<string | null>(null)
    const [f, setF] = React.useState<LigneFiche | null>(null)
    const [modifie, setModifie] = React.useState(false)
    const [q, setQ] = React.useState("")
    const [cat, setCat] = React.useState("")
    const [msg, setMsg] = React.useState<{ t: string; err: boolean } | null>(null)
    const [nouveauPays, setNouveauPays] = React.useState("")
    const [nouvelleEsp, setNouvelleEsp] = React.useState("")
    const [coller, setColler] = React.useState<string | null>(null)
    const [occupe, setOccupe] = React.useState(false)
    const [versions, setVersions] = React.useState(0)
    const svgRef = React.useRef<SVGSVGElement>(null)

    const charger = React.useCallback(async () => {
        let tout: LigneFiche[] = []
        for (let i = 0; ; i += 500) {
            const r = await client.from("fiches_genres").select("*").order("ordre").range(i, i + 499)
            if (r.error) { setMsg({ t: /fiches_genres|schema cache/.test(r.error.message) ? "La base n’est pas encore prête pour les fiches." : r.error.message, err: true }); break }
            tout = tout.concat(r.data || []); if (!r.data || r.data.length < 500) break
        }
        setLignes(tout)
        return tout
    }, [])
    React.useEffect(() => { charger() }, [])
    const ouvrir = (l: LigneFiche | null, nouveau = false) => {
        if (modifie && !window.confirm("Les modifications de cette fiche ne sont pas enregistrées. Continuer ?")) return
        setF(l ? JSON.parse(JSON.stringify(l)) : vide()); setSelNom(nouveau ? null : l?.nom || null); setModifie(false); setMsg(null); setColler(null); setNouvelleEsp(""); setNouveauPays("")
        if (l && !nouveau) client.from("fiches_genres_versions").select("id", { count: "exact", head: true }).eq("nom", l.nom).then(({ count }: any) => setVersions(count || 0)); else setVersions(0)
    }
    React.useEffect(() => { if (lignes && !f && lignes.length) ouvrir(lignes[0]) }, [lignes])
    if (!lignes) return <div style={box}><p style={muted}>Chargement des fiches…</p></div>

    const maj = (p: Partial<LigneFiche>) => { setF((x) => (x ? { ...x, ...p } : x)); setModifie(true) }
    const tousPays = Array.from(new Set(lignes.flatMap((l) => l.pays || []))).sort((a, b) => a.localeCompare(b, "fr"))
    const familles = Array.from(new Set(lignes.map((l) => l.famille).filter(Boolean) as string[])).sort((a, b) => a.localeCompare(b, "fr"))
    const sansAccent = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    const visibles = lignes.filter((l) => (!cat || l.categorie === cat) && (!q.trim() || sansAccent(l.nom).includes(sansAccent(q.trim())))).sort((a, b) => a.nom.localeCompare(b.nom, "fr"))
    const brouillons = lignes.filter((l) => !l.publie).length

    // fiche culture/botanique : la sienne, ou celle d'un autre genre
    const culture = f?.culture || ["", "", "", "", "", 0, "", "", 0]
    const bota = f?.bota || ["", "", "", "", "", ""]
    const setCulture = (i: number, v: any) => { const c = [...culture]; c[i] = v; maj({ culture: c }) }
    const setBota = (i: number, v: any) => { const b = [...bota]; b[i] = v; maj({ bota: b }) }

    const enregistrer = async () => {
        if (!f) return
        const nom = f.nom.trim()
        if (!/^[×A-Z][A-Za-zà-ÿ×-]+$/.test(nom)) return setMsg({ t: "Le nom du genre : un seul mot avec une majuscule (ex. Lithops).", err: true })
        if (nom !== selNom && lignes.some((l) => l.nom === nom)) return setMsg({ t: `Le genre « ${nom} » existe déjà.`, err: true })
        if (!f.points.length) return setMsg({ t: "Placez au moins un point sur la carte.", err: true })
        const especes = Array.from(new Set(f.especes.map((e) => e.trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b, "fr"))
        const avant = lignes.find((l) => l.nom === selNom)
        const listeChangee = !avant || JSON.stringify(avant.especes) !== JSON.stringify(especes)
        const videFiche = (a: any[] | null) => (a && a.some((x, i) => (i === 5 || i === 8 ? Number(x) > 0 : String(x || "").trim())) ? a : null)
        const row: any = {
            nom, ordre: avant?.ordre ?? (Math.max(0, ...lignes.map((l) => l.ordre)) + 10), categorie: f.categorie, famille: f.categorie === "Succulentes" ? (f.famille || "").trim() || null : f.famille,
            note: f.note || "", points: f.points, zone: f.zone.trim(), pays: f.pays, publie: f.publie,
            fiche_comme: f.fiche_comme || null, culture: f.fiche_comme ? null : videFiche(f.culture), bota: f.fiche_comme ? null : videFiche(f.bota),
            especes, especes_ref: f.especes_ref, especes_nb: f.especes_ref != null ? (listeChangee ? especes.length : f.especes_nb) : null,
            especes_source: f.especes_ref != null ? null : (f.especes_source || "").trim() || (especes.length ? "" : null), observe: f.observe,
        }
        setOccupe(true)
        const r = selNom ? await client.from("fiches_genres").update(row).eq("nom", selNom).select().single() : await client.from("fiches_genres").insert(row).select().single()
        setOccupe(false)
        if (r.error) return setMsg({ t: r.error.message, err: true })
        const tout = await charger()
        const l = tout.find((x) => x.nom === nom) || r.data
        ouvrir(l); setModifie(false)
        setMsg({ t: f.publie ? "Fiche enregistrée : la carte du site est à jour." : "Brouillon enregistré (pas encore visible sur le site).", err: false })
    }
    const revenir = async () => {
        if (!selNom) return
        const { data, error } = await client.from("fiches_genres_versions").select("contenu,le,par").eq("nom", selNom).order("le", { ascending: false }).limit(1).maybeSingle()
        if (error || !data) return setMsg({ t: "Aucune version précédente.", err: true })
        if (!window.confirm(`Remettre la fiche telle qu’elle était le ${dateFr(data.le)} ? (la version actuelle reste gardée)`)) return
        const c = data.contenu, row: any = {}
        for (const k of ["nom", "ordre", "categorie", "famille", "note", "points", "zone", "pays", "culture", "bota", "fiche_comme", "especes", "especes_ref", "especes_nb", "especes_source", "observe", "publie"]) row[k] = c[k]
        const r = await client.from("fiches_genres").update(row).eq("nom", selNom).select().single()
        if (r.error) return setMsg({ t: r.error.message, err: true })
        const tout = await charger(); ouvrir(tout.find((x) => x.nom === row.nom) || r.data)
        setMsg({ t: "Version précédente remise en place.", err: false })
    }

    // petite carte : cliquer pour ajouter un point, cliquer sur un point pour le retirer
    const cliqueCarte = (e: React.MouseEvent<SVGSVGElement>) => {
        const svg = svgRef.current; if (!svg || !f) return
        const m = svg.getScreenCTM(); if (!m) return
        const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
        maj({ points: [...f.points, versLonLat(p.x, p.y)] })
    }

    const listeEsp = f?.especes || []
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 14, color: txt, ...font }}>
            <style>{".acs-fiches-liste{max-width:280px}@media (max-width:760px){.acs-fiches-liste{max-width:none}.acs-fiches-defil{max-height:300px!important}}"}</style>
            <p style={{ margin: 0, padding: "12px 14px", borderLeft: `3px solid var(--cl-C-accent, ${C.accent})`, background: "var(--cb-rgba-155-189-138-0p07, rgba(155,189,138,0.07))", fontSize: 13, lineHeight: 1.55 }}>Chaque genre de la carte Cultiver a sa fiche : point et zone sur la carte, pays, fiche Culture, fiche Botanique et liste des espèces. Un genre ajouté ici est aussi reconnu dans « Ma collection » des membres. Une fiche en brouillon n’apparaît pas sur le site ; la photo vient toujours d’iNaturalist.</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-start" }}>
                {/* liste des genres */}
                <div className="acs-fiches-liste" style={{ ...box, flex: "1 1 240px", padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
                    <button onClick={() => ouvrir(null, true)} style={{ height: 44, border: `1px dashed var(--cl-C-accent, ${C.accent})`, background: "var(--cb-rgba-155-189-138-0p08, rgba(155,189,138,0.08))", color: txt, font: "inherit", fontSize: 14, fontWeight: 600, cursor: "pointer" }}>+ Ajouter un genre</button>
                    <label style={{ display: "flex", flexDirection: "column", gap: 4 }}><span style={titreBloc}>Chercher</span><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ex. Lithops" style={champ} /></label>
                    <select aria-label="Catégorie" value={cat} onChange={(e) => setCat(e.target.value)} style={champ}>
                        <option value="">Toutes les catégories ({lignes.length})</option>
                        {CATS.map(([k, t]) => <option key={k} value={k}>{t} ({lignes.filter((l) => l.categorie === k).length})</option>)}
                    </select>
                    <span style={{ fontSize: 12, color: mute }}>{visibles.length} genre{visibles.length > 1 ? "s" : ""}{brouillons ? ` · ${brouillons} brouillon${brouillons > 1 ? "s" : ""}` : ""}</span>
                    <div className="acs-fiches-defil" style={{ display: "flex", flexDirection: "column", borderTop: `1px solid ${ligne}`, maxHeight: 640, overflowY: "auto" }}>
                        {visibles.map((l) => {
                            const actif = l.nom === selNom
                            return <button key={l.nom} onClick={() => ouvrir(l)} aria-current={actif} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, minHeight: 40, padding: "6px 8px", border: "none", borderBottom: `1px solid ${ligne}`, borderLeft: `3px solid ${actif ? `var(--cl-C-accent, ${C.accent})` : "transparent"}`, background: actif ? "var(--cb-rgba-155-189-138-0p18, rgba(155,189,138,0.18))" : "transparent", color: txt, textAlign: "left", cursor: "pointer", font: "inherit" }}>
                                <span style={{ fontFamily: serif, fontStyle: "italic", fontSize: 15 }}>{l.nom}</span>
                                <span style={{ fontSize: 11, color: mute }}>{l.publie ? "" : "brouillon"}</span>
                            </button>
                        })}
                    </div>
                </div>

                {/* fiche du genre */}
                {f && <div style={{ flex: "999 1 460px", minWidth: 0, display: "flex", flexDirection: "column", gap: 14 }}>
                    <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-end", gap: 12 }}>
                        <div>
                            <span style={{ fontSize: 11, letterSpacing: "0.14em", textTransform: "uppercase", color: accent }}>{selNom ? "Fiche du genre" : "Nouveau genre"}</span>
                            <h3 style={{ margin: "4px 0 0", fontFamily: serif, fontStyle: "italic", fontWeight: 400, fontSize: 32 }}>{f.nom || "…"}</h3>
                        </div>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                            <div role="group" aria-label="État de la fiche" style={{ display: "flex", border: `1px solid ${ligne}` }}>
                                {([[false, "Brouillon"], [true, "Publié"]] as const).map(([v, t]) => <button key={t} aria-pressed={f.publie === v} onClick={() => maj({ publie: v })} style={{ height: 44, padding: "0 12px", border: "none", font: "inherit", fontSize: 13, cursor: "pointer", fontWeight: f.publie === v ? 600 : 400, background: f.publie === v ? `var(--cb-C-accent, ${C.accent})` : "transparent", color: f.publie === v ? `var(--ct-C-accentDark, ${C.accentDark})` : txt }}>{t}</button>)}
                            </div>
                            {selNom && <a href="/cultiver" target="_blank" rel="noreferrer" style={{ ...small(), height: 44, display: "inline-flex", alignItems: "center", padding: "0 14px", textDecoration: "none", boxSizing: "border-box" }}>Voir sur la carte</a>}
                            <button onClick={enregistrer} disabled={occupe} style={{ ...btn(), height: 44, padding: "0 16px", fontSize: 13, opacity: occupe ? 0.6 : 1 }}>{occupe ? "Enregistrement…" : "Enregistrer"}</button>
                        </div>
                    </div>
                    {msg && <div role="status" style={{ padding: "10px 14px", border: `1px solid ${msg.err ? `var(--cl-C-danger, ${C.danger})` : `var(--cl-C-accent, ${C.accent})`}`, color: msg.err ? `var(--ct-C-danger, ${C.danger})` : txt, fontSize: 14 }}>{msg.t}</div>}

                    {/* 1 · le genre */}
                    <section style={bloc}>
                        <span style={titreBloc}>1 · Le genre</span>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12 }}>
                            <Champ t="Nom du genre" v={f.nom} set={(v) => maj({ nom: v })} place="Ex. Lithops" italique />
                            <label style={{ display: "flex", flexDirection: "column", gap: 4 }}><span style={etiq}>Catégorie (bouton de la carte)</span>
                                <select value={f.categorie} onChange={(e) => maj({ categorie: e.target.value as any })} style={champ}>{CATS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
                            <label style={{ display: "flex", flexDirection: "column", gap: 4 }}><span style={etiq}>Famille (carte et « Ma collection »)</span>
                                <input list="acs-fiches-familles" value={f.famille || ""} disabled={f.categorie !== "Succulentes"} placeholder={f.categorie === "Succulentes" ? "Ex. Crassulacées" : "Pour « Autres succulentes »"} onChange={(e) => maj({ famille: e.target.value })} style={{ ...champ, opacity: f.categorie === "Succulentes" ? 1 : 0.5 }} />
                                <datalist id="acs-fiches-familles">{familles.map((x) => <option key={x} value={x} />)}</datalist></label>
                        </div>
                    </section>

                    {/* 2 · sur la carte */}
                    <section style={bloc}>
                        <span style={titreBloc}>2 · Sur la carte</span>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-start" }}>
                            <div style={{ flex: "1 1 360px", display: "flex", flexDirection: "column", gap: 6 }}>
                                <svg ref={svgRef} viewBox="0 -16 1000 466" onClick={cliqueCarte} role="img" aria-label="Carte du monde : cliquez pour placer un point" style={{ display: "block", width: "100%", height: "auto", background: "var(--cb-f6f0e6, #f6f0e6)", cursor: "crosshair" }}>
                                    <path d={COTE_MONDE} fill="none" stroke="rgba(29,22,18,0.45)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
                                    {f.points.map(([lon, lat], i) => { const [x, y] = pt(lon, lat); return <circle key={i} cx={x} cy={y} r={9} fill="#3f6b2c" stroke="#fbf7ef" strokeWidth={3} style={{ cursor: "pointer" }} onClick={(e) => { e.stopPropagation(); maj({ points: f.points.filter((_, j) => j !== i) }) }}><title>{`${lon}, ${lat} : cliquer pour retirer`}</title></circle> })}
                                </svg>
                                <span style={{ fontSize: 12, color: mute }}>Cliquez sur la carte pour ajouter un point, cliquez sur un point pour le retirer. {f.points.length} point{f.points.length > 1 ? "s" : ""}.</span>
                            </div>
                            <div style={{ flex: "1 1 240px", display: "flex", flexDirection: "column", gap: 12 }}>
                                <Champ t="Zone d’origine" v={f.zone} set={(v) => maj({ zone: v })} place="Ex. Désert de Chihuahua" />
                                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                                    <span style={etiq}>Pays (servent au filtre par pays)</span>
                                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                                        {f.pays.map((p) => <button key={p} onClick={() => maj({ pays: f.pays.filter((x) => x !== p) })} aria-label={`Retirer ${p}`} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "5px 8px", background: "var(--cb-rgba-155-189-138-0p14, rgba(155,189,138,0.14))", border: `1px solid var(--cl-C-accent, ${C.accent})`, color: txt, font: "inherit", fontSize: 12, cursor: "pointer" }}>{p} <span aria-hidden style={{ opacity: 0.7 }}>×</span></button>)}
                                    </div>
                                    <form onSubmit={(e) => { e.preventDefault(); const p = nouveauPays.trim(); if (p && !f.pays.includes(p)) maj({ pays: [...f.pays, p] }); setNouveauPays("") }} style={{ display: "flex", gap: 6 }}>
                                        <input list="acs-fiches-pays" value={nouveauPays} onChange={(e) => setNouveauPays(e.target.value)} placeholder="Ajouter un pays" style={champ} />
                                        <datalist id="acs-fiches-pays">{tousPays.map((x) => <option key={x} value={x} />)}</datalist>
                                        <button type="submit" style={{ ...small(), height: 40, flex: "none" }}>Ajouter</button>
                                    </form>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* 3 · culture */}
                    <section style={bloc}>
                        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                            <span style={titreBloc}>3 · Fiche Culture</span>
                            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: mute }}>Reprendre la fiche d’un autre genre
                                <select value={f.fiche_comme || ""} onChange={(e) => maj({ fiche_comme: e.target.value || null })} style={{ ...champ, width: "auto", height: 34 }}>
                                    <option value="">— non —</option>
                                    {lignes.filter((l) => l.nom !== f.nom && (l.culture || l.bota)).map((l) => <option key={l.nom} value={l.nom}>{l.nom}</option>)}
                                </select></label>
                        </div>
                        {f.fiche_comme ? <p style={{ ...muted, fontSize: 13 }}>Ce genre affiche les fiches Culture et Botanique de <em>{f.fiche_comme}</em>. Choisissez « non » pour lui écrire les siennes.</p> : <>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "10px 14px" }}>
                                {CHAMPS_CULTURE.map(([i, t]) => <Champ key={i} t={t} v={culture[i] as string} set={(v) => setCulture(i, v)} />)}
                            </div>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "10px 14px" }}>
                                <label style={{ display: "flex", flexDirection: "column", gap: 4 }}><span style={etiq}>Substrat</span>
                                    <select value={Number(culture[5]) || 0} onChange={(e) => setCulture(5, Number(e.target.value))} style={champ}>{MELANGES_SUBSTRAT.map((m, i) => <option key={i} value={i}>{m || "— non précisé —"}</option>)}</select></label>
                                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}><span style={etiq}>Difficulté</span>
                                    <div role="group" aria-label="Difficulté" style={{ display: "flex", border: `1px solid ${ligne}` }}>
                                        {["Facile", "Moyen", "Délicat"].map((t, i) => { const on = Number(culture[8]) === i + 1; return <button key={t} aria-pressed={on} onClick={() => setCulture(8, on ? 0 : i + 1)} style={{ flex: 1, height: 40, border: "none", font: "inherit", fontSize: 13, cursor: "pointer", fontWeight: on ? 600 : 400, background: on ? `var(--cb-C-accent, ${C.accent})` : "transparent", color: on ? `var(--ct-C-accentDark, ${C.accentDark})` : txt }}>{t}</button> })}
                                    </div></div>
                            </div>
                        </>}
                    </section>

                    {/* 4 · botanique */}
                    {!f.fiche_comme && <section style={bloc}>
                        <span style={titreBloc}>4 · Fiche Botanique</span>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "10px 14px" }}>
                            {CHAMPS_BOTA.map((t, i) => <Champ key={t} t={t} v={bota[i] as string} set={(v) => setBota(i, v)} place={t === "CITES" ? "Vide = non inscrit" : undefined} />)}
                        </div>
                    </section>}

                    {/* 5 · espèces */}
                    <section style={bloc}>
                        <span style={titreBloc}>5 · Liste des espèces</span>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "flex-start" }}>
                            <label style={{ flex: "1 1 300px", display: "flex", flexDirection: "column", gap: 4 }}>
                                <span style={etiq}>Une espèce par ligne, triées à l’enregistrement ({listeEsp.filter((e) => e.trim()).length} en tout)</span>
                                {coller !== null
                                    ? <textarea autoFocus value={coller} onChange={(e) => setColler(e.target.value)} placeholder="Collez ici la nouvelle liste, une espèce par ligne" style={{ ...champ, height: 200, padding: "8px 10px", resize: "vertical", fontFamily: serif, fontStyle: "italic", lineHeight: 1.6 }} />
                                    : <textarea value={listeEsp.join("\n")} onChange={(e) => maj({ especes: e.target.value.split("\n") })} style={{ ...champ, height: 200, padding: "8px 10px", resize: "vertical", fontFamily: serif, fontStyle: "italic", lineHeight: 1.6 }} />}
                                {coller !== null && <span style={{ display: "flex", gap: 8, marginTop: 6 }}>
                                    <button onClick={() => { maj({ especes: coller.split(/\r?\n|\|/).map((x) => x.trim()).filter(Boolean) }); setColler(null) }} style={{ ...btn(), height: 40, padding: "0 14px", fontSize: 13 }}>Remplacer la liste</button>
                                    <button onClick={() => setColler(null)} style={{ ...small(), height: 40 }}>Annuler</button></span>}
                            </label>
                            <div style={{ flex: "1 1 220px", display: "flex", flexDirection: "column", gap: 12 }}>
                                <form onSubmit={(e) => { e.preventDefault(); const v = nouvelleEsp.trim(); if (v) maj({ especes: [...listeEsp.filter((x) => x.trim()), v] }); setNouvelleEsp("") }} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                                    <span style={etiq}>Ajouter une espèce</span>
                                    <span style={{ display: "flex", gap: 6 }}><input value={nouvelleEsp} onChange={(e) => setNouvelleEsp(e.target.value)} placeholder="Ex. dinteri subsp. frederici" style={{ ...champ, fontStyle: "italic" }} /><button type="submit" style={{ ...small(), height: 40, flex: "none" }}>Ajouter</button></span>
                                </form>
                                {coller === null && <button onClick={() => setColler("")} style={{ ...small(), height: 40, borderStyle: "dashed", textAlign: "left" }}>Remplacer toute la liste (coller une nouvelle liste)…</button>}
                                {f.especes_ref != null
                                    ? <><Champ t="Référence (Taxonomie des Cactaceae)" v={f.especes_ref || ""} set={(v) => maj({ especes_ref: v })} />
                                        <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13 }}><input type="checkbox" checked={f.observe} onChange={(e) => maj({ observe: e.target.checked })} style={{ width: 18, height: 18, accentColor: `var(--cb-C-accent, ${C.accent})` }} />Genre observé par l’auteur dans la nature</label></>
                                    : <Champ t="Source de la liste" v={f.especes_source || ""} set={(v) => maj({ especes_source: v })} place="Ex. Wikipédia" />}
                            </div>
                        </div>
                    </section>
                    <p style={{ ...muted, fontSize: 12 }}>« Enregistrer » met la carte du site à jour pour tous les visiteurs.{f.modifie_le && selNom ? <> Dernière modification : {dateFr(f.modifie_le)}{f.modifie_par ? ` par ${f.modifie_par}` : ""}</> : null}{versions > 0 && <> · <button onClick={revenir} style={{ padding: 0, background: "none", border: "none", color: accent, font: "inherit", textDecoration: "underline", cursor: "pointer" }}>Revenir à la version précédente</button></>}</p>
                </div>}
            </div>
        </div>
    )
}
