// EditionTextes.tsx — textes des pages : remplacement sur le site, et édition directement sur la page.
// · Chaque texte fixe a une « surcharge » (fichier TextesPages.tsx, généré dans Framer) qui appelle remplacer(cle).
// · Hors édition : le texte enregistré dans l'administration (table textes_site) remplace celui posé dans Framer.
// · Mode édition (administrateurs, lien « Modifier sur la page » de l'administration, ou ?edition=textes) :
//   chaque texte modifiable est entouré de pointillés ; un clic ouvre un petit panneau pour le changer,
//   et le texte change sur la page pendant la frappe. Les visiteurs ne voient jamais ce mode.
import * as React from "react"
import type { ComponentType } from "react"
import { createPortal } from "react-dom"
import { sb, SUPABASE_URL, SUPABASE_ANON_KEY, estAdmin } from "./AcsBase.tsx"

const VERT = "#9bbd8a", SOMBRE = "#15100d", PANNEAU = "#241c17", ENCRE = "#f6f0e6", MUTE = "rgba(246,240,230,0.66)", LIGNE = "rgba(246,240,230,0.16)"
const CACHE = "acs-textes-site"
const CLE_EDITION = "acs-edition-textes"

// ——— magasin partagé : textes enregistrés, brouillon en cours, mode édition, texte choisi ———
type Photo = { url: string; alt?: string }
type Etat = { textes: Record<string, string>; brouillon: Record<string, string>; photos: Record<string, Photo>; apercus: Record<string, string>; edition: boolean; choisi: string | null; tarif: number | null }
let etat: Etat = { textes: {}, brouillon: {}, photos: {}, apercus: {}, edition: false, choisi: null, tarif: null }
const CACHE_PHOTOS = "acs-images-site"
try { etat.textes = JSON.parse(localStorage.getItem(CACHE) || "null") || {} } catch (e) {}
try { etat.photos = JSON.parse(localStorage.getItem(CACHE_PHOTOS) || "null") || {} } catch (e) {}
const fichiersChoisis = new Map<string, File>()
const abonnes = new Set<() => void>()
const changer = (m: Partial<Etat>) => { etat = { ...etat, ...m }; abonnes.forEach((f) => f()) }
function useEtat() {
    const [, maj] = React.useReducer((x: number) => x + 1, 0)
    React.useEffect(() => { abonnes.add(maj); return () => { abonnes.delete(maj) } }, [])
    return etat
}

// textes d'origine (fournis par TextesPages.tsx)
const ORIGINES: Record<string, { page: string; section: string; defaut: string }> = {}
export function enregistrerTextes(liste: [string, string, string, string][]) {
    for (const [page, cle, section, defaut] of liste) ORIGINES[cle] = { page, section, defaut }
}

// emplacements de photos (fournis par PhotosPages.tsx)
const PHOTOS: Record<string, { nom: string; ou: string; defaut: string }> = {}
export function enregistrerPhotos(liste: { cle: string; nom: string; ou: string; defaut: string }[]) {
    for (const p of liste) PHOTOS[p.cle] = { nom: p.nom, ou: p.ou, defaut: p.defaut }
}
let chargePhotos: Promise<void> | null = null
export function chargerPhotos() {
    if (!chargePhotos) chargePhotos = fetch(`${SUPABASE_URL}/rest/v1/images_site?select=cle,url,alt`, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } })
        .then((r) => (r.ok ? r.json() : null))
        .then((rows: any[] | null) => {
            if (!rows) return
            const m: Record<string, Photo> = {}
            for (const r of rows) if (r.url) m[r.cle] = { url: r.url, alt: r.alt || undefined }
            try { localStorage.setItem(CACHE_PHOTOS, JSON.stringify(m)) } catch (e) {}
            changer({ photos: m })
        })
        .catch(() => {})
    return chargePhotos
}

let charge: Promise<void> | null = null
export function chargerTextes(forcer = false) {
    if (!charge || forcer) charge = fetch(`${SUPABASE_URL}/rest/v1/textes_site?select=cle,texte`, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } })
        .then((r) => (r.ok ? r.json() : null))
        .then((rows: any[] | null) => {
            if (!rows) return
            const m: Record<string, string> = {}
            for (const r of rows) if (r.texte != null) m[r.cle] = r.texte
            try { localStorage.setItem(CACHE, JSON.stringify(m)) } catch (e) {}
            changer({ textes: m })
        })
        .catch(() => {})
    return charge
}

