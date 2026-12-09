// EspaceMembre.tsx — connexion par e-mail + code, espace adhérent, gestion admin
import * as React from "react"
import { addPropertyControls, ControlType } from "framer"
import { sb as sbReel, C, font, serif, partage, memoLire, memoEcrire, Squelette, CH } from "./AcsBase.tsx"
import { demoClient } from "./AcsDemo.tsx"
import { GALERIE, type Photo } from "./GalerieAccueil.tsx"
// la collection (et sa carte du monde) n'est chargée qu'à l'ouverture de « Ma collection »
const Collection = React.lazy(() => import("./Collection.tsx"))
class ErreurChargement extends React.Component<{ children: any }, { err: boolean }> {
    state = { err: false }
    static getDerivedStateFromError() { return { err: true } }
    render() { return this.state.err ? <div style={{ ...box, textAlign: "center" }}><p style={muted}>La collection n’a pas pu se charger.</p><button style={{ ...btn(), marginTop: 12 }} onClick={() => location.reload()}>Recharger la page</button></div> : this.props.children }
}
import { NavSections, type Rubrique } from "./NavSections.tsx"
// chargés seulement quand ils s’affichent (carte du salon, planning des bénévoles) : l’espace membre s’ouvre plus vite
const TachesBenevolesDiffere = React.lazy(() => import("./PlanningSalon.tsx").then((m) => ({ default: m.TachesBenevoles })))
const TachesBenevoles = (p: any) => <React.Suspense fallback={null}><TachesBenevolesDiffere {...p} /></React.Suspense>

// En mode démo (aperçu dans l’éditeur), toutes les fonctions utilisent un faux client en mémoire
let clientDemo: any = null
export const sb = (): any => clientDemo ?? sbReel()

export type Adherent = { id: string; email: string; prenom?: string; nom?: string; role: "membre" | "admin"; cotisation_annee?: number; actif: boolean; annuaire?: boolean }

// ---------- petits éléments d'interface (angles droits, palette du site) ----------
export const box: React.CSSProperties = { background: `var(--cb-C-panel, ${C.panel})`, border: `1px solid var(--cl-C-line, ${C.line})`, padding: "clamp(18px, 4vw, 28px)", color: `var(--ct-C-txt, ${C.txt})`, ...font }
export const input: React.CSSProperties = { width: "100%", boxSizing: "border-box", colorScheme: "dark", background: `var(--cb-C-bg, ${C.bg})`, color: `var(--ct-C-txt, ${C.txt})`, border: `1px solid var(--cl-C-line, ${C.line})`, borderRadius: 0, padding: "12px 14px", font: "inherit", fontSize: 15, outline: "none" }
export const label: React.CSSProperties = { display: "block", fontSize: 12, letterSpacing: "0.08em", textTransform: "uppercase", color: `var(--ct-C-accent, ${C.accent})`, margin: "0 0 6px" }
export const btn = (primary = true): React.CSSProperties => ({ background: primary ? `var(--cb-C-accent, ${C.accent})` : "transparent", color: primary ? `var(--ct-C-accentDark, ${C.accentDark})` : `var(--ct-C-txt, ${C.txt})`, border: primary ? "none" : `1px solid var(--cl-C-line, ${C.line})`, borderRadius: 0, padding: "12px 20px", font: "inherit", fontSize: 15, fontWeight: 600, cursor: "pointer" })
export const small = (danger = false): React.CSSProperties => ({ background: "transparent", color: danger ? `var(--ct-C-danger, ${C.danger})` : `var(--ct-C-txt, ${C.txt})`, border: `1px solid ${danger ? `var(--cl-C-danger, ${C.danger})` : `var(--cl-C-line, ${C.line})`}`, borderRadius: 0, padding: "6px 12px", font: "inherit", fontSize: 13, cursor: "pointer" })
export const h2: React.CSSProperties = { fontFamily: serif, fontSize: 26, lineHeight: 1.2, margin: "0 0 8px", fontWeight: 600 }
export const muted: React.CSSProperties = { color: `var(--ct-C-mute, ${C.mute})`, margin: 0 }

function Msg({ text, err }: { text: string; err?: boolean }) {
    if (!text) return null
    return <p style={{ margin: "12px 0 0", color: err ? `var(--ct-C-danger, ${C.danger})` : `var(--ct-C-accent, ${C.accent})`, fontSize: 14 }}>{text}</p>
}

// ===================================================================================
export default function EspaceMembre(props: { lienSemestriels: string; demo: "non" | "connexion" | "membre" | "admin" }) {
    const demoRef = React.useRef<any>(null)
    if (props.demo && props.demo !== "non") { if (!demoRef.current || demoRef.current.mode !== props.demo) demoRef.current = { mode: props.demo, c: demoClient(props.demo) }; clientDemo = demoRef.current.c } else clientDemo = null
    const client = sb()
    // session gardée par le navigateur : connue dès le premier affichage, sans attendre la bibliothèque
    const sessionLocale = React.useMemo(() => { try { if (props.demo && props.demo !== "non") return null; const v = JSON.parse(localStorage.getItem("acs-auth") || "null"); return (v?.user?.email || v?.currentSession?.user?.email || null) as string | null } catch (e) { return null } }, [])
    const [ready, setReady] = React.useState(!!sessionLocale)
    const [email, setEmail] = React.useState("")
    const [moi, setMoi] = React.useState<Adherent | null | undefined>(undefined)
    const [erreur, setErreur] = React.useState<string | null>(null)
    const [sessionEmail, setSessionEmail] = React.useState<string | null>(sessionLocale)

    React.useEffect(() => {
        if (!client) { setReady(true); return }
        client.auth.getSession().then(({ data }) => { setSessionEmail(data.session?.user.email ?? null); setReady(true) })
        const { data } = client.auth.onAuthStateChange((_e, s) => setSessionEmail(s?.user.email ?? null))
        return () => data.subscription.unsubscribe()
    }, [client])

    React.useEffect(() => {
        if (!client || !sessionEmail) { setMoi(null); return }
        let fini = false
        // profil de la dernière visite : l’espace s’affiche tout de suite, la fiche à jour arrive juste après
        const cleMoi = "moi:" + sessionEmail.toLowerCase()
        setMoi(props.demo && props.demo !== "non" ? undefined : memoLire<Adherent>(cleMoi) ?? undefined)
        const essai = async (n: number) => {
            const delai = new Promise<any>((r) => setTimeout(() => r({ data: null, error: { message: "délai dépassé" } }), 6000))
            const { data, error } = await Promise.race([client.from("adherents").select("*").eq("email", sessionEmail.toLowerCase()).maybeSingle(), delai])
            if (error) { console.warn("[ACS] lecture adhérent :", error); setErreur([error.code, error.message, error.details, error.hint].filter(Boolean).join(" · ")) } else setErreur(null)
            if (fini) return
            if ((error || !data) && n < 3) { setTimeout(() => essai(n + 1), 700 * (n + 1)); return }
            setMoi((data as Adherent) ?? (error ? memoLire<Adherent>(cleMoi) : null) ?? null)
            if (data && !(props.demo && props.demo !== "non")) memoEcrire(cleMoi, data)
        }
        essai(0)
        return () => { fini = true }
    }, [sessionEmail])

    const wrap = (children: React.ReactNode) => <div className="acs-large" style={{ width: "100%", maxWidth: "100%", minWidth: 0, contain: "inline-size", overflowWrap: "anywhere", overflowX: "clip", color: `var(--ct-C-txt, ${C.txt})`, ...font }}><style>{".acs-large input,.acs-large select,.acs-large textarea{max-width:100%;min-width:0;box-sizing:border-box}.acs-large img{max-width:100%}.acs-large *{scrollbar-width:thin;scrollbar-color:rgba(246,240,230,.32) transparent}.acs-large ::-webkit-scrollbar{width:8px;height:8px}.acs-large ::-webkit-scrollbar-track{background:transparent}.acs-large ::-webkit-scrollbar-thumb{background:rgba(246,240,230,.28);border-radius:0}.acs-large ::-webkit-scrollbar-thumb:hover{background:rgba(246,240,230,.5)}.acs-large ::-webkit-scrollbar-corner{background:transparent}.acs-large select option{background:#15100d;color:#f6f0e6}"}</style>{children}</div>

    const attente = wrap(<div style={box}><Squelette lignes={6} hauteur="40vh" /></div>)
    if (!client) return attente // page pré-générée côté serveur : la base se branche dans le navigateur
    if (!ready) return attente
    if (!sessionEmail) return wrap(<Connexion email={email} setEmail={setEmail} />)
    if (moi === undefined) return attente
    if (!moi) return wrap(<div style={box}><h2 style={h2}>Adresse non reconnue</h2><p style={muted}>{sessionEmail} ne figure pas (ou plus) dans la liste des adhérents. Contactez le bureau de l’association.</p>{erreur && <p style={{ ...muted, fontSize: 12, marginTop: 12, opacity: 0.7 }}>Détail technique : {erreur}</p>}<div style={{ marginTop: 20 }}><button style={btn(false)} onClick={() => client.auth.signOut()}>Se déconnecter</button></div></div>)
    return wrap(<Tableau moi={moi} lienSemestriels={props.lienSemestriels} />)
}

EspaceMembre.defaultProps = { lienSemestriels: "/#n4", demo: "non" }
addPropertyControls(EspaceMembre, {
    lienSemestriels: { type: ControlType.String, title: "Lien semestriels", defaultValue: "/#n4" },
    demo: { type: ControlType.Enum, title: "Aperçu démo", options: ["non", "connexion", "membre", "admin"], optionTitles: ["Non (réel)", "Écran de connexion", "Adhérent connecté", "Admin connecté"], defaultValue: "non" },
})

// ---------- Connexion : e-mail puis code à 6 chiffres ----------
function Connexion({ email, setEmail }: { email: string; setEmail: (s: string) => void }) {
    const client = sb()!
    // "code" : e-mail + code personnel ; "lien" : recevoir un e-mail de connexion ; "otp" : saisir le code reçu par e-mail
    const [etape, setEtape] = React.useState<"code" | "lien" | "otp">("code")
    const [code, setCode] = React.useState("")
    const [otp, setOtp] = React.useState("")
    const [msg, setMsg] = React.useState({ t: "", err: false })
    const [busy, setBusy] = React.useState(false)
    const em = () => email.trim().toLowerCase()
    const valide = () => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em())

    const parCode = async (e?: React.FormEvent) => {
        e?.preventDefault()
        if (!valide()) return setMsg({ t: "Adresse e-mail invalide.", err: true })
        setBusy(true); setMsg({ t: "", err: false })
        const { error } = await client.auth.signInWithPassword({ email: em(), password: code.trim().toUpperCase() })
        setBusy(false)
        if (error) setMsg({ t: "Adresse ou code incorrect. Si vous n’avez pas encore de code, ou si vous l’avez oublié, recevez un e-mail de connexion.", err: true })
    }
    const envoyerLien = async (e?: React.FormEvent) => {
        e?.preventDefault()
        if (!valide()) return setMsg({ t: "Adresse e-mail invalide.", err: true })
        setBusy(true); setMsg({ t: "", err: false })
        const { error } = await client.auth.signInWithOtp({ email: em(), options: { shouldCreateUser: true, emailRedirectTo: window.location.origin + window.location.pathname } })
        setBusy(false)
        if (error) return setMsg({ t: /adh[ée]rent|403|not allowed|signup/i.test(error.message) ? "Cette adresse ne figure pas dans la liste des adhérents." : "Envoi impossible : " + error.message, err: true })
        setEtape("otp"); setMsg({ t: "E-mail envoyé. Pensez à regarder dans les indésirables.", err: false })
    }
    const verifierOtp = async (e?: React.FormEvent) => {
        e?.preventDefault()
        setBusy(true); setMsg({ t: "", err: false })
        const { error } = await client.auth.verifyOtp({ email: em(), token: otp.trim(), type: "email" })
        setBusy(false)
        if (error) setMsg({ t: "Code incorrect ou expiré.", err: true })
    }
    const lienTexte = (t: string, f: () => void) => <button type="button" onClick={() => { setMsg({ t: "", err: false }); f() }} style={{ background: "none", border: "none", padding: 0, color: `var(--ct-C-accent, ${C.accent})`, font: "inherit", fontSize: 14, cursor: "pointer", textDecoration: "underline", textAlign: "left" }}>{t}</button>
    const champEmail = <><span style={label}>Adresse e-mail</span><input style={input} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="prenom.nom@exemple.fr" /></>

    return (
        <div style={{ ...box, maxWidth: 460 }}>
            <h2 style={h2}>Connexion adhérent</h2>
            {etape === "code" && (
                <form onSubmit={parCode}>
                    <p style={{ ...muted, marginBottom: 20 }}>Votre adresse e-mail et votre code personnel, reçu par e-mail de l’association.</p>
                    {champEmail}
                    <span style={{ ...label, marginTop: 16 }}>Code personnel</span>
                    <input style={{ ...input, letterSpacing: "0.12em", textTransform: "uppercase" }} type="password" autoComplete="current-password" value={code} onChange={(e) => setCode(e.target.value)} placeholder="XXXX-XXXX" />
                    <div style={{ marginTop: 18 }}><button style={btn()} disabled={busy || !code} type="submit">{busy ? "Connexion…" : "Se connecter"}</button></div>
                    <div style={{ marginTop: 16 }}>{lienTexte("Pas encore de code, ou code oublié ? Recevoir un e-mail de connexion", () => setEtape("lien"))}</div>
                </form>
            )}
            {etape === "lien" && (
                <form onSubmit={envoyerLien}>
                    <p style={{ ...muted, marginBottom: 20 }}>Vous recevrez un e-mail avec un lien et un code à usage unique. Une fois connecté, vous pourrez choisir votre code personnel dans votre profil.</p>
                    {champEmail}
                    <div style={{ marginTop: 18 }}><button style={btn()} disabled={busy} type="submit">{busy ? "Envoi…" : "Recevoir l’e-mail de connexion"}</button></div>
                    <div style={{ marginTop: 16 }}>{lienTexte("J’ai un code personnel", () => setEtape("code"))}</div>
                </form>
            )}
            {etape === "otp" && (
                <form onSubmit={verifierOtp}>
                    <p style={{ ...muted, marginBottom: 20 }}>Un e-mail a été envoyé à <strong style={{ color: `var(--ct-C-txt, ${C.txt})` }}>{email}</strong>. Cliquez sur le lien qu’il contient, ou tapez ici le code qu’il indique.</p>
                    <span style={label}>Code reçu par e-mail</span>
                    <input style={{ ...input, letterSpacing: "0.4em", fontSize: 22, textAlign: "center" }} inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} placeholder="••••••" />
                    <div style={{ marginTop: 18, display: "flex", gap: 10, flexWrap: "wrap" }}>
                        <button style={btn()} disabled={busy || otp.length < 6} type="submit">{busy ? "Vérification…" : "Se connecter"}</button>
                        <button style={btn(false)} type="button" onClick={() => { setEtape("code"); setOtp(""); setMsg({ t: "", err: false }) }}>Retour</button>
                    </div>
                </form>
            )}
            <Msg text={msg.t} err={msg.err} />
        </div>
    )
}

// Zone de texte d'article avec boutons de mise en forme : gras, italique, intertitre, puce, emplacement des photos.
// Le texte reste simple (**gras**, _italique_, « ## » intertitre, « - » puce, [photo 2]) et s'affiche mis en forme sur le site.
export function ZoneTexte({ v, set, place, photos, hauteur = 260 }: { v: string; set: (v: string) => void; place?: string; photos?: boolean; hauteur?: number }) {
    const ref = React.useRef<HTMLTextAreaElement>(null)
    const entourer = (avant: string, apres: string, exemple: string) => {
        const t = ref.current; if (!t) return
        const a = t.selectionStart, b = t.selectionEnd, sel = v.slice(a, b) || exemple
        const nv = v.slice(0, a) + avant + sel + apres + v.slice(b)
        set(nv)
        requestAnimationFrame(() => { t.focus(); t.setSelectionRange(a + avant.length, a + avant.length + sel.length) })
    }
    const ligne = (prefixe: string, exemple: string) => {
        const t = ref.current; if (!t) return
        const a = t.selectionStart, debut = v.lastIndexOf("\n", a - 1) + 1
        const contenu = v.slice(debut).split("\n")[0]
        const nv = contenu ? v.slice(0, debut) + prefixe + v.slice(debut) : v.slice(0, debut) + prefixe + exemple + v.slice(debut)
        set(nv)
        requestAnimationFrame(() => { t.focus(); const p = debut + prefixe.length; t.setSelectionRange(p, p + (contenu ? contenu.length : exemple.length)) })
    }
    const inserer = (txt: string) => {
        const t = ref.current; if (!t) return
        const a = t.selectionStart, bloc = (a > 0 && v[a - 1] !== "\n" ? "\n\n" : "") + txt + "\n\n"
        set(v.slice(0, a) + bloc + v.slice(a))
        requestAnimationFrame(() => { t.focus(); t.setSelectionRange(a + bloc.length, a + bloc.length) })
    }
    const b: React.CSSProperties = { ...small(), padding: "6px 10px", fontSize: 14, minWidth: 36 }
    return <div>
        <div role="toolbar" aria-label="Mise en forme" className="acs-em-barre" style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 6 }}>
            <button type="button" style={{ ...b, fontWeight: 800 }} onMouseDown={(e) => e.preventDefault()} onClick={() => entourer("**", "**", "texte en gras")} title="Gras : sélectionnez des mots puis cliquez">G</button>
            <button type="button" style={{ ...b, fontStyle: "italic", fontFamily: "Georgia, serif" }} onMouseDown={(e) => e.preventDefault()} onClick={() => entourer("_", "_", "texte en italique")} title="Italique : sélectionnez des mots puis cliquez">I</button>
            <button type="button" style={b} onMouseDown={(e) => e.preventDefault()} onClick={() => ligne("## ", "Intertitre")} title="Transformer la ligne en intertitre">Intertitre</button>
            <button type="button" style={b} onMouseDown={(e) => e.preventDefault()} onClick={() => ligne("- ", "élément de liste")} title="Transformer la ligne en puce">• Puce</button>
            {photos && <><button type="button" style={b} onMouseDown={(e) => e.preventDefault()} onClick={() => inserer("[photo 2]")} title="Placer la photo 2 ici">+ Photo 2</button>
                <button type="button" style={b} onMouseDown={(e) => e.preventDefault()} onClick={() => inserer("[photo 3]")} title="Placer la photo 3 ici">+ Photo 3</button></>}
        </div>
        <textarea ref={ref} style={{ ...input, minHeight: hauteur, resize: "vertical", lineHeight: 1.55, fontSize: 15 }} maxLength={60000} value={v} onChange={(e) => set(e.target.value)} placeholder={place} />
        <p style={{ ...muted, fontSize: 12.5, marginTop: 6 }}>Sélectionnez des mots puis cliquez sur G (gras) ou I (italique). Une ligne vide sépare les paragraphes.</p>
    </div>
}

