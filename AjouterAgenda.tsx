// AjouterAgenda.tsx — page /ajouter-agenda, ouverte depuis le bouton « Ajouter à l’agenda » des e-mails.
// Tout est dans l’adresse (?t=titre&d=début&f=fin&h=heure&l=lieu&u=lien) : rien n’est lu dans la base Supabase.
// Propose Google Agenda, un fichier .ics (iPhone, Mac, Outlook…) et Outlook en ligne.
import * as React from "react"
import { choixAgenda, choixItineraire } from "./AgendaOutils.tsx"

const C = { fond: "#16120f", carte: "#1e1915", filet: "#3a322c", txt: "#f6f0e6", doux: "#cfc6b8", mute: "#8a8078", vert: "#9bbd8a", vertFonce: "#2a3a22", bord: "#4f7a3c" }
const SERIF = "Georgia, 'Times New Roman', serif"
const SANS = "Poppins, Arial, sans-serif"
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"]
const MOIS_COURT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."]
const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"]

type Evt = { titre: string; debut: string; fin: string; heure: string; lieu: string; adresse: string; lien: string }

function lireAdresse(): Evt | null {
    if (typeof window === "undefined") return null
    const q = new URLSearchParams(window.location.search)
    const iso = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : "")
    const debut = iso(q.get("d"))
    if (!debut) return null
    const court = (v: string | null, n: number) => (v || "").slice(0, n)
    // le lien de retour ne peut mener que vers ce site
    const u = q.get("u") || ""
    let lien = ""
    try { const x = new URL(u); if (x.origin === window.location.origin || /armorique-cactus-succulentes/.test(x.hostname)) lien = x.href } catch (e) {}
    const fin = iso(q.get("f"))
    return { titre: court(q.get("t"), 120) || "Événement de l’A.C.S.", debut, fin: fin && fin > debut ? fin : "", heure: court(q.get("h"), 40), lieu: court(q.get("l"), 160), adresse: court(q.get("a"), 200), lien }
}

const jour = (iso: string) => { const [a, m, j] = iso.split("-").map(Number); return new Date(a, m - 1, j) }

function Pave({ e }: { e: Evt }) {
    const d = jour(e.debut), f = e.fin ? jour(e.fin) : null
    const petit: React.CSSProperties = { fontFamily: SANS, fontSize: 11, letterSpacing: "0.1em", textTransform: "uppercase", color: `var(--ct-C-vert, ${C.vert})`, whiteSpace: "nowrap" }
    const haut = f ? (f.getMonth() !== d.getMonth() ? `${d.getDate()} ${MOIS_COURT[d.getMonth()].replace(".", "")} au` : `${d.getDate()} au`) : JOURS[d.getDay()].slice(0, 3) + "."
    const x = f ?? d
    return (
        <div style={{ width: 74, flex: "none", boxSizing: "border-box", textAlign: "center", background: `var(--cb-C-vertFonce, ${C.vertFonce})`, border: `1px solid var(--cl-C-bord, ${C.bord})`, padding: "8px 2px 9px", lineHeight: 1.2 }}>
            <div style={petit}>{haut}</div>
            <div style={{ fontFamily: SERIF, fontSize: 32, lineHeight: "36px", color: `var(--ct-C-txt, ${C.txt})` }}>{x.getDate()}</div>
            <div style={petit}>{MOIS_COURT[x.getMonth()]}</div>
        </div>
    )
}

/**
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight auto
 */
