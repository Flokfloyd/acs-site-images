// AgendaOutils.tsx — liens « Ajouter à mon agenda » et « Itinéraire », partagés par toutes les pages du site
// (agenda des adhérents, boutons du salon sur l'accueil, page /ajouter-agenda ouverte depuis les e-mails).
// Une seule logique et les mêmes libellés partout.

export type EvtAgenda = {
    id?: string
    titre: string
    date_debut: string | null // AAAA-MM-JJ
    date_fin?: string | null
    heure?: string | null // texte libre : « 14 h », « 9 h 30 – 18 h »
    lieu?: string | null
    adresse?: string | null // adresse complète pour l'itinéraire (facultative)
    description?: string | null
    lien?: string | null // page du site à rappeler dans l'agenda
}

// l'événement est-il le salon des plantes ? case cochée dans l'admin, sinon (anciennes fiches) le mot « salon » dans le titre
export const estSalon = (e: any) => (e && typeof e.est_salon === "boolean" ? e.est_salon : /salon/i.test(e?.titre || ""))

const p2 = (n: number) => String(n).padStart(2, "0")
const jourCompact = (y: number, m: number, d: number) => `${y}${p2(m)}${p2(d)}`
const lendemain = (y: number, m: number, d: number) => { const t = new Date(Date.UTC(y, m - 1, d + 1)); return [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()] }
const utcCompact = (t: Date) => t.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z"
const lireJour = (v: any) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || "")); return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null }

// heure de Paris → instant UTC (gère l'heure d'été)
function parisUTC(y: number, m: number, d: number, hh: number, mi: number) {
    const g = Date.UTC(y, m - 1, d, hh, mi)
    try {
        const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(g)).map((x) => [x.type, x.value]))
        const vu = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute))
        return new Date(g - (vu - g))
    } catch (e) { return new Date(g - 3600e3) }
}

// Sur plusieurs jours, ou sans heure : journée(s) entière(s). Sinon de l'heure de début à l'heure de fin (2 h par défaut).
function creneau(e: EvtAgenda) {
    const d = lireJour(e.date_debut); if (!d) return null
    const f = lireJour(e.date_fin)
    const fin = f && f.join("-") > d.join("-") ? f : null
    const h = [...String(e.heure || "").matchAll(/(\d{1,2})\s*[hH:]\s*(\d{2})?/g)].map((x) => [Number(x[1]), Number(x[2] || 0)]).filter(([a, b]) => a < 24 && b < 60)
    if (fin || !h.length) { const l = lendemain(...((fin || d) as [number, number, number])); return { journee: true as const, d, l } }
    const a = parisUTC(d[0], d[1], d[2], h[0][0], h[0][1])
    let b = h[1] ? parisUTC(d[0], d[1], d[2], h[1][0], h[1][1]) : new Date(a.getTime() + 2 * 3600e3)
    if (b <= a) b = new Date(a.getTime() + 2 * 3600e3)
    return { journee: false as const, a, b }
}

export type LienChoix = { t: string; href: string; dl?: string }

// « Ajouter à mon agenda » : Google Agenda, Outlook, fichier .ics (iPhone, Mac, Thunderbird…)
export function choixAgenda(e: EvtAgenda): LienChoix[] | null {
    const c = creneau(e); if (!c) return null
    const titre = `${e.titre} · ACS`
    const lieu = (e.adresse || e.lieu || "").trim()
    const details = [e.heure ? `Horaire : ${e.heure}` : "", e.description || "", e.lien ? `Armorique Cactus Succulentes : ${e.lien}` : "Armorique Cactus Succulentes"].filter(Boolean).join("\n\n")
    const q = (o: Record<string, string>) => Object.entries(o).filter(([, v]) => v !== "").map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&")
    let gDates: string, oDebut: string, oFin: string, ics: string[]
    if (c.journee) {
        gDates = `${jourCompact(c.d[0], c.d[1], c.d[2])}/${jourCompact(c.l[0], c.l[1], c.l[2])}`
        oDebut = `${c.d[0]}-${p2(c.d[1])}-${p2(c.d[2])}`; oFin = `${c.l[0]}-${p2(c.l[1])}-${p2(c.l[2])}`
        ics = [`DTSTART;VALUE=DATE:${jourCompact(c.d[0], c.d[1], c.d[2])}`, `DTEND;VALUE=DATE:${jourCompact(c.l[0], c.l[1], c.l[2])}`]
    } else {
        gDates = `${utcCompact(c.a)}/${utcCompact(c.b)}`; oDebut = c.a.toISOString(); oFin = c.b.toISOString()
        ics = [`DTSTART:${utcCompact(c.a)}`, `DTEND:${utcCompact(c.b)}`]
    }
    const echap = (t: string) => t.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1")
    const uid = (e.id || `${e.date_debut}-${e.titre}`).replace(/[^a-z0-9-]+/gi, "-").slice(0, 60)
    const contenuIcs = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ACS Armorique Cactus Succulentes//Agenda//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT", `UID:${uid}@acs-armorique`, `DTSTAMP:${utcCompact(new Date())}`, ...ics, `SUMMARY:${echap(titre)}`, lieu ? `LOCATION:${echap(lieu)}` : "", `DESCRIPTION:${echap(details)}`, e.lien ? `URL:${e.lien}` : "", "END:VEVENT", "END:VCALENDAR"].filter(Boolean).join("\r\n") + "\r\n"
    const fichier = `acs-${String(e.titre || "evenement").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "evenement"}.ics`
    return [
        { t: "Google Agenda", href: "https://calendar.google.com/calendar/render?" + q({ action: "TEMPLATE", text: titre, dates: gDates, ctz: "Europe/Paris", details, location: lieu }) },
        { t: "Outlook", href: "https://outlook.live.com/calendar/0/deeplink/compose?" + q({ path: "/calendar/action/compose", rru: "addevent", subject: titre, startdt: oDebut, enddt: oFin, allday: c.journee ? "true" : "false", body: details, location: lieu }) },
        { t: "iPhone, Mac… (fichier .ics)", href: "data:text/calendar;charset=utf-8," + encodeURIComponent(contenuIcs), dl: fichier },
    ]
}

// « Itinéraire » : vers l'adresse complète si elle est saisie, sinon vers le lieu
export function choixItineraire(e: { adresse?: string | null; lieu?: string | null }): LienChoix[] | null {
    const v = (e.adresse || e.lieu || "").trim(); if (!v) return null
    const dest = encodeURIComponent(v)
    return [
        { t: "Google Maps", href: `https://www.google.com/maps/dir/?api=1&destination=${dest}` },
        { t: "Waze", href: `https://waze.com/ul?q=${dest}&navigate=yes` },
        { t: "Plans (iPhone, Mac)", href: `https://maps.apple.com/?daddr=${dest}` },
    ]
}