// ---------- Contribuer › Proposer un article ----------
// L'adhérent dépose un brouillon (jamais publié directement) ; le bureau le relit dans
// Administration › Site et boutique › Articles et coche « Publié ». Photos dans le dossier « propositions/ ».
type Proposition = { id?: string; titre: string; chapo: string; corps: string; photo_url?: string | null; photo2_url?: string | null; legende2?: string; photo3_url?: string | null; legende3?: string; auteur_nom: string; publie?: boolean; slug?: string; message_bureau?: string | null; cree_le?: string }
// téléphone : boutons du haut à parts égales, actions en pleine largeur, sections de discussion sur une ligne qui défile,
// sous-onglets et barres d'outils à parts égales
export const CSS_MOBILE = `@media (max-width: 640px) {
.acs-em .acs-em-duo { width: 100%; flex-wrap: nowrap !important; }
.acs-em .acs-em-duo > * { flex: 1 1 auto; text-align: center; justify-content: center; }
.acs-em .acs-em-action { width: 100%; justify-content: center; }
.acs-em .acs-em-defile { flex-wrap: nowrap !important; overflow-x: auto; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
.acs-em .acs-em-defile::-webkit-scrollbar { display: none; }
.acs-em .acs-em-defile > * { flex: none; white-space: nowrap; }
.acs-em [role="tablist"].acs-em-sous > * { flex: 1 1 auto; }
.acs-em .acs-em-barre { display: grid !important; grid-template-columns: repeat(3, minmax(0, 1fr)); }
.acs-em .acs-em-nombre { max-width: none !important; }
}`

function ProposerArticle({ moi }: { moi: Adherent }) {
    const client = sb()!
    const signature = [moi.prenom, moi.nom].filter(Boolean).join(" ")
    const vide = (): Proposition => ({ titre: "", chapo: "", corps: "", photo_url: null, photo2_url: null, legende2: "", photo3_url: null, legende3: "", auteur_nom: signature })
    const [f, setF] = React.useState<Proposition>(vide())
    const [mes, setMes] = React.useState<Proposition[] | null>(null)
    const [msg, setMsg] = React.useState({ t: "", err: false })
    const charger = () => client.from("articles").select("id,titre,chapo,corps,photo_url,photo2_url,legende2,photo3_url,legende3,auteur_nom,publie,slug,message_bureau,cree_le").eq("propose_par", moi.email.toLowerCase()).order("cree_le", { ascending: false }).then(({ data }: any) => setMes(data ?? []))
    React.useEffect(() => { charger() }, [])
    const set = (k: keyof Proposition, v: any) => setF((x) => ({ ...x, [k]: v }))
    const envoyer = async () => {
        if (f.titre.trim().length < 2) return setMsg({ t: "Donnez un titre à votre article.", err: true })
        if (f.corps.trim().length < 200) return setMsg({ t: "Le texte paraît bien court : quelques paragraphes au moins (200 caractères).", err: true })
        const row = { titre: f.titre.trim(), chapo: f.chapo.trim() || null, corps: f.corps.trim(), photo_url: f.photo_url || null, photo2_url: f.photo2_url || null, legende2: f.legende2?.trim() || null, photo3_url: f.photo3_url || null, legende3: f.legende3?.trim() || null, auteur_nom: f.auteur_nom.trim() || signature }
        const { error } = f.id ? await client.from("articles").update(row).eq("id", f.id) : await client.from("articles").insert({ ...row, propose_par: moi.email.toLowerCase(), publie: false, ordre: 500 })
        if (error) return setMsg({ t: "Envoi impossible : " + error.message, err: true })
        setMsg({ t: f.id ? "Proposition modifiée." : "Merci ! Votre article est transmis au bureau, qui le relira avant publication.", err: false })
        setF(vide()); charger(); try { window.scrollTo({ top: 0, behavior: "smooth" }) } catch (e) {}
    }
    const retirer = async (p: Proposition) => {
        if (!window.confirm(`Retirer votre proposition « ${p.titre} » ?`)) return
        const { error } = await client.from("articles").delete().eq("id", p.id)
        if (error) return setMsg({ t: error.message, err: true })
        if (f.id === p.id) setF(vide()); charger()
    }
    const ch: React.CSSProperties = { ...input, fontSize: 15 }
    return <>
        <div style={box}>
            <h3 style={{ ...h2, fontSize: 22, margin: "0 0 6px" }}>{f.id ? "Modifier ma proposition" : "Proposer un article"}</h3>
            <p style={{ ...muted, fontSize: 14, margin: "0 0 16px" }}>Une culture réussie, un semis, une sortie, un voyage, une visite de jardin… Partagez-le ! Le bureau relit chaque proposition avant de la publier dans la page Cultiver du site (et peut-être dans le semestriel).</p>
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
                <div><span style={label}>Titre</span><input style={ch} value={f.titre} maxLength={160} onChange={(e) => set("titre", e.target.value)} placeholder="Mes Lithops en serre froide" /></div>
                <div><span style={label}>En deux phrases (résumé affiché sur la carte)</span><textarea style={{ ...ch, minHeight: 70, resize: "vertical" }} maxLength={600} value={f.chapo} onChange={(e) => set("chapo", e.target.value)} /></div>
                <div><span style={label}>Photo principale</span><FichierForm v={f.photo_url} set={(v: any) => set("photo_url", v)} dossier="propositions" accept="image/*" taille={1600} /></div>
                <div><span style={label}>Votre texte</span>
                    <ZoneTexte v={f.corps} set={(v) => set("corps", v)} photos place="Écrivez librement, une ligne vide entre les paragraphes." /></div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14 }}>
                    <div><span style={label}>Photo 2 (facultatif)</span><FichierForm v={f.photo2_url} set={(v: any) => set("photo2_url", v)} dossier="propositions" accept="image/*" taille={1600} />{f.photo2_url && <input style={{ ...ch, marginTop: 8 }} placeholder="Légende" value={f.legende2 || ""} onChange={(e) => set("legende2", e.target.value)} />}</div>
                    <div><span style={label}>Photo 3 (facultatif)</span><FichierForm v={f.photo3_url} set={(v: any) => set("photo3_url", v)} dossier="propositions" accept="image/*" taille={1600} />{f.photo3_url && <input style={{ ...ch, marginTop: 8 }} placeholder="Légende" value={f.legende3 || ""} onChange={(e) => set("legende3", e.target.value)} />}</div>
                </div>
                <div><span style={label}>Signature</span><input style={{ ...ch, maxWidth: 360 }} value={f.auteur_nom} onChange={(e) => set("auteur_nom", e.target.value)} /></div>
                <p style={{ ...muted, fontSize: 12.5 }}>Merci de n’envoyer que vos propres photos, sans personne reconnaissable sans son accord.</p>
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}>
                <button className="acs-em-action" style={btn()} onClick={envoyer}>{f.id ? "Enregistrer les modifications" : "Envoyer au bureau"}</button>
                {f.id && <button style={btn(false)} onClick={() => { setF(vide()); setMsg({ t: "", err: false }) }}>Annuler</button>}
            </div>
            <Msg t={msg.t} err={msg.err} />
        </div>
        {mes && mes.length > 0 && <div style={box}>
            <span style={label}>Mes propositions</span>
            {mes.map((p) => <div key={p.id} style={{ display: "flex", gap: 12, alignItems: "center", padding: "10px 0", borderTop: `1px solid var(--cl-C-line, ${C.line})`, flexWrap: "wrap" }}>
                <div style={{ flex: "1 1 240px", minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>{p.titre}</div>
                    <div style={{ fontSize: 13, color: p.publie ? `var(--ct-C-accent, ${C.accent})` : `var(--ct-C-mute, ${C.mute})` }}>{p.publie ? "Publié sur le site" : "En relecture par le bureau"} · envoyé le {p.cree_le ? new Date(p.cree_le).toLocaleDateString("fr-FR") : ""}</div>
                    {p.message_bureau && <div style={{ fontSize: 13.5, marginTop: 4, borderLeft: `3px solid var(--cl-C-accent, ${C.accent})`, paddingLeft: 8 }}>Message du bureau : {p.message_bureau}</div>}
                </div>
                {p.publie ? <a href={`/article#${p.slug}`} style={{ ...small(), textDecoration: "none" }}>Voir l’article</a>
                    : <div style={{ display: "flex", gap: 8 }}><button style={small()} onClick={() => { setF({ ...vide(), ...p, chapo: p.chapo || "", legende2: p.legende2 || "", legende3: p.legende3 || "" }); setMsg({ t: "", err: false }); try { window.scrollTo({ top: 0, behavior: "smooth" }) } catch (e) {} }}>Modifier</button><button style={small(true)} onClick={() => retirer(p)}>Retirer</button></div>}
            </div>)}
        </div>}
    </>
}

// ---------- Tableau de bord ----------
const ONGLETS = ["accueil", "profil", "collection", "sondages", "article", "discussion", "annuaire"] as const
type O = typeof ONGLETS[number]
const lireHash = (): O => { const h = (typeof window !== "undefined" ? window.location.hash.slice(1) : "") as O; return ONGLETS.includes(h) ? h : "accueil" }

function Tableau({ moi, lienSemestriels }: { moi: Adherent; lienSemestriels: string }) {
    React.useEffect(() => {
        try {
            if (location.hash === "#galerie") { location.replace("/galerie"); return }
            if (location.hash === "#evenements") { location.replace("/agenda"); return }
            const r = sessionStorage.getItem("acs-retour"); if (r) { sessionStorage.removeItem("acs-retour"); location.replace(r) }
        } catch (e) {}
    }, [])
    const client = sb()!
    const [onglet, setO] = React.useState<O>(lireHash())
    // téléphone : sans rubrique demandée dans l'adresse, on affiche d'abord la liste des rubriques
    const [ouvert, setOuvert] = React.useState(() => typeof window !== "undefined" && !!window.location.hash)
    const admin = moi.role === "admin"
    // rubrique demandée par l’adresse : changement d’ancre, ou lien du menu « Membres » vers cette même page (sans ancre = vue d’ensemble)
    React.useEffect(() => {
        const f = () => { setO(lireHash()); setOuvert(!!location.hash) }
        const nav: any = (window as any).navigation
        window.addEventListener("hashchange", f); nav?.addEventListener?.("currententrychange", f)
        return () => { window.removeEventListener("hashchange", f); nav?.removeEventListener?.("currententrychange", f) }
    }, [])
    const setOnglet = (o: O) => { setO(o); try { history.replaceState(null, "", o === "accueil" ? location.pathname : "#" + o) } catch (e) {} }
    const [aRepondre, setARepondre] = React.useState(0)
    React.useEffect(() => { compterSondages().then(setARepondre) }, [onglet])
    const [nonLus, setNonLus] = React.useState(0)
    React.useEffect(() => {
        if (onglet === "discussion") { setNonLus(0); return }
        // « déjà lu » gardé dans la base : le même sur tous les appareils
        client.rpc("discussion_non_lus").then(({ data, error }: any) => setNonLus(error ? 0 : Number(data) || 0))
    }, [onglet])
    const rubriques: Rubrique[] = [
        { k: "accueil", titre: "Vue d’ensemble", desc: "Adhésion, prochains rendez-vous", icone: "accueil" },
        { k: "profil", titre: "Mon profil", desc: "Coordonnées, préférences, historique", icone: "profil" },
        { k: "collection", titre: "Ma collection", desc: "Mes plantes, échanges et graines", icone: "plante" },
        { k: "contribuer", titre: "Contribuer", desc: "Sondages, proposer un article", icone: "contribuer", badge: aRepondre || undefined, sous: [["sondages", "Sondages"], ["article", "Proposer un article"]] },
        { k: "discussion", titre: "Discussion", desc: "Échanger entre adhérents", icone: "discussion", badge: nonLus || undefined },
        { k: "annuaire", titre: "Annuaire", desc: "Trouver un adhérent près de chez soi", icone: "annuaire" },
    ]
    return (
        <div className="acs-em" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <style>{CSS_MOBILE}</style>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <div>
                    <h2 style={{ ...h2, marginBottom: 2 }}>Bonjour{moi.prenom ? " " + moi.prenom : ""}</h2>
                    <p style={muted}>{moi.email}{admin ? " · administrateur" : ""}</p>
                </div>
                <div className="acs-em-duo" style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    {admin && <a href="/admin" style={{ ...btn(), textDecoration: "none" }}>Administration</a>}
                    <button style={btn(false)} onClick={() => client.auth.signOut()}>Se déconnecter</button>
                </div>
            </div>
            <NavSections rubriques={rubriques} actif={ouvert ? (onglet === "sondages" || onglet === "article" ? "contribuer" : onglet) : null} sousActif={onglet} choisirSous={(k) => setOnglet(k as O)}
                choisir={(k) => { if (k) { setOnglet((k === "contribuer" ? "sondages" : k) as O); setOuvert(true); window.scrollTo({ top: 0, behavior: "smooth" }) } else { setOuvert(false); setOnglet("accueil") } }} etroit={false}>
            {onglet === "accueil" && <VueEnsemble moi={moi} aller={(o: O) => { setOnglet(o); setOuvert(true) }} />}
            {onglet === "profil" && <><Profil moi={moi} /><Historique moi={moi} /></>}
            {onglet === "sondages" && <Sondages moi={moi} />}
            {onglet === "article" && <ProposerArticle moi={moi} />}
            {onglet === "discussion" && <Discussion moi={moi} />}
            {onglet === "annuaire" && <Annuaire />}
            {onglet === "collection" && <ErreurChargement><React.Suspense fallback={<div style={{ ...box, textAlign: "center" }}><p style={muted}>Chargement de la collection…</p></div>}><Collection client={sb()} email={moi.email} auteur={[moi.prenom, moi.nom ? moi.nom.charAt(0).toUpperCase() + "." : ""].filter(Boolean).join(" ") || moi.email.split("@")[0]} /></React.Suspense></ErreurChargement>}
            </NavSections>
        </div>
    )
}

// ---------- Sondages : les adhérents répondent ----------
export type Question = { id: string; intitule: string; type: "unique" | "multiple" | "nombre" | "texte"; options?: string[]; obligatoire?: boolean }
const ouvertAujourdhui = (s: any) => s.ouvert && (!s.cloture_le || s.cloture_le >= new Date().toISOString().slice(0, 10))
// Adresse du membre connecté : sert à ne lire que ses propres lignes (un administrateur voit toutes celles des autres)
async function monEmail(): Promise<string> {
    const { data } = await sb()!.auth.getSession()
    return (data?.session?.user?.email || "").trim()
}
const filtreEmail = (e: string) => e.replace(/([\\%_])/g, "\\$1")
async function compterSondages(): Promise<number> {
    return partage("sondages-a-faire", compterSondagesBase, 4000)
}
async function compterSondagesBase(): Promise<number> {
    const c = sb(); if (!c) return 0
    const em = filtreEmail(await monEmail())
    const [{ data: so }, { data: re }] = await Promise.all([c.from("sondages").select("id,ouvert,cloture_le"), c.from("reponses").select("sondage_id").ilike("email", em)])
    const faits = new Set((re ?? []).map((r: any) => r.sondage_id))
    return (so ?? []).filter((x: any) => ouvertAujourdhui(x) && !faits.has(x.id)).length
}

function SondagesEnCours({ aller }: { aller: (o: any) => void }) {
    const [n, setN] = React.useState(0)
    React.useEffect(() => { compterSondages().then(setN) }, [])
    if (!n) return null
    return (
        <div style={{ ...box, borderColor: `var(--cl-C-accent, ${C.accent})`, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
            <div><span style={label}>Sondage</span><p style={{ margin: 0, fontSize: 17 }}>{n > 1 ? `${n} sondages attendent votre réponse.` : "Un sondage attend votre réponse."}</p></div>
            <button style={btn()} onClick={() => aller("sondages")}>Répondre</button>
        </div>
    )
}

function Sondages({ moi }: { moi: Adherent }) {
    const client = sb()!
    const [liste, setListe] = React.useState<any[] | null>(null)
    const [mes, setMes] = React.useState<Record<string, any>>({})
    const [evts, setEvts] = React.useState<Record<string, any>>({})
    const [ouvert, setOuvert] = React.useState<string | null>(null)
    const charger = React.useCallback(async () => {
        const [{ data: so }, { data: re }] = await Promise.all([client.from("sondages").select("*").order("cree_le", { ascending: false }), client.from("reponses").select("*").ilike("email", filtreEmail(moi.email))])
        const l = (so ?? []).filter(ouvertAujourdhui)
        setListe(l); setMes(Object.fromEntries((re ?? []).map((r: any) => [r.sondage_id, r])))
        const ids = l.map((x: any) => x.evenement_id).filter(Boolean)
        if (ids.length) { const { data: ev } = await client.from("evenements").select("id,titre,date_label").in("id", ids); setEvts(Object.fromEntries((ev ?? []).map((e: any) => [e.id, e]))) }
    }, [])
    React.useEffect(() => { charger() }, [charger])
    if (!liste) return <div style={box}><Squelette lignes={4} /></div>
    if (!liste.length) return <div style={box}><p style={muted}>Aucun sondage en cours pour le moment.</p></div>
    return (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 16 }}>
            {liste.map((so) => {
                const rep = mes[so.id]
                const evt = so.evenement_id && evts[so.evenement_id]
                const deplie = ouvert === so.id || (!rep && liste.length === 1)
                return (
                    <div key={so.id} style={{ ...box, borderColor: rep ? `var(--cl-C-line, ${C.line})` : `var(--cl-C-accent, ${C.accent})` }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
                            <div style={{ minWidth: 0 }}>
                                {evt && <span style={label}>{evt.date_label} · {evt.titre}</span>}
                                <h3 style={{ ...h2, fontSize: 22, margin: "2px 0 6px" }}>{so.titre}</h3>
                                {so.description && <p style={{ margin: "0 0 6px", whiteSpace: "pre-wrap", opacity: 0.9 }}>{so.description}</p>}
                                <p style={{ ...muted, fontSize: 13 }}>{so.cloture_le ? `Réponses jusqu’au ${dateFr(so.cloture_le)}. ` : ""}{rep ? `Vous avez répondu le ${dateFr(rep.maj_le)}.` : "Vous n’avez pas encore répondu."}</p>
                            </div>
                            {!deplie && <button style={btn(!rep)} onClick={() => setOuvert(so.id)}>{rep ? "Modifier ma réponse" : "Répondre"}</button>}
                        </div>
                        {deplie && <FormulaireSondage so={so} rep={rep} moi={moi} fini={() => { setOuvert(null); charger() }} />}
                        {so.resultats_visibles && rep && !deplie && <ResultatsSondage so={so} />}
                    </div>
                )
            })}
        </div>
    )
}

function FormulaireSondage({ so, rep, moi, fini }: { so: any; rep: any; moi: Adherent; fini: () => void }) {
    const client = sb()!
    const questions: Question[] = so.questions || []
    const [v, setV] = React.useState<Record<string, any>>(rep?.valeurs || {})
    const [msg, setMsg] = React.useState({ t: "", err: false })
    const [occupe, setOccupe] = React.useState(false)
    const set = (id: string, x: any) => setV({ ...v, [id]: x })
    const envoyer = async () => {
        for (const q of questions) {
            const x = v[q.id]
            if (q.obligatoire && (x == null || x === "" || (Array.isArray(x) && !x.length))) return setMsg({ t: `Merci de répondre à « ${q.intitule} ».`, err: true })
            if (q.type === "nombre" && x !== undefined && x !== "" && !/^\d+([.,]\d+)?$/.test(String(x))) return setMsg({ t: `« ${q.intitule} » attend un nombre.`, err: true })
        }
        setOccupe(true)
        const { error } = await client.from("reponses").upsert({ sondage_id: so.id, email: moi.email.toLowerCase(), valeurs: v, maj_le: new Date().toISOString() }, { onConflict: "sondage_id,email" })
        setOccupe(false)
        if (error) return setMsg({ t: /row-level|policy/i.test(error.message) ? "Ce sondage est clos." : error.message, err: true })
        fini()
    }
    const choix = (q: Question, o: string) => {
        const multi = q.type === "multiple"
        const actif = multi ? (v[q.id] || []).includes(o) : v[q.id] === o
        return (
            <label key={o} style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer", padding: "8px 12px", border: `1px solid ${actif ? `var(--cl-C-accent, ${C.accent})` : `var(--cl-C-line, ${C.line})`}`, background: actif ? "var(--cb-rgba-155-189-138-0p12, rgba(155,189,138,0.12))" : "transparent" }}>
                <input type={multi ? "checkbox" : "radio"} name={so.id + q.id} checked={actif} onChange={() => set(q.id, multi ? (actif ? (v[q.id] || []).filter((y: string) => y !== o) : [...(v[q.id] || []), o]) : o)} style={{ width: 18, height: 18, accentColor: `var(--cb-C-accent, ${C.accent})` }} />{o}
            </label>
        )
    }
    return (
        <div style={{ marginTop: 18, borderTop: `1px solid var(--cl-C-line, ${C.line})`, paddingTop: 18, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 20 }}>
            {questions.map((q) => (
                <div key={q.id}>
                    <span style={{ display: "block", fontWeight: 600, marginBottom: 8 }}>{q.intitule}{q.obligatoire ? " *" : ""}{q.type === "multiple" ? <span style={{ color: `var(--ct-C-mute, ${C.mute})`, fontWeight: 400, fontSize: 13 }}> (plusieurs choix possibles)</span> : null}</span>
                    {(q.type === "unique" || q.type === "multiple") && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 8 }}>{(q.options || []).map((o) => choix(q, o))}</div>}
                    {q.type === "nombre" && <input className="acs-em-nombre" style={{ ...input, maxWidth: 160 }} inputMode="decimal" value={v[q.id] ?? ""} onChange={(e) => set(q.id, e.target.value)} />}
                    {q.type === "texte" && <textarea style={{ ...input, minHeight: 80, resize: "vertical" }} value={v[q.id] ?? ""} onChange={(e) => set(q.id, e.target.value)} />}
                </div>
            ))}
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button className="acs-em-action" style={btn()} disabled={occupe} onClick={envoyer}>{occupe ? "Envoi…" : rep ? "Enregistrer ma réponse" : "Envoyer ma réponse"}</button>
                {rep && <button style={btn(false)} onClick={fini}>Annuler</button>}
            </div>
            <Msg text={msg.t} err={msg.err} />
        </div>
    )
}

