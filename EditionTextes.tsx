// EditionTextes.tsx — textes des pages : remplacement sur le site, et édition directement sur la page.
// · Chaque texte fixe a une « surcharge » (fichier TextesPages.tsx, généré dans Framer) qui appelle remplacer(cle).
// · Hors édition : le texte enregistré dans l'administration (table textes_site) remplace celui posé dans Framer.
// · Mode édition (administrateurs, lien « Modifier sur la page » de l'administration, ou ?edition=textes) :
//   chaque texte modifiable est entouré de pointillés ; un clic ouvre un petit panneau pour le changer,
//   et le texte change sur la page pendant la frappe. Les visiteurs ne voient jamais ce mode.
import * as React from "react"
import type { ComponentType } from "react"
import { createPortal } from "react-dom"
import { sb, SUPABASE_URL, SUPABASE_ANON_KEY } from "./AcsBase.tsx"

const VERT = "#9bbd8a", SOMBRE = "#15100d", PANNEAU = "#241c17", ENCRE = "#f6f0e6", MUTE = "rgba(246,240,230,0.66)", LIGNE = "rgba(246,240,230,0.16)"
const CACHE = "acs-textes-site"
const CLE_EDITION = "acs-edition-textes"

// ——— magasin partagé : textes enregistrés, brouillon en cours, mode édition, texte choisi ———
type Etat = { textes: Record<string, string>; brouillon: Record<string, string>; edition: boolean; choisi: string | null }
let etat: Etat = { textes: {}, brouillon: {}, edition: false, choisi: null }
try { etat.textes = JSON.parse(localStorage.getItem(CACHE) || "null") || {} } catch (e) {}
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
    c.rpc("est_admin").then(({ data }: any) => { if (data === true) changer({ edition: true }) }, () => {})
}
export function quitterEdition() {
    try { sessionStorage.removeItem(CLE_EDITION) } catch (e) {}
    changer({ edition: false, choisi: null, brouillon: {} })
    try { const u = new URL(location.href); u.searchParams.delete("edition"); history.replaceState(history.state, "", u.toString()) } catch (e) {}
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
        // Framer ne transmet ni style ni classe aux textes : on marque l'élément affiché directement
        const marquer = (el: any) => { if (!el || !el.classList) return; el.classList.add("acs-editable"); el.classList.toggle("acs-editable-choisi", choisi); el.setAttribute("title", "Cliquer pour modifier ce texte") }
        return <Component {...props} {...(t == null ? {} : { text: t })} ref={marquer} onClickCapture={ouvrir} onClick={ouvrir} />
    }
}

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
    const cle = e.choisi
    const o = cle ? ORIGINES[cle] : null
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
    const bouton = (plein: boolean): React.CSSProperties => ({ all: "unset", cursor: "pointer", padding: "9px 14px", font: "600 13px Poppins, sans-serif", border: `1px solid ${plein ? VERT : LIGNE}`, background: plein ? VERT : "transparent", color: plein ? SOMBRE : ENCRE, whiteSpace: "nowrap" })
    return createPortal(
        <>
        <style>{`.acs-editable { outline: 1px dashed ${VERT} !important; outline-offset: 3px; cursor: text !important; }
.acs-editable:hover { outline-style: solid !important; }
.acs-editable-choisi { outline: 2px solid ${VERT} !important; background: rgba(155,189,138,0.12); }`}</style>
        <div onClick={(ev) => ev.stopPropagation()} style={{ position: "fixed", left: 16, right: 16, bottom: 16, zIndex: 2000, maxWidth: 720, margin: "0 auto", background: PANNEAU, color: ENCRE, border: `1px solid ${VERT}`, boxShadow: "0 12px 40px rgba(0,0,0,0.45)", padding: 16, font: "400 14px/1.5 Poppins, sans-serif" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: cle ? 10 : 0 }}>
                <div><b style={{ color: VERT }}>Modification des textes</b>{o ? <span style={{ color: MUTE }}> · {o.page}{o.section ? " · " + o.section : ""}</span> : <span style={{ color: MUTE }}> · cliquez sur un texte entouré de pointillés</span>}</div>
                <button style={bouton(false)} onClick={quitterEdition}>Quitter</button>
            </div>
            {cle && <>
                <textarea autoFocus value={valeur} onChange={(ev) => changer({ brouillon: { ...e.brouillon, [cle]: ev.target.value } })}
                    rows={Math.min(7, Math.max(2, Math.ceil(valeur.length / 80)))}
                    style={{ width: "100%", boxSizing: "border-box", background: SOMBRE, color: ENCRE, border: `1px solid ${LIGNE}`, padding: "10px 12px", font: "400 15px/1.5 Poppins, sans-serif", resize: "vertical", outline: "none", colorScheme: "dark" }} />
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 10 }}>
                    <button style={bouton(true)} onClick={enregistrer}>Enregistrer</button>
                    <button style={bouton(false)} onClick={annuler}>Annuler</button>
                    {(modifie || (e.brouillon[cle] != null && e.brouillon[cle] !== o?.defaut)) && o && <button style={bouton(false)} onClick={origine}>Texte d’origine</button>}
                    <span style={{ fontSize: 12.5, color: etatMsg.startsWith("Non") ? "#e08a73" : MUTE }}>{etatMsg || (enCours ? "Aperçu sur la page : pas encore enregistré." : modifie ? "Texte déjà modifié." : "Texte d’origine.")}</span>
                </div>
            </>}
        </div>
        </>,
        document.body
    )
}
