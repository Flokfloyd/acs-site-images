// BoutonMembre.tsx — barre de navigation : « Connexion », ou une fois connecté « Membres ▾ » (avec « Administration » pour les admins), puis Adhérer / nom du membre
import * as React from "react"
import { addPropertyControls, ControlType } from "framer"
import { sb } from "./AcsBase.tsx"
import { lancerStatistiques } from "./StatsSite.tsx"
import { PanneauEdition } from "./EditionTextes.tsx"

const LIENS_MEMBRE: [string, string][] = [["Vue d’ensemble", ""], ["Profil", "#profil"], ["Collection", "#collection"], ["Sondages", "#sondages"], ["Discussion", "#discussion"], ["Annuaire", "#annuaire"]]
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
    React.useEffect(() => {
        if (!ouvert) return
        const f = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOuvert(false) }
        document.addEventListener("click", f)
        return () => document.removeEventListener("click", f)
    }, [ouvert])
    const item: React.CSSProperties = { display: "block", width: "100%", textAlign: "center", padding: "11px 16px", color: "#f6f0e6", background: "transparent", border: "none", borderBottom: "1px solid rgba(246,240,230,0.08)", borderRadius: 0, textDecoration: "none", font: `500 14px ${POLICE}`, cursor: "pointer", boxSizing: "border-box" }
    const survol = { onMouseEnter: (e: any) => (e.currentTarget.style.background = "rgba(155,189,138,0.14)"), onMouseLeave: (e: any) => (e.currentTarget.style.background = "transparent") }
    return (
        <div ref={ref} style={{ position: sousLesBoutons ? "static" : "relative", display: "inline-block" }} onMouseEnter={() => setOuvert(true)} onMouseLeave={() => setOuvert(false)}>
            <a href={href} style={style} onClick={(e) => { if (compact && !ouvert) { e.preventDefault(); setOuvert(true) } }}>
                {titre} <span aria-hidden style={{ fontSize: 10, opacity: 0.8 }}>▾</span>
            </a>
            {ouvert && (
                <div style={{ position: "absolute", top: "100%", right: 0, left: sousLesBoutons ? 0 : undefined, paddingTop: 6, zIndex: 50 }}>
                    <div style={{ background: "#16120f", border: "1px solid rgba(246,240,230,0.2)", minWidth: sousLesBoutons ? 0 : 210, boxShadow: "0 12px 30px rgba(0,0,0,0.35)" }}>
                        {liens.map(([t, h]) => <a key={t} href={h.startsWith("/") ? h : href + h} onClick={() => setOuvert(false)} style={item} {...survol}>{t}</a>)}
                        {admin && <a href={admin} onClick={() => setOuvert(false)} style={{ ...item, color: "#9bbd8a", fontWeight: 600 }} {...survol}>Administration</a>}
                        {deconnexion && <button onClick={() => { setOuvert(false); sb()?.auth.signOut().finally(() => { window.location.href = "/" }) }} style={{ ...item, color: "rgba(246,240,230,0.7)", borderBottom: "none" }} {...survol}>Se déconnecter</button>}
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
        const k = Object.keys(localStorage).find((x) => /^sb-.+-auth-token$/.test(x))
        const s = k ? JSON.parse(localStorage.getItem(k) || "null") : null
        const email = s?.user?.email || s?.currentSession?.user?.email || null
        if (!email) return { email: null, moi: null }
        const m = JSON.parse(localStorage.getItem(CLE_MOI) || "null")
        return { email, moi: m && m.email === email.toLowerCase() ? m.moi : null }
    } catch (e) { return { email: null, moi: null } }
}
const useAvantAffichage = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect

export default function BoutonMembre(props: { page: string; pageAdmin: string; compact: boolean; adhesion: boolean; accent: string }) {
    React.useEffect(() => { lancerStatistiques() }, [])
    // anciens liens des guides (/guides/xxx, accueil et Cultiver) : on va directement à /article#xxx par un vrai chargement,
    // sans passer par la page intermédiaire (qui, ouverte sans recharger, laissait l'article sans sa mise en page)
    React.useEffect(() => {
        const f = (e: MouseEvent) => {
            if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
            const a = (e.target as HTMLElement)?.closest?.("a") as HTMLAnchorElement | null
            if (!a || !a.href || a.target === "_blank") return
            try {
                const u = new URL(a.href, location.href)
                if (u.origin !== location.origin || !u.pathname.startsWith("/guides/")) return
                const s = u.pathname.split("/").filter(Boolean).pop()
                if (!s) return
                e.preventDefault(); e.stopPropagation()
                history.pushState(null, "", "/article#" + s); location.reload()
            } catch (x) {}
        }
        document.addEventListener("click", f, true)
        return () => document.removeEventListener("click", f, true)
    }, [])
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
        const maj = (s: any) => { setConnecte(!!s); setEmail(s?.user?.email ?? null); if (!s) { try { localStorage.removeItem(CLE_MOI) } catch (e) {} } }
        c.auth.getSession().then(({ data }: any) => maj(data.session))
        const { data } = c.auth.onAuthStateChange((_e: any, s: any) => maj(s))
        return () => data.subscription.unsubscribe()
    }, [])
    React.useEffect(() => {
        const c = sb()
        if (!c || !email) { if (pret) setMoi(null); return }
        let fini = false
        c.from("adherents").select("prenom,nom,cotisation_annee,role").eq("email", email.toLowerCase()).maybeSingle().then(({ data }: any) => {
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
        c.from("pages_acces").select("page,reserve").then(({ data }: any) => { for (const r of data ?? []) h.classList.toggle("acs-pub-" + r.page, r.reserve === false) })
    }, [moi])

    const style: React.CSSProperties = { display: "inline-flex", alignItems: "center", gap: 8, border: "1px solid rgba(246,240,230,0.4)", background: "transparent", color: "#f6f0e6", padding: props.compact ? "10px 14px" : "10px 20px", font: `600 14px ${POLICE}`, textDecoration: "none", cursor: "pointer", whiteSpace: "nowrap", borderRadius: 0 }
    const accent = props.accent || "#9bbd8a"
    const annee = new Date().getFullYear()
    const aJour = !!moi && (moi.cotisation_annee ?? 0) >= annee
    const nomMembre = moi ? [moi.prenom, moi.nom].filter(Boolean).join(" ") : ""
    const plein: React.CSSProperties = { ...style, background: accent, border: `1px solid ${accent}`, color: "#16120f" }
    const adh = !props.adhesion ? null
        : connecte && aJour ? <a href={page + "#profil"} title={`Adhésion ${annee} à jour`} style={plein}>{nomMembre || "Adhérent"}</a>
        : connecte && moi ? <a href="/adhesion" style={plein}>Renouveler · 20 €</a>
        : <a href="/adhesion" style={plein}>Adhérer · 20 €</a>

    return (
        <div style={{ position: "relative", display: "inline-flex", alignItems: "center", gap: 10, visibility: pret ? "visible" : "hidden" }}>
            {!connecte ? <a href={page} style={style}>Connexion</a>
                : <Deroulant titre="Membres" href={page} liens={LIENS_MEMBRE} compact={props.compact} style={style} deconnexion admin={moi?.role === "admin" ? pageAdmin : undefined} sousLesBoutons={!!adh} />}
            {adh}
            <PanneauEdition />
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