function ResultatsSondage({ so, detail }: { so: any; detail?: boolean }) {
    const [r, setR] = React.useState<any>(null)
    const [err, setErr] = React.useState("")
    React.useEffect(() => { sb()!.rpc("resultats_sondage", { s: so.id }).then(({ data, error }: any) => error ? setErr(error.message) : setR(data)) }, [so.id, so.questions])
    if (err) return <p style={{ ...muted, fontSize: 13, marginTop: 12 }}>{err}</p>
    if (!r) return null
    const qs: Question[] = so.questions || []
    return (
        <div style={{ marginTop: 18, borderTop: `1px solid var(--cl-C-line, ${C.line})`, paddingTop: 14, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 16, maxWidth: 720 }}>
            <span style={{ ...label, margin: 0 }}>Résultats · {r.participants} réponse{r.participants > 1 ? "s" : ""}</span>
            {qs.map((q) => {
                const t = r.questions?.[q.id] || {}
                if (q.type === "unique" || q.type === "multiple") {
                    const max = Math.max(1, ...(q.options || []).map((o) => t[o] || 0))
                    return (
                        <div key={q.id}>
                            <div style={{ fontWeight: 600, marginBottom: 6 }}>{q.intitule}</div>
                            {(q.options || []).map((o) => (
                                <div key={o} style={{ display: "grid", gridTemplateColumns: "minmax(90px, 160px) 1fr 40px", alignItems: "center", gap: 10, fontSize: 14, margin: "4px 0" }}>
                                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{o}</span>
                                    <span style={{ height: 10, background: `var(--cb-C-line, ${C.line})` }}><span style={{ display: "block", height: "100%", width: `${((t[o] || 0) / max) * 100}%`, background: `var(--cb-C-accent, ${C.accent})` }} /></span>
                                    <span style={{ textAlign: "right" }}>{t[o] || 0}</span>
                                </div>
                            ))}
                        </div>
                    )
                }
                if (q.type === "nombre") return <div key={q.id}><span style={{ fontWeight: 600 }}>{q.intitule}</span> : total <strong>{(t.total ?? 0).toLocaleString("fr-FR")}</strong> <span style={{ color: `var(--ct-C-mute, ${C.mute})`, fontSize: 13 }}>({t.reponses ?? 0} réponse(s))</span></div>
                return detail ? null : <div key={q.id} style={{ color: `var(--ct-C-mute, ${C.mute})`, fontSize: 14 }}>{q.intitule} : {t.reponses ?? 0} réponse(s) écrite(s), consultables par le bureau.</div>
            })}
        </div>
    )
}

// ---------- Événements : s'inscrire aux sorties de l'agenda ----------
// ---------- Billet d'un événement (QR code à présenter à l'entrée) ----------
const SITE = "https://acs-armorique-cactus-succulentes.framer.website"
const qrBillet = (code: string, taille = 220) => `https://api.qrserver.com/v1/create-qr-code/?size=${taille}x${taille}&margin=8&data=${encodeURIComponent(`${SITE}/admin?billet=${code}`)}`
function Billet({ r, e }: { r: any; e: any }) {
    const client = sb()!
    const [etat, setEtat] = React.useState("")
    const pers = `${r.nb_personnes || 1} personne${(r.nb_personnes || 1) > 1 ? "s" : ""}`
    const prix = r.montant > 0 ? `${euros(r.montant)} · ${r.statut === "en_attente" ? "à régler sur place" : "réglé"}` : "Gratuit"
    const renvoyer = async () => { setEtat("Envoi…"); const { data, error } = await client.functions.invoke("billet", { body: { id: r.id } }); setEtat(!error && data?.ok ? "Billet envoyé par e-mail." : "Envoi impossible : " + (data?.erreur || error?.message)) }
    const imprimer = () => {
        const w = window.open("", "_blank", "width=480,height=640")
        if (!w) return
        w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Billet ${r.billet}</title></head><body style="font-family:Arial,sans-serif;text-align:center;padding:30px"><div style="border:2px dashed #4f7a3c;padding:24px;max-width:380px;margin:0 auto"><p style="letter-spacing:2px;color:#4f7a3c;font-size:12px;margin:0">A.C.S. · BILLET</p><h2 style="font-family:Georgia,serif;margin:8px 0">${e.titre}</h2><p style="margin:0">${[e.date_label, e.heure].filter(Boolean).join(" · ")}</p>${e.lieu ? `<p style="color:#666;margin:4px 0 0">${e.lieu}</p>` : ""}<img src="${qrBillet(r.billet, 260)}" width="220" height="220" style="margin:14px auto;display:block" onload="setTimeout(()=>print(),200)"><p style="font-family:monospace;font-size:20px;letter-spacing:2px;margin:0">${r.billet}</p><p>${pers} · ${prix}</p></div></body></html>`)
        w.document.close()
    }
    return (
        <div style={{ border: `2px dashed var(--cl-C-accent, ${C.accent})`, padding: 18, display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap", marginTop: 4 }}>
            <img src={qrBillet(r.billet)} alt={`QR code du billet ${r.billet}`} width={160} height={160} style={{ background: "var(--cb-ffffff, #fff)", display: "block", flex: "none" }} />
            <div style={{ flex: "1 1 200px", minWidth: 0 }}>
                <span style={label}>Votre billet</span>
                <div style={{ fontFamily: "monospace", fontSize: 22, letterSpacing: 2, margin: "4px 0 6px" }}>{r.billet}</div>
                <div>{pers} · {prix}</div>
                <div style={{ ...muted, fontSize: 13, marginTop: 6 }}>À présenter à l’entrée, sur votre téléphone ou imprimé.{r.scanne_le ? ` Utilisé le ${dateFr(r.scanne_le, true)}.` : ""}</div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
                    <button style={small()} onClick={imprimer}>Imprimer</button>
                    <button style={small()} onClick={renvoyer}>Recevoir par e-mail</button>
                </div>
                {etat && <div style={{ fontSize: 13, marginTop: 8, color: `var(--ct-C-mute, ${C.mute})` }}>{etat}</div>}
            </div>
        </div>
    )
}

// écran étroit (téléphone) : les boutons passent sous le texte
function useEcranEtroit(max = 640) {
    const q = typeof window !== "undefined" && window.matchMedia ? window.matchMedia(`(max-width: ${max}px)`) : null
    const [etroit, setEtroit] = React.useState(!!q?.matches)
    React.useEffect(() => { if (!q) return; const f = () => setEtroit(q.matches); f(); q.addEventListener?.("change", f); return () => q.removeEventListener?.("change", f) }, [])
    return etroit
}

// pavé date à gauche des sorties (agenda)
const MOIS_COURT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."]
const JOUR_COURT = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."]
// --- Itinéraire et « Ajouter à mon agenda » pour un événement ---
// L’heure saisie est un texte libre (« 14 h », « 9 h 30 – 18 h ») : on en tire le début et la fin ; sans heure, l’événement est sur la journée.
function creneauEvenement(e: any) {
    if (!e?.date_debut) return null
    const [y, m, d] = String(e.date_debut).slice(0, 10).split("-").map(Number)
    const fin = e.date_fin ? String(e.date_fin).slice(0, 10).split("-").map(Number) : [y, m, d]
    const h = [...String(e.heure || "").matchAll(/(\d{1,2})\s*[hH:]\s*(\d{2})?/g)].map((x) => [Number(x[1]), Number(x[2] || 0)])
    return { y, m, d, fin, debut: h[0] || null, finH: h[1] || (h[0] ? [Math.min(23, h[0][0] + 2), h[0][1]] : null) }
}
// heure de Paris → instant UTC (gère l’heure d’été)
function parisUTC(y: number, m: number, d: number, hh: number, mi: number) {
    const g = Date.UTC(y, m - 1, d, hh, mi)
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(g)).map((x) => [x.type, x.value]))
    const vu = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute))
    return new Date(g - (vu - g))
}
const p2 = (n: number) => String(n).padStart(2, "0")
const jourCompact = (y: number, m: number, d: number) => `${y}${p2(m)}${p2(d)}`
const lendemain = (y: number, m: number, d: number) => { const t = new Date(Date.UTC(y, m - 1, d + 1)); return [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()] }
const utcCompact = (t: Date) => t.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z"
function liensAgenda(e: any) {
    const c = creneauEvenement(e); if (!c) return null
    const titre = `${e.titre} · ACS`, lieu = e.adresse || e.lieu || "", details = [e.description || "", "Armorique Cactus Succulentes : " + (typeof location !== "undefined" ? location.origin + "/agenda" : "")].filter(Boolean).join("\n\n")
    let gDates: string, oDebut: string, oFin: string, ics: string[], journee = !c.debut
    if (journee) {
        const [fy, fm, fd] = lendemain(c.fin[0], c.fin[1], c.fin[2])
        gDates = `${jourCompact(c.y, c.m, c.d)}/${jourCompact(fy, fm, fd)}`
        oDebut = `${c.y}-${p2(c.m)}-${p2(c.d)}`; oFin = `${fy}-${p2(fm)}-${p2(fd)}`
        ics = [`DTSTART;VALUE=DATE:${jourCompact(c.y, c.m, c.d)}`, `DTEND;VALUE=DATE:${jourCompact(fy, fm, fd)}`]
    } else {
        const a = parisUTC(c.y, c.m, c.d, c.debut![0], c.debut![1]), b = parisUTC(c.fin[0], c.fin[1], c.fin[2], c.finH![0], c.finH![1])
        gDates = `${utcCompact(a)}/${utcCompact(b)}`; oDebut = a.toISOString(); oFin = b.toISOString()
        ics = [`DTSTART:${utcCompact(a)}`, `DTEND:${utcCompact(b)}`]
    }
    const q = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join("&")
    const echap = (t: string) => t.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1")
    const contenuIcs = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ACS//Agenda//FR", "BEGIN:VEVENT", `UID:${e.id}@acs-armorique`, `DTSTAMP:${utcCompact(new Date())}`, ...ics, `SUMMARY:${echap(titre)}`, lieu ? `LOCATION:${echap(lieu)}` : "", `DESCRIPTION:${echap(details)}`, "END:VEVENT", "END:VCALENDAR"].filter(Boolean).join("\r\n")
    return {
        google: "https://calendar.google.com/calendar/render?" + q({ action: "TEMPLATE", text: titre, dates: gDates, ctz: "Europe/Paris", details, location: lieu }),
        outlook: "https://outlook.live.com/calendar/0/deeplink/compose?" + q({ path: "/calendar/action/compose", rru: "addevent", subject: titre, startdt: oDebut, enddt: oFin, allday: journee ? "true" : "false", body: details, location: lieu }),
        ics: "data:text/calendar;charset=utf-8," + encodeURIComponent(contenuIcs),
        fichier: `acs-${String(e.titre || "evenement").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.ics`,
    }
}
const ICONE_LIEU = <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" style={{ flex: "none" }}><path d="M8 15s5-4.6 5-8.5A5 5 0 0 0 3 6.5C3 10.4 8 15 8 15z" /><circle cx="8" cy="6.5" r="1.8" /></svg>
const ICONE_AGENDA = <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" style={{ flex: "none" }}><rect x="1.75" y="3" width="12.5" height="11.25" /><path d="M1.75 6.5h12.5M5 1.25V4.5M11 1.25V4.5M8 8.5v4M6 10.5h4" /></svg>
function MenuOutil({ icone, libelle, choix, etroit, styleBouton, contenu }: { icone?: React.ReactNode; libelle?: string; choix: { t: string; href: string; dl?: string }[]; etroit: boolean; styleBouton?: React.CSSProperties; contenu?: React.ReactNode }) {
    const [ouvert, setOuvert] = React.useState(false)
    const ref = React.useRef<HTMLDivElement>(null), menuRef = React.useRef<HTMLDivElement>(null)
    const [decal, setDecal] = React.useState(0)
    // le menu ne doit jamais sortir de l’écran (téléphone) : on le décale vers la gauche si besoin
    React.useLayoutEffect(() => {
        if (!ouvert) { setDecal(0); return }
        const m = menuRef.current; if (!m) return
        const r = m.getBoundingClientRect(), trop = r.right - (window.innerWidth - 12)
        if (trop > 0) setDecal(-trop)
    }, [ouvert])
    React.useEffect(() => {
        if (!ouvert) return
        const clic = (ev: MouseEvent) => { if (ref.current && !ref.current.contains(ev.target as Node)) setOuvert(false) }
        const touche = (ev: KeyboardEvent) => { if (ev.key === "Escape") setOuvert(false) }
        document.addEventListener("mousedown", clic); document.addEventListener("keydown", touche)
        return () => { document.removeEventListener("mousedown", clic); document.removeEventListener("keydown", touche) }
    }, [ouvert])
    return (
        <div ref={ref} style={{ position: "relative", ...(styleBouton ? { display: "inline-flex" } : etroit ? { flex: "1 1 0", minWidth: 0 } : {}) }}>
            <button type="button" aria-haspopup="menu" aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)} style={styleBouton || { ...small(), height: 40, fontSize: 14, padding: "0 14px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, width: etroit ? "100%" : undefined, whiteSpace: "nowrap" }}>
                {contenu ?? <>{icone}{libelle}<span style={{ fontSize: 11, opacity: 0.7 }}>{ouvert ? "▴" : "▾"}</span></>}
            </button>
            {ouvert && <div ref={menuRef} role="menu" style={{ position: "absolute", left: decal, top: "calc(100% + 4px)", maxWidth: "calc(100vw - 24px)", zIndex: 20, minWidth: "100%", background: `var(--cb-C-panel, ${C.panel})`, border: `1px solid var(--cl-C-line, ${C.line})`, boxShadow: "0 10px 30px rgba(0,0,0,0.25)", display: "flex", flexDirection: "column" }}>
                {choix.map((c, i) => <a key={c.t} role="menuitem" href={c.href} {...(c.dl ? { download: c.dl } : { target: "_blank", rel: "noreferrer" })} onClick={() => setOuvert(false)}
                    style={{ padding: "11px 14px", fontSize: 14, color: `var(--ct-C-txt, ${C.txt})`, textDecoration: "none", whiteSpace: "nowrap", borderTop: i ? `1px solid var(--cl-C-line, ${C.line})` : "none" }}>{c.t}</a>)}
            </div>}
        </div>
    )
}
// lieu de la fiche : pastille avec l’icône de trajet ; un clic propose Google Maps, Waze ou Plans vers l’adresse (ou, à défaut, le lieu)
function LieuItineraire({ e, etroit, style }: { e: any; etroit: boolean; style: React.CSSProperties }) {
    const lieu = (e.lieu || "").trim(), adresse = (e.adresse || "").trim()
    if (!lieu && !adresse) return null
    const dest = encodeURIComponent(adresse || lieu)
    return <MenuOutil etroit={etroit} styleBouton={{ ...style, gap: 6, cursor: "pointer", font: "inherit", fontSize: 13, textAlign: "left", border: `1px solid var(--cl-C-line, ${C.line})` }}
        contenu={<><span style={{ display: "inline-flex", color: `var(--ct-C-accent, ${C.accent})` }}>{ICONE_LIEU}</span>{lieu || adresse}</>}
        choix={[
            { t: "Itinéraire avec Google Maps", href: `https://www.google.com/maps/dir/?api=1&destination=${dest}` },
            { t: "Itinéraire avec Waze", href: `https://waze.com/ul?q=${dest}&navigate=yes` },
            { t: "Itinéraire avec Plans (iPhone, Mac)", href: `https://maps.apple.com/?daddr=${dest}` },
        ]} />
}
function OutilsEvenement({ e, etroit }: { e: any; etroit: boolean }) {
    const ag = liensAgenda(e)
    if (!ag) return null
    return (
        <div style={{ display: "flex", gap: 8, marginRight: etroit ? 0 : "auto", ...(etroit ? { flex: "1 1 100%" } : {}) }}>
            {<MenuOutil etroit={etroit} icone={ICONE_AGENDA} libelle="Ajouter à mon agenda" choix={[
                { t: "Google Agenda", href: ag.google },
                { t: "Outlook", href: ag.outlook },
                { t: "Apple, Thunderbird… (fichier .ics)", href: ag.ics, dl: ag.fichier },
            ]} />}
        </div>
    )
}