// mode édition : demandé par l'adresse (?edition=textes) ou gardé pour la visite, et réservé aux administrateurs
let verifie = false
function verifierEdition() {
    if (verifie || typeof window === "undefined") return
    verifie = true
    let demande = false
    try {
        const p = new URLSearchParams(location.search)
        if (p.get("edition") === "textes") { sessionStorage.setItem(CLE_EDITION, "1"); demande = true }
        else demande = sessionStorage.getItem(CLE_EDITION) === "1"
    } catch (e) {}
    if (!demande) return
    const c = sb(); if (!c) return
    c.auth.getSession().then(({ data: d }: any) => estAdmin(String(d?.session?.user?.email || ""))).then((ok: boolean) => { if (ok) changer({ edition: true }) }, () => {})
}
export function quitterEdition() {
    try { sessionStorage.removeItem(CLE_EDITION) } catch (e) {}
    changer({ edition: false, choisi: null, brouillon: {}, apercus: {} })
    // retire les marques posées sur les textes et les photos, sans attendre un rechargement
    try { document.querySelectorAll(".acs-editable, .acs-editable-photo, .acs-editable-choisi").forEach((el) => { el.classList.remove("acs-editable", "acs-editable-photo", "acs-editable-choisi"); el.removeAttribute("title") }) } catch (e) {}
    try { const u = new URL(location.href); u.searchParams.delete("edition"); history.replaceState(history.state, "", u.toString()) } catch (e) {}
}

// Framer ne transmet aux textes ni classe, ni style, ni référence : un repère caché, posé juste après le texte,
// permet de retrouver l’élément affiché pour l’entourer (mode édition seulement ; display:none, sans effet sur la mise en page)
const reperer = (choisi: boolean, titre: string) => (s: HTMLElement | null) => {
    const el = s?.previousElementSibling as HTMLElement | null
    if (!el || !el.classList) return
    el.classList.add("acs-editable"); el.classList.toggle("acs-editable-choisi", choisi); el.setAttribute("title", titre)
}

// ——— surcharge appliquée à chaque texte ———
export function remplacer(cle: string) {
    return (Component: ComponentType<any>): ComponentType<any> => (props: any) => {
        const e = useEtat()
        React.useEffect(() => { chargerTextes(); verifierEdition() }, [])
        const t = e.brouillon[cle] ?? e.textes[cle] ?? null
        if (!e.edition) return t == null ? <Component {...props} /> : <Component {...props} text={t} />
        const choisi = e.choisi === cle
        const ouvrir = (ev: any) => { ev.preventDefault(); ev.stopPropagation(); changer({ choisi: cle }) }
        return <>
            <Component {...props} {...(t == null ? {} : { text: t })} onClickCapture={ouvrir} onClick={ouvrir} />
            <span hidden style={{ display: "none" }} ref={reperer(choisi, "Cliquer pour modifier ce texte")} />
        </>
    }
}

// ——— tarif de la cotisation : suit la campagne d’adhésion en cours (administration → Adhésion) ———
const CACHE_TARIF = "acs-tarif-adhesion"
try { const v = Number(localStorage.getItem(CACHE_TARIF)); if (v > 0) etat.tarif = v } catch (e) {}
let chargeTarif: Promise<void> | null = null
function chargerTarif() {
    if (!chargeTarif) chargeTarif = fetch(`${SUPABASE_URL}/rest/v1/campagnes_adhesion?select=annee,ouverture,tarif&order=ouverture.desc`, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } })
        .then((r) => (r.ok ? r.json() : null))
        .then((rows: any[] | null) => {
            if (!rows || !rows.length) return
            const auj = new Date().toISOString().slice(0, 10)
            const c = rows.find((x) => x.ouverture && x.ouverture <= auj && Number(x.tarif) > 0) || rows.find((x) => Number(x.tarif) > 0)
            const v = c ? Number(c.tarif) : null
            if (!v) return
            try { localStorage.setItem(CACHE_TARIF, String(v)) } catch (e) {}
            if (v !== etat.tarif) changer({ tarif: v })
        })
        .catch(() => {})
    return chargeTarif
}
const montant = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(2).replace(".", ","))
// tarif de la cotisation en cours, pour les boutons « Adhérer · 20 € » (20 € tant que la base n'a pas répondu)
export function useTarif(): string { const e = useEtat(); React.useEffect(() => { chargerTarif() }, []); return `${montant(e.tarif || 20)} €` }
// e-mail de contact de l'association, réglable dans l'administration (Site › Textes, photos et accès des pages)
export const EMAIL_DEFAUT = "asso-acs@laposte.net"
export const CLE_EMAIL = "contact.email"
export const emailValide = (v: string) => /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(v.trim())
export function emailContact(): string { chargerTextes(); const v = (etat.textes[CLE_EMAIL] || "").trim(); return emailValide(v) ? v : EMAIL_DEFAUT }
export function useEmailContact(): string { const e = useEtat(); React.useEffect(() => { chargerTextes() }, []); const v = (e.textes[CLE_EMAIL] || "").trim(); return emailValide(v) ? v : EMAIL_DEFAUT }
// remplace le premier montant « NN € » du texte par le tarif en cours
const avecTarif = (t: string, v: number | null) => (v ? t.replace(/\d+(?:[.,]\d+)?\s?€/, `${montant(v)} €`) : t)