export default function AjouterAgenda() {
    const [e, setE] = React.useState<Evt | null>(null)
    const [lu, setLu] = React.useState(false)
    const [fait, setFait] = React.useState("")
    React.useEffect(() => { setE(lireAdresse()); setLu(true) }, [])

    const conteneur: React.CSSProperties = { width: "100%", maxWidth: 620, margin: "0 auto", boxSizing: "border-box", color: `var(--ct-C-txt, ${C.txt})`, fontFamily: SANS }
    const bouton = (plein: boolean): React.CSSProperties => ({ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, boxSizing: "border-box", width: "100%", minHeight: 48, padding: "12px 18px", border: `1px solid var(--cl-C-vert, ${C.vert})`, background: plein ? `var(--cb-C-vert, ${C.vert})` : "transparent", color: plein ? `var(--ct-C-fond, ${C.fond})` : `var(--ct-C-vert, ${C.vert})`, font: `600 15px ${SANS}`, textDecoration: "none", cursor: "pointer", borderRadius: 0 })
    if (!lu) return <div style={{ ...conteneur, minHeight: 320 }} />
    if (!e) return (
        <div style={conteneur}>
            <h1 style={{ fontFamily: SERIF, fontWeight: 400, fontSize: 32, margin: "0 0 12px" }}>Ajouter à votre agenda</h1>
            <p style={{ color: `var(--ct-C-doux, ${C.doux})`, lineHeight: 1.6 }}>Ce lien est incomplet. Retrouvez tous les rendez-vous de l’association dans l’agenda de l’espace membre.</p>
            <a href="/agenda" style={{ ...bouton(true), width: "auto", display: "inline-flex", marginTop: 8 }}>Ouvrir l’agenda</a>
        </div>
    )
    const d = jour(e.debut), f = e.fin ? jour(e.fin) : null
    const quand = f ? `Du ${JOURS[d.getDay()]} ${d.getDate()} ${d.getMonth() !== f.getMonth() ? MOIS[d.getMonth()] + " " : ""}au ${JOURS[f.getDay()]} ${f.getDate()} ${MOIS[f.getMonth()]} ${f.getFullYear()}` : `${JOURS[d.getDay()][0].toUpperCase() + JOURS[d.getDay()].slice(1)} ${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}`
    return (
        <div style={conteneur}>
            <p style={{ margin: "0 0 8px", fontSize: 12, letterSpacing: "0.16em", textTransform: "uppercase", color: `var(--ct-C-vert, ${C.vert})` }}>Agenda</p>
            <h1 style={{ fontFamily: SERIF, fontWeight: 400, fontSize: 32, lineHeight: 1.2, margin: "0 0 24px" }}>Ajouter à votre agenda</h1>
            <div style={{ display: "flex", alignItems: "center", background: `var(--cb-C-carte, ${C.carte})`, border: `1px solid var(--cl-C-filet, ${C.filet})` }}>
                <div style={{ padding: "18px 16px", alignSelf: "stretch", display: "flex", alignItems: "center", borderRight: `1px solid var(--cl-C-filet, ${C.filet})` }}><Pave e={e} /></div>
                <div style={{ padding: "16px 20px", minWidth: 0 }}>
                    <div style={{ fontFamily: SERIF, fontSize: 20, lineHeight: 1.3, marginBottom: 6 }}>{e.titre}</div>
                    <div style={{ fontSize: 14, lineHeight: 1.6, color: `var(--ct-C-doux, ${C.doux})` }}>{[quand, e.heure, e.lieu].filter(Boolean).join(" · ")}</div>
                </div>
            </div>
            <p style={{ margin: "26px 0 12px", fontSize: 14, color: `var(--ct-C-doux, ${C.doux})` }}>Choisissez votre agenda :</p>
            <div style={{ display: "grid", gap: 10 }}>
                {(choixAgenda({ titre: e.titre, date_debut: e.debut, date_fin: e.fin || null, heure: e.heure, lieu: e.lieu, adresse: e.adresse, lien: e.lien }) || []).map((c, i) => (
                    <a key={c.t} href={c.href} {...(c.dl ? { download: c.dl } : { target: "_blank", rel: "noopener" })} style={bouton(i === 0)} onClick={() => setFait(c.dl ? "ics" : "web")}>{c.t}</a>))}
            </div>
            <p aria-live="polite" style={{ margin: "14px 0 0", minHeight: 22, fontSize: 13.5, lineHeight: 1.55, color: fait ? `var(--ct-C-vert, ${C.vert})` : `var(--ct-C-mute, ${C.mute})` }}>
                {fait === "ics" ? "Fichier téléchargé : ouvrez-le pour l’ajouter à votre agenda." : fait ? "Votre agenda s’ouvre dans un nouvel onglet : il ne reste qu’à enregistrer." : "Le fichier agenda fonctionne aussi avec la plupart des téléphones Android."}
            </p>
            {(() => { const it = choixItineraire(e); return it && <>
                <p style={{ margin: "26px 0 12px", fontSize: 14, color: `var(--ct-C-doux, ${C.doux})` }}>Itinéraire jusqu’au lieu :</p>
                <div style={{ display: "grid", gap: 10 }}>{it.map((c) => <a key={c.t} href={c.href} target="_blank" rel="noopener" style={bouton(false)}>{c.t}</a>)}</div>
            </> })()}
            {e.lien && <p style={{ margin: "18px 0 0", fontSize: 14 }}><a href={e.lien} style={{ color: `var(--ct-C-vert, ${C.vert})` }}>Voir le détail de l’événement</a></p>}
        </div>
    )
}