function PaveDate({ e, vert, etroit }: { e: any; vert: boolean; etroit: boolean }) {
    const cadre: React.CSSProperties = { minWidth: etroit ? 50 : 60, maxWidth: 76, boxSizing: "border-box", textAlign: "center", border: `1px solid ${vert ? `var(--cl-C-accent, ${C.accent})` : `var(--cl-C-line, ${C.line})`}`, padding: "7px 2px", lineHeight: 1.15 }
    const petit: React.CSSProperties = { fontSize: 11, letterSpacing: "0.05em", textTransform: "uppercase", color: vert ? `var(--ct-C-accent, ${C.accent})` : `var(--ct-C-mute, ${C.mute})` }
    if (!e.date_debut) return <div style={cadre}><div style={{ ...petit, fontSize: 10, letterSpacing: 0, padding: "6px 4px", whiteSpace: "normal" }}>{e.date_label || "À venir"}</div></div>
    const d = new Date(e.date_debut + "T12:00:00"); const f = e.date_fin && e.date_fin !== e.date_debut ? new Date(e.date_fin + "T12:00:00") : null
    const autreMois = f && f.getMonth() !== d.getMonth()
    return (
        <div style={cadre} aria-label={e.date_label}>
            <div style={{ ...petit, whiteSpace: "nowrap" }}>{f ? (autreMois ? `${d.getDate()} ${MOIS_COURT[d.getMonth()].replace(".", "")} au` : `${d.getDate()} au`) : JOUR_COURT[d.getDay()]}</div>
            <div style={{ fontFamily: serif, fontSize: etroit ? 22 : 26, fontWeight: 600, color: `var(--ct-C-txt, ${C.txt})`, margin: "2px 0" }}>{(f ?? d).getDate()}</div>
            <div style={petit}>{MOIS_COURT[(f ?? d).getMonth()]}</div>
        </div>
    )
}
// liste « 14 personnes inscrites » ouverte depuis la carte d’un événement
function ListeParticipants({ liste, total }: { liste?: any[] | "…"; total: number }) {
    const titre = `${total} personne${total > 1 ? "s" : ""} inscrite${total > 1 ? "s" : ""}`
    const nom: React.CSSProperties = { display: "inline-flex", alignItems: "center", gap: 6, boxSizing: "border-box", minHeight: 34, padding: "5px 12px", fontSize: 14, background: `var(--cb-C-panel2, ${C.panel2})`, border: `1px solid var(--cl-C-line, ${C.line})` }
    if (!liste || liste === "…") return <div style={{ marginTop: 14, borderTop: `1px solid var(--cl-C-line, ${C.line})`, paddingTop: 12 }}><Squelette lignes={1} /></div>
    const visibles = liste.filter((p: any) => p.moi || (!p.masque && p.nom))
    const caches = liste.filter((p: any) => !p.moi && (p.masque || !p.nom)).reduce((n: number, p: any) => n + (p.personnes || 1), 0)
    return (
        <div style={{ marginTop: 14, borderTop: `1px solid var(--cl-C-line, ${C.line})`, paddingTop: 12 }}>
            <p style={{ margin: "0 0 10px", fontSize: 12, letterSpacing: "0.12em", textTransform: "uppercase", color: `var(--ct-C-mute, ${C.mute})` }}>{titre}</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {visibles.map((p: any, i: number) => <span key={i} style={{ ...nom, ...(p.moi ? { border: `1px solid var(--cl-C-accent, ${C.accent})` } : {}) }}>{p.moi ? "Vous" : p.nom}{p.personnes > 1 && <span style={{ fontSize: 12.5, color: `var(--ct-C-mute, ${C.mute})` }}>· {p.personnes} pers.</span>}</span>)}
            </div>
            {caches > 0 && <p style={{ margin: "10px 0 0", fontSize: 13, color: `var(--ct-C-mute, ${C.mute})` }}>{visibles.length ? "… et " : ""}{caches} {visibles.length ? "autre" : "personne"}{caches > 1 ? "s" : ""} {visibles.length ? `personne${caches > 1 ? "s" : ""} ` : ""}qui préfère{caches > 1 ? "nt" : ""} ne pas apparaître.</p>}
        </div>
    )
}

export function Evenements({ moi }: { moi: any }) {
    const etroit = useEcranEtroit()
    const client = sb()!
    // agenda de la dernière visite : affiché tout de suite, rafraîchi juste après
    const cleAgenda = clientDemo ? "" : "agenda:" + (memoLire<string>("derniere-session") || "")
    const vu = cleAgenda ? memoLire<any>(cleAgenda) : null
    const [evts, setEvts] = React.useState<any[] | null>(vu?.evts ?? null)
    const [mes, setMes] = React.useState<any[]>(vu?.mes ?? [])
    const [prises, setPrises] = React.useState<Record<string, number>>(vu?.prises ?? {})
    const [nb, setNb] = React.useState<Record<string, number>>({})
    const [msg, setMsg] = React.useState<Record<string, { t: string; err: boolean }>>({})
    const [sondagesEvt, setSondagesEvt] = React.useState<Record<string, boolean>>({})
    const [ouvert, setOuvert] = React.useState<Record<string, boolean>>({})
    // nombre de personnes inscrites par événement (une seule lecture) et listes des participants (lues au clic)
    const [inscrits, setInscrits] = React.useState<Record<string, number>>(vu?.inscrits ?? {})
    const [listes, setListes] = React.useState<Record<string, any[] | "…">>({})
    const [listeOuverte, setListeOuverte] = React.useState<Record<string, boolean>>({})
    const [compteOk, setCompteOk] = React.useState<boolean>(vu?.inscrits ? true : false)
    React.useEffect(() => { client.from("sondages").select("evenement_id").not("evenement_id", "is", null).then(({ data }: any) => setSondagesEvt(Object.fromEntries((data ?? []).map((x: any) => [x.evenement_id, true])))) }, [])
    const charger = React.useCallback(async () => {
        const auj = new Date().toISOString().slice(0, 10)
        // événements, mes inscriptions et places prises : demandés en même temps, pas l’un après l’autre
        const em = await monEmail()
        const [{ data }, { data: m }] = await Promise.all([
            client.from("evenements").select("*").order("date_debut", { ascending: true, nullsFirst: false }),
            em ? client.from("inscriptions").select("*").ilike("email", filtreEmail(em)).order("cree_le", { ascending: false }) : Promise.resolve({ data: [] }),
        ])
        const futurs = (data ?? []).filter((e: any) => e.publie !== false && (!e.date_debut || e.date_debut >= auj))
        setEvts(futurs)
        const mien = (m ?? []).filter((r: any) => r.evenement_id && r.statut !== "abandonne")
        setMes(mien)
        const p: Record<string, number> = {}
        const ins: Record<string, number> = {}
        const r = await client.rpc("inscrits_par_evenement")
        if (!r.error) { for (const x of r.data ?? []) { ins[x.evenement_id] = x.personnes; p[x.evenement_id] = x.personnes } }
        else await Promise.all(futurs.filter((e: any) => e.inscription_ouverte && e.places).map(async (e: any) => { const { data: n } = await client.rpc("places_prises", { evt: e.id }); p[e.id] = n ?? 0 }))
        setPrises(p); setInscrits(ins); setListes({}); setCompteOk(!r.error)
        if (!clientDemo) { const k = "agenda:" + em.toLowerCase(); memoEcrire("derniere-session", em.toLowerCase()); memoEcrire(k, { evts: futurs, mes: mien, prises: p, inscrits: ins }) }
    }, [])
    React.useEffect(() => { charger() }, [charger])
    const inscrire = async (e: any) => {
        const { data, error } = await client.rpc("s_inscrire", { evt: e.id, nb: nb[e.id] ?? 1 })
        let t = error ? error.message : data === "ok" ? (e.prix > 0 ? "Inscription enregistrée, règlement à prévoir sur place." : "Vous êtes inscrit, à bientôt !") : data
        if (!error && data === "ok") {
            // envoi automatique du billet par e-mail
            const { data: ins } = await client.from("inscriptions").select("id").eq("evenement_id", e.id).ilike("email", filtreEmail(await monEmail())).in("statut", ["valide", "en_attente"]).order("cree_le", { ascending: false }).limit(1)
            if (ins?.[0]) { const { data: r, error: er } = await client.functions.invoke("billet", { body: { id: ins[0].id } }); t += !er && r?.ok ? " Votre billet vous a été envoyé par e-mail." : " Votre billet est disponible ci-dessous." }
            setOuvert({ ...ouvert, [e.id]: true })
        }
        setMsg({ ...msg, [e.id]: { t, err: !!error || data !== "ok" } }); charger()
    }
    const basculerListe = async (e: any) => {
        const o = !listeOuverte[e.id]
        setListeOuverte({ ...listeOuverte, [e.id]: o })
        if (o && !listes[e.id]) {
            setListes((l) => ({ ...l, [e.id]: "…" }))
            const { data, error } = await client.rpc("participants_evenement", { evt: e.id })
            setListes((l) => ({ ...l, [e.id]: error ? [] : data ?? [] }))
        }
    }
    const desinscrire = async (e: any) => { if (!window.confirm("Annuler votre inscription ?")) return; await client.rpc("se_desinscrire", { evt: e.id }); setMsg({ ...msg, [e.id]: { t: "Inscription annulée.", err: false } }); charger() }
    if (!evts) return <div style={{ display: "grid", gap: 14 }}>{[0, 1, 2].map((k) => <div key={k} style={box}><Squelette lignes={3} /></div>)}</div>
    return (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 16 }}>
            <TachesBenevoles client={client} moi={moi} seul evenements={evts} />
            {evts.length === 0 && <div style={box}><p style={muted}>Aucune sortie annoncée pour le moment.</p></div>}
            {evts.map((e) => {
                const moiInscrit = mes.find((r) => r.evenement_id === e.id)
                const restantes = e.places ? Math.max(0, e.places - (prises[e.id] ?? 0)) : null
                const enCours = e.inscription_ouverte
                const nbChoisi = nb[e.id] ?? Math.min(2, moiInscrit?.nb_personnes ?? 1)
                const boutonPied: React.CSSProperties = { height: 40, minWidth: 150, padding: "0 18px", display: "inline-flex", alignItems: "center", justifyContent: "center", ...(etroit ? { flex: "1 1 0", minWidth: 0 } : {}) }
                const voirBillet = () => setOuvert({ ...ouvert, [e.id]: !ouvert[e.id] })
                const pastille: React.CSSProperties = { display: "inline-flex", alignItems: "center", boxSizing: "border-box", minHeight: 28, fontSize: 13, padding: "3px 9px", background: `var(--cb-C-panel2, ${C.panel2})`, color: `var(--ct-C-txt, ${C.txt})`, border: "1px solid transparent" }
                const etiquette = (vert: boolean): React.CSSProperties => ({ fontSize: 12, padding: "3px 8px", border: `1px solid ${vert ? `var(--cl-C-accent, ${C.accent})` : `var(--cl-C-line, ${C.line})`}`, color: vert ? `var(--ct-C-accent, ${C.accent})` : `var(--ct-C-mute, ${C.mute})`, whiteSpace: "nowrap", marginBottom: 8 })
                const actions = enCours || moiInscrit?.billet
                // le salon n’a pas d’inscriptions : pas de liste de participants
                const salon = /salon/i.test(e.titre || "")
                const total = inscrits[e.id] ?? (moiInscrit ? moiInscrit.nb_personnes : 0)
                const autres = Math.max(0, total - (moiInscrit?.nb_personnes ?? 0))
                const libelleInscrits = moiInscrit ? `Vous + ${autres} personne${autres > 1 ? "s" : ""}` : restantes != null ? `${total} inscrit${total > 1 ? "s" : ""}` : `${total} personne${total > 1 ? "s" : ""} inscrite${total > 1 ? "s" : ""}`
                return (
                    <div key={e.id} style={{ ...box, padding: etroit ? 16 : 22, display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", columnGap: etroit ? 12 : 18, alignItems: "start", ...(moiInscrit ? { borderLeft: `3px solid var(--cl-C-accent, ${C.accent})` } : {}) }}>
                        <PaveDate e={e} vert={!!moiInscrit} etroit={etroit} />
                        <div>
                            <h3 style={{ ...h2, fontSize: etroit ? 19 : 22, margin: 0 }}>{e.titre}</h3>
                            {moiInscrit ? <p style={{ margin: "4px 0 0", fontSize: 14, color: `var(--ct-C-accent, ${C.accent})` }}>✓ Vous êtes inscrit{moiInscrit.statut === "en_attente" ? " · à régler sur place" : ""}</p>
                                : !enCours && !salon ? <p style={{ margin: "4px 0 0", fontSize: 14, color: `var(--ct-C-mute, ${C.mute})` }}>Inscriptions bientôt</p> : null}
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
                                {e.heure && <span style={pastille}>{e.heure}</span>}
                                <LieuItineraire e={e} etroit={etroit} style={pastille} />
                                <span style={pastille}>{e.prix > 0 ? `${euros(e.prix)} / pers.` : "Gratuit"}</span>
                                {!salon && compteOk && (total > 0 && !(moiInscrit && autres === 0)
                                    ? <button type="button" aria-expanded={!!listeOuverte[e.id]} onClick={() => basculerListe(e)} style={{ ...pastille, display: "inline-flex", alignItems: "center", gap: 6, textAlign: "left", cursor: "pointer", font: "inherit", fontSize: 13, border: `1px solid var(--cl-C-accent, ${C.accent})`, background: listeOuverte[e.id] ? `var(--cb-C-accent, ${C.accent})` : "transparent", color: listeOuverte[e.id] ? `var(--ct-C-accentDark, ${C.accentDark})` : `var(--ct-C-txt, ${C.txt})` }}>
                                        <svg aria-hidden viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="6" cy="5.5" r="2.5" /><path d="M1.5 14c.6-2.6 2.3-4 4.5-4s3.9 1.4 4.5 4" /><circle cx="11.5" cy="6" r="2" /><path d="M11 10c1.9 0 3.2 1.1 3.6 3.2" /></svg>
                                        {libelleInscrits}{restantes != null ? ` · ${restantes} place${restantes > 1 ? "s" : ""} restante${restantes > 1 ? "s" : ""}` : ""} {listeOuverte[e.id] ? "▴" : "▾"}
                                    </button>
                                    : moiInscrit ? <span style={pastille}>Vous êtes le premier inscrit{restantes != null ? ` · ${restantes} place${restantes > 1 ? "s" : ""} restante${restantes > 1 ? "s" : ""}` : ""}</span>
                                    : enCours ? <span style={pastille}>Aucun inscrit pour l’instant{restantes != null ? ` · ${restantes} place${restantes > 1 ? "s" : ""}` : ""}</span> : null)}
                            </div>
                            {listeOuverte[e.id] && !salon && <ListeParticipants liste={listes[e.id]} total={total} />}
                        </div>
                        {(e.description || sondagesEvt[e.id]) && <div style={{ gridColumn: "1 / -1", marginTop: 14, borderTop: `1px solid var(--cl-C-line, ${C.line})`, paddingTop: 14 }}>
                            {e.description && <p style={{ margin: 0, whiteSpace: "pre-wrap", lineHeight: 1.6, color: `var(--ct-C-txt, ${C.txt})`, opacity: 0.9 }}>{e.description}</p>}
                            {sondagesEvt[e.id] && <a href="#sondages" style={{ ...lien, display: "inline-block", fontSize: 14, marginTop: e.description ? 10 : 0 }}>Un sondage accompagne cette sortie : y répondre →</a>}
                        </div>}
                        {(actions || msg[e.id] || e.date_debut) && <div style={{ gridColumn: "1 / -1", borderTop: `1px solid var(--cl-C-line, ${C.line})`, marginTop: 14, paddingTop: 14, display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                            {msg[e.id] && <div style={{ flex: "1 1 100%" }}><Msg text={msg[e.id].t} err={msg[e.id].err} /></div>}
                            <OutilsEvenement e={e} etroit={etroit} />
                            {enCours && <span title="Vous et votre conjoint : 2 personnes au maximum" style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 14, ...(etroit ? { flex: "1 1 0", minWidth: 0 } : {}), color: `var(--ct-C-mute, ${C.mute})` }}>{!etroit && "Personnes"}
                                <span style={{ display: "inline-flex", ...(etroit ? { flex: "1 1 auto" } : {}), border: `1px solid var(--cl-C-line, ${C.line})` }}>
                                    {(moiInscrit ? [0, 1, 2] : [1, 2]).map((n) => <button key={n} title={n === 0 ? "Choisir 0 pour annuler votre inscription" : undefined} onClick={() => setNb({ ...nb, [e.id]: n })} aria-pressed={nbChoisi === n} style={{ background: nbChoisi === n ? `var(--cb-C-panel2, ${C.panel2})` : "transparent", color: nbChoisi === n ? `var(--ct-C-txt, ${C.txt})` : `var(--ct-C-mute, ${C.mute})`, border: "none", ...(etroit ? { flex: "1 1 0" } : { width: 40 }), height: 38, padding: 0, font: "inherit", fontSize: 14, cursor: "pointer", fontWeight: nbChoisi === n ? 600 : 400 }}>{etroit && n > 0 && !moiInscrit ? `${n} pers.` : n}</button>)}
                                </span>
                            </span>}
                            {enCours && (moiInscrit ? (nbChoisi === 0 ? <button style={{ ...small(true), height: 40, fontSize: 14, padding: "0 16px", ...(etroit ? { flex: "1 1 0", minWidth: 0 } : {}) }} onClick={async () => { await desinscrire(e); setNb({ ...nb, [e.id]: undefined as any }) }}>{etroit ? "Annuler" : "Annuler l’inscription"}</button> : nbChoisi !== moiInscrit.nb_personnes && <button style={{ ...small(), height: 40, fontSize: 14, padding: "0 16px", ...(etroit ? { flex: "1 1 0", minWidth: 0 } : {}) }} onClick={() => inscrire(e)}>Modifier</button>) : <button style={{ ...btn(), ...boutonPied }} onClick={() => inscrire(e)}>S’inscrire</button>)}
                            {moiInscrit?.billet && !(etroit && enCours && nbChoisi !== moiInscrit.nb_personnes) && <button style={{ ...btn(), ...boutonPied }} onClick={voirBillet}>{ouvert[e.id] ? "Masquer le billet" : "Mon billet"}</button>}
                        </div>}
                        {moiInscrit?.billet && ouvert[e.id] && <div style={{ gridColumn: "1 / -1", marginTop: 12 }}><Billet r={moiInscrit} e={e} /></div>}
                        <TachesBenevoles client={client} moi={moi} evenement={e} />
                    </div>
                )
            })}
            <p style={{ ...muted, fontSize: 13 }}>Les sorties payantes se règlent pour l’instant sur place ou par chèque ; le paiement en ligne arrivera prochainement. Vos inscriptions passées sont dans Profil.</p>
        </div>
    )
}


