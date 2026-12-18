// PorteAdherents.tsx — à placer en tête d'une page : tant que le visiteur n'est pas un adhérent connecté,
// le reste de la page est masqué et remplacé par une invitation à se connecter (retour automatique ensuite).
import * as React from "react"
import { addPropertyControls, ControlType } from "framer"
import { sb, C, font, serif, pagesAcces, estMembre, adherentLeger, memoLire, memoEcrire, Squelette } from "./AcsBase.tsx"

/**
 * @framerSupportedLayoutWidth any-prefer-fixed
 * @framerSupportedLayoutHeight auto
 */
export default function PorteAdherents(props: { page: string; titre: string; texte: string; pageConnexion: string }) {
    const [etat, setEtat] = React.useState<"chargement" | "deconnecte" | "refuse" | "expire" | "ok">("chargement")
    React.useEffect(() => {
        const c = sb()
        if (!c) return
        // accès déjà confirmé à la dernière visite : la page s’ouvre tout de suite, la vérification suit en silence
        const cle = "porte:" + (props.page || "?")
        const vu = memoLire<string>(cle)
        if (vu) setEtat("ok")
        const verifier = async (s: any) => {
            // la page peut être rendue publique dans l'administration
            if (props.page) {
                const a = (await pagesAcces()).find((r) => r.page === props.page)
                if (a && a.reserve === false) { memoEcrire(cle, "public"); return setEtat("ok") }
            }
            if (!s) { memoEcrire(cle, null); return setEtat("deconnecte") }
            const ok = await estMembre(String(s.user?.email || ""))
            memoEcrire(cle, ok ? "membre" : null)
            if (!ok) { const a = await adherentLeger(String(s.user?.email || "")); if (a) return setEtat("expire") }
            setEtat(ok ? "ok" : "refuse")
        }
        c.auth.getSession().then(({ data }: any) => verifier(data.session))
        const { data } = c.auth.onAuthStateChange((_e: any, s: any) => { if (!s) setEtat("deconnecte") })
        return () => data.subscription.unsubscribe()
    }, [])
    if (etat === "ok") return <div className="acs-porte-ouverte" style={{ height: 0 }} />
    const seConnecter = () => { try { sessionStorage.setItem("acs-retour", location.pathname) } catch (e) {} ; window.location.href = props.pageConnexion || "/espace-membre" }
    const bouton = (plein: boolean): React.CSSProperties => ({ background: plein ? `var(--cb-C-accent, ${C.accent})` : "transparent", color: plein ? `var(--ct-C-accentDark, ${C.accentDark})` : `var(--ct-C-txt, ${C.txt})`, border: plein ? "none" : `1px solid var(--cl-C-line, ${C.line})`, borderRadius: 0, padding: "12px 20px", font: "inherit", fontSize: 15, fontWeight: 600, cursor: "pointer", textDecoration: "none", display: "inline-block" })
    return (
        <div className="acs-porte" style={{ width: "100%", background: "var(--cb-tok-jJEdZAe14, var(--token-jJEdZAe14, #16120f))", color: `var(--ct-C-txt, ${C.txt})`, ...font, padding: "clamp(56px, 9vw, 96px) clamp(20px, 4vw, 40px)", boxSizing: "border-box", minHeight: "60vh" }}>
            {/* masque le reste de la page tant que l'accès n'est pas confirmé */}
            <style>{":has(> .acs-porte) ~ * { display: none !important; }"}</style>
            <div style={{ maxWidth: 1120, margin: "0 auto" }}>
                <div style={{ fontSize: 12, letterSpacing: "0.14em", textTransform: "uppercase", color: `var(--ct-C-accent, ${C.accent})`, fontWeight: 600 }}>Réservé aux adhérents</div>
                <h1 style={{ fontFamily: serif, fontSize: "clamp(34px, 5vw, 52px)", lineHeight: 1.1, fontWeight: 600, margin: "14px 0 28px" }}>{props.titre}</h1>
                <div style={{ background: `var(--cb-C-panel, ${C.panel})`, border: `1px solid var(--cl-C-line, ${C.line})`, padding: "clamp(18px, 4vw, 28px)", maxWidth: 720 }}>
                    {etat === "chargement" ? <Squelette lignes={3} /> : etat === "expire" ? <>
                        <p style={{ margin: "0 0 18px", color: `var(--ct-C-mute, ${C.mute})` }}>Votre adhésion n’est pas renouvelée : cette page sera de nouveau accessible dès votre cotisation de l’année enregistrée.</p>
                        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}><a href="/adhesion?renouveler" style={bouton(true)}>Renouveler mon adhésion</a></div>
                    </> : etat === "refuse" ? (
                        <p style={{ margin: 0, color: `var(--ct-C-mute, ${C.mute})` }}>Votre adresse ne figure pas dans la liste des adhérents. Contactez le bureau de l’association.</p>
                    ) : <>
                        <p style={{ margin: "0 0 18px", color: `var(--ct-C-mute, ${C.mute})` }}>{props.texte}</p>
                        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                            <button style={bouton(true)} onClick={seConnecter}>Se connecter</button>
                            <a href="/adhesion" style={bouton(false)}>Adhérer à l’association</a>
                        </div>
                    </>}
                </div>
            </div>
        </div>
    )
}

PorteAdherents.defaultProps = { page: "", titre: "Page réservée", texte: "Cette page est réservée aux adhérents de l’association.", pageConnexion: "/espace-membre" }
addPropertyControls(PorteAdherents, {
    page: { type: ControlType.String, title: "Nom (réglage admin)", defaultValue: "" },
    titre: { type: ControlType.String, title: "Titre", defaultValue: "Page réservée" },
    texte: { type: ControlType.String, title: "Texte", displayTextArea: true, defaultValue: "Cette page est réservée aux adhérents de l’association." },
    pageConnexion: { type: ControlType.String, title: "Page de connexion", defaultValue: "/espace-membre" },
})
