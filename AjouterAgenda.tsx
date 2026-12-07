// AjouterAgenda.tsx — page /ajouter-agenda, ouverte depuis le bouton « Ajouter à l’agenda » des e-mails.
// Tout est dans l’adresse (?t=titre&d=début&f=fin&h=heure&l=lieu&u=lien) : rien n’est lu dans la base Supabase.
// Propose Google Agenda, un fichier .ics (iPhone, Mac, Outlook…) et Outlook en ligne.
import * as React from "react"

const C = { fond: "#16120f", carte: "#1e1915", filet: "#3a322c", txt: "#f6f0e6", doux: "#cfc6b8", mute: "#8a8078", vert: "#9bbd8a", vertFonce: "#2a3a22", bord: "#4f7a3c" }
const SERIF = "Georgia, 'Times New Roman', serif"
const SANS = "Poppins, Arial, sans-serif"
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"]
const MOIS_COURT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."]
const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"]

type Evt = { titre: string; debut: string; fin: string; heure: string; lieu: string; lien: string }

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
    return { titre: court(q.get("t"), 120) || "Événement de l’A.C.S.", debut, fin: fin && fin > debut ? fin : "", heure: court(q.get("h"), 40), lieu: court(q.get("l"), 160), lien }
}

const jour = (iso: string) => { const [a, m, j] = iso.split("-").map(Number); return new Date(a, m - 1, j) }
const deux = (n: number) => String(n).padStart(2, "0")
const compact = (d: Date) => `${d.getFullYear()}${deux(d.getMonth() + 1)}${deux(d.getDate())}`
const lendemain = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)

// « 10 h – 16 h », « 14 h 30 », « 9h-18h » → heures de début et de fin ; sinon journée entière
function horaires(e: Evt): { tousLesJours: boolean; debut: Date; fin: Date } {
    const d = jour(e.debut)
    const f = e.fin ? jour(e.fin) : d
    const h = [...e.heure.matchAll(/(\d{1,2})\s*h\s*(\d{2})?/gi)].map((m) => [Number(m[1]), Number(m[2] || 0)]).filter(([hh, mm]) => hh < 24 && mm < 60)
    if (e.fin || !h.length) return { tousLesJours: true, debut: d, fin: lendemain(f) }
    const deb = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h[0][0], h[0][1])
    let fi = h[1] ? new Date(d.getFullYear(), d.getMonth(), d.getDate(), h[1][0], h[1][1]) : new Date(deb.getTime() + 2 * 3600e3)
    if (fi <= deb) fi = new Date(deb.getTime() + 2 * 3600e3)
    return { tousLesJours: false, debut: deb, fin: fi }
}
const heureCompacte = (d: Date) => `${compact(d)}T${deux(d.getHours())}${deux(d.getMinutes())}00`
const heureIso = (d: Date) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}T${deux(d.getHours())}:${deux(d.getMinutes())}:00`

function lienGoogle(e: Evt) {
    const h = horaires(e)
    const dates = h.tousLesJours ? `${compact(h.debut)}/${compact(h.fin)}` : `${heureCompacte(h.debut)}/${heureCompacte(h.fin)}`
    const p = new URLSearchParams({ action: "TEMPLATE", text: e.titre, dates, ctz: "Europe/Paris", location: e.lieu, details: [e.heure, e.lien].filter(Boolean).join("\n") })
    return "https://calendar.google.com/calendar/render?" + p.toString()
}
function lienOutlook(e: Evt) {
    const h = horaires(e)
    const p = new URLSearchParams({ path: "/calendar/action/compose", rru: "addevent", subject: e.titre, location: e.lieu, body: [e.heure, e.lien].filter(Boolean).join("\n"), allday: String(h.tousLesJours), startdt: h.tousLesJours ? heureIso(h.debut).slice(0, 10) : heureIso(h.debut), enddt: h.tousLesJours ? heureIso(h.fin).slice(0, 10) : heureIso(h.fin) })
    return "https://outlook.live.com/calendar/0/deeplink/compose?" + p.toString()
}
// fichier .ics, fabriqué dans le navigateur (heure locale de l’appareil, donc l’heure française pour les adhérents)
function telechargerIcs(e: Evt) {
    const h = horaires(e)
    const ech = (t: string) => t.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n")
    const maintenant = new Date()
    const lignes = [
        "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ACS Armorique Cactus Succulentes//Agenda//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
        "BEGIN:VEVENT",
        `UID:${e.debut}-${e.titre.replace(/[^a-z0-9]+/gi, "-").slice(0, 40)}@acs`,
        `DTSTAMP:${maintenant.getUTCFullYear()}${deux(maintenant.getUTCMonth() + 1)}${deux(maintenant.getUTCDate())}T${deux(maintenant.getUTCHours())}${deux(maintenant.getUTCMinutes())}00Z`,
        h.tousLesJours ? `DTSTART;VALUE=DATE:${compact(h.debut)}` : `DTSTART:${heureCompacte(h.debut)}`,
        h.tousLesJours ? `DTEND;VALUE=DATE:${compact(h.fin)}` : `DTEND:${heureCompacte(h.fin)}`,
        `SUMMARY:${ech(e.titre)}`,
        e.lieu ? `LOCATION:${ech(e.lieu)}` : "",
        `DESCRIPTION:${ech([e.heure, e.lien].filter(Boolean).join("\n"))}`,
        e.lien ? `URL:${e.lien}` : "",
        "END:VEVENT", "END:VCALENDAR",
    ].filter(Boolean)
    const blob = new Blob([lignes.join("\r\n") + "\r\n"], { type: "text/calendar;charset=utf-8" })
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    a.download = (e.titre.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 50) || "evenement") + ".ics"
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}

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
                <a href={lienGoogle(e)} target="_blank" rel="noopener" style={bouton(true)} onClick={() => setFait("google")}>Google Agenda</a>
                <button type="button" style={bouton(false)} onClick={() => { telechargerIcs(e); setFait("ics") }}>iPhone, Mac ou Outlook (fichier agenda)</button>
                <a href={lienOutlook(e)} target="_blank" rel="noopener" style={bouton(false)} onClick={() => setFait("outlook")}>Outlook en ligne (outlook.com)</a>
            </div>
            <p aria-live="polite" style={{ margin: "14px 0 0", minHeight: 22, fontSize: 13.5, lineHeight: 1.55, color: fait ? `var(--ct-C-vert, ${C.vert})` : `var(--ct-C-mute, ${C.mute})` }}>
                {fait === "ics" ? "Fichier téléchargé : ouvrez-le pour l’ajouter à votre agenda." : fait ? "Votre agenda s’ouvre dans un nouvel onglet : il ne reste qu’à enregistrer." : "Le fichier agenda fonctionne aussi avec la plupart des téléphones Android."}
            </p>
            {e.lien && <p style={{ margin: "18px 0 0", fontSize: 14 }}><a href={e.lien} style={{ color: `var(--ct-C-vert, ${C.vert})` }}>Voir le détail de l’événement</a></p>}
        </div>
    )
}