// ---------- Espace personnel ----------
export const euros = (n: any) => (Number(n) || 0).toLocaleString("fr-FR", { style: "currency", currency: "EUR" })
export const dateFr = (d: any, heure = false) => { if (!d) return "—"; const x = new Date(d); return heure ? x.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) + " à " + x.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }) : x.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) }
export const STATUTS: Record<string, string> = { valide: "Validé", en_attente: "En attente", abandonne: "Abandonné", rembourse: "Remboursé" }
export const lien: React.CSSProperties = { color: `var(--ct-C-accent, ${C.accent})`, textDecoration: "none" }
// email : ne garde que les lignes de ce membre (indispensable pour un administrateur, qui voit toutes les lignes)
export function useTable(table: string, ordre: string, email?: string) {
    // dernière lecture gardée dans le navigateur : affichée tout de suite, puis remplacée par la lecture à jour
    const cle = clientDemo ? "" : `t:${table}:${(email || "").toLowerCase()}`
    const [rows, setRows] = React.useState<any[] | null>(() => (cle ? memoLire<any[]>(cle) : null))
    React.useEffect(() => {
        let q = sb()!.from(table).select("*")
        if (email) q = q.ilike("email", email.trim().replace(/([\\%_])/g, "\\$1"))
        q.order(ordre, { ascending: false }).then(({ data, error }: any) => { if (error && rows) return; setRows(data ?? []); if (cle && data) memoEcrire(cle, data) })
    }, [table, email])
    return rows
}
export function useRpc(nom: string) {
    const [rows, setRows] = React.useState<any[] | null>(null)
    React.useEffect(() => { sb()!.rpc(nom).then(({ data }: any) => setRows(data ?? [])) }, [nom])
    return rows
}
export function exporter(nom: string, entetes: string[], lignes: any[][]) {
    const csv = "\ufeff" + [entetes, ...lignes].map((l) => l.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(";")).join("\n")
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })); a.download = nom; a.click()
}

function VueEnsemble({ moi, aller }: { moi: Adherent; aller: (o: any) => void }) {
    const adhesions = useTable("adhesions", "annee", moi.email)
    const inscr = useTable("inscriptions", "cree_le", moi.email)
    const bureau = useRpc("bureau")
    const annee = new Date().getFullYear()
    const aJour = (moi.cotisation_annee ?? 0) >= annee
    const derniere = adhesions?.[0]
    const prochaines = (inscr ?? []).filter((r) => r.evenement_id && r.statut !== "abandonne").slice(0, 3)
    return (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 16 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16 }}>
                <div style={box}>
                    <span style={label}>Mon adhésion</span>
                    <p style={{ margin: "0 0 6px", fontSize: 20, fontWeight: 600, color: aJour ? `var(--ct-C-txt, ${C.txt})` : `var(--ct-C-danger, ${C.danger})` }}>{aJour ? `À jour pour ${annee}` : "À renouveler"}</p>
                    <p style={muted}>{derniere ? [derniere.formule, derniere.debut && derniere.fin ? `du ${dateFr(derniere.debut)} au ${dateFr(derniere.fin)}` : derniere.fin ? `jusqu’au ${dateFr(derniere.fin)}` : ""].filter(Boolean).join(" · ") : `Dernière cotisation : ${moi.cotisation_annee ?? "—"}.`}</p>
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 16 }}>
                        {!aJour && <a href="/adhesion" style={{ ...btn(), textDecoration: "none" }}>Renouveler · 20 €</a>}
                        {derniere?.recu_url && <a href={derniere.recu_url} target="_blank" rel="noreferrer" style={{ ...btn(false), textDecoration: "none" }}>Reçu {derniere.annee}</a>}
                        <button className="acs-em-action" style={btn(false)} onClick={() => aller("profil")}>Mon profil</button>
                    </div>
                </div>
                <div style={box}>
                    <span style={label}>Mes prochaines sorties</span>
                    {inscr === null ? <p style={muted}>…</p> : prochaines.length === 0 ? <p style={muted}>Aucune inscription en cours.</p> :
                        prochaines.map((r) => <div key={r.id} style={{ padding: "8px 0", borderTop: `1px solid var(--cl-C-line, ${C.line})` }}><div style={{ fontWeight: 600 }}>{r.formulaire}</div><div style={{ ...muted, fontSize: 13 }}>{r.nb_personnes} pers.{r.statut === "en_attente" ? " · à régler" : ""}</div></div>)}
                    <button className="acs-em-action" style={{ ...btn(false), marginTop: 12 }} onClick={() => { window.location.href = "/agenda" }}>Voir les sorties</button>
                </div>
            </div>
            <SondagesEnCours aller={aller} />
            <Messages />
            <div style={box}>
                <span style={label}>Le bureau de l’association {annee}</span>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 20, marginTop: 8 }}>
                    {(bureau ?? []).map((b) => (
                        <div key={b.email + b.fonction}>
                            <div style={{ fontFamily: serif, fontSize: 18, fontWeight: 600 }}>{b.prenom} {b.nom}</div>
                            <div style={{ color: `var(--ct-C-accent, ${C.accent})`, fontSize: 13, marginBottom: 6 }}>{b.fonction}</div>
                            <a href={`mailto:${b.email}`} style={{ ...lien, display: "block", fontSize: 14, wordBreak: "break-all" }}>{b.email}</a>
                            {b.telephone && <a href={`tel:${b.telephone.replace(/\s/g, "")}`} style={{ color: `var(--ct-C-txt, ${C.txt})`, textDecoration: "none", fontSize: 14 }}>{b.telephone}</a>}
                        </div>
                    ))}
                    {bureau && bureau.length === 0 && <p style={muted}>Contacts du bureau bientôt disponibles.</p>}
                </div>
            </div>
        </div>
    )
}

function Profil({ moi }: { moi: any }) {
    const client = sb()!
    const [f, setF] = React.useState<any>({ conjoint: moi.conjoint ?? "", telephone: moi.telephone ?? "", adresse: moi.adresse ?? "", code_postal: moi.code_postal ?? "", ville: moi.ville ?? "", annuaire: moi.annuaire !== false, recoit_emails: moi.recoit_emails !== false })
    const [msg, setMsg] = React.useState({ t: "", err: false })
    const set = (k: string) => (e: any) => setF({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value })
    const enregistrer = async () => {
        const p: any = { ...f }
        await localiserAdherent(p, moi)
        const { error } = await client.rpc("maj_profil", { p })
        if (error) setMsg({ t: error.message, err: true }); else { Object.assign(moi, p); setMsg({ t: "Vos informations sont enregistrées.", err: false }) }
    }
    const champ = (k: string, t: string, place?: string) => <div><span style={label}>{t}</span><input style={input} value={f[k]} placeholder={place} onChange={set(k)} /></div>
    const coche = (k: string, t: string, aide: string) => <label style={{ display: "flex", gap: 12, cursor: "pointer", alignItems: "flex-start" }}><input type="checkbox" checked={f[k]} onChange={set(k)} style={{ width: 18, height: 18, accentColor: `var(--cb-C-accent, ${C.accent})`, marginTop: 3 }} /><span>{t}<span style={{ display: "block", color: `var(--ct-C-mute, ${C.mute})`, fontSize: 13 }}>{aide}</span></span></label>
    return (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 16, alignItems: "start" }}>
            <div style={box}>
                <h3 style={{ ...h2, fontSize: 20 }}>Mes coordonnées</h3>
                <p style={{ ...muted, marginBottom: 18 }}>{[moi.prenom, moi.nom].filter(Boolean).join(" ")} · {moi.email}. Pour changer de nom ou d’adresse e-mail, écrivez au bureau.</p>
                <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
                    {champ("conjoint", "Second adhérent du foyer", "Prénom Nom")}
                    {champ("telephone", "Téléphone", "06 12 34 56 78")}
                    {champ("adresse", "Adresse postale", "Pour l’envoi du semestriel")}
                    <div style={{ display: "grid", gridTemplateColumns: "120px 1fr", gap: 12 }}>{champ("code_postal", "Code postal")}{champ("ville", "Commune")}</div>
                </div>
            </div>
            <div style={box}>
                <h3 style={{ ...h2, fontSize: 20 }}>Confidentialité</h3>
                <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 18, marginTop: 14 }}>
                    {coche("recoit_emails", "Recevoir les e-mails de l’association", "Sorties, salon, semestriel. Les messages restent consultables ici même si vous décochez.")}
                    {coche("annuaire", "Apparaître dans l’annuaire et dans les listes de participants", "Annuaire : nom, commune, e-mail et téléphone. Listes des sorties : prénom et initiale du nom. Votre adresse postale reste visible du seul bureau.")}
                </div>
                <p style={{ ...muted, fontSize: 13, marginTop: 18 }}>Le site ne mesure ni l’ouverture des e-mails ni les clics. Pour faire supprimer vos données, écrivez au bureau.</p>
            </div>
            <div style={{ gridColumn: "1 / -1", display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
                <button className="acs-em-action" style={btn()} onClick={enregistrer}>Enregistrer mes choix</button>
                <Msg text={msg.t} err={msg.err} />
            </div>
            <MonCode />
            <Affichage />
        </div>
    )
}

// Affichage clair ou sombre, propre à cet appareil (le site reste sombre par défaut et pour les visiteurs).
// Le petit script d’en-tête du site (« Thème clair ») relit ce choix avant l’affichage de chaque page.
function Affichage() {
    const lire = () => { try { return localStorage.getItem("acs-theme") === "clair" ? "clair" : "sombre" } catch (e) { return "sombre" } }
    const [t, setT] = React.useState<"sombre" | "clair">(lire)
    const choisir = (v: "sombre" | "clair") => {
        setT(v)
        try { if (v === "clair") localStorage.setItem("acs-theme", "clair"); else localStorage.removeItem("acs-theme") } catch (e) {}
        document.documentElement.classList.toggle("acs-clair", v === "clair")
    }
    const choix = (v: "sombre" | "clair", texte: string) => (
        <button type="button" aria-pressed={t === v} onClick={() => choisir(v)}
            style={{ ...small(), padding: "9px 18px", fontSize: 14, fontWeight: t === v ? 600 : 400, background: t === v ? `var(--cb-C-accent, ${C.accent})` : "transparent", color: t === v ? `var(--ct-C-accentDark, ${C.accentDark})` : `var(--ct-C-txt, ${C.txt})`, borderColor: t === v ? `var(--cl-C-accent, ${C.accent})` : `var(--cl-C-line, ${C.line})` }}>{texte}</button>
    )
    return (
        <div style={{ ...box, gridColumn: "1 / -1" }}>
            <h3 style={{ ...h2, fontSize: 20 }}>Affichage</h3>
            <p style={{ ...muted, marginBottom: 16 }}>Choisissez l’apparence du site sur cet appareil. Le changement est immédiat et retenu pour vos prochaines visites.</p>
            <div role="group" aria-label="Thème d’affichage" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {choix("sombre", "Sombre")}
                {choix("clair", "Clair")}
            </div>
        </div>
    )
}

function MonCode() {
    const client = sb()!
    const [a, setA] = React.useState("")
    const [b, setB] = React.useState("")
    const [msg, setMsg] = React.useState({ t: "", err: false })
    const changer = async () => {
        const c = a.trim().toUpperCase()
        if (c.length < 8) return setMsg({ t: "Le code doit faire au moins 8 caractères.", err: true })
        if (c !== b.trim().toUpperCase()) return setMsg({ t: "Les deux saisies ne sont pas identiques.", err: true })
        const { error } = await client.auth.updateUser({ password: c })
        if (error) return setMsg({ t: /same|different/i.test(error.message) ? "C’est déjà votre code actuel." : error.message, err: true })
        setA(""); setB(""); setMsg({ t: "Votre nouveau code est enregistré.", err: false })
    }
    return (
        <div style={{ ...box, gridColumn: "1 / -1" }}>
            <h3 style={{ ...h2, fontSize: 20 }}>Mon code de connexion</h3>
            <p style={{ ...muted, marginBottom: 16 }}>Choisissez un code facile à retenir pour vous, d’au moins 8 caractères (lettres et chiffres, sans distinction de majuscules). En cas d’oubli, vous pourrez toujours recevoir un e-mail de connexion.</p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12, alignItems: "end" }}>
                <div><span style={label}>Nouveau code</span><input style={{ ...input, textTransform: "uppercase" }} type="password" autoComplete="new-password" value={a} onChange={(e) => setA(e.target.value)} /></div>
                <div><span style={label}>Confirmer</span><input style={{ ...input, textTransform: "uppercase" }} type="password" autoComplete="new-password" value={b} onChange={(e) => setB(e.target.value)} /></div>
                <div><button className="acs-em-action" style={btn()} onClick={changer}>Changer mon code</button></div>
            </div>
            <Msg text={msg.t} err={msg.err} />
        </div>
    )
}

function Tableau2({ titre, entetes, lignes, fichier, vide }: { titre: string; entetes: string[]; lignes: React.ReactNode[][] | null; fichier?: [string, any[][]]; vide: string }) {
    return (
        <div style={box}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 12, flexWrap: "wrap" }}>
                <h3 style={{ ...h2, fontSize: 20, margin: 0 }}>{titre} <span style={{ color: `var(--ct-C-mute, ${C.mute})`, fontWeight: 400 }}>({lignes?.length ?? "…"})</span></h3>
                {fichier && lignes && lignes.length > 0 && <button style={small()} onClick={() => exporter(fichier[0], entetes, fichier[1])}>Exporter</button>}
            </div>
            {lignes && lignes.length === 0 ? <p style={muted}>{vide}</p> :
                <div style={{ overflowX: "auto" }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
                        <thead><tr>{entetes.map((e) => <th key={e} style={{ textAlign: "left", padding: "8px 10px 8px 0", color: `var(--ct-C-mute, ${C.mute})`, fontWeight: 500, fontSize: 12, letterSpacing: "0.06em", textTransform: "uppercase", borderBottom: `1px solid var(--cl-C-line, ${C.line})`, whiteSpace: "nowrap" }}>{e}</th>)}</tr></thead>
                        <tbody>{(lignes ?? []).map((l, i) => <tr key={i}>{l.map((c, j) => <td key={j} style={{ padding: "10px 10px 10px 0", borderBottom: `1px solid var(--cl-C-line, ${C.line})`, verticalAlign: "top" }}>{c}</td>)}</tr>)}</tbody>
                    </table>
                </div>}
        </div>
    )
}

function Historique({ moi }: { moi: Adherent }) {
    const adhesions = useTable("adhesions", "annee", moi.email)
    const inscr = useTable("inscriptions", "cree_le", moi.email)
    const dons = useTable("dons", "le", moi.email)
    const valides = inscr?.filter((r) => r.statut !== "abandonne") ?? null
    const pastille = (st: string) => <span style={{ fontSize: 12, padding: "2px 8px", border: `1px solid ${st === "valide" ? `var(--cl-C-accent, ${C.accent})` : `var(--cl-C-line, ${C.line})`}`, color: st === "valide" ? `var(--ct-C-accent, ${C.accent})` : `var(--ct-C-mute, ${C.mute})`, whiteSpace: "nowrap" }}>{STATUTS[st] || st}</span>
    return (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 16 }}>
            <Tableau2 titre="Mes adhésions" entetes={["Année", "Formule", "Montant", "Période", "Reçu"]} vide="Aucune adhésion enregistrée."
                lignes={adhesions?.map((a) => [<strong>{a.annee}</strong>, a.formule, euros(a.montant), `${dateFr(a.debut)} – ${dateFr(a.fin)}`, a.recu_url ? <a href={a.recu_url} target="_blank" rel="noreferrer" style={lien}>Télécharger</a> : <span style={{ color: `var(--ct-C-mute, ${C.mute})` }}>—</span>]) ?? null}
                fichier={["mes-adhesions.csv", (adhesions ?? []).map((a) => [a.annee, a.formule, a.montant, a.debut, a.fin, a.recu_url])]} />
            <Tableau2 titre="Inscriptions et achats" entetes={["Date", "Objet", "Montant", "Statut"]} vide="Aucune inscription ni achat pour l’instant."
                lignes={valides?.map((r) => [dateFr(r.cree_le), r.formulaire, euros(r.montant), pastille(r.statut)]) ?? null}
                fichier={["mes-inscriptions.csv", (valides ?? []).map((r) => [r.cree_le, r.formulaire, r.montant, STATUTS[r.statut], r.reference])]} />
            <Tableau2 titre="Mes dons" entetes={["Date", "Montant", "Reçu fiscal"]} vide="Aucun don enregistré. Merci à celles et ceux qui soutiennent l’association !"
                lignes={dons?.map((d) => [dateFr(d.le), euros(d.montant), d.recu_url ? <a href={d.recu_url} target="_blank" rel="noreferrer" style={lien}>Télécharger</a> : "—"]) ?? null} />
        </div>
    )
}

function Messages() {
    const messages = useTable("messages", "envoye_le")
    const [ouvert, setOuvert] = React.useState<string | null>(null)
    const [tout, setTout] = React.useState(false)
    return (
        <div style={box}>
            <h3 style={{ ...h2, fontSize: 20 }}>Messages de l’association <span style={{ color: `var(--ct-C-mute, ${C.mute})`, fontWeight: 400 }}>({messages?.length ?? "…"})</span></h3>
            <p style={{ ...muted, marginBottom: 16 }}>Les messages envoyés aux adhérents, aussi reçus par e-mail. Ils sont conservés deux ans.</p>
            {messages && messages.length === 0 && <p style={muted}>Aucun message pour l’instant.</p>}
            {(messages ?? []).slice(0, tout ? 999 : 5).map((m) => (
                <div key={m.id} style={{ borderTop: `1px solid var(--cl-C-line, ${C.line})` }}>
                    <button onClick={() => setOuvert(ouvert === m.id ? null : m.id)} style={{ width: "100%", display: "flex", justifyContent: "space-between", gap: 12, background: "transparent", border: "none", color: `var(--ct-C-txt, ${C.txt})`, font: "inherit", padding: "14px 0", cursor: "pointer", textAlign: "left" }}>
                        <span style={{ fontWeight: 600 }}>{m.sujet}</span>
                        <span style={{ color: `var(--ct-C-mute, ${C.mute})`, fontSize: 13, whiteSpace: "nowrap" }}>{dateFr(m.envoye_le, true)} {ouvert === m.id ? "▴" : "▾"}</span>
                    </button>
                    {ouvert === m.id && <div style={{ whiteSpace: "pre-wrap", color: `var(--ct-C-txt, ${C.txt})`, opacity: 0.9, padding: "0 0 18px", lineHeight: 1.65 }}>{m.contenu}</div>}
                </div>
            ))}
            {!tout && (messages?.length ?? 0) > 5 && <button style={{ ...btn(false), marginTop: 12 }} onClick={() => setTout(true)}>Voir les {messages!.length} messages</button>}
        </div>
    )
}

function Aide({ children }: { children: React.ReactNode }) {
    return <p style={{ margin: 0, color: `var(--ct-C-mute, ${C.mute})`, fontSize: 14, borderLeft: `2px solid var(--cl-C-accent, ${C.accent})`, paddingLeft: 12 }}>{children}</p>
}

// ---------- Éditeur générique (liste + formulaire) ----------
export type Champ = { riche?: boolean; defaut?: string; k: string; t: string; type: "text" | "textarea" | "date" | "number" | "bool" | "admin" | "sommaire" | "fichier" | "choix"; options?: [string, string][]; requis?: boolean; aide?: string; dossier?: string; accept?: string; place?: string; taille?: number ; prive?: string }

export const JOURS_MOIS = (d: string) => { try { return new Date(d + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).replace(/^./, (c) => c.toUpperCase()) } catch (e) { return d } }
export function preparerEvenement(r: any): string | null {
    if (!r.date_debut && !r.date_label) return "Indiquez une date, ou un mois approximatif."
    if (r.date_debut && (!r.date_label || r.__auto)) r.date_label = JOURS_MOIS(r.date_debut)
    return null
}