// variante de remplacer() pour les textes qui citent la cotisation : le montant suit la campagne d’adhésion
export function remplacerTarif(cle: string) {
    return (Component: ComponentType<any>): ComponentType<any> => (props: any) => {
        const e = useEtat()
        React.useEffect(() => { chargerTextes(); chargerTarif(); verifierEdition() }, [])
        const brut = e.brouillon[cle] ?? e.textes[cle] ?? ORIGINES[cle]?.defaut ?? null
        const t = brut == null ? null : avecTarif(brut, e.tarif)
        const garde = t == null || (t === ORIGINES[cle]?.defaut && !e.brouillon[cle] && !e.textes[cle])
        if (!e.edition) return garde ? <Component {...props} /> : <Component {...props} text={t} />
        const choisi = e.choisi === cle
        const ouvrir = (ev: any) => { ev.preventDefault(); ev.stopPropagation(); changer({ choisi: cle }) }
        return <>
            <Component {...props} {...(garde ? {} : { text: t })} onClickCapture={ouvrir} onClick={ouvrir} />
            <span hidden style={{ display: "none" }} ref={reperer(choisi, "Cliquer pour modifier ce texte (le montant suit le tarif de la campagne d’adhésion)")} />
        </>
    }
}

// ——— surcharge appliquée à chaque photo de page ———
export function remplacerPhoto(cle: string) {
    return (Component: ComponentType<any>): ComponentType<any> => (props: any) => {
        const e = useEtat()
        React.useEffect(() => { chargerPhotos(); verifierEdition() }, [])
        const url = e.apercus[cle] ?? e.photos[cle]?.url
        const bg = props.background && typeof props.background === "object" ? props.background : { fit: "fill" }
        const fond = url ? { background: { ...bg, src: url, srcSet: undefined, alt: e.photos[cle]?.alt ?? bg.alt ?? "" } } : {}
        if (!e.edition) return <Component {...props} {...fond} />
        const choisi = e.choisi === "photo:" + cle
        const ouvrir = (ev: any) => { ev.preventDefault(); ev.stopPropagation(); changer({ choisi: "photo:" + cle }) }
        const marquer = (el: any) => { if (!el || !el.classList) return; el.classList.add("acs-editable-photo"); el.classList.toggle("acs-editable-choisi", choisi); el.setAttribute("title", "Cliquer pour changer cette photo") }
        return <Component {...props} {...fond} ref={marquer} onClick={ouvrir} />
    }
}

// photo réduite avant envoi (côté le plus long 2000 px, JPEG)
async function reduire(f: File, max = 2000, q = 0.85): Promise<Blob> {
    const u = URL.createObjectURL(f)
    try {
        const img = await new Promise<HTMLImageElement>((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = u })
        const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
        const c = document.createElement("canvas"); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k)
        c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height)
        return await new Promise<Blob>((ok) => c.toBlob((b) => ok(b || f), "image/jpeg", q))
    } finally { URL.revokeObjectURL(u) }
}
const cheminStockage = (url?: string) => url && url.includes("/semestriels/pages/") ? decodeURIComponent(url.split("/semestriels/")[1].split("?")[0]) : null

