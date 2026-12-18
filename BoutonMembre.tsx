// BoutonMembre.tsx — barre de navigation : « Connexion », ou une fois connecté « Membres ▾ » (avec « Administration » pour les admins), puis Adhérer / nom du membre
import * as React from "react"
import { addPropertyControls, ControlType } from "framer"
import { sb, LIENS_MEMBRE, adherentLeger, pagesAcces, memoLire, oublierMemoires } from "./AcsBase.tsx"
import { lancerStatistiques } from "./StatsSite.tsx"
import { PanneauEdition, useTarif } from "./EditionTextes.tsx"
import { RappelCampagne } from "./CampagneAdhesion.tsx"

const POLICE = "Poppins, sans-serif"

// Barre de défilement aux couleurs du site (injectée une fois : ce composant est dans la barre de navigation de toutes les pages)
if (typeof document !== "undefined" && !document.getElementById("acs-defilement")) {
    const st = document.createElement("style")
    st.id = "acs-defilement"
    st.textContent = `html{scrollbar-width:thin;scrollbar-color:#9bbd8a #16120f}
html::-webkit-scrollbar{width:9px;height:9px}
html::-webkit-scrollbar-track{background:#16120f}
html::-webkit-scrollbar-thumb{background:#9bbd8a;border-radius:9px;border:2px solid #16120f}
html::-webkit-scrollbar-thumb:hover{background:#b5d1a6}`
    document.head.appendChild(st)
}
if (typeof document !== "undefined" && !document.getElementById("acs-menu-visiteur")) {
    const st = document.createElement("style")
    st.id = "acs-menu-visiteur"
    const lien = (p: string) => `[data-framer-name="Liens"] > *:has(a[href$="${p}"])`
    st.textContent = `html:not(.acs-membre) ${lien("agenda")}, html:not(.acs-membre) ${lien("galerie")}, html:not(.acs-membre):not(.acs-pub-boutique) ${lien("boutique")}, html:not(.acs-membre):not(.acs-pub-semestriels) ${lien("semestriels")} { display: none !important; }`
    document.head.appendChild(st)
}

function Deroulant({ titre, href, liens, compact, style, deconnexion, admin, sousLesBoutons }: { titre: string; href: string; liens: [string, string][]; compact: boolean; style: React.CSSProperties; deconnexion?: boolean; admin?: string; sousLesBoutons?: boolean }) {
    const [ouvert, setOuvert] = React.useState(false)
    const ref = React.useRef<HTMLDivElement>(null)
    const bouton = React.useRef<HTMLAnchorElement>(null)
    // téléphone : la liste prend la largeur allant du bouton menu (hamburger) au bouton « Membres »
    const [cadre, setCadre] = React.useState<{ top: number; left: number; right: number; ecart: number } | null>(null)
    React.useLayoutEffect(() => {
        if (!ouvert || !compact) { setCadre(null); return }
        const b = bouton.current?.getBoundingClientRect(); if (!b) return
        const burger = [...document.querySelectorAll('button[aria-label="Ouvrir le menu"]')].map((x) => x.getBoundingClientRect()).find((r) => r.width > 0 && Math.abs(r.top - b.top) < 40 && r.right <= b.left + 1)
        setCadre({ top: b.bottom, left: burger ? burger.left : b.left, right: Math.max(0, window.innerWidth - b.right), ecart: burger ? Math.max(4, Math.round(b.left - burger.right)) : 6 })
    }, [ouvert, compact])
    React.useEffect(() => {
        if (!ouvert) return
        const f = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOuvert(false) }
        document.addEventListener("click", f)
        return () => document.removeEventListener("click", f)
    }, [ouvert])
    const item: React.CSSProperties = { display: "block", width: "100%", textAlign: "center", padding: "11px 16px", color: "var(--ct-tok-E8mvkF4lo, var(--token-E8mvkF4lo, #f6f0e6))", background: "transparent", border: "none", borderBottom: "1px solid var(--cl-rgba-246-240-230-0p08, rgba(246,240,230,0.08))", borderRadius: 0, textDecoration: "none", font: `500 14px ${POLICE}`, cursor: "pointer", boxSizing: "border-box" }
    const survol = { onMouseEnter: (e: any) => (e.currentTarget.style.background = "rgba(155,189,138,0.14)"), onMouseLeave: (e: any) => (e.currentTarget.style.background = "transparent") }
    return (
        <div ref={ref} style={{ position: sousLesBoutons ? "static" : "relative", display: "inline-block" }} onMouseEnter={() => setOuvert(true)} onMouseLeave={() => setOuvert(false)}>
            <a ref={bouton} href={href} style={style} onClick={(e) => { if (compact && !ouvert) { e.preventDefault(); setOuvert(true) } }}>
                {titre} <span aria-hidden style={{ fontSize: 10, opacity: 0.8 }}>▾</span>
            </a>
            {ouvert && (
                <div style={cadre ? { position: "fixed", top: cadre.top, left: cadre.left, right: cadre.right, paddingTop: cadre.ecart, zIndex: 50 } : { position: "absolute", top: "100%", right: 0, left: sousLesBoutons ? 0 : undefined, paddingTop: 6, zIndex: 50 }}>
                    <div style={{ background: "var(--cb-tok-jJEdZAe14, var(--token-jJEdZAe14, #16120f))", border: "1px solid var(--cl-rgba-246-240-230-0p2, rgba(246,240,230,0.2))", minWidth: sousLesBoutons || cadre ? 0 : 210, boxShadow: "0 12px 30px rgba(0,0,0,0.35)" }}>
                        {liens.map(([t, h]) => <a key={t} href={h.startsWith("/") ? h : href + h} onClick={() => setOuvert(false)} style={item} {...survol}>{t}</a>)}
                        {admin && <a href={admin} onClick={() => setOuvert(false)} style={{ ...item, color: "var(--ct-tok-MiHhg4nfF, var(--token-MiHhg4nfF, #9bbd8a))", fontWeight: 600 }} {...survol}>Administration</a>}
                        {deconnexion && <button onClick={() => { setOuvert(false); sb()?.auth.signOut().finally(() => { window.location.href = "/" }) }} style={{ ...item, color: "var(--ct-rgba-246-240-230-0p7, rgba(246,240,230,0.7))", borderBottom: "none" }} {...survol}>Se déconnecter</button>}
                    </div>
                </div>
            )}
        </div>
    )
}