export const CHAMPS_AGENDA: Champ[] = [
    { k: "titre", t: "Titre", type: "text", requis: true, place: "Sortie chez un producteur" },
    { k: "date_debut", t: "Date", type: "date" },
    { k: "date_fin", t: "Jusqu’au (si plusieurs jours)", type: "date" },
    { k: "heure", t: "Horaire", type: "text", place: "14 h – 18 h" },
    { k: "date_label", t: "Ou date approximative", type: "text", aide: "Seulement si la date n’est pas encore fixée.", place: "Juin 2027" },
    { k: "lieu", t: "Lieu", type: "text", place: "Bédée (35)" },
    { k: "description", t: "Description", type: "textarea" },
    { k: "reserve_membres", t: "Visible seulement par les adhérents connectés", type: "bool" },
    { k: "inscription_ouverte", t: "Inscriptions ouvertes aux adhérents", type: "bool" },
    { k: "prix", t: "Prix par personne (€, 0 = gratuit)", type: "number" },
    { k: "places", t: "Nombre de places (vide = illimité)", type: "number" },
]
export const CHAMPS_SEM: Champ[] = [
    { k: "numero", t: "Numéro", type: "number", requis: true },
    { k: "date_label", t: "Date de parution", type: "text", requis: true, place: "Mars 2027" },
    { k: "pdf_url", t: "PDF du numéro", type: "fichier", dossier: "pdf", accept: "application/pdf", requis: true, prive: "semestriels-complets", aide: "Le PDF est rangé dans un espace privé, lisible des seuls adhérents ; l’aperçu public (5 premières pages) se crée tout seul à l’ouverture de cet onglet." },
    { k: "couverture_url", t: "Couverture (facultatif)", type: "fichier", dossier: "couvertures", accept: "image/*", aide: "Laissez vide : la première page du PDF sert de couverture. Ajoutez une image seulement pour en mettre une autre." },
    { k: "sommaire", t: "Sommaire (facultatif)", type: "sommaire", aide: "Une ligne par article : titre ; page" },
    { k: "resume", t: "Résumé (facultatif)", type: "textarea" },
    { k: "publie", t: "Publier sur le site", type: "bool" },
]
export const CHAMPS_ADH: Champ[] = [
    { k: "email", t: "E-mail", type: "text", requis: true },
    { k: "prenom", t: "Prénom", type: "text" },
    { k: "nom", t: "Nom", type: "text" },
    { k: "conjoint", t: "Conjoint ou second adhérent du foyer", type: "text" },
    { k: "telephone", t: "Téléphone", type: "text" },
    { k: "adresse", t: "Adresse postale (visible du bureau seulement)", type: "text" },
    { k: "code_postal", t: "Code postal", type: "text" },
    { k: "ville", t: "Commune", type: "text", aide: "Place automatiquement l’adhérent sur la carte de l’annuaire." },
    { k: "annuaire", t: "Apparaît dans l’annuaire des adhérents", type: "bool" },
    { k: "fonction_bureau", t: "Fonction au bureau", type: "text", place: "Président, Secrétaire…", aide: "Laisser vide si la personne n’est pas au bureau." },
    { k: "ordre_bureau", t: "Ordre d’affichage dans le bureau", type: "number" },
    { k: "email_bureau", t: "E-mail de contact du bureau (si différent)", type: "text" },
    { k: "cotisation_annee", t: "Cotisation payée pour l’année", type: "number", aide: "Mise à jour automatiquement quand une adhésion est enregistrée." },
    { k: "actif", t: "Peut se connecter", type: "bool" },
]

export const CHAMPS_ADHESION: Champ[] = [
    { k: "email", t: "E-mail de l’adhérent", type: "text", requis: true },
    { k: "annee", t: "Année", type: "number", requis: true },
    { k: "formule", t: "Formule", type: "text", place: "Année complète pour un couple" },
    { k: "montant", t: "Montant (€)", type: "number" },
    { k: "debut", t: "Début", type: "date" },
    { k: "fin", t: "Fin", type: "date" },
    { k: "source", t: "Moyen de paiement", type: "text", place: "Chèque, espèces, HelloAsso…" },
    { k: "recu_url", t: "Reçu (PDF)", type: "fichier", dossier: "recus", accept: "application/pdf" },
]
export const CHAMPS_INSCR: Champ[] = [
    { k: "email", t: "E-mail de l’adhérent", type: "text", requis: true },
    { k: "formulaire", t: "Objet", type: "text", requis: true, place: "Sortie du 16 mai, T-shirt ACS 10 ans…" },
    { k: "montant", t: "Montant (€)", type: "number" },
    { k: "nb_personnes", t: "Nombre de personnes", type: "number" },
    { k: "statut", t: "Statut (valide, en_attente, abandonne, rembourse)", type: "text" },
    { k: "reference", t: "Référence de paiement", type: "text" },
]
export const CHAMPS_MSG: Champ[] = [
    { k: "sujet", t: "Sujet", type: "text", requis: true, place: "Troc plantes le 27 septembre" },
    { k: "contenu", t: "Message", type: "textarea", requis: true },
]

function Editeur({ table, ordre, desc, titre, champs, resume, fixes, nouveau, preparer, avant, trier, garder, sansAjout }: { table: string; ordre: string; desc?: boolean; trier?: (a: any, b: any) => number; garder?: (r: any) => boolean; sansAjout?: boolean; titre: string; champs: Champ[]; resume: (r: any) => string; fixes?: any; nouveau?: (lignes: any[]) => any; preparer?: (r: any) => string | null; avant?: (row: any, ancien: any) => Promise<void> }) {
    const client = sb()!
    const [lignes, setLignes] = React.useState<any[]>([])
    const [edit, setEdit] = React.useState<any | null>(null)
    const [msg, setMsg] = React.useState({ t: "", err: false })
    const [filtre, setFiltre] = React.useState("")

    const charger = React.useCallback(async () => {
        const { data, error } = await client.from(table).select("*").order(ordre, { ascending: !desc, nullsFirst: false })
        if (error) setMsg({ t: error.message, err: true })
        else { const l = garder ? (data ?? []).filter(garder) : data ?? []; setLignes(trier ? [...l].sort(trier) : l) }
    }, [table])
    React.useEffect(() => { charger() }, [charger])

    const vide = () => ({ ...Object.fromEntries(champs.map((c) => [c.k, c.type === "bool" ? (c.k === "actif" || c.k === "annuaire") : c.type === "admin" ? "membre" : c.type === "sommaire" ? [] : c.type === "choix" ? (c.options?.[0]?.[0] ?? "") : ""])), ...(nouveau ? nouveau(lignes) : {}) })

    const enregistrer = async () => {
        for (const c of champs) if (c.requis && (edit[c.k] === "" || edit[c.k] == null)) return setMsg({ t: `« ${c.t} » est obligatoire.`, err: true })
        const row: any = { ...(fixes || {}) }
        for (const c of champs) {
            let v = edit[c.k]
            if (v === "") v = null
            if (c.type === "number" && v != null) v = Number(v)
            if (c.k === "email" && v) v = String(v).trim().toLowerCase()
            row[c.k] = v
        }
        if (preparer) { row.__auto = edit.__auto; const err = preparer(row); delete row.__auto; if (err) return setMsg({ t: err, err: true }) }
        if (avant) await avant(row, lignes.find((l) => l.id === edit.id) || {})
        const q = edit.id ? client.from(table).update(row).eq("id", edit.id) : client.from(table).insert(row)
        const { error } = await q
        if (error) return setMsg({ t: error.message.includes("duplicate") ? "Cette entrée existe déjà." : error.message, err: true })
        setMsg({ t: "Enregistré.", err: false }); setEdit(null); charger()
    }
    const supprimer = async (r: any): Promise<boolean> => {
        if (!window.confirm(`Supprimer définitivement : ${resume(r)} ?`)) return false
        const { error } = await client.from(table).delete().eq("id", r.id)
        if (error) { setMsg({ t: error.message, err: true }); return false }
        // libère aussi la place : les photos et fichiers envoyés pour cette fiche sont effacés du stockage
        const chemins = [r.image_url, r.vignette_url, r.couverture_url].filter((u: any) => typeof u === "string" && u.includes("/object/public/semestriels/")).map((u: string) => decodeURIComponent(u.split("/object/public/semestriels/")[1].split("?")[0]))
        if (chemins.length) await client.storage.from("semestriels").remove(chemins)
        setMsg({ t: "Supprimé.", err: false }); charger(); return true
    }

    const visibles = lignes.filter((r) => !filtre || resume(r).toLowerCase().includes(filtre.toLowerCase()))

    if (edit) return (
        <div style={box}>
            <h3 style={{ ...h2, fontSize: 20 }}>{edit.id ? "Modifier" : "Ajouter"} · {titre}</h3>
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 16, marginTop: 16 }}>
                {champs.map((c) => <ChampForm key={c.k} c={c} v={edit[c.k]} set={(v) => setEdit({ ...edit, [c.k]: v, ...(c.k === "date_debut" && edit.date_debut && edit.date_label === JOURS_MOIS(edit.date_debut) ? { __auto: true } : {}) })} />)}
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 22, flexWrap: "wrap", alignItems: "center" }}>
                <button style={btn()} onClick={enregistrer}>Enregistrer</button>
                <button style={btn(false)} onClick={() => { setEdit(null); setMsg({ t: "", err: false }) }}>Annuler</button>
                {edit.id && <button style={{ ...small(true), marginLeft: "auto" }} onClick={async () => { if (await supprimer(edit)) setEdit(null) }}>Supprimer</button>}
            </div>
            <Msg text={msg.t} err={msg.err} />
        </div>
    )

    return (
        <div style={box}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
                <h3 style={{ ...h2, fontSize: 20, margin: 0 }}>{titre} <span style={{ color: `var(--ct-C-mute, ${C.mute})`, fontWeight: 400 }}>({lignes.length})</span></h3>
                {!sansAjout && <button style={btn()} onClick={() => { setEdit(vide()); setMsg({ t: "", err: false }) }}>Ajouter</button>}
            </div>
            {lignes.length > 8 && <input style={{ ...input, marginBottom: 12 }} placeholder="Rechercher…" value={filtre} onChange={(e) => setFiltre(e.target.value)} />}
            <div>
                {visibles.map((r) => (
                    // un appui sur la ligne ouvre la fiche (la suppression est dans la fiche) : nom en clair, détails dessous
                    <button key={r.id} onClick={() => { setEdit({ ...vide(), ...r }); setMsg({ t: "", err: false }) }} title="Modifier" style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: "11px 0", border: "none", borderTop: `1px solid var(--cl-C-line, ${C.line})`, background: "transparent", color: `var(--ct-C-txt, ${C.txt})`, font: "inherit", textAlign: "left", cursor: "pointer" }}>
                        {table === "photos" && r.image_url && <img src={r.image_url} alt="" loading="lazy" style={{ width: 56, height: 42, objectFit: "cover", flex: "none", display: "block" }} />}
                        {(() => { const t = resume(r), i = t.indexOf(" · "); return <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
                            <span style={{ display: "block", fontSize: 15 }}>{i > 0 ? t.slice(0, i) : t}</span>
                            {i > 0 && <span style={{ display: "block", fontSize: 13, color: `var(--ct-C-mute, ${C.mute})`, marginTop: 2 }}>{t.slice(i + 3)}</span>}
                        </span> })()}
                        <span aria-hidden style={{ flex: "none", color: `var(--ct-C-mute, ${C.mute})`, fontSize: 18 }}>›</span>
                    </button>
                ))}
                {visibles.length === 0 && <p style={muted}>Aucune entrée.</p>}
            </div>
            <Msg text={msg.t} err={msg.err} />
        </div>
    )
}

function ChampForm({ c, v, set }: { c: Champ; v: any; set: (v: any) => void }) {
    const aide = c.aide ? <span style={{ display: "block", fontSize: 13, color: `var(--ct-C-mute, ${C.mute})`, marginTop: 4 }}>{c.aide}</span> : null
    if (c.type === "admin") return (
        <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
            <input type="checkbox" checked={v === "admin"} onChange={(e) => set(e.target.checked ? "admin" : "membre")} style={{ width: 18, height: 18, accentColor: `var(--cb-C-accent, ${C.accent})` }} />{c.t}
        </label>
    )
    if (c.type === "bool") return (
        <label style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}>
            <input type="checkbox" checked={!!v} onChange={(e) => set(e.target.checked)} style={{ width: 18, height: 18, accentColor: `var(--cb-C-accent, ${C.accent})` }} />{c.t}
        </label>
    )
    let el: React.ReactNode
    if (c.type === "textarea") el = c.riche ? <ZoneTexte v={v ?? ""} set={set} place={c.place} photos />
        : <textarea style={{ ...input, minHeight: 90, resize: "vertical" }} value={v ?? ""} onChange={(e) => set(e.target.value)} />
        else if (c.type === "sommaire") el = <SommaireForm v={v} set={set} />
    else if (c.type === "choix") el = <select style={input} value={v ?? ""} ref={(x) => { if (x && c.defaut && !(c.options || []).some(([k]) => k === v)) setTimeout(() => set(c.defaut), 0) }} onChange={(e) => set(e.target.value)}>{(c.options || []).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
    else if (c.type === "fichier") el = <FichierForm v={v} set={set} dossier={c.dossier || "divers"} accept={c.accept} taille={c.taille} prive={c.prive} />
    else el = <input style={input} type={c.type === "date" ? "date" : c.type === "number" ? "number" : "text"} placeholder={c.place} value={v ?? ""} onChange={(e) => set(e.target.value)} />
    return <div><span style={label}>{c.t}{c.requis ? " *" : ""}</span>{el}{aide}</div>
}

function SommaireForm({ v, set }: { v: any; set: (v: any) => void }) {
    const toText = (a: any) => (Array.isArray(a) ? a.map((x: any) => `${x[0]} ; ${x[1]}`).join("\n") : "")
    const [txt, setTxt] = React.useState(toText(v))
    return <textarea style={{ ...input, minHeight: 140, resize: "vertical" }} value={txt} onChange={(e) => {
        setTxt(e.target.value)
        set(e.target.value.split("\n").map((l) => l.split(";").map((s) => s.trim())).filter((p) => p[0]).map((p) => [p[0], Number(p[1]) || 1]))
    }} placeholder={"Édito ; 2\nEcheveria ; 6"} />
}

