// CampagneAdhesion.tsx — parties de la page Adhésion qui changent chaque année (année, tarif, lien de paiement).
// La campagne affichée est la plus récente dont la date d’ouverture est passée (table campagnes_adhesion,
// réglée dans l’administration › Adhésions et paiements). Sans la base, les valeurs de secours ci-dessous servent.
import * as React from "react"
import { createPortal } from "react-dom"
import { addPropertyControls, ControlType } from "framer"
import { useEmailContact } from "./EditionTextes.tsx"
import { sb } from "./AcsBase.tsx"

type Campagne = { annee: number; ouverture: string; tarif: number; lien: string | null; message: string | null; rib?: string | null; demi_tarif?: number | null }
const SECOURS: Campagne[] = [
    { annee: 2026, ouverture: "2025-12-01", tarif: 20, lien: "https://www.armorique-cactus-succulentes.com/collect/choice/649064-n-campagne-d-adhesion-2026", message: null },
    { annee: 2027, ouverture: "2027-01-01", tarif: 20, lien: null, message: null },
]
const aujourdhui = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` }
const choisir = (l: Campagne[]) => [...l].filter((c) => c.ouverture <= aujourdhui()).sort((a, b) => b.annee - a.annee)[0] ?? [...l].sort((a, b) => a.annee - b.annee)[0]

let cache: Promise<Campagne[]> | null = null
export function useCampagne(): Campagne {
    const [c, setC] = React.useState<Campagne>(() => choisir(SECOURS))
    React.useEffect(() => {
        const client = sb()
        if (!client) return
        cache ??= Promise.race([
            client.from("campagnes_adhesion").select("*").then(({ data, error }: any) => (error || !data?.length ? SECOURS : data)),
            new Promise<Campagne[]>((r) => setTimeout(() => r(SECOURS), 4000)),
        ])
        cache.then((l) => setC(choisir(l)))
    }, [])
    return c
}

const corps: React.CSSProperties = { fontFamily: "Poppins, sans-serif", fontSize: 16, lineHeight: 1.6, letterSpacing: "-0.02em", color: "var(--ct-tok-L1a5QpvCb, var(--token-L1a5QpvCb, #d8cdbb))", margin: 0 }
const titre3: React.CSSProperties = { fontFamily: "Fraunces, Georgia, serif", fontSize: 24, lineHeight: 1.2, letterSpacing: "-0.02em", fontWeight: 600, color: "var(--ct-tok-E8mvkF4lo, var(--token-E8mvkF4lo, #f6f0e6))", margin: 0 }

/**
 * @framerSupportedLayoutWidth any-prefer-fixed
 * @framerSupportedLayoutHeight auto
 */
export default function CampagneAdhesion(props: { partie: "titre" | "formules" | "bouton"; paiementDirect?: boolean }) {
    const MAIL = useEmailContact()
    const c = useCampagne()
    const partie = props.partie || "formules"

    if (partie === "titre")
        return <p style={{ fontFamily: "Poppins, sans-serif", fontSize: 12, fontWeight: 600, letterSpacing: "0.14em", lineHeight: 1.2, textTransform: "uppercase", color: "var(--ct-tok-Go0XBLfCt, var(--token-Go0XBLfCt, rgb(185, 212, 168)))", margin: 0 }}>Campagne d’adhésion {c.annee}</p>

    if (partie === "bouton") {
        if (c.lien || props.paiementDirect !== false) return <AdhesionEnLigne c={c} direct={props.paiementDirect !== false} />
        if (c.lien)
            return <a href={c.lien} target="_blank" rel="noopener" style={{ display: "inline-block", background: "var(--cb-tok-MiHhg4nfF, var(--token-MiHhg4nfF, #9bbd8a))", color: "var(--ct-tok-jJEdZAe14, var(--token-jJEdZAe14, rgb(22, 18, 15)))", padding: "14px 26px", fontFamily: "Poppins, sans-serif", fontSize: 15, fontWeight: 600, textDecoration: "none" }}>J’adhère en ligne pour {c.annee}</a>
        return (
            <div style={{ display: "grid", gap: 12, justifyItems: "start" }}>
                <p style={corps}>L’adhésion en ligne pour {c.annee} ouvre très bientôt. En attendant, écrivez-nous : nous vous répondrons avec le lien ou les modalités par chèque.</p>
                <a href={`mailto:${MAIL}?subject=${encodeURIComponent(`Adhésion ${c.annee}`)}`} style={{ display: "inline-block", border: "1px solid var(--cl-tok-MiHhg4nfF, var(--token-MiHhg4nfF, #9bbd8a))", color: "var(--ct-tok-E8mvkF4lo, var(--token-E8mvkF4lo, #f6f0e6))", padding: "13px 25px", fontFamily: "Poppins, sans-serif", fontSize: 15, fontWeight: 600, textDecoration: "none" }}>Nous écrire</a>
            </div>
        )
    }

    return (
        <div style={{ display: "grid", gap: 16, width: "100%" }}>
            <style>{`.acs-h2-adh{font-family:Fraunces,Georgia,serif;font-weight:600;font-size:28px;line-height:1.1;letter-spacing:-0.01em;color:var(--ct-C-txt, #f6f0e6);margin:0}
@media (min-width:810px){.acs-h2-adh{font-size:34px}}@media (min-width:1200px){.acs-h2-adh{font-size:40px}}`}</style>
            <h2 className="acs-h2-adh">Formules {c.annee}</h2>
            {c.message && <p style={{ ...corps, color: "var(--ct-tok-E8mvkF4lo, var(--token-E8mvkF4lo, #f6f0e6))", borderLeft: "2px solid var(--cl-tok-MiHhg4nfF, var(--token-MiHhg4nfF, #9bbd8a))", paddingLeft: 14 }}>{c.message}</p>}
            <h3 style={titre3}>Année complète pour un couple · {c.tarif} €</h3>
            <p style={corps}>Une seule cotisation pour le foyer, valable du 1er janvier au 31 décembre {c.annee}.</p>
            <h3 style={titre3}>Adhésion avec don · montant libre, à partir de {c.tarif} €</h3>
            <p style={corps}>Vous pouvez adhérer en faisant un don supérieur à la cotisation de {c.tarif} €. Vous recevrez un reçu fiscal vous permettant de déduire 66 % de votre don de vos impôts.</p>
        </div>
    )
}

addPropertyControls(CampagneAdhesion, {
    paiementDirect: { type: ControlType.Boolean, title: "Paiement au style du site", defaultValue: true, hidden: (p: any) => p.partie !== "bouton" },
    partie: { type: ControlType.Enum, title: "Partie", options: ["titre", "formules", "bouton"], optionTitles: ["Titre (année)", "Formules", "Bouton d’adhésion"], defaultValue: "formules" },
})


// fenêtre posée directement dans la page (et non dans l'en-tête, dont la mise en forme la décentrerait)
const AuCorps = ({ children }: { children: React.ReactNode }) => (typeof document !== "undefined" ? createPortal(children, document.body) : null)

// même texte que le bulletin d'adhésion papier (Communication › Courriers)
const DECLARATION = "Je sollicite mon adhésion à l’association Armorique Cactus Succulentes. Je déclare avoir reçu un exemplaire des statuts (et éventuellement du règlement intérieur) de l’association, dont j’ai pu prendre connaissance, et je m’engage à respecter les obligations des membres qui y figurent. Je déclare avoir été informé(e) des dispositions de la loi du 6 janvier 1978 relatives au droit d’accès et de rectification des données personnelles me concernant dans le fichier des membres de l’association."

// ---------- Adhésion en ligne : fenêtre au style du site, puis paiement sécurisé HelloAsso, puis activation immédiate ----------
// La fonction Supabase « helloasso » crée le paiement au tarif de la campagne et, au retour, vérifie le paiement chez
// HelloAsso et active l'adhésion (compte créé et code de connexion envoyé par e-mail aux nouveaux adhérents).
const coul = {
    fond: "var(--ct-tok-jJEdZAe14, var(--token-jJEdZAe14, #16120f))", fond2: "#211b16", txt: "var(--ct-tok-E8mvkF4lo, var(--token-E8mvkF4lo, #f6f0e6))",
    txt2: "var(--ct-tok-L1a5QpvCb, var(--token-L1a5QpvCb, #d8cdbb))", vert: "var(--cb-tok-MiHhg4nfF, var(--token-MiHhg4nfF, #9bbd8a))", vert2: "var(--ct-tok-Go0XBLfCt, var(--token-Go0XBLfCt, rgb(185, 212, 168)))", trait: "rgba(246,240,230,.16)",
}
const plein: React.CSSProperties = { all: "unset", boxSizing: "border-box", cursor: "pointer", display: "inline-block", background: coul.vert, color: "#16120f", padding: "14px 26px", fontFamily: "Poppins, sans-serif", fontSize: 15, fontWeight: 600, textAlign: "center" }
const vide: React.CSSProperties = { ...plein, background: "transparent", color: coul.txt, border: `1px solid ${coul.trait}`, padding: "13px 22px" }
const champ: React.CSSProperties = { width: "100%", boxSizing: "border-box", fontFamily: "Poppins, sans-serif", fontSize: 16, padding: "11px 12px", border: `1px solid ${coul.trait}`, background: "rgba(246,240,230,.06)", color: coul.txt, borderRadius: 0, outline: "none" }
const col: React.CSSProperties = { display: "grid", gap: 6, minWidth: 0 }
const aide: React.CSSProperties = { fontFamily: "Poppins, sans-serif", fontSize: 12.5, color: "var(--ct-tok-L1a5QpvCb, var(--token-L1a5QpvCb, #d8cdbb))" }
const etiq: React.CSSProperties = { fontFamily: "Poppins, sans-serif", fontSize: 12, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: coul.vert2 }

function AdhesionEnLigne({ c, direct }: { c: Campagne; direct: boolean }) {
    const [ouvert, setOuvert] = React.useState(false)
    const [f, setF] = React.useState({ formule: "couple", montant: "", prenom: "", nom: "", naissance: "", cj_prenom: "", cj_nom: "", cj_naissance: "", cj_email: "", cj_tel: "", email: "", telephone: "", fixe: "", adresse: "", code_postal: "", ville: "", annuaire: "", declaration: false })
    const [etat, setEtat] = React.useState<{ t: "saisie" | "envoi" | "verif" | "ok" | "attente" | "erreur"; m?: string; nouveau?: boolean }>({ t: "saisie" })
    const [renouv, setRenouv] = React.useState(false)
    // retour de HelloAsso : ?paiement=fini&checkoutIntentId=… ; lien « Renouveler » : ?renouveler
    React.useEffect(() => {
        const q = new URLSearchParams(location.search), id = q.get("checkoutIntentId"), pa = q.get("paiement")
        if (q.has("renouveler")) { setOuvert(true); try { history.replaceState(null, "", location.pathname) } catch (e) {} }
        if (!pa) return
        setOuvert(true)
        try { history.replaceState(null, "", location.pathname) } catch (e) {}
        // paiement en cours ou fait : la fenêtre « L'adhésion est ouverte » ne revient pas pendant 7 jours
        if (pa === "fini") try { localStorage.setItem("acs-rappel-pause", String(Date.now() + 7 * 864e5)) } catch (e) {}
        if (pa === "erreur") return setEtat({ t: "erreur", m: "Le paiement n’a pas abouti. Aucun montant n’a été prélevé. Vous pouvez réessayer." })
        if (pa === "retour" || !id) return setEtat({ t: "saisie" })
        setEtat({ t: "verif" })
        let n = 0
        const verifier = async () => {
            const { data, error } = (await sb()?.functions.invoke("helloasso", { body: { action: "verifier", checkoutIntentId: id } })) || ({} as any)
            if (!error && data?.paye) return setEtat({ t: "ok", nouveau: !!data.nouveauCompte, m: data.email })
            if (++n < 6) return setTimeout(verifier, 2500) // HelloAsso peut mettre quelques secondes à confirmer
            setEtat({ t: "attente" })
        }
        verifier()
    }, [])
    // personne connectée : préremplir
    React.useEffect(() => {
        if (!ouvert) return
        sb()?.auth.getUser().then(async ({ data }: any) => {
            const em = data?.user?.email; if (!em) return
            const { data: a } = await sb()!.from("adherents").select("*").eq("email", em.toLowerCase()).maybeSingle()
            if (a) setRenouv(true)
            const [cp, cn] = String(a?.conjoint || "").trim().split(/\s+(.+)/)
            const v = (x: any) => (x == null ? "" : String(x))
            setF((o) => ({ ...o, email: o.email || em, prenom: o.prenom || v(a?.prenom), nom: o.nom || v(a?.nom), naissance: o.naissance || v(a?.date_naissance), cj_prenom: o.cj_prenom || v(cp), cj_nom: o.cj_nom || v(cn), cj_naissance: o.cj_naissance || v(a?.conjoint_naissance), cj_email: o.cj_email || v(a?.conjoint_email), cj_tel: o.cj_tel || v(a?.conjoint_telephone), telephone: o.telephone || v(a?.telephone), fixe: o.fixe || v(a?.telephone_fixe), adresse: o.adresse || v(a?.adresse), code_postal: o.code_postal || v(a?.code_postal), ville: o.ville || v(a?.ville), annuaire: o.annuaire || (a ? (a.annuaire === false ? "non" : "oui") : "") }))
        })
    }, [ouvert])
    React.useEffect(() => {
        if (!ouvert) return
        const k = (e: KeyboardEvent) => { if (e.key === "Escape" && etat.t !== "envoi") setOuvert(false) }
        document.addEventListener("keydown", k); const o = document.body.style.overflow; document.body.style.overflow = "hidden"
        return () => { document.removeEventListener("keydown", k); document.body.style.overflow = o }
    }, [ouvert, etat.t])

    const demiOuvert = new Date().toISOString().slice(0, 10) >= `${c.annee}-07-01`
    const demiTarif = c.demi_tarif ?? 10
    const montant = f.formule === "don" ? Math.round(Number(f.montant.replace(",", ".")) || 0) : f.formule === "demi" ? demiTarif : c.tarif
    const payer = async (e: React.FormEvent) => {
        e.preventDefault()
        const manque = !f.prenom.trim() || !f.nom.trim() || !f.telephone.trim() || !f.adresse.trim() || !f.code_postal.trim() || !f.ville.trim() || !f.annuaire
        if (manque || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) return setEtat({ t: "erreur", m: "Merci de remplir tous les champs marqués d’un astérisque, avec une adresse e-mail valide." })
        if (f.formule === "don" && montant < c.tarif) return setEtat({ t: "erreur", m: `L’adhésion avec don est d’au moins ${c.tarif} €.` })
        if (!f.declaration) return setEtat({ t: "erreur", m: "Merci de cocher la déclaration d’adhésion." })
        setEtat({ t: "envoi" })
        try { localStorage.setItem("acs-rappel-pause", String(Date.now() + 864e5)) } catch (e) {}
        const infos = { conjoint: [f.cj_prenom.trim(), f.cj_nom.trim()].filter(Boolean).join(" "), telephone: f.telephone.trim(), telephone_fixe: f.fixe.trim(), adresse: f.adresse.trim(), code_postal: f.code_postal.trim(), ville: f.ville.trim(), annuaire: f.annuaire === "oui",
            date_naissance: f.naissance || undefined, conjoint_naissance: f.cj_naissance || undefined, conjoint_email: f.cj_email.trim(), conjoint_telephone: f.cj_tel.trim() }
        const { data, error } = (await sb()?.functions.invoke("helloasso", { body: { action: "payer", formule: f.formule, montant, declaration: f.declaration, prenom: f.prenom.trim(), nom: f.nom.trim(), email: f.email.trim(), infos } })) || ({} as any)
        let msg = data?.erreur as string | undefined
        if (error && !msg) try { msg = (await (error as any).context?.json?.())?.erreur } catch (e) {}
        if (msg && /^HelloAsso refuse|nécessaires|au moins|déclaration/.test(msg)) return setEtat({ t: "erreur", m: msg })
        if (error || !data?.url) return setEtat({ t: "erreur", m: "Le paiement en ligne est momentanément indisponible." + (c.lien ? " Vous pouvez utiliser le formulaire HelloAsso ci-dessous." : "") })
        location.href = data.url
    }
    const ch = (k: keyof typeof f) => (e: any) => setF((o) => ({ ...o, [k]: e.target.value }))
    const fermer = () => { if (etat.t !== "envoi") { setOuvert(false); if (["ok", "attente", "erreur"].includes(etat.t)) setEtat({ t: "saisie" }) } }

    if (!direct) return c.lien ? <a href={c.lien} target="_blank" rel="noopener" style={{ ...plein, textDecoration: "none" }}>J’adhère en ligne pour {c.annee}</a> : null
    const grille: React.CSSProperties = { display: "grid", gridTemplateColumns: typeof window !== "undefined" && window.innerWidth < 520 ? "1fr" : "1fr 1fr", gap: 12 }
    const p: React.CSSProperties = { fontFamily: "Poppins, sans-serif", fontSize: 15, lineHeight: 1.6, color: coul.txt2, margin: 0 }
    return <>
        <button style={plein} onClick={() => setOuvert(true)}>J’adhère en ligne pour {c.annee}</button>
        {ouvert && <AuCorps><div onClick={(e) => { if (e.target === e.currentTarget) fermer() }} style={{ position: "fixed", inset: 0, zIndex: 9999, background: "rgba(10,8,6,.8)", display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "24px 14px", overflowY: "auto", boxSizing: "border-box" }}>
            <div role="dialog" aria-modal="true" aria-label={`Adhésion ${c.annee}`} style={{ margin: "auto", width: "100%", maxWidth: 560, background: coul.fond2, border: `1px solid ${coul.trait}`, color: coul.txt, fontFamily: "Poppins, sans-serif" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, padding: "22px 24px 18px", borderBottom: `1px solid ${coul.trait}` }}>
                    <div><div style={etiq}>Adhésion {c.annee}</div><div style={{ fontFamily: "Fraunces, Georgia, serif", fontWeight: 600, fontSize: 28, lineHeight: 1.15, marginTop: 4 }}>{renouv ? "Renouveler mon adhésion" : "Rejoindre l’association"}</div></div>
                    <button onClick={fermer} aria-label="Fermer" style={{ all: "unset", cursor: "pointer", border: `1px solid ${coul.trait}`, padding: "7px 12px", fontSize: 14, color: coul.txt, whiteSpace: "nowrap" }}>Fermer ✕</button>
                </div>
                <div style={{ padding: "22px 24px 24px", display: "grid", gap: 16 }}>
                    {etat.t === "verif" && <p style={p}>Vérification de votre paiement auprès de HelloAsso…</p>}
                    {etat.t === "ok" && <>
                        <div style={{ fontFamily: "Fraunces, Georgia, serif", fontWeight: 600, fontSize: 24, color: coul.vert2 }}>Merci, votre adhésion {c.annee} est enregistrée.</div>
                        <p style={p}>{etat.nouveau ? <>Votre compte est créé. Votre code de connexion vient d’être envoyé à <b style={{ color: coul.txt }}>{etat.m}</b> : saisissez-le avec cette adresse sur la page de l’espace membre.</> : <>Votre accès à l’espace membre est à jour. Une confirmation a été envoyée à <b style={{ color: coul.txt }}>{etat.m}</b>.</>}</p>
                        <a href="/espace-membre" style={{ ...plein, textDecoration: "none", justifySelf: "start" }}>Aller à l’espace membre</a>
                    </>}
                    {etat.t === "attente" && <p style={p}>HelloAsso n’a pas encore confirmé votre paiement. Pas d’inquiétude : votre adhésion sera activée automatiquement dès sa confirmation, et vous recevrez un e-mail.</p>}
                    {["saisie", "envoi", "erreur"].includes(etat.t) && <form onSubmit={payer} style={{ display: "grid", gap: 14 }}>
                        {renouv && <p style={{ ...p, borderLeft: `2px solid ${coul.vert}`, paddingLeft: 12 }}>Vos coordonnées sont reprises de votre fiche : vérifiez-les avant de payer, elles seront mises à jour.</p>}
                        <div style={{ display: "grid", gap: 8 }}>
                            <span style={etiq}>Formule *</span>
                            {([["couple", `Année complète, seul ou en couple · ${c.tarif} €`, `Une seule cotisation pour le foyer, du 1er janvier au 31 décembre ${c.annee}.`], ...(demiOuvert ? [["demi", `Demi-année, à partir de juillet · ${demiTarif} €`, `Seul ou en couple, du 1er juillet au 31 décembre ${c.annee}.`]] : []), ["don", `Adhésion avec don · à partir de ${c.tarif} €`, "Montant libre : la part au-delà de la cotisation ouvre droit à un reçu fiscal (66 % déductibles de vos impôts)."]] as [string, string, string][]).map(([v, t, d]) => (
                                <label key={v} style={{ display: "grid", gridTemplateColumns: "20px 1fr", gap: 10, alignItems: "start", padding: "12px 14px", border: `1px solid ${f.formule === v ? coul.vert : coul.trait}`, cursor: "pointer", background: f.formule === v ? "rgba(155,189,138,.08)" : "transparent" }}>
                                    <input type="radio" name="formule" checked={f.formule === v} onChange={() => setF((o) => ({ ...o, formule: v }))} style={{ margin: "3px 0 0", accentColor: "#9bbd8a" }} />
                                    <span><span style={{ display: "block", color: coul.txt, fontWeight: 600, fontSize: 15 }}>{t}</span><span style={{ ...p, fontSize: 13 }}>{d}</span></span>
                                </label>))}
                            {f.formule === "don" && <label style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 4 }}><span style={etiq}>Montant *</span><input inputMode="decimal" value={f.montant} onChange={ch("montant")} placeholder={String(c.tarif + 10)} style={{ ...champ, width: 120 }} /><span style={{ color: coul.txt2 }}>€ (minimum {c.tarif} €)</span></label>}
                        </div>
                        <div style={{ ...etiq, color: coul.txt, borderTop: `1px solid ${coul.trait}`, paddingTop: 12 }}>Adhérent</div>
                        <div style={grille}>
                            <label style={col}><span style={etiq}>Prénom *</span><input value={f.prenom} onChange={ch("prenom")} autoComplete="given-name" style={champ} /></label>
                            <label style={col}><span style={etiq}>Nom *</span><input value={f.nom} onChange={ch("nom")} autoComplete="family-name" style={champ} /></label>
                        </div>
                        <div style={grille}>
                            <label style={col}><span style={etiq}>Date de naissance</span><input type="date" value={f.naissance} onChange={ch("naissance")} autoComplete="bday" style={champ} /></label>
                            <label style={col}><span style={etiq}>Portable *</span><input type="tel" value={f.telephone} onChange={ch("telephone")} autoComplete="tel" style={champ} /></label>
                        </div>
                        <div style={grille}>
                            <label style={col}><span style={etiq}>Adresse e-mail *</span><input type="email" value={f.email} onChange={ch("email")} autoComplete="email" style={champ} /></label>
                            <label style={col}><span style={etiq}>Téléphone fixe</span><input type="tel" value={f.fixe} onChange={ch("fixe")} style={champ} /></label>
                        </div>
                        <span style={{ ...aide, marginTop: -8 }}>L’adresse e-mail servira à vous connecter à l’espace membre.</span>
                        <div style={{ ...etiq, color: coul.txt, borderTop: `1px solid ${coul.trait}`, paddingTop: 12 }}>Conjoint <span style={{ ...aide, textTransform: "none", letterSpacing: 0, fontWeight: 400 }}>· facultatif, l’adhésion vaut pour le couple</span></div>
                        <div style={grille}>
                            <label style={col}><span style={etiq}>Prénom</span><input value={f.cj_prenom} onChange={ch("cj_prenom")} style={champ} /></label>
                            <label style={col}><span style={etiq}>Nom</span><input value={f.cj_nom} onChange={ch("cj_nom")} style={champ} /></label>
                        </div>
                        <div style={grille}>
                            <label style={col}><span style={etiq}>Date de naissance</span><input type="date" value={f.cj_naissance} onChange={ch("cj_naissance")} style={champ} /></label>
                            <label style={col}><span style={etiq}>Portable</span><input type="tel" value={f.cj_tel} onChange={ch("cj_tel")} style={champ} /></label>
                        </div>
                        <label style={col}><span style={etiq}>E-mail du conjoint</span><input type="email" value={f.cj_email} onChange={ch("cj_email")} style={champ} /></label>
                        <div style={{ ...etiq, color: coul.txt, borderTop: `1px solid ${coul.trait}`, paddingTop: 12 }}>Adresse</div>
                        <label style={col}><span style={etiq}>Adresse postale *</span><input value={f.adresse} onChange={ch("adresse")} autoComplete="street-address" style={champ} /></label>
                        <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,2fr)", gap: 12 }}>
                            <label style={col}><span style={etiq}>Code postal *</span><input inputMode="numeric" value={f.code_postal} onChange={ch("code_postal")} autoComplete="postal-code" style={champ} /></label>
                            <label style={col}><span style={etiq}>Commune *</span><input value={f.ville} onChange={ch("ville")} autoComplete="address-level2" style={champ} /></label>
                        </div>
                        <div style={col}><span style={etiq}>Apparaître dans l’annuaire des adhérents *</span>
                            <div style={{ display: "flex", gap: 20 }}>{["oui", "non"].map((v) => <label key={v} style={{ ...p, display: "flex", gap: 8, alignItems: "center", cursor: "pointer", color: coul.txt }}><input type="radio" name="annuaire" checked={f.annuaire === v} onChange={() => setF((o) => ({ ...o, annuaire: v }))} style={{ accentColor: "#9bbd8a" }} />{v === "oui" ? "Oui" : "Non"}</label>)}</div>
                            <span style={aide}>Visible seulement des adhérents connectés.</span></div>
                        <label style={{ display: "grid", gridTemplateColumns: "20px 1fr", gap: 10, alignItems: "start", cursor: "pointer", borderTop: `1px solid ${coul.trait}`, paddingTop: 14 }}>
                            <input type="checkbox" checked={f.declaration} onChange={(e) => setF((o) => ({ ...o, declaration: e.target.checked }))} style={{ margin: "3px 0 0", accentColor: "#9bbd8a" }} />
                            <span style={{ ...p, fontSize: 13.5, color: coul.txt }}>{DECLARATION} *</span>
                        </label>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", borderTop: `1px solid ${coul.trait}`, paddingTop: 14 }}><span style={p}>Total</span><span style={{ fontFamily: "Fraunces, Georgia, serif", fontSize: 26, fontWeight: 600 }}>{montant} €</span></div>
                        {etat.t === "erreur" && <p style={{ ...p, color: "#e8a08f" }}>{etat.m}</p>}
                        <button type="submit" disabled={etat.t === "envoi"} style={{ ...plein, width: "100%", opacity: etat.t === "envoi" ? 0.7 : 1 }}>{etat.t === "envoi" ? "Ouverture du paiement sécurisé…" : `Payer ${montant} €`}</button>
                        <p style={{ ...p, fontSize: 12.5 }}>Vous serez dirigé vers la page de paiement sécurisée de HelloAsso, puis ramené sur le site. HelloAsso vous proposera une contribution à son fonctionnement (environ 3 €), ajoutée par défaut : elle est facultative, cliquez sur « Modifier » pour la mettre à 0 €.</p>
                        {c.lien && etat.t === "erreur" && <a href={c.lien} target="_blank" rel="noopener" style={{ ...vide, textDecoration: "none" }}>Formulaire HelloAsso</a>}
                    </form>}
                </div>
            </div>
        </div></AuCorps>}
    </>
}


// ---------- Règle d'accès (identique à la fonction a_jour de la base, section 68) ----------
// à jour de l'année en cours, ou de l'année précédente jusqu'au 31 mars ; les administrateurs toujours.
export function aJourAdh(cotisation?: number | null, role?: string | null, d = new Date()) {
    const an = d.getFullYear(), c = cotisation ?? 0
    return role === "admin" || c >= an || (c >= an - 1 && d.getMonth() < 3)
}

// ---------- Paiement par virement : coordonnées et référence ----------
export function BlocVirement({ c, nom, ok }: { c: Campagne; nom?: string; ok?: boolean }) {
    const p: React.CSSProperties = { fontFamily: "Poppins, sans-serif", fontSize: 14.5, lineHeight: 1.6, color: coul.txt2, margin: 0 }
    return <div style={{ display: "grid", gap: 10, border: `1px solid ${coul.trait}`, padding: "14px 16px" }}>
        <div style={etiq}>Paiement par virement</div>
        {c.rib ? <p style={{ ...p, color: coul.txt, whiteSpace: "pre-line", fontFamily: "ui-monospace, Menlo, monospace", fontSize: 13.5 }}>{c.rib}</p> : <p style={p}>Les coordonnées bancaires de l’association vous seront communiquées par le trésorier : écrivez-nous.</p>}
        <p style={p}>Montant : <b style={{ color: coul.txt }}>{c.tarif} €</b> (ou plus avec un don) · Référence : <b style={{ color: coul.txt }}>Adhésion {c.annee}{nom ? " " + nom : ""}</b></p>
        <p style={p}>{ok ? "C’est noté : " : ""}votre accès sera mis à jour dès que le trésorier aura enregistré votre virement.</p>
        <p style={{ ...p, fontSize: 13 }}>Vous pouvez aussi régler par chèque à l’ordre de l’ACS ou en espèces, par exemple lors de l’assemblée générale.</p>
    </div>
}

// ---------- Fenêtre de lancement de campagne : « L'adhésion 2027 est ouverte » ----------
// Montrée aux adhérents connectés qui n'ont pas encore payé l'année de la campagne ouverte. « Plus tard » : de nouveau dans 14 jours.
export function RappelCampagne({ email, moi }: { email: string | null; moi: { prenom?: string; nom?: string; cotisation_annee?: number; role?: string } | null }) {
    const c = useCampagne()
    // un seul exemplaire par page (l'encart membre peut être présent deux fois : ordinateur et téléphone)
    const [seul] = React.useState(() => { if (typeof window === "undefined" || (window as any).__acsRappel) return false; (window as any).__acsRappel = true; return true })
    const [vir, setVir] = React.useState<string | null | undefined>(undefined)
    const [etape, setEtape] = React.useState<"choix" | "virement" | "ferme">("choix")
    const cle = `acs-rappel-${c.annee}`
    React.useEffect(() => {
        if (!email || !moi) return
        sb()?.from("adherents").select("virement_annonce").eq("email", email.toLowerCase()).maybeSingle().then(({ data, error }: any) => setVir(error ? null : data?.virement_annonce ?? null), () => setVir(null))
    }, [email, moi])
    let tard = 0; try { tard = Math.max(Number(localStorage.getItem(cle)) || 0, Number(localStorage.getItem("acs-rappel-pause")) || 0) } catch (e) {}
    const montrer = seul && !!email && !!moi && vir === null && etape !== "ferme" && (moi.cotisation_annee ?? 0) < c.annee && c.ouverture <= new Date().toISOString().slice(0, 10)
        && Date.now() > tard && typeof location !== "undefined" && !/^\/adhesion/.test(location.pathname)
    if (!montrer) return null
    const plusTard = () => { try { localStorage.setItem(cle, String(Date.now() + 14 * 864e5)) } catch (e) {} ; setEtape("ferme") }
    const virement = async () => { setEtape("virement"); try { await sb()?.rpc("annoncer_virement") } catch (e) {} ; try { localStorage.setItem(cle, String(Date.now() + 60 * 864e5)) } catch (e) {} }
    const nom = [moi?.nom?.toUpperCase(), moi?.prenom].filter(Boolean).join(" ")
    const aJour = aJourAdh(moi?.cotisation_annee, moi?.role)
    const p: React.CSSProperties = { fontFamily: "Poppins, sans-serif", fontSize: 15, lineHeight: 1.6, color: coul.txt2, margin: 0 }
    return <AuCorps><div onClick={(e) => { if (e.target === e.currentTarget && etape === "virement") setEtape("ferme") }} style={{ position: "fixed", inset: 0, zIndex: 9998, background: "rgba(10,8,6,.8)", display: "flex", alignItems: "flex-start", justifyContent: "center", padding: "24px 14px", overflowY: "auto", boxSizing: "border-box" }}>
        <div role="dialog" aria-modal="true" aria-label={`Adhésion ${c.annee}`} style={{ margin: "auto", width: "100%", maxWidth: 520, background: coul.fond2, border: `1px solid ${coul.trait}`, color: coul.txt, fontFamily: "Poppins, sans-serif" }}>
            <div style={{ padding: "22px 24px 18px", borderBottom: `1px solid ${coul.trait}` }}>
                <div style={etiq}>Adhésion {c.annee}</div>
                <div style={{ fontFamily: "Fraunces, Georgia, serif", fontWeight: 600, fontSize: 27, lineHeight: 1.15, marginTop: 4 }}>{moi?.prenom ? `${moi.prenom}, l’adhésion ${c.annee} est ouverte` : `L’adhésion ${c.annee} est ouverte`}</div>
            </div>
            <div style={{ padding: "20px 24px 24px", display: "grid", gap: 14 }}>
                {etape === "choix" ? <>
                    <p style={p}>{aJour ? `Votre accès reste ouvert ${(moi?.cotisation_annee ?? 0) >= new Date().getFullYear() ? `jusqu’à la fin de ${new Date().getFullYear()}` : "jusqu’au 31 mars"}. Vous pouvez renouveler dès maintenant pour ${c.annee} : ${c.tarif} € pour le foyer.` : `Votre adhésion n’est plus à jour. Renouvelez pour ${c.annee} (${c.tarif} € pour le foyer) pour retrouver l’accès aux contenus réservés.`}</p>
                    <a href="/adhesion?renouveler" style={{ ...plein, textDecoration: "none" }}>Payer en ligne maintenant</a>
                    <button onClick={virement} style={vide}>Je paierai par virement</button>
                    <p style={{ ...p, fontSize: 13, textAlign: "center" }}>Chèque ou espèces aussi possibles, par exemple lors de l’assemblée générale.</p>
                    <button onClick={plusTard} style={{ all: "unset", cursor: "pointer", fontFamily: "Poppins, sans-serif", fontSize: 14, color: coul.txt2, textAlign: "center", padding: 6, textDecoration: "underline" }}>Plus tard</button>
                </> : <>
                    <BlocVirement c={c} nom={nom} ok />
                    <button onClick={() => setEtape("ferme")} style={plein}>Compris</button>
                </>}
            </div>
        </div>
    </div></AuCorps>
}

// ---------- Écran d'un adhérent dont l'adhésion n'est plus à jour (après le 31 mars) ----------
export function AdhesionExpiree({ moi, deconnecter }: { moi: { prenom?: string; nom?: string; cotisation_annee?: number }; deconnecter?: () => void }) {
    const c = useCampagne()
    const [vir, setVir] = React.useState(false)
    const nom = [moi?.nom?.toUpperCase(), moi?.prenom].filter(Boolean).join(" ")
    const p: React.CSSProperties = { fontFamily: "Poppins, sans-serif", fontSize: 15.5, lineHeight: 1.6, color: coul.txt2, margin: 0 }
    return <div style={{ display: "grid", gap: 16, maxWidth: 640, background: coul.fond2, border: `1px solid ${coul.trait}`, padding: "clamp(18px, 4vw, 28px)", color: coul.txt, fontFamily: "Poppins, sans-serif" }}>
        <div style={etiq}>Mon adhésion</div>
        <div style={{ fontFamily: "Fraunces, Georgia, serif", fontWeight: 600, fontSize: 28, lineHeight: 1.15 }}>{moi?.prenom ? `${moi.prenom}, votre adhésion n’est pas renouvelée` : "Votre adhésion n’est pas renouvelée"}</div>
        <p style={p}>Dernière cotisation : <b style={{ color: coul.txt }}>{moi?.cotisation_annee ?? "aucune"}</b>. Les semestriels, l’annuaire, l’encyclopédie et les autres contenus réservés sont de nouveau accessibles dès votre adhésion {c.annee} enregistrée.</p>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <a href="/adhesion?renouveler" style={{ ...plein, textDecoration: "none" }}>Renouveler en ligne · {c.tarif} €</a>
            <button onClick={async () => { setVir(true); try { await sb()?.rpc("annoncer_virement") } catch (e) {} }} style={vide}>Je paierai par virement</button>
        </div>
        {vir && <BlocVirement c={c} nom={nom} ok />}
        <p style={{ ...p, fontSize: 13 }}>Vous avez déjà payé (chèque, espèces, virement) ? Le trésorier l’enregistre dès réception : votre accès revient aussitôt.{deconnecter && <> · <button onClick={deconnecter} style={{ all: "unset", cursor: "pointer", textDecoration: "underline" }}>Se déconnecter</button></>}</p>
    </div>
}