// ——— panneau d'édition (affiché par le bouton membre, présent sur toutes les pages) ———
let hote: symbol | null = null
export function PanneauEdition() {
    const moi = React.useRef(Symbol())
    const [actif, setActif] = React.useState(false)
    React.useEffect(() => { if (!hote) { hote = moi.current; setActif(true) } return () => { if (hote === moi.current) hote = null } }, [])
    const e = useEtat()
    const [etatMsg, setEtatMsg] = React.useState("")
    React.useEffect(() => { verifierEdition() }, [])
    React.useEffect(() => { setEtatMsg("") }, [e.choisi])
    if (!actif || !e.edition || typeof document === "undefined") return null
    const photoCle = e.choisi?.startsWith("photo:") ? e.choisi.slice(6) : null
    const cle = photoCle ? null : e.choisi
    const o = cle ? ORIGINES[cle] : null
    const ph = photoCle ? PHOTOS[photoCle] : null
    const valeur = cle ? (e.brouillon[cle] ?? e.textes[cle] ?? o?.defaut ?? "") : ""
    const modifie = !!cle && e.textes[cle] != null
    const enCours = !!cle && e.brouillon[cle] != null && e.brouillon[cle] !== (e.textes[cle] ?? o?.defaut)
    const enregistrer = async () => {
        if (!cle) return
        const c = sb(); if (!c) return
        const v = e.brouillon[cle] ?? valeur
        const origine = v.trim() === "" || v === o?.defaut
        const r = origine ? await c.from("textes_site").delete().eq("cle", cle) : await c.from("textes_site").upsert({ cle, texte: v, maj_le: new Date().toISOString() })
        if (r.error) return setEtatMsg("Non enregistré : " + r.error.message)
        const textes = { ...e.textes }; if (origine) delete textes[cle]; else textes[cle] = v
        const brouillon = { ...e.brouillon }; delete brouillon[cle]
        try { localStorage.setItem(CACHE, JSON.stringify(textes)) } catch (err) {}
        changer({ textes, brouillon })
        setEtatMsg(origine ? "Texte d’origine rétabli." : "Enregistré : les visiteurs le voient dès maintenant.")
    }
    const annuler = () => { if (!cle) return; const b = { ...e.brouillon }; delete b[cle]; changer({ brouillon: b, choisi: null }) }
    const origine = () => { if (!cle || !o) return; changer({ brouillon: { ...e.brouillon, [cle]: o.defaut } }) }
    const choisirPhoto = (f?: File | null) => {
        if (!photoCle || !f || !f.type.startsWith("image/")) return
        fichiersChoisis.set(photoCle, f)
        const ancien = e.apercus[photoCle]; if (ancien && ancien.startsWith("blob:")) URL.revokeObjectURL(ancien)
        changer({ apercus: { ...e.apercus, [photoCle]: URL.createObjectURL(f) } })
        setEtatMsg("")
    }
    const enregistrerPhoto = async () => {
        if (!photoCle) return
        const c = sb(); if (!c) return
        const f = fichiersChoisis.get(photoCle); if (!f) return
        setEtatMsg("Envoi de la photo…")
        try {
            const nom = `pages/${photoCle}-${Date.now()}.jpg`
            const up = await c.storage.from("semestriels").upload(nom, await reduire(f), { cacheControl: "31536000", contentType: "image/jpeg", upsert: false })
            if (up.error) throw up.error
            const url = c.storage.from("semestriels").getPublicUrl(nom).data.publicUrl
            const ancien = cheminStockage(e.photos[photoCle]?.url)
            const r = await c.from("images_site").upsert({ cle: photoCle, url, alt: e.photos[photoCle]?.alt ?? null, maj_le: new Date().toISOString() })
            if (r.error) throw r.error
            if (ancien) await c.storage.from("semestriels").remove([ancien])
            fichiersChoisis.delete(photoCle)
            const photos = { ...e.photos, [photoCle]: { url, alt: e.photos[photoCle]?.alt } }
            const apercus = { ...e.apercus }; delete apercus[photoCle]
            try { localStorage.setItem(CACHE_PHOTOS, JSON.stringify(photos)) } catch (err) {}
            changer({ photos, apercus })
            setEtatMsg("Enregistrée : les visiteurs la voient dès maintenant.")
        } catch (err: any) { setEtatMsg("Non enregistrée : " + String(err?.message || err)) }
    }
    const photoOrigine = async () => {
        if (!photoCle) return
        const c = sb(); if (!c) return
        if (!window.confirm("Revenir à la photo d’origine du site ?")) return
        const ancien = cheminStockage(e.photos[photoCle]?.url)
        const r = await c.from("images_site").delete().eq("cle", photoCle)
        if (r.error) return setEtatMsg("Non enregistré : " + r.error.message)
        if (ancien) await c.storage.from("semestriels").remove([ancien])
        fichiersChoisis.delete(photoCle)
        const photos = { ...e.photos }; delete photos[photoCle]
        const apercus = { ...e.apercus }; delete apercus[photoCle]
        try { localStorage.setItem(CACHE_PHOTOS, JSON.stringify(photos)) } catch (err) {}
        changer({ photos, apercus })
        setEtatMsg("Photo d’origine rétablie.")
    }
    const annulerPhoto = () => { if (!photoCle) return; fichiersChoisis.delete(photoCle); const a = { ...e.apercus }; delete a[photoCle]; changer({ apercus: a, choisi: null }) }
    const bouton = (plein: boolean): React.CSSProperties => ({ all: "unset", cursor: "pointer", padding: "9px 14px", font: "600 13px Poppins, sans-serif", border: `1px solid ${plein ? VERT : LIGNE}`, background: plein ? VERT : "transparent", color: plein ? SOMBRE : ENCRE, whiteSpace: "nowrap" })
    return createPortal(
        <>
        <style>{`.acs-editable { outline: 1px dashed ${VERT} !important; outline-offset: 3px; cursor: text !important; }
.acs-editable:hover { outline-style: solid !important; }
.acs-editable-photo { outline: 2px dashed ${VERT} !important; outline-offset: -6px; cursor: pointer !important; }
.acs-editable-photo:hover { outline-style: solid !important; }
.acs-editable-choisi { outline: 2px solid ${VERT} !important; background-color: rgba(155,189,138,0.12); }`}</style>
        <div onClick={(ev) => ev.stopPropagation()} style={{ position: "fixed", left: 16, right: 16, bottom: 16, zIndex: 2000, maxWidth: 720, margin: "0 auto", background: PANNEAU, color: ENCRE, border: `1px solid ${VERT}`, boxShadow: "0 12px 40px rgba(0,0,0,0.45)", padding: 16, font: "400 14px/1.5 Poppins, sans-serif" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: cle ? 10 : 0 }}>
                <div><b style={{ color: VERT }}>Modification de la page</b>{o ? <span style={{ color: MUTE }}> · {o.page}{o.section ? " · " + o.section : ""}</span> : ph ? <span style={{ color: MUTE }}> · {ph.nom}</span> : <span style={{ color: MUTE }}> · cliquez sur un texte ou une photo entourés de vert</span>}</div>
                <button style={bouton(false)} onClick={quitterEdition}>Quitter</button>
            </div>
            {photoCle && ph && <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap", marginTop: 10 }}>
                <div style={{ width: 96, height: 72, flex: "none", border: `1px solid ${LIGNE}`, background: `${SOMBRE} url("${e.apercus[photoCle] ?? e.photos[photoCle]?.url ?? ph.defaut}") center / cover no-repeat` }} />
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", flex: 1 }}>
                    <label style={{ ...bouton(!e.apercus[photoCle]), display: "inline-block" }}>Choisir une photo…<input type="file" accept="image/*" style={{ display: "none" }} onChange={(ev) => { choisirPhoto(ev.target.files?.[0]); ev.target.value = "" }} /></label>
                    {e.apercus[photoCle] && <button style={bouton(true)} onClick={enregistrerPhoto}>Enregistrer</button>}
                    <button style={bouton(false)} onClick={annulerPhoto}>Annuler</button>
                    {e.photos[photoCle] && <button style={bouton(false)} onClick={photoOrigine}>Photo d’origine</button>}
                    <span style={{ fontSize: 12.5, color: etatMsg.startsWith("Non") ? "var(--ct-tok-prYr71iZc, var(--token-prYr71iZc, #e08a73))" : MUTE, flexBasis: "100%" }}>{etatMsg || (e.apercus[photoCle] ? "Aperçu sur la page : pas encore enregistrée." : "Pas de personne reconnaissable sans son accord. La photo est réduite automatiquement.")}</span>
                </div>
            </div>}
            {cle && <>
                <textarea autoFocus value={valeur} onChange={(ev) => changer({ brouillon: { ...e.brouillon, [cle]: ev.target.value } })}
                    rows={Math.min(7, Math.max(2, Math.ceil(valeur.length / 80)))}
                    style={{ width: "100%", boxSizing: "border-box", background: SOMBRE, color: ENCRE, border: `1px solid ${LIGNE}`, padding: "10px 12px", font: "400 15px/1.5 Poppins, sans-serif", resize: "vertical", outline: "none", colorScheme: "dark" }} />
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 10 }}>
                    <button style={bouton(true)} onClick={enregistrer}>Enregistrer</button>
                    <button style={bouton(false)} onClick={annuler}>Annuler</button>
                    {(modifie || (e.brouillon[cle] != null && e.brouillon[cle] !== o?.defaut)) && o && <button style={bouton(false)} onClick={origine}>Texte d’origine</button>}
                    <span style={{ fontSize: 12.5, color: etatMsg.startsWith("Non") ? "var(--ct-tok-prYr71iZc, var(--token-prYr71iZc, #e08a73))" : MUTE }}>{etatMsg || (enCours ? "Aperçu sur la page : pas encore enregistré." : modifie ? "Texte déjà modifié." : "Texte d’origine.")}</span>
                </div>
            </>}
        </div>
        </>,
        document.body
    )
}