// prive : nom d'un espace de stockage privé (ex. « justificatifs ») ; la valeur enregistrée est alors « prive:<espace>/<chemin> »
// et le fichier s'ouvre par un lien temporaire (OuvrirPrive), jamais par une adresse publique.
export async function lienPrive(v: string) {
    const [espace, ...ch] = v.replace(/^prive:/, "").split("/")
    const { data, error } = await sb()!.storage.from(espace).createSignedUrl(ch.join("/"), 300)
    return error ? null : data.signedUrl
}
export function OuvrirPrive({ v, texte }: { v: string; texte?: string }) {
    const [err, setErr] = React.useState("")
    return <button type="button" onClick={async () => { const w = window.open("", "_blank"); const u = await lienPrive(v); if (u && w) w.location.href = u; else { w?.close(); setErr("Ouverture impossible.") } }}
        style={{ all: "unset", cursor: "pointer", color: `var(--ct-C-accent, ${C.accent})`, textDecoration: "underline", display: "inline-block", marginBottom: 10 }}>{texte || "Ouvrir " + v.split("/").pop()}{err && <span style={{ color: `var(--ct-C-danger, ${C.danger})` }}> · {err}</span>}</button>
}
export function FichierForm({ v, set, dossier, accept, taille, prive }: { v: any; set: (v: any) => void; dossier: string; accept?: string; taille?: number; prive?: string }) {
    const client = sb()!
    const [etat, setEtat] = React.useState("")
    const envoyer = async (f: File) => {
        setEtat("Envoi…")
        // les photos sont réduites (2 000 px au plus) avant l’envoi : elles restent nettes et pèsent 5 à 10 fois moins
        const image = /^image\/(jpeg|png|webp)$/.test(f.type)
        const contenu: Blob = image ? await GALERIE.reduireImage(f, taille || 2000, taille && taille <= 800 ? 0.8 : 0.85) : f
        const nom = `${dossier}/${Date.now()}-${f.name.normalize("NFD").replace(/[^\w.-]+/g, "-").replace(/\.(png|webp|jpe?g)$/i, image ? ".jpg" : "$&")}`
        const { error } = await client.storage.from(prive || "semestriels").upload(nom, contenu, { cacheControl: "31536000", upsert: false, contentType: image ? "image/jpeg" : f.type || undefined })
        if (error) return setEtat("Échec : " + error.message)
        set(prive ? `prive:${prive}/${nom}` : client.storage.from("semestriels").getPublicUrl(nom).data.publicUrl); setEtat(prive ? (prive === "semestriels-complets" ? "Fichier envoyé (privé, lisible des seuls adhérents)." : "Fichier envoyé (privé, visible des seuls administrateurs).") : "Fichier envoyé.")
    }
    return (
        <div>
            {v && String(v).startsWith("prive:") && <OuvrirPrive v={v} />}
            {v && !String(v).startsWith("prive:") && /\.(jpe?g|png|webp)$/i.test(v) && <img src={v} alt="" style={{ display: "block", maxWidth: 140, marginBottom: 10, border: `1px solid var(--cl-C-line, ${C.line})` }} />}
            {v && !String(v).startsWith("prive:") && !/\.(jpe?g|png|webp)$/i.test(v) && <a href={v} target="_blank" rel="noreferrer" style={{ color: `var(--ct-C-accent, ${C.accent})`, display: "block", marginBottom: 10, wordBreak: "break-all" }}>{v.split("/").pop()}</a>}
            <label style={{ ...btn(false), display: "inline-flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
                {/image/.test(accept || "") ? (v ? "Changer la photo" : "Choisir une photo") : v ? "Changer le fichier" : "Choisir un fichier"}
                <input type="file" accept={accept} onChange={(e) => { e.target.files?.[0] && envoyer(e.target.files[0]); e.target.value = "" }} style={{ position: "absolute", width: 1, height: 1, opacity: 0, overflow: "hidden" }} />
            </label>
            {etat && <span style={{ display: "block", fontSize: 13, color: `var(--ct-C-mute, ${C.mute})`, marginTop: 4 }}>{etat}</span>}
        </div>
    )
}

// ---------- Import en masse des adhérents ----------
function ImportAdherents() {
    const client = sb()!
    const [ouvert, setOuvert] = React.useState(false)
    const [txt, setTxt] = React.useState("")
    const [msg, setMsg] = React.useState({ t: "", err: false })
    const annee = new Date().getFullYear()
    const importer = async () => {
        const rows = txt.split("\n").map((l) => l.split(/[;,\t]/).map((s) => s.trim())).filter((p) => /@/.test(p[0] || ""))
            .map(([email, prenom, nom, telephone, code_postal, ville]) => ({ email: email.toLowerCase(), prenom: prenom || null, nom: nom || null, telephone: telephone || null, code_postal: code_postal || null, ville: ville || null, cotisation_annee: annee } as any))
        if (!rows.length) return setMsg({ t: "Aucune adresse trouvée.", err: true })
        setMsg({ t: "Placement des communes sur la carte…", err: false })
        for (const r of rows) if (r.ville) { await localiserAdherent(r, {}); await new Promise((ok) => setTimeout(ok, 120)) }
        const { error } = await client.from("adherents").upsert(rows, { onConflict: "email", ignoreDuplicates: true })
        if (error) setMsg({ t: error.message, err: true }); else { setMsg({ t: `${rows.length} adresse(s) traitée(s). Rechargez l’onglet pour voir la liste.`, err: false }); setTxt("") }
    }
    if (!ouvert) return <div><button style={btn(false)} onClick={() => setOuvert(true)}>Importer une liste (copier-coller d’un tableur)</button></div>
    return (
        <div style={box}>
            <h3 style={{ ...h2, fontSize: 20 }}>Importer des adhérents</h3>
            <p style={{ ...muted, marginBottom: 12 }}>Une ligne par personne : e-mail ; prénom ; nom ; téléphone ; code postal ; commune (les quatre derniers sont facultatifs). Copier-coller depuis Excel fonctionne aussi. Les adresses déjà présentes sont ignorées ; la cotisation est notée pour {annee}.</p>
            <textarea style={{ ...input, minHeight: 160 }} value={txt} onChange={(e) => setTxt(e.target.value)} placeholder={"marie.durand@exemple.fr ; Marie ; Durand"} />
            <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
                <button style={btn()} onClick={importer}>Importer</button>
                <button style={btn(false)} onClick={() => setOuvert(false)}>Fermer</button>
            </div>
            <Msg text={msg.t} err={msg.err} />
        </div>
    )
}

// ---------- Localisation d'une commune (Base Adresse Nationale, seule la commune est envoyée) ----------
export async function localiserAdherent(row: any, ancien: any) {
    if (!row.ville) { row.lat = null; row.lon = null; return }
    if (row.ville === ancien.ville && row.code_postal === ancien.code_postal && ancien.lat != null) return
    try {
        const u = "https://api-adresse.data.gouv.fr/search/?type=municipality&limit=1&q=" + encodeURIComponent(row.ville) + (row.code_postal ? "&postcode=" + row.code_postal : "")
        const f = (await (await fetch(u)).json()).features?.[0]
        if (f) { row.lon = f.geometry.coordinates[0]; row.lat = f.geometry.coordinates[1] }
    } catch (e) {}
}

// ---------- Annuaire des adhérents : carte de la Bretagne + liste ----------
type Fiche = { id: string; prenom?: string; nom?: string; conjoint?: string; email: string; telephone?: string; code_postal?: string; ville?: string; lat?: number; lon?: number }
const DEPTS_BZH = ["22", "29", "35", "44", "56"]
const VUE_BASE = [-24, -24, 344, 252]
const DEPTS_VOISINS = ["50", "53", "49", "85"]   // départements limitrophes, aussi placés sur la carte
const NOM_DEPT: Record<string, string> = { "22": "Côtes-d’Armor", "29": "Finistère", "35": "Ille-et-Vilaine", "44": "Loire-Atlantique", "56": "Morbihan", "49": "Maine-et-Loire", "50": "Manche", "53": "Mayenne", "72": "Sarthe", "85": "Vendée", "14": "Calvados", "76": "Seine-Maritime" }
const sansAccent = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()

// ---------- Discussion : petit salon en direct entre adhérents ----------
type MsgDisc = { id: string; email: string; auteur: string; texte: string; cree_le: string }
// sections de la discussion (table discussion_sections) : réglées par les administrateurs
type SectionDisc = { cle: string; nom: string; acces: "membres" | "admin"; ordre: number; whatsapp: string | null; masquee: boolean }
const SECTIONS_SECOURS: SectionDisc[] = [{ cle: "generale", nom: "Générale", acces: "membres", ordre: 0, whatsapp: null, masquee: false }]

// réglage discret des sections, pour les administrateurs
function ReglageSections({ sections, recharger, fermer }: { sections: SectionDisc[]; recharger: () => void; fermer: () => void }) {
    const client = sb()!
    const [msg, setMsg] = React.useState<{ t: string; err?: boolean } | null>(null)
    const [nouveau, setNouveau] = React.useState({ nom: "", acces: "membres" })
    const maj = async (cle: string, champs: Partial<SectionDisc>) => {
        const { error } = await client.from("discussion_sections").update(champs).eq("cle", cle)
        if (error) setMsg({ t: error.message, err: true }); else { setMsg({ t: "Enregistré." }); recharger() }
    }
    const ajouter = async () => {
        const nom = nouveau.nom.trim(); if (!nom) return
        const cle = nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) + "-" + Math.random().toString(36).slice(2, 6)
        const ordre = Math.max(0, ...sections.map((x) => x.ordre)) + 10
        const { error } = await client.from("discussion_sections").insert({ cle, nom: nom.slice(0, 40), acces: nouveau.acces, ordre })
        if (error) setMsg({ t: error.message, err: true }); else { setNouveau({ nom: "", acces: nouveau.acces }); setMsg({ t: `Section « ${nom} » ajoutée.` }); recharger() }
    }
    const supprimerSection = async (x: SectionDisc) => {
        const { count } = await client.from("discussion").select("id", { count: "exact", head: true }).eq("section", x.cle)
        if (!window.confirm(`Supprimer la section « ${x.nom} »${count ? ` et ses ${count} message${count > 1 ? "s" : ""}` : ""} ? C’est définitif.`)) return
        const r1 = await client.from("discussion").delete().eq("section", x.cle)
        if (r1.error) { setMsg({ t: r1.error.message, err: true }); return }
        const r2 = await client.from("discussion_sections").delete().eq("cle", x.cle)
        if (r2.error) setMsg({ t: r2.error.message, err: true }); else { setMsg({ t: `Section « ${x.nom} » supprimée.` }); recharger() }
    }
    const deplacer = (i: number, d: number) => {
        const l = [...sections]; const j = i + d; if (j < 0 || j >= l.length) return
        maj(l[i].cle, { ordre: l[j].ordre }).then(() => maj(l[j].cle, { ordre: l[i].ordre }))
    }
    const champ: React.CSSProperties = { ...input, padding: "7px 9px", fontSize: 13 }
    return (
        <div style={{ padding: "12px 18px", borderBottom: `1px solid var(--cl-C-line, ${C.line})`, background: `var(--cb-C-panel2, ${C.panel2})`, display: "grid", gap: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
                <b style={{ fontSize: 14 }}>Sections de la discussion</b>
                <button style={{ ...small(), padding: "5px 10px" }} onClick={fermer}>Fermer</button>
            </div>
            <p style={{ ...muted, fontSize: 12, margin: 0 }}>« Tous les adhérents » : visible de chaque adhérent connecté. « Administrateurs » : réservé aux administrateurs du site. Une section masquée garde ses messages mais disparaît de la barre.</p>
            {sections.map((x, i) => (
                <div key={x.cle} style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center", opacity: x.masquee ? 0.55 : 1, paddingBottom: 6, borderBottom: `1px solid var(--cl-C-line, ${C.line})` }}>
                    <span style={{ display: "flex", gap: 2 }}><button style={{ ...small(), padding: "4px 7px" }} onClick={() => deplacer(i, -1)} disabled={i === 0} aria-label="Monter">↑</button><button style={{ ...small(), padding: "4px 7px" }} onClick={() => deplacer(i, 1)} disabled={i === sections.length - 1} aria-label="Descendre">↓</button></span>
                    <input style={{ ...champ, flex: "1 1 140px", width: "auto" }} defaultValue={x.nom} maxLength={40} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== x.nom) maj(x.cle, { nom: v }) }} />
                    <select style={{ ...champ, flex: "0 1 170px", width: "auto" }} value={x.acces} disabled={x.cle === "generale"} onChange={(e) => maj(x.cle, { acces: e.target.value as any })}><option value="membres">Tous les adhérents</option><option value="admin">Administrateurs</option></select>
                    {x.cle === "generale" ? null : <button style={{ ...small(), padding: "6px 10px" }} onClick={() => maj(x.cle, { masquee: !x.masquee })}>{x.masquee ? "Afficher" : "Masquer"}</button>}
                    {x.cle === "generale" ? null : <button style={{ ...small(), padding: "6px 10px", color: `var(--ct-C-danger, ${C.danger})` }} onClick={() => supprimerSection(x)}>Supprimer</button>}
                </div>
            ))}
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginTop: 4 }}>
                <input style={{ ...champ, flex: "1 1 180px", width: "auto" }} placeholder="Nouvelle section (ex. Sorties, Bourse aux plantes)" value={nouveau.nom} maxLength={40} onChange={(e) => setNouveau({ ...nouveau, nom: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") ajouter() }} />
                <select style={{ ...champ, width: "auto" }} value={nouveau.acces} onChange={(e) => setNouveau({ ...nouveau, acces: e.target.value })}><option value="membres">Tous les adhérents</option><option value="admin">Administrateurs</option></select>
                <button style={{ ...small(), padding: "7px 12px", borderColor: `var(--cl-C-accent, ${C.accent})`, color: `var(--ct-C-accent, ${C.accent})` }} onClick={ajouter} disabled={!nouveau.nom.trim()}>Ajouter</button>
            </div>
            {msg && <Msg text={msg.t} err={msg.err} />}
        </div>
    )
}
function Discussion({ moi }: { moi: Adherent }) {
    const client = sb()!
    const moiEmail = moi.email.toLowerCase()
    const admin = moi.role === "admin"
    const [section, setSection] = React.useState("generale")
    const [sections, setSections] = React.useState<SectionDisc[]>(SECTIONS_SECOURS)
    const [reglage, setReglage] = React.useState(false)
    const chargerSections = React.useCallback(() => { client.from("discussion_sections").select("*").order("ordre").then(({ data, error }: any) => { if (!error && data?.length) setSections(data) }) }, [])
    React.useEffect(() => { chargerSections() }, [])
    const sectionRef = React.useRef("generale")
    const [nonLus, setNonLus] = React.useState<Record<string, number>>({})
    const compter = React.useCallback(() => { client.rpc("discussion_non_lus_sections").then(({ data }: any) => setNonLus({ ...(data || {}), [sectionRef.current]: 0 })) }, [])
    const [msgs, setMsgs] = React.useState<MsgDisc[] | null>(null)
    const [inactif, setInactif] = React.useState(false)
    const [texte, setTexte] = React.useState("")
    const [erreur, setErreur] = React.useState("")
    const [envoi, setEnvoi] = React.useState(false)
    const fil = React.useRef<HTMLDivElement>(null)
    const enBas = React.useRef(true)
    const [action, setAction] = React.useState<string | null>(null)
    const zone = React.useRef<HTMLTextAreaElement>(null)
    // la zone d'écriture grandit avec le texte (jusqu'à 5 lignes environ)
    React.useEffect(() => { const el = zone.current; if (!el) return; el.style.height = "auto"; el.style.height = Math.min(140, Math.max(44, el.scrollHeight)) + "px" }, [texte])
    const auteur = [moi.prenom, moi.nom ? moi.nom.charAt(0).toUpperCase() + "." : ""].filter(Boolean).join(" ") || moi.email.split("@")[0]
    const minuterieVu = React.useRef<any>(null)
    const marquerVu = () => { const sec = sectionRef.current; clearTimeout(minuterieVu.current); minuterieVu.current = setTimeout(() => client.rpc("discussion_vue", { p_section: sec }).then(() => {}), 1500) }
    const charger = React.useCallback(async () => {
        const sec = sectionRef.current
        const { data, error } = await client.from("discussion").select("*").eq("section", sec).order("cree_le", { ascending: false }).limit(300)
        if (sec !== sectionRef.current) return
        if (error) { setInactif(true); setMsgs([]); return }
        setMsgs((data ?? []).reverse()); marquerVu()
    }, [])
    React.useEffect(() => { if (!sections.some((x) => x.cle === section)) changerSection("generale") }, [sections])
    const changerSection = (sec: string) => { if (sec === sectionRef.current) return; sectionRef.current = sec; setSection(sec); setMsgs(null); enBas.current = true; setNonLus((n) => ({ ...n, [sec]: 0 })); charger() }
    React.useEffect(() => { compter() }, [])
    React.useEffect(() => {
        charger()
        let canal: any = null
        try {
            canal = client.channel?.("acs-discussion")
                ?.on("postgres_changes", { event: "*", schema: "public", table: "discussion" }, (p: any) => {
                    const sec = (p.new && p.new.section) || (p.old && p.old.section) || "generale"
                    if (sec !== sectionRef.current) {
                        // message dans une autre section : on l'ajoute à son compteur
                        if (p.eventType === "INSERT" && String(p.new.email || "").toLowerCase() !== moiEmail) setNonLus((n) => ({ ...n, [sec]: (n[sec] || 0) + 1 }))
                        return
                    }
                    if (p.eventType === "INSERT") setMsgs((l) => (l && !l.some((m) => m.id === p.new.id) ? [...l, p.new] : l))
                    if (p.eventType === "DELETE") setMsgs((l) => (l ? l.filter((m) => m.id !== p.old.id) : l))
                    marquerVu()
                })
                ?.subscribe()
        } catch (e) {}
        const minuterie = setInterval(() => { if (document.hidden) return; charger(); if (admin) compter() }, 60000) // filet de sécurité si le direct est coupé (pas quand l’onglet est en arrière-plan)
        return () => { clearInterval(minuterie); try { canal && client.removeChannel(canal) } catch (e) {} }
    }, [])
    React.useEffect(() => { const el = fil.current; if (el && enBas.current) el.scrollTop = el.scrollHeight }, [msgs])
    const envoyer = async () => {
        const t = texte.trim()
        if (!t || envoi) return
        setEnvoi(true); setErreur("")
        const { data, error } = await client.from("discussion").insert({ auteur, texte: t.slice(0, 1000), section: sectionRef.current }).select().single()
        setEnvoi(false)
        if (error) { setErreur("Envoi impossible : " + error.message); return }
        setTexte(""); enBas.current = true
        setMsgs((l) => (l && data && !l.some((m) => m.id === data.id) ? [...l, data] : l))
    }
    const supprimer = async (m: MsgDisc) => {
        if (!window.confirm("Supprimer ce message ?")) return
        const { error } = await client.from("discussion").delete().eq("id", m.id)
        if (error) setErreur(error.message); else setMsgs((l) => (l ? l.filter((x) => x.id !== m.id) : l))
    }
    const visibles = sections.filter((x) => !x.masquee && (x.acces === "membres" || admin)).sort((a, b) => (a.acces === "admin" ? 1 : 0) - (b.acces === "admin" ? 1 : 0) || a.ordre - b.ordre)
    const courante = sections.find((x) => x.cle === section)
    if (inactif) return <div style={box}><h2 style={h2}>Discussion</h2><p style={muted}>Le salon de discussion n’est pas encore activé. Un administrateur doit d’abord l’installer.</p></div>
    const jour = (d: string) => new Date(d).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })
    const heure = (d: string) => new Date(d).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
    return (
        <div style={{ ...box, padding: 0, display: "flex", flexDirection: "column", height: "min(70vh, 640px)", minHeight: 380 }}>
            {/* sections : ligne 1 pour les adhérents (+ réglage), ligne 2 réservée aux administrateurs ; chaque ligne défile au doigt */}
            {(() => {
                const puce = ({ cle: k, nom: t, acces }: SectionDisc) => {
                    const actif = section === k, n = nonLus[k] || 0
                    return <button key={k} onClick={() => changerSection(k)} title={acces === "admin" ? "Section réservée aux administrateurs" : undefined} style={{ ...small(), flex: "1 1 auto", whiteSpace: "nowrap", padding: "7px 10px", justifyContent: "center", borderStyle: acces === "admin" ? "dashed" : "solid", fontWeight: 600, display: "inline-flex", alignItems: "center", gap: 6, background: actif ? `var(--cb-C-accent, ${C.accent})` : "transparent", color: actif ? `var(--ct-C-accentDark, ${C.accentDark})` : `var(--ct-C-txt, ${C.txt})`, borderColor: actif ? `var(--cl-C-accent, ${C.accent})` : `var(--cl-C-line, ${C.line})` }}>
                        {t}{n > 0 && !actif && <span style={{ background: "var(--cb-badge, #0b0806)", color: "var(--ct-badge, #ffffff)", border: "1px solid var(--cl-badge, #ffffff)", fontSize: 11, fontWeight: 700, height: 18, minWidth: 18, padding: "0 3px", display: "inline-flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box" }}>{n}</span>}
                    </button>
                }
                // une seule liste qui passe à la ligne (pas de défilement) : sections des adhérents, puis celles des administrateurs ;
                // chaque bouton s'élargit au prorata de son texte pour remplir les lignes
                if (visibles.length < 2 && !admin) return null
                return <div style={{ borderBottom: `1px solid var(--cl-C-line, ${C.line})`, padding: "10px 16px", display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                    {visibles.map((x) => <React.Fragment key={x.cle}>{puce(x)}</React.Fragment>)}
                    {admin && <button onClick={() => setReglage(!reglage)} title="Régler les sections" aria-label="Régler les sections" style={{ flex: "none", background: "transparent", border: `1px solid ${reglage ? `var(--cl-C-accent, ${C.accent})` : "transparent"}`, color: `var(--ct-C-mute, ${C.mute})`, cursor: "pointer", fontSize: 16, padding: "4px 8px", lineHeight: 1 }}>⚙</button>}
                </div>
            })()}
            {admin && reglage && <ReglageSections sections={sections} recharger={chargerSections} fermer={() => setReglage(false)} />}
            <div style={{ padding: "7px 16px", borderBottom: `1px solid var(--cl-C-line, ${C.line})`, fontSize: 12, color: `var(--ct-C-mute, ${C.mute})` }}>
                {courante?.acces === "admin" ? "Réservé aux administrateurs du site" : "Visible par tous les adhérents · restons courtois"}
            </div>
            <div ref={fil} onScroll={(e) => { const el = e.currentTarget; enBas.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60 }} style={{ flex: "1 1 auto", overflowY: "auto", padding: "12px 18px", display: "flex", flexDirection: "column", gap: 4 }}>
                {msgs === null && <p style={muted}>Chargement…</p>}
                {msgs && msgs.length === 0 && <p style={{ ...muted, margin: "auto", textAlign: "center" }}>Aucun message pour l’instant. Lancez la conversation !</p>}
                {msgs?.map((m, i) => {
                    const prec = msgs[i - 1]
                    const nouveauJour = !prec || jour(prec.cree_le) !== jour(m.cree_le)
                    const suite = !nouveauJour && prec && prec.email === m.email && new Date(m.cree_le).getTime() - new Date(prec.cree_le).getTime() < 5 * 60000
                    const mien = m.email === moiEmail
                    return (
                        <React.Fragment key={m.id}>
                            {nouveauJour && <div style={{ textAlign: "center", fontSize: 12, color: `var(--ct-C-mute, ${C.mute})`, margin: "14px 0 6px" }}>{jour(m.cree_le).replace(/^./, (c) => c.toUpperCase())}</div>}
                            <div style={{ display: "flex", flexDirection: "column", alignItems: mien ? "flex-end" : "flex-start", marginTop: suite ? 0 : 8 }}>
                                {!suite && <div style={{ fontSize: 12, color: `var(--ct-C-mute, ${C.mute})`, margin: "0 2px 3px" }}>{mien ? "Vous" : m.auteur} · {heure(m.cree_le)}</div>}
                                {/* bulle : les vôtres à droite sur vert sombre ; un appui sur un message que vous pouvez retirer propose « Supprimer » */}
                                <div onClick={() => (mien || admin) && setAction(action === m.id ? null : m.id)} style={{ maxWidth: "84%", background: mien ? "var(--cb-2f3a29, #2f3a29)" : "var(--cb-2a221c, #2a221c)", color: `var(--ct-C-txt, ${C.txt})`, border: `1px solid ${mien ? "var(--cl-4d6340, #4d6340)" : `var(--cl-C-line, ${C.line})`}`, padding: "8px 12px", fontSize: 15, lineHeight: 1.45, whiteSpace: "pre-wrap", overflowWrap: "anywhere", cursor: mien || admin ? "pointer" : "default" }}>{m.texte}</div>
                                {action === m.id && (mien || admin) && <button onClick={() => { setAction(null); supprimer(m) }} style={{ background: "transparent", border: "none", color: `var(--ct-C-danger, ${C.danger})`, cursor: "pointer", fontSize: 12.5, padding: "4px 2px", textDecoration: "underline" }}>Supprimer ce message</button>}
                            </div>
                        </React.Fragment>
                    )
                })}
            </div>
            <div style={{ borderTop: `1px solid var(--cl-C-line, ${C.line})`, padding: "10px 12px", display: "flex", gap: 8, alignItems: "flex-end", background: `var(--cb-C-bg, ${C.bg})` }}>
                <textarea ref={zone} value={texte} onChange={(e) => setTexte(e.target.value)} maxLength={1000} rows={1} placeholder="Votre message…"
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); envoyer() } }}
                    style={{ ...input, resize: "none", minHeight: 44, maxHeight: 140, fontSize: 16, lineHeight: 1.4 }} />
                <button style={{ ...btn(), flex: "none", width: 46, height: 44, padding: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", opacity: texte.trim() && !envoi ? 1 : 0.5 }} onClick={envoyer} disabled={!texte.trim() || envoi} aria-label="Envoyer" title="Envoyer">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                </button>
            </div>
            {erreur && <div style={{ padding: "0 14px 12px" }}><Msg text={erreur} err /></div>}
        </div>
    )
}