/**
 * @framerSupportedLayoutWidth auto
 * @framerSupportedLayoutHeight auto
 */
// connexion déjà mémorisée par le navigateur : lue avant le premier affichage, pour ne pas montrer « Connexion » puis se corriger
const CLE_MOI = "acs-moi"
function etatMemorise(): { email: string | null; moi: any } {
    try {
        // la session Supabase est rangée sous « acs-auth » (voir AcsBase) ; l'ancien nom sb-…-auth-token reste lu au cas où
        const k = localStorage.getItem("acs-auth") ? "acs-auth" : Object.keys(localStorage).find((x) => /^sb-.+-auth-token$/.test(x))
        const s = k ? JSON.parse(localStorage.getItem(k) || "null") : null
        const email = s?.user?.email || s?.currentSession?.user?.email || null
        if (!email) return { email: null, moi: null }
        const m = JSON.parse(localStorage.getItem(CLE_MOI) || "null")
        return { email, moi: m && m.email === email.toLowerCase() ? m.moi : null }
    } catch (e) { return { email: null, moi: null } }
}
const useAvantAffichage = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect

export default function BoutonMembre(props: { page: string; pageAdmin: string; compact: boolean; adhesion: boolean; accent: string }) {
    const tarif = useTarif()
    React.useEffect(() => { lancerStatistiques() }, [])
    const page = props.page || "/espace-membre"
    const pageAdmin = props.pageAdmin || "/admin"
    const [connecte, setConnecte] = React.useState(false)
    const [email, setEmail] = React.useState<string | null>(null)
    const [moi, setMoi] = React.useState<{ prenom?: string; nom?: string; cotisation_annee?: number; role?: string } | null>(null)
    const [pret, setPret] = React.useState(false)
    useAvantAffichage(() => {
        const m = etatMemorise()
        if (m.email) { setConnecte(true); setEmail(m.email); if (m.moi) setMoi(m.moi) }
        setPret(true)
    }, [])

    React.useEffect(() => {
        const c = sb()
        if (!c) return
        const maj = (s: any) => { setConnecte(!!s); setEmail(s?.user?.email ?? null); if (!s) { oublierMemoires(); try { localStorage.removeItem(CLE_MOI); Object.keys(localStorage).filter((x) => x.startsWith("acs-liens-sem-") || x.startsWith("acs-collection-")).forEach((x) => localStorage.removeItem(x)) } catch (e) {} } }
        c.auth.getSession().then(({ data }: any) => maj(data.session))
        const { data } = c.auth.onAuthStateChange((_e: any, s: any) => maj(s))
        return () => data.subscription.unsubscribe()
    }, [])
    React.useEffect(() => {
        const c = sb()
        if (!c || !email) { if (pret) setMoi(null); return }
        let fini = false
        adherentLeger(email).then((data: any) => {
            if (fini) return
            setMoi(data ?? null)
            try { localStorage.setItem(CLE_MOI, JSON.stringify({ email: email.toLowerCase(), moi: data ?? null })) } catch (e) {}
        })
        return () => { fini = true }
    }, [email])
    // menu du haut : un visiteur non connecté ne voit que L'association, Salon, Cultiver et Contact
    // (Boutique et Semestriels réapparaissent si l'administration les a ouvertes à tous)
    React.useEffect(() => {
        const h = document.documentElement
        h.classList.toggle("acs-membre", !!moi)
        const c = sb(); if (!c || (window as any).__acsPagesLues) return
        ;(window as any).__acsPagesLues = true
        const appliquer = (l: any[] | null) => { for (const r of l ?? []) h.classList.toggle("acs-pub-" + r.page, r.reserve === false) }
        appliquer(memoLire("pages_acces"))
        pagesAcces().then(appliquer)
    }, [moi])

    const style: React.CSSProperties = { display: "inline-flex", alignItems: "center", gap: 8, border: "1px solid var(--cl-tok-tZHzJeIFW, var(--token-tZHzJeIFW, rgba(246,240,230,0.4)))", background: "transparent", color: "var(--ct-tok-E8mvkF4lo, var(--token-E8mvkF4lo, #f6f0e6))", padding: props.compact ? "10px 14px" : "10px 20px", font: `600 14px ${POLICE}`, textDecoration: "none", cursor: "pointer", whiteSpace: "nowrap", borderRadius: 0 }
    const accent = props.accent || "#9bbd8a"
    const annee = new Date().getFullYear()
    const aJour = !!moi && (moi.cotisation_annee ?? 0) >= annee
    const nomMembre = moi ? [moi.prenom, moi.nom].filter(Boolean).join(" ") : ""
    const plein: React.CSSProperties = { ...style, background: `var(--cb-C-accent, ${accent})`, border: `1px solid var(--cb-C-accent, ${accent})`, color: "var(--ct-tok-jJEdZAe14, var(--token-jJEdZAe14, #16120f))" }
    const adh = !props.adhesion ? null
        : connecte && aJour ? <a href={page + "#profil"} title={`Adhésion ${annee} à jour`} style={plein}>{nomMembre || "Adhérent"}</a>
        : connecte && moi ? <a href="/adhesion?renouveler" style={plein}>Renouveler · {tarif}</a>
        : <a href="/adhesion" style={plein}>Adhérer · {tarif}</a>

    // Avant que le JavaScript du site soit chargé (page dessinée par le serveur), on affiche déjà les deux versions de l'encart :
    // le petit script placé dans l'en-tête du site (« Vitesse · encart membre immédiat ») ajoute la classe acs-co si une connexion
    // est mémorisée et indique le texte du bouton vert ; le CSS de ce script masque la version qui ne convient pas.
    if (!pret) {
        return (
            <div style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: 10 }}>
                <a href={page} className="acs-pre-deco" style={style}>Connexion</a>
                <a href={page} className="acs-pre-co" style={style}>Membres <span aria-hidden style={{ fontSize: 10, opacity: 0.8 }}>▾</span></a>
                {props.adhesion && <a href="/adhesion" className="acs-pre-deco" style={plein}>Adhérer · {tarif}</a>}
                {props.adhesion && <a href={page + "#profil"} className="acs-pre-co acs-pre-adh" style={plein}></a>}
            </div>
        )
    }
    return (
        <div style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: 10 }}>
            {!connecte ? <a href={page} style={style}>Connexion</a>
                : <Deroulant titre="Membres" href={page} liens={LIENS_MEMBRE} compact={props.compact} style={style} deconnexion admin={moi?.role === "admin" ? pageAdmin : undefined} sousLesBoutons={!!adh} />}
            {adh}
            <PanneauEdition />
            {connecte && <RappelCampagne email={email} moi={moi} />}
        </div>
    )
}

BoutonMembre.defaultProps = { page: "/espace-membre", pageAdmin: "/admin", compact: false, adhesion: false, accent: "#9bbd8a" }
addPropertyControls(BoutonMembre, {
    page: { type: ControlType.String, title: "Page membre", defaultValue: "/espace-membre" },
    pageAdmin: { type: ControlType.String, title: "Page admin", defaultValue: "/admin" },
    compact: { type: ControlType.Boolean, title: "Compact", defaultValue: false },
    adhesion: { type: ControlType.Boolean, title: "Bouton Adhérer", defaultValue: false },
    accent: { type: ControlType.Color, title: "Accent", defaultValue: "#9bbd8a" },
})