function Annuaire() {
    const client = sb()!
    const [liste, setListe] = React.useState<Fiche[] | null>(null)
    const [err, setErr] = React.useState("")
    const [q, setQ] = React.useState("")
    const [commune, setCommune] = React.useState<string | null>(null)
    const [survol, setSurvol] = React.useState<string | null>(null)
    const ref = React.useRef<HTMLDivElement>(null)
    const [w, setW] = React.useState(900)
    // nom de commune : en grand sur une ligne tant qu’il tient dans la largeur disponible, sinon plus petit sur deux lignes
    const nomRef = React.useRef<HTMLSpanElement>(null)
    // null : taille normale ; un nombre : taille réduite pour tenir pile sur une ligne ; "2l" : trop long, deux lignes
    const [nomTaille, setNomTaille] = React.useState<number | "2l" | null>(null)
    React.useLayoutEffect(() => { setNomTaille(null) }, [survol, commune, w])
    React.useLayoutEffect(() => {
        const el = nomRef.current
        if (!el || nomTaille !== null || el.scrollWidth <= el.clientWidth + 1) return
        const base = parseFloat(getComputedStyle(el).fontSize) || 19
        const t = Math.floor(base * (el.clientWidth / el.scrollWidth) * 0.97 * 10) / 10
        setNomTaille(t >= 13 ? t : "2l")
    })
    React.useEffect(() => { client.rpc("annuaire").then(({ data, error }: any) => { if (error) setErr(error.message); else setListe(data ?? []) }) }, [])
    // tracé de la côte bretonne (≈ 60 Ko) chargé seulement à l’ouverture de l’annuaire
    const [geo, setGeo] = React.useState<{ COTE: string; pt: (lon: number, lat: number) => [number, number]; VOISINS: [string, string, number, number][]; COTE_VOISINS: string; DEPTS: Record<string, [number, number, number, number, string]>; LIMITES: Record<string, string> } | null>(null)
    React.useEffect(() => { import("./CarteBretagne.tsx").then((m: any) => setGeo({ COTE: m.COTE, pt: m.pt, VOISINS: m.VOISINS || [], COTE_VOISINS: m.COTE_VOISINS || "", DEPTS: m.DEPTS_BZH_GEO || {}, LIMITES: m.LIMITES_BZH || {} })) }, [])
    // zoom automatique sur le département breton de la commune choisie (animation du cadrage, la carte de base ne change pas)
    const [vue, setVue] = React.useState<number[]>(VUE_BASE)
    // touche Échap : retour à la vue d’ensemble, comme le bouton plein écran
    React.useEffect(() => {
        if (!commune) return
        const touche = (e: KeyboardEvent) => { if (e.key === "Escape") setCommune(null) }
        window.addEventListener("keydown", touche)
        return () => window.removeEventListener("keydown", touche)
    }, [commune])
    const vueRef = React.useRef<number[]>(VUE_BASE)
    React.useEffect(() => {
        const bx = commune && geo ? geo.DEPTS[commune.slice(0, 2)] : null
        let cible = VUE_BASE
        if (bx) {
            const m = 10, R = VUE_BASE[2] / VUE_BASE[3]
            let w = bx[2] - bx[0] + 2 * m, h = bx[3] - bx[1] + 2 * m
            if (w / h < R) w = h * R; else h = w / R
            cible = [(bx[0] + bx[2]) / 2 - w / 2, (bx[1] + bx[3]) / 2 - h / 2, w, h]
        }
        const depart = vueRef.current
        if (depart.every((v, i) => Math.abs(v - cible[i]) < 0.01)) return
        const calme = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        if (calme) { vueRef.current = cible; setVue(cible); return }
        let raf = 0; const t0 = performance.now(), duree = 650
        const pas = (t: number) => {
            const p = Math.min(1, (t - t0) / duree), e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2
            const v = depart.map((a, i) => a + (cible[i] - a) * e)
            vueRef.current = v; setVue(v)
            if (p < 1) raf = requestAnimationFrame(pas)
        }
        raf = requestAnimationFrame(pas)
        return () => cancelAnimationFrame(raf)
    }, [commune, geo])
    React.useEffect(() => { const el = ref.current; if (!el) return; const ro = new ResizeObserver(() => setW(el.clientWidth)); ro.observe(el); setW(el.clientWidth); return () => ro.disconnect() }, [liste, geo])

    if (err) return <div style={box}><p style={{ ...muted, color: `var(--ct-C-danger, ${C.danger})` }}>{err}</p></div>
    if (!liste || !geo) return <div style={box}><Squelette lignes={8} hauteur={320} /></div>
    const { COTE, pt, VOISINS, COTE_VOISINS, DEPTS, LIMITES } = geo
    const z = vue[2] / VUE_BASE[2]   // échelle : points et textes gardent la même taille à l’écran

    const cle = (f: Fiche) => `${f.code_postal || ""} ${f.ville || ""}`
    const bzh = (f: Fiche) => DEPTS_BZH.includes((f.code_postal || "").slice(0, 2))
    const surCarte = (f: Fiche) => bzh(f) || DEPTS_VOISINS.includes((f.code_postal || "").slice(0, 2))
    const cherche = (f: Fiche) => !q || sansAccent([f.prenom, f.nom, f.conjoint, f.ville, f.code_postal].join(" ")).includes(sansAccent(q))
    const communes = new Map<string, { ville: string; x: number; y: number; n: number }>()
    for (const f of liste) if (surCarte(f) && f.lat != null && f.lon != null) {
        const k = cle(f), c = communes.get(k)
        if (c) c.n++; else { const [x, y] = pt(f.lon, f.lat); communes.set(k, { ville: f.ville || "", x, y, n: 1 }) }
    }
    const filtres = liste.filter(cherche)
    const enBzh = filtres.filter((f) => surCarte(f) && (!commune || cle(f) === commune))
    const hors = filtres.filter((f) => !surCarte(f))
    const parDept = new Map<string, Fiche[]>()
    for (const f of hors) { const d = (f.code_postal || "??").slice(0, 2); parDept.set(d, [...(parDept.get(d) || []), f]) }
    const etroit = w < 820
    const allumees = new Set(filtres.filter(surCarte).map(cle))
    const infosCle = survol || commune, infos = infosCle ? communes.get(infosCle) : null

    const carte = (
        <div style={{ position: "relative", flex: etroit ? "none" : "1.3 1 0", width: etroit ? "100%" : undefined, minWidth: 0, overflow: "visible", display: "flex", flexDirection: "column" }}>
            <div style={{ width: "100%", aspectRatio: "344 / 252", position: "relative", overflow: "visible" }}>
            <svg viewBox={vue.map((v) => v.toFixed(2)).join(" ")} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block", overflow: "visible" }} role="img" aria-label="Carte des adhérents en Bretagne">
                <clipPath id="annu-cadre"><rect x={vue[0]} y={vue[1]} width={vue[2]} height={vue[3]} /></clipPath>
                {commune && DEPTS[commune.slice(0, 2)] && <g clipPath="url(#annu-cadre)" style={{ pointerEvents: "none" }} opacity={Math.min(1, (1 - z) / 0.4)}>
                    {Object.entries(LIMITES).filter(([p]) => !p.split("-").includes(commune.slice(0, 2))).map(([p, d]) => <path key={p} d={d} fill="none" stroke={CH.txt} style={{ stroke: `var(--ct-C-txt, ${CH.txt})` }} strokeOpacity={0.3} strokeWidth={0.8} strokeDasharray="3 2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />)}
                    <path d={DEPTS[commune.slice(0, 2)][4]} fill="none" stroke={CH.txt} style={{ stroke: `var(--ct-C-txt, ${CH.txt})` }} strokeOpacity={0.6} strokeWidth={1} strokeDasharray="4 3" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
                </g>}
                <g clipPath="url(#annu-cadre)">{VOISINS.map(([d, chemin]) => <path key={d} d={chemin} fill="none" stroke={CH.txt} style={{ stroke: `var(--ct-C-txt, ${CH.txt})` }} strokeOpacity={0.3} strokeWidth={0.8} strokeDasharray="3 2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />)}</g>
                <path d={COTE_VOISINS} fill="none" stroke={CH.txt} style={{ stroke: `var(--ct-C-txt, ${CH.txt})` }} strokeOpacity={0.75} strokeWidth={1} strokeLinejoin="round" vectorEffect="non-scaling-stroke" clipPath="url(#annu-cadre)" />
                <path d={COTE} fill="none" stroke={CH.txt} style={{ stroke: `var(--ct-C-txt, ${CH.txt})` }} strokeOpacity={0.75} strokeWidth={1} strokeLinejoin="round" vectorEffect="non-scaling-stroke" clipPath="url(#annu-cadre)" />
                <g clipPath="url(#annu-cadre)">{[...communes.entries()].map(([k, c]) => {
                    const actif = commune === k, eteint = !allumees.has(k)
                    return (
                        <g key={k} style={{ cursor: "pointer" }} onClick={() => setCommune(actif ? null : k)} onMouseEnter={() => setSurvol(k)} onMouseLeave={() => setSurvol(null)}>
                            <circle cx={c.x} cy={c.y} r={7 * z} fill="transparent" />
                            <circle cx={c.x} cy={c.y} r={(2.4 + 1 * Math.sqrt(c.n - 1)) * z} fill={actif ? "#d9805f" : CH.accent} style={{ fill: actif ? "#d9805f" : `var(--ct-C-accent, ${CH.accent})`, stroke: `var(--cb-C-bg, ${CH.bg})` }} fillOpacity={eteint ? 0.2 : 0.95} stroke={CH.bg} strokeWidth={0.5 * z} />
                        </g>
                    )
                })}</g>
                {survol && communes.get(survol) && (() => { const c = communes.get(survol)!; return <circle cx={c.x} cy={c.y} r={(2.4 + Math.sqrt(c.n - 1) + 2.2) * z} fill="none" stroke={CH.txt} style={{ stroke: `var(--ct-C-txt, ${CH.txt})`, pointerEvents: "none" }} strokeOpacity={0.8} strokeWidth={0.7 * z} /> })()}
            </svg>
            </div>
        </div>
    )

    const fiche = (f: Fiche) => (
        <div key={f.id} style={{ background: `var(--cb-C-bg, ${C.bg})`, border: `1px solid var(--cl-C-line, ${C.line})`, padding: "16px 18px", display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
            <span style={{ fontFamily: serif, fontSize: 18, fontWeight: 600, lineHeight: 1.25 }}>{[f.prenom, f.nom].filter(Boolean).join(" ")}</span>
            {f.conjoint && <span style={{ color: `var(--ct-C-mute, ${C.mute})`, fontSize: 13 }}>et {f.conjoint}</span>}
            <span style={{ color: `var(--ct-C-accent, ${C.accent})`, fontSize: 13, letterSpacing: "0.02em" }}>{f.ville}{f.code_postal ? ` (${f.code_postal.slice(0, 2)})` : ""}</span>
            <a href={`mailto:${f.email}`} style={{ color: `var(--ct-C-txt, ${C.txt})`, textDecoration: "none", fontSize: 14, wordBreak: "break-all", marginTop: 6 }}>{f.email}</a>
            {f.telephone && <a href={`tel:${f.telephone.replace(/\s/g, "")}`} style={{ color: `var(--ct-C-txt, ${C.txt})`, textDecoration: "none", fontSize: 14, opacity: 0.85 }}>{f.telephone}</a>}
        </div>
    )
    const grille = (fs: Fiche[]) => <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 12 }}>{fs.map(fiche)}</div>
    const parDeptBzh = new Map<string, Fiche[]>()
    for (const f of enBzh) { const d = (f.code_postal || "").slice(0, 2); parDeptBzh.set(d, [...(parDeptBzh.get(d) || []), f]) }
    const titreGroupe = (t: string, n: number) => <div style={{ display: "flex", alignItems: "baseline", gap: 10, margin: "26px 0 12px", borderBottom: `1px solid var(--cl-C-line, ${C.line})`, paddingBottom: 8 }}><span style={{ fontFamily: serif, fontSize: 20, fontWeight: 600 }}>{t}</span><span style={{ color: `var(--ct-C-mute, ${C.mute})`, fontSize: 13 }}>{n} adhérent{n > 1 ? "s" : ""}</span></div>

    const cote = (
        <div style={{ flex: "1 1 0", minWidth: 0, display: "flex", flexDirection: "column", gap: 14 }}>
            <h3 style={{ ...h2, fontSize: 24, margin: 0 }}>Annuaire des adhérents</h3>
            <p style={{ ...muted, fontSize: 13, lineHeight: 1.5 }}>Pour échanger des plantes, covoiturer ou trouver un adhérent près de chez vous. Merci de ne pas diffuser les coordonnées.</p>
            <input style={input} placeholder="Rechercher un nom ou une commune…" value={q} onChange={(e) => { setQ(e.target.value); setCommune(null) }} />
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 1, background: `var(--cb-C-line, ${C.line})`, border: `1px solid var(--cl-C-line, ${C.line})` }}>
                {[[liste.length, "adhérents"], [liste.filter(bzh).length, "en Bretagne"], [communes.size, "communes"]].map(([n, t]) => <div key={t as string} style={{ background: `var(--cb-C-panel, ${C.panel})`, padding: "12px 14px" }}><div style={{ fontFamily: serif, fontSize: 24, fontWeight: 600 }}>{n}</div><div style={{ color: `var(--ct-C-mute, ${C.mute})`, fontSize: 12 }}>{t}</div></div>)}
            </div>
            {/* une seule ligne : Voir tout le monde | vue d’ensemble (si zoom) | nom de la commune survolée ou choisie */}
            <div style={etroit ? { display: "flex", alignItems: "stretch", minHeight: 58, minWidth: 0 } : { display: "flex", alignItems: "stretch", height: 62, minWidth: 0 }}>
                {commune && <button type="button" onClick={() => setCommune(null)} title="Voir tout le monde" aria-label="Voir tout le monde" style={{ flex: "none", width: etroit ? 44 : 50, alignSelf: "stretch", display: "inline-flex", alignItems: "center", justifyContent: "center", padding: 0, cursor: "pointer", background: `var(--cb-C-panel, ${C.panel})`, border: `1px solid var(--cl-C-line, ${C.line})`, color: `var(--ct-C-txt, ${C.txt})` }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M8 3H3v5M16 3h5v5M8 21H3v-5M16 21h5v-5" /></svg>
                </button>}
                {infos && infosCle ? <div aria-live="polite" style={{ minWidth: 0, flex: "1 1 auto", overflow: "hidden", marginLeft: commune ? -1 : 0, pointerEvents: "none", background: `var(--cb-C-panel, ${C.panel})`, border: `1px solid var(--cl-C-line, ${C.line})`, padding: etroit ? "7px 11px" : "4px 14px", display: "flex", flexDirection: "column", justifyContent: "center", gap: 2 }}>
                {(() => { const long = nomTaille === "2l"; return <span ref={nomRef} style={{ fontFamily: serif, fontSize: long ? (etroit ? 14 : 14.5) : typeof nomTaille === "number" ? nomTaille : (etroit ? 16 : 19), fontWeight: 600, lineHeight: long ? 1.08 : 1.2, color: `var(--ct-C-txt, ${C.txt})`, ...(long ? { display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflowWrap: "anywhere" } : { display: "block", whiteSpace: "nowrap" }), overflow: "hidden" } as React.CSSProperties}>{infos.ville}</span> })()}
                <span style={{ fontSize: 12, lineHeight: 1.25, flex: "none", color: `var(--ct-C-mute, ${C.mute})`, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>({infosCle.slice(0, 2)}) · {infos.n} adhérent{infos.n > 1 ? "s" : ""}</span>
                </div>
                    : !commune && <p style={{ ...muted, fontSize: 13, margin: 0, alignSelf: "center" }}>Cliquez sur un point de la carte pour voir qui habite dans la commune.</p>}
            </div>
        </div>
    )

    return (
        <div ref={ref} style={box}>
            <div style={{ display: "flex", flexDirection: etroit ? "column" : "row", gap: etroit ? 20 : 40, alignItems: etroit ? "stretch" : "center" }}>
                {cote}
                {carte}
            </div>
            {[...parDeptBzh.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([d, fs]) => <div key={d}>{titreGroupe(NOM_DEPT[d] || d, fs.length)}{grille(fs)}</div>)}
            {enBzh.length === 0 && <p style={{ ...muted, marginTop: 20 }}>Personne ne correspond.</p>}
            {!commune && hors.length > 0 && <div>{titreGroupe("Hors secteur", hors.length)}{grille(hors)}</div>}
        </div>
    )
}

// Composants partagés avec l’administration (regroupés pour ne pas apparaître comme composants séparés dans Framer)
export const UI = { Msg, Aide, Editeur, ChampForm, ImportAdherents, ResultatsSondage }

export const CHAMPS_PHOTO: Champ[] = [
    { k: "image_url", t: "Photo", type: "fichier", dossier: "galerie", accept: "image/*", requis: true },
    { k: "legende", t: "Légende", type: "text", place: "Ex. : Copiapoa cinerea, Chili" },
    { k: "album", t: "Catégorie", type: "choix", defaut: "Plantes", options: GALERIE.CATEGORIES.map((c) => [c, c] as [string, string]) },
    { k: "accueil", t: "Afficher sur la page d’accueil (visible de tous : aucune personne reconnaissable)", type: "bool", aide: "À cocher pour une seule photo par catégorie : c’est la couverture de la vignette sur l’accueil, la seule photo que voit le public. Toutes les autres restent réservées aux adhérents." },
    { k: "ordre", t: "Ordre d’affichage (1 = en premier)", type: "number" },
]
