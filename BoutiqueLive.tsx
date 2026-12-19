// BoutiqueLive.tsx — catalogue de la boutique, alimenté par les administrateurs (onglet Boutique de l’administration)
// Les cartes restent courtes (photo, nom, prix) ; un clic ouvre la fiche de l’article avec sa description.
// La fiche a sa propre adresse (…/boutique#article-<id>), qu’on peut partager.
import * as React from "react"
import { createPortal } from "react-dom"
import { addPropertyControls, ControlType } from "framer"
import { useEmailContact, EMAIL_DEFAUT } from "./EditionTextes.tsx"
import { sb, imgLeger } from "./AcsBase.tsx"

type Produit = { id: string; nom: string; categorie?: string; prix: number; description?: string; image_url?: string; stock?: number | null; variantes?: string | null; en_ligne?: boolean }
// « Formats ou tailles » saisis dans l’administration, un par ligne : nom ; prix ; stock (stock facultatif)
const formats = (p: Produit): { nom: string; prix: number; stock: number | null }[] =>
    (p.variantes || "").split("\n").map((l) => l.split(";").map((x) => x.trim())).filter((l) => l[0])
        .map(([nom, px, st]) => ({ nom, prix: Number(String(px || "").replace(",", ".").replace(/[^\d.]/g, "")) || 0, stock: st === undefined || st === "" ? null : Math.max(0, Math.round(Number(st) || 0)) }))

const sans = "Poppins, sans-serif", serif = "Fraunces, Georgia, serif"
// sans prix ou stock à 0 : l’article est affiché « Rupture » (renseigner le prix dans l’administration pour le remettre en vente)
const enRupture = (p: Produit) => (p.stock != null && p.stock <= 0) || !(Number(p.prix) > 0) || (formats(p).length > 0 && formats(p).every((f) => f.stock === 0))
const euros = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })
const prix = (p: Produit) => { const f = formats(p).filter((x) => x.prix > 0); return new Set(f.map((x) => x.prix)).size > 1 ? "dès " + euros(Math.min(...f.map((x) => x.prix))) : euros(Number(p.prix)) }
const lienMail = (email: string, p: Produit, format?: string) => `mailto:${email}?subject=${encodeURIComponent("Boutique : " + p.nom + (format ? " – " + format : "") + (enRupture(p) ? " (me prévenir au retour)" : ""))}`
const ancre = (p: Produit) => "article-" + p.id.slice(0, 8)

// ——— panier : gardé dans le navigateur, envoyé par e-mail à l’association ———
type Ligne = { cle: string; id: string; nom: string; format?: string; prix: number; qte: number; max?: number | null; enLigne?: boolean }
const CLE_PANIER = "acs-panier"
const lirePanier = (): Ligne[] => { try { return JSON.parse(localStorage.getItem(CLE_PANIER) || "[]") } catch { return [] } }
const ecrirePanier = (l: Ligne[]) => { try { localStorage.setItem(CLE_PANIER, JSON.stringify(l)) } catch {} }
function mailPanier(email: string, l: Ligne[]) {
    const total = l.reduce((s, x) => s + x.prix * x.qte, 0)
    const corps = ["Bonjour,", "", "Je souhaite réserver les articles suivants :", ...l.map((x) => `- ${x.qte} × ${x.nom}${x.format ? " – " + x.format : ""}${x.prix > 0 ? " (" + euros(x.prix * x.qte) + ")" : ""}`), "", `Total indicatif : ${euros(total)}`, "", "Nom :", "Téléphone :", "Retrait souhaité (salon, sortie…) :", "", "Merci !"].join("\n")
    return `mailto:${email}?subject=${encodeURIComponent("Boutique : réservation (" + l.reduce((s, x) => s + x.qte, 0) + " article" + (l.reduce((s, x) => s + x.qte, 0) > 1 ? "s" : "") + ")")}&body=${encodeURIComponent(corps)}`
}
const btnQte: React.CSSProperties = { all: "unset", cursor: "pointer", width: 30, height: 30, display: "inline-flex", alignItems: "center", justifyContent: "center", border: "1px solid var(--cl-rgba-29-22-18-0p25, rgba(29,22,18,0.25))", fontSize: 18, lineHeight: 1 }
function Quantite({ v, max, onChange }: { v: number; max?: number | null; onChange: (n: number) => void }) {
    return <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
        <button aria-label="Moins" style={{ ...btnQte, opacity: v <= 1 ? 0.35 : 1 }} disabled={v <= 1} onClick={() => onChange(v - 1)}>−</button>
        <span style={{ minWidth: 18, textAlign: "center", fontWeight: 600 }}>{v}</span>
        <button aria-label="Plus" style={{ ...btnQte, opacity: max != null && v >= max ? 0.35 : 1 }} disabled={max != null && v >= max} onClick={() => onChange(v + 1)}>+</button>
    </span>
}

// deux libellés superposés : le bouton garde la largeur du plus long, rien ne bouge quand il change
function Bascule({ oui, a, b }: { oui: boolean; a: string; b: string }) {
    return <span style={{ display: "inline-grid" }}>
        <span style={{ gridArea: "1 / 1", visibility: oui ? "hidden" : "visible" }}>{a}</span>
        <span style={{ gridArea: "1 / 1", visibility: oui ? "visible" : "hidden" }}>{b}</span>
    </span>
}

function Fiche({ p, email, accent, fermer, ajouter, voirPanier }: { p: Produit; email: string; accent: string; fermer: () => void; ajouter: (l: Ligne) => void; voirPanier: () => void }) {
    const [qtes, setQtes] = React.useState<Record<string, number>>({})
    const [ajoute, setAjoute] = React.useState("")
    const q = (k: string) => qtes[k] ?? 1
    const max = p.stock != null && p.stock > 0 ? p.stock : null
    const maxF = (nom?: string) => { const f = nom ? formats(p).find((x) => x.nom === nom) : null; return f && f.stock != null ? f.stock : max }
    const poser = (format?: string, prixU?: number) => {
        const k = format || ""
        ajouter({ cle: p.id + "|" + k, id: p.id, nom: p.nom, format, prix: prixU ?? Number(p.prix), qte: q(k), max: maxF(format), enLigne: !!p.en_ligne })
        setAjoute(k || "·")
    }
    React.useEffect(() => {
        const h = (e: KeyboardEvent) => { if (e.key === "Escape") fermer() }
        window.addEventListener("keydown", h)
        const o = document.body.style.overflow; document.body.style.overflow = "hidden"
        return () => { window.removeEventListener("keydown", h); document.body.style.overflow = o }
    }, [])
    const rupture = enRupture(p)
    return createPortal(
        <div role="dialog" aria-modal="true" aria-label={p.nom} onClick={fermer}
            style={{ position: "fixed", inset: 0, zIndex: 1000, background: "var(--cb-rgba-16-12-10-0p82, rgba(16,12,10,0.82))", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, overflowY: "auto" }}>
            <div onClick={(e) => e.stopPropagation()} style={{ position: "relative", background: "var(--cb-tok-sMPcRCxvG, var(--token-sMPcRCxvG, #fbf7f0))", color: "var(--ct-tok-SyM5YMWPl, var(--token-SyM5YMWPl, #1d1612))", width: "min(860px, 100%)", maxHeight: "calc(100vh - 32px)", overflowY: "auto", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))", fontFamily: sans }}>
                <button onClick={fermer} aria-label="Fermer" style={{ all: "unset", cursor: "pointer", position: "absolute", top: 8, right: 12, fontSize: 30, lineHeight: 1, color: "var(--ct-tok-SyM5YMWPl, var(--token-SyM5YMWPl, #1d1612))", background: "var(--cb-rgba-251-247-240-0p85, rgba(251,247,240,.85))", padding: "2px 8px", zIndex: 1 }}>×</button>
                {p.image_url ? <img src={p.image_url} alt={p.nom} style={{ width: "100%", height: "100%", minHeight: 260, maxHeight: 520, objectFit: "cover", display: "block" }} />
                    : <div style={{ minHeight: 260, background: "var(--cb-rgba-29-22-18-0p06, rgba(29,22,18,0.06))" }} />}
                <div style={{ padding: "28px 28px 26px", display: "flex", flexDirection: "column", gap: 14 }}>
                    {p.categorie && <span style={{ font: `600 11px ${sans}`, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--ct-5b7a4a, #5b7a4a)" }}>{p.categorie}</span>}
                    <h3 style={{ font: `600 28px/1.15 ${serif}`, margin: 0 }}>{p.nom}</h3>
                    {rupture ? <span style={{ font: `600 18px ${sans}`, color: "var(--ct-9a3b2a, #9a3b2a)" }}>Rupture</span> : <span style={{ font: `600 20px ${sans}` }}>{prix(p)}</span>}
                    {p.description && <p style={{ font: `400 15px/1.65 ${sans}`, color: "var(--ct-tok-jU_1uxxJ6, var(--token-jU_1uxxJ6, #3a3027))", margin: 0 }}>{p.description}</p>}
                    {!rupture && formats(p).length > 0 && (
                        <div style={{ borderTop: "1px solid var(--cl-rgba-29-22-18-0p12, rgba(29,22,18,0.12))" }}>
                            {formats(p).map((f) => (
                                <div key={f.nom} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0", borderBottom: "1px solid var(--cl-rgba-29-22-18-0p12, rgba(29,22,18,0.12))", flexWrap: "wrap" }}>
                                    <span style={{ flex: 1, fontSize: 15, minWidth: 90 }}>{f.nom}</span>
                                    <span style={{ fontWeight: 600, fontSize: 15 }}>{f.prix > 0 ? euros(f.prix) : ""}</span>
                                    {f.stock === 0 ? <span style={{ fontSize: 14, color: "var(--ct-9a3b2a, #9a3b2a)", fontWeight: 600 }}>Épuisé</span> : <>
                                    <Quantite v={q(f.nom)} max={maxF(f.nom)} onChange={(n) => setQtes((x) => ({ ...x, [f.nom]: n }))} />
                                    <button onClick={() => poser(f.nom, f.prix > 0 ? f.prix : Number(p.prix))} style={{ all: "unset", cursor: "pointer", font: `600 14px ${sans}`, color: accent }}><Bascule oui={ajoute === f.nom} a="Ajouter au panier" b="Ajouté ✓" /></button></>}
                                </div>
                            ))}
                        </div>
                    )}
                    {rupture && <a href={lienMail(email, p)} style={{ marginTop: "auto", alignSelf: "flex-start", background: accent, color: "var(--ct-tok-sMPcRCxvG, var(--token-sMPcRCxvG, #fbf7f0))", font: `600 15px ${sans}`, padding: "13px 22px", textDecoration: "none" }}>Être prévenu du retour</a>}
                    {!rupture && formats(p).length === 0 && <div style={{ marginTop: "auto", display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
                        <Quantite v={q("")} max={max} onChange={(n) => setQtes((x) => ({ ...x, "": n }))} />
                        <button onClick={() => poser()} style={{ all: "unset", cursor: "pointer", background: accent, color: "var(--ct-tok-sMPcRCxvG, var(--token-sMPcRCxvG, #fbf7f0))", font: `600 15px ${sans}`, padding: "13px 22px" }}><Bascule oui={!!ajoute} a="Ajouter au panier" b="Ajouté au panier ✓" /></button>
                    </div>}
                    {/* place réservée dès l’ouverture : la fiche ne grandit pas au premier ajout */}
                    {!rupture && <button onClick={voirPanier} disabled={!ajoute} aria-hidden={!ajoute} tabIndex={ajoute ? 0 : -1} style={{ all: "unset", cursor: ajoute ? "pointer" : "default", alignSelf: "flex-start", font: `600 14px ${sans}`, color: accent, visibility: ajoute ? "visible" : "hidden" }}>Voir le panier →</button>}
                    <span style={{ fontSize: 13, color: "var(--ct-5e5247, #5e5247)" }}>Retrait au stand de l’association pendant le salon de Bédée ou lors d’une sortie.</span>
                </div>
            </div>
        </div>,
        document.body
    )
}

// paiement en ligne (facultatif) : seulement si tous les articles du panier sont cochés « paiement en ligne » dans l’administration.
// Les prix et les stocks sont revérifiés par la fonction serveur ; les articles sont remis lors d’un événement de l’association.
function PayerEnLigne({ lignes, accent }: { lignes: Ligne[]; accent: string }) {
    const [ouvert, setOuvert] = React.useState(false)
    const [f, setF] = React.useState({ prenom: "", nom: "", email: "" })
    const [etat, setEtat] = React.useState<{ t: "saisie" | "envoi" | "erreur"; m?: string }>({ t: "saisie" })
    React.useEffect(() => { Promise.resolve(sb()?.auth?.getUser?.()).then((r: any) => { const em = r?.data?.user?.email; if (em) setF((o) => ({ ...o, email: o.email || em })) }, () => {}) }, [])
    const champ: React.CSSProperties = { width: "100%", boxSizing: "border-box", font: `400 15px ${sans}`, padding: "10px 12px", border: "1px solid var(--cl-rgba-29-22-18-0p25, rgba(29,22,18,0.25))", background: "transparent", color: "inherit", borderRadius: 0 }
    const payer = async () => {
        if (!f.prenom.trim() || !f.nom.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) return setEtat({ t: "erreur", m: "Indiquez votre prénom, votre nom et une adresse e-mail valide." })
        setEtat({ t: "envoi" })
        const { data, error } = (await sb()?.functions.invoke("helloasso", { body: { action: "payer_boutique", prenom: f.prenom.trim(), nom: f.nom.trim(), email: f.email.trim(), lignes: lignes.map((x) => ({ id: x.id, format: x.format || "", qte: x.qte })) } })) || ({} as any)
        let m = data?.erreur as string | undefined
        if (error && !m) try { m = (await (error as any).context?.json?.())?.erreur } catch (e) {}
        if (!data?.url) return setEtat({ t: "erreur", m: m || "Le paiement en ligne est momentanément indisponible : envoyez la demande par e-mail." })
        location.href = data.url
    }
    if (!ouvert) return <button onClick={() => setOuvert(true)} style={{ all: "unset", cursor: "pointer", alignSelf: "flex-start", font: `600 14px ${sans}`, color: accent, textDecoration: "underline" }}>Ou payer en ligne maintenant</button>
    return <div style={{ display: "grid", gap: 10, border: "1px solid var(--cl-rgba-29-22-18-0p12, rgba(29,22,18,0.12))", padding: "14px 16px" }}>
        <span style={{ font: `600 11px ${sans}`, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--ct-5b7a4a, #5b7a4a)" }}>Paiement en ligne</span>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <input placeholder="Prénom" value={f.prenom} onChange={(e) => setF({ ...f, prenom: e.target.value })} autoComplete="given-name" style={champ} />
            <input placeholder="Nom" value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} autoComplete="family-name" style={champ} />
        </div>
        <input type="email" placeholder="Adresse e-mail" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" style={champ} />
        <span style={{ fontSize: 13, color: "var(--ct-5e5247, #5e5247)" }}>Paiement sécurisé par HelloAsso (une contribution facultative à HelloAsso est proposée : vous pouvez la mettre à 0 € avec « Modifier »). Vos articles vous sont remis lors d’un prochain événement de l’association.</span>
        {etat.t === "erreur" && <span style={{ fontSize: 14, color: "var(--ct-9a3b2a, #9a3b2a)" }}>{etat.m}</span>}
        <button onClick={payer} disabled={etat.t === "envoi"} style={{ all: "unset", cursor: "pointer", alignSelf: "flex-start", background: accent, color: "var(--ct-tok-sMPcRCxvG, var(--token-sMPcRCxvG, #fbf7f0))", font: `600 15px ${sans}`, padding: "12px 20px", opacity: etat.t === "envoi" ? 0.7 : 1 }}>{etat.t === "envoi" ? "Ouverture du paiement…" : `Payer ${euros(lignes.reduce((s, x) => s + x.prix * x.qte, 0))}`}</button>
    </div>
}

// retour du paiement en ligne : ?paiement=fini&checkoutIntentId=…
function RetourPaiement({ vider }: { vider: () => void }) {
    const [m, setM] = React.useState<string | null>(null)
    React.useEffect(() => {
        const q = new URLSearchParams(location.search), pa = q.get("paiement"), id = q.get("checkoutIntentId")
        if (!pa) return
        try { history.replaceState(null, "", location.pathname) } catch (e) {}
        if (pa === "erreur") return setM("Le paiement n’a pas abouti : aucun montant n’a été prélevé.")
        if (pa !== "fini" || !id) return
        setM("Vérification du paiement…")
        let n = 0
        const v = async () => {
            const { data } = (await sb()?.functions.invoke("helloasso", { body: { action: "verifier", checkoutIntentId: id } })) || ({} as any)
            if (data?.paye) { vider(); return setM("Merci ! Votre commande est payée. Un e-mail de confirmation vous a été envoyé ; vos articles vous seront remis lors d’un prochain événement de l’association.") }
            if (++n < 6) return setTimeout(v, 2500)
            setM("HelloAsso n’a pas encore confirmé le paiement : votre commande sera enregistrée dès sa confirmation et vous recevrez un e-mail.")
        }
        v()
    }, [])
    if (!m) return null
    return <div role="status" style={{ border: "1px solid var(--cl-rgba-29-22-18-0p12, rgba(29,22,18,0.12))", padding: "14px 16px", font: `400 15px/1.6 ${sans}`, marginBottom: 18 }}>{m}</div>
}

// récapitulatif du panier, centré comme la fiche d’un article
function Panier({ lignes, email, accent, maj, fermer }: { lignes: Ligne[]; email: string; accent: string; maj: (f: (l: Ligne[]) => Ligne[]) => void; fermer: () => void }) {
    React.useEffect(() => {
        const h = (e: KeyboardEvent) => { if (e.key === "Escape") fermer() }
        window.addEventListener("keydown", h)
        const o = document.body.style.overflow; document.body.style.overflow = "hidden"
        return () => { window.removeEventListener("keydown", h); document.body.style.overflow = o }
    }, [])
    const total = lignes.reduce((s, x) => s + x.prix * x.qte, 0)
    const changer = (cle: string, qte: number) => maj((l) => l.map((x) => (x.cle === cle ? { ...x, qte } : x)))
    return createPortal(
        <div role="dialog" aria-modal="true" aria-label="Panier" onClick={fermer}
            style={{ position: "fixed", inset: 0, zIndex: 1000, background: "var(--cb-rgba-16-12-10-0p82, rgba(16,12,10,0.82))", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, overflowY: "auto" }}>
            <div onClick={(e) => e.stopPropagation()} style={{ position: "relative", background: "var(--cb-tok-sMPcRCxvG, var(--token-sMPcRCxvG, #fbf7f0))", color: "var(--ct-tok-SyM5YMWPl, var(--token-SyM5YMWPl, #1d1612))", width: "min(620px, 100%)", maxHeight: "calc(100vh - 32px)", overflowY: "auto", fontFamily: sans, padding: "28px 28px 26px", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 16 }}>
                <button onClick={fermer} aria-label="Fermer" style={{ all: "unset", cursor: "pointer", position: "absolute", top: 8, right: 12, fontSize: 30, lineHeight: 1, color: "var(--ct-tok-SyM5YMWPl, var(--token-SyM5YMWPl, #1d1612))", padding: "2px 8px" }}>×</button>
                <h3 style={{ font: `600 28px/1.15 ${serif}`, margin: 0 }}>Votre panier</h3>
                {!lignes.length ? <p style={{ font: `400 15px/1.6 ${sans}`, color: "var(--ct-tok-jU_1uxxJ6, var(--token-jU_1uxxJ6, #3a3027))", margin: 0 }}>Le panier est vide. Ouvrez un article et choisissez « Ajouter au panier ».</p> : <>
                    <div style={{ borderTop: "1px solid var(--cl-rgba-29-22-18-0p12, rgba(29,22,18,0.12))" }}>
                        {lignes.map((x) => (
                            <div key={x.cle} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 0", borderBottom: "1px solid var(--cl-rgba-29-22-18-0p12, rgba(29,22,18,0.12))", flexWrap: "wrap" }}>
                                <span style={{ flex: 1, minWidth: 150, fontSize: 15 }}>{x.nom}{x.format && <span style={{ color: "var(--ct-5e5247, #5e5247)" }}> – {x.format}</span>}{x.prix > 0 && <span style={{ display: "block", fontSize: 13, color: "var(--ct-5e5247, #5e5247)" }}>{euros(x.prix)} l’unité</span>}</span>
                                <Quantite v={x.qte} max={x.max} onChange={(n) => changer(x.cle, n)} />
                                <span style={{ minWidth: 72, textAlign: "right", fontWeight: 600, fontSize: 15 }}>{x.prix > 0 ? euros(x.prix * x.qte) : ""}</span>
                                <button onClick={() => changer(x.cle, 0)} aria-label={`Retirer ${x.nom}`} style={{ all: "unset", cursor: "pointer", color: "var(--ct-9a3b2a, #9a3b2a)", fontSize: 20, lineHeight: 1, padding: "0 4px" }}>×</button>
                            </div>
                        ))}
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontSize: 17 }}><span>Total indicatif</span><strong>{euros(total)}</strong></div>
                    <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
                        <a href={mailPanier(email, lignes)} style={{ background: accent, color: "var(--ct-tok-sMPcRCxvG, var(--token-sMPcRCxvG, #fbf7f0))", font: `600 15px ${sans}`, padding: "13px 22px", textDecoration: "none" }}>Envoyer la demande par e-mail</a>
                        <button onClick={() => maj(() => [])} style={{ all: "unset", cursor: "pointer", font: `600 14px ${sans}`, color: "var(--ct-5e5247, #5e5247)" }}>Vider le panier</button>
                    </div>
                    <span style={{ fontSize: 13, color: "var(--ct-5e5247, #5e5247)" }}>Votre messagerie s’ouvre avec la liste des articles : complétez votre nom et envoyez. Un membre du bureau confirme la disponibilité, le prix et le retrait (stand de l’association au salon de Bédée ou lors d’une sortie). La demande par e-mail n’engage aucun paiement.</span>
                    {lignes.every((x) => x.enLigne) && <PayerEnLigne lignes={lignes} accent={accent} />}
                </>}
            </div>
        </div>,
        document.body
    )
}

/**
 * @framerSupportedLayoutWidth fixed
 * @framerSupportedLayoutHeight auto
 */
export default function BoutiqueLive(props: { email: string; accent: string; nombre?: number; sombre?: boolean }) {
    const contact = useEmailContact()
    const [liste, setListe] = React.useState<Produit[] | null>(null)
    const [ouvert, setOuvert] = React.useState<Produit | null>(null)
    const [panier, setPanier] = React.useState<Ligne[]>([])
    const [voirPanier, setVoirPanier] = React.useState(false)
    React.useEffect(() => { setPanier(lirePanier()); const h = (e: StorageEvent) => { if (e.key === CLE_PANIER) setPanier(lirePanier()) }; window.addEventListener("storage", h); return () => window.removeEventListener("storage", h) }, [])
    const majPanier = (f: (l: Ligne[]) => Ligne[]) => setPanier((l) => { const n = f(l).filter((x) => x.qte > 0); ecrirePanier(n); return n })
    const ajouter = (x: Ligne) => majPanier((l) => { const i = l.findIndex((y) => y.cle === x.cle); if (i < 0) return [...l, x]; const r = [...l]; const q = r[i].qte + x.qte; r[i] = { ...r[i], qte: x.max != null ? Math.min(x.max, q) : q }; return r })
    const nbArticles = panier.reduce((s, x) => s + x.qte, 0)
    React.useEffect(() => {
        const c = sb()
        if (!c) return setListe([])
        const q = c.from("produits").select("*").eq("actif", true).order("ordre").order("nom")
        ;(props.nombre ? q.limit(props.nombre) : q).then(({ data }: any) => setListe(data ?? []))
    }, [props.nombre])
    // ouvrir la fiche si l’adresse contient #article-…
    React.useEffect(() => {
        if (!liste) return
        const lire = () => { const h = window.location.hash.slice(1); setOuvert(liste.find((p) => ancre(p) === h) || null) }
        lire(); window.addEventListener("hashchange", lire)
        return () => window.removeEventListener("hashchange", lire)
    }, [liste])
    const ouvrir = (p: Produit) => { history.replaceState(null, "", "#" + ancre(p)); setOuvert(p) }
    const fermer = () => { history.replaceState(null, "", window.location.pathname + window.location.search); setOuvert(null) }

    const email = props.email && props.email !== EMAIL_DEFAUT ? props.email : contact
    const accent = props.accent || "#3f6b2c"
    const sombre = !!props.sombre
    const encre = sombre ? "#f6f0e6" : "#1d1612", texte = sombre ? "rgba(246,240,230,0.72)" : "#3a3027"

    if (liste === null) return <div style={{ width: "100%", minHeight: 200 }} />
    if (liste.length === 0 && !panier.length) return <p style={{ font: `400 16px ${sans}`, color: texte, margin: 0 }}>Le catalogue est en cours de mise à jour. Écrivez-nous à {email} pour toute demande.</p>
    return (
        <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 20 }}>
            <RetourPaiement vider={() => majPanier(() => [])} />
        <div style={{ width: "100%", display: "grid", gridTemplateColumns: sombre ? "repeat(auto-fill, minmax(min(100%, 280px), 1fr))" : "repeat(auto-fill, minmax(min(100%, 190px), 1fr))", gap: sombre ? 28 : 16 }}>
            <style>{`.acs-carte{transition:box-shadow .2s,transform .2s}.acs-carte:hover{box-shadow:0 10px 28px rgba(29,22,18,.14);transform:translateY(-2px)}.acs-carte:focus-visible{outline:2px solid ${accent};outline-offset:2px}`}</style>
            {liste.map((p) => {
                const rupture = enRupture(p)
                return (
                    <div key={p.id} className="acs-carte" role="button" tabIndex={0} aria-label={`Voir la fiche : ${p.nom}`}
                        onClick={() => ouvrir(p)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ouvrir(p) } }}
                        style={{ cursor: "pointer", background: sombre ? "transparent" : "var(--cb-tok-sMPcRCxvG, var(--token-sMPcRCxvG, #fbf7f0))", border: sombre ? "none" : "1px solid var(--cl-rgba-29-22-18-0p12, rgba(29,22,18,0.12))", padding: sombre ? 0 : 18, display: "flex", flexDirection: "column", gap: 10 }}>
                        {p.image_url ? <img {...imgLeger(p.image_url)} alt="" loading="lazy" style={{ width: "100%", height: sombre ? 240 : 170, objectFit: "cover", display: "block" }} />
                            : <div style={{ width: "100%", height: sombre ? 240 : 170, background: sombre ? "var(--cb-rgba-246-240-230-0p06, rgba(246,240,230,0.06))" : "var(--cb-rgba-29-22-18-0p06, rgba(29,22,18,0.06))" }} />}
                        {p.categorie && <span style={{ font: `600 11px ${sans}`, letterSpacing: "0.1em", textTransform: "uppercase", color: sombre ? "var(--ct-tok-Go0XBLfCt, var(--token-Go0XBLfCt, #b9d4a8))" : "var(--ct-5b7a4a, #5b7a4a)" }}>{p.categorie}</span>}
                        <h3 style={{ font: `600 20px/1.2 ${serif}`, color: encre, margin: 0 }}>{p.nom}</h3>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10, flexWrap: "wrap", marginTop: "auto" }}>
                            {rupture ? <span style={{ font: `600 15px ${sans}`, color: sombre ? "var(--ct-e0a08f, #e0a08f)" : "var(--ct-9a3b2a, #9a3b2a)" }}>Rupture</span> : <span style={{ font: `600 16px ${sans}`, color: encre }}>{prix(p)}</span>}
                            <span style={{ font: `600 14px ${sans}`, color: sombre ? "var(--ct-tok-Go0XBLfCt, var(--token-Go0XBLfCt, #b9d4a8))" : accent }}>Voir →</span>
                        </div>
                    </div>
                )
            })}
            {ouvert && typeof document !== "undefined" && <Fiche p={ouvert} email={email} accent={accent} fermer={fermer} ajouter={ajouter} voirPanier={() => { fermer(); setVoirPanier(true) }} />}
        </div>
            {/* bouton panier, en bas à droite sous les articles (pas sur l’aperçu limité de l’accueil, sauf s’il y a déjà un panier) */}
            {(!props.nombre || panier.length > 0) && <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button onClick={() => setVoirPanier(true)} style={{ all: "unset", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 10, background: nbArticles ? accent : "transparent", color: nbArticles ? "var(--ct-tok-sMPcRCxvG, var(--token-sMPcRCxvG, #fbf7f0))" : encre, border: nbArticles ? `1px solid ${accent}` : `1px solid ${sombre ? "var(--cl-rgba-246-240-230-0p3, rgba(246,240,230,0.3))" : "var(--cl-rgba-29-22-18-0p25, rgba(29,22,18,0.25))"}`, font: `600 15px ${sans}`, padding: "12px 20px" }}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M6 6h15l-1.5 9h-12z" /><path d="M6 6 5 3H2" /><circle cx="9" cy="20" r="1.4" /><circle cx="18" cy="20" r="1.4" /></svg>
                    Panier{nbArticles ? ` · ${nbArticles} article${nbArticles > 1 ? "s" : ""} · ${euros(panier.reduce((s, x) => s + x.prix * x.qte, 0))}` : ""}
                </button>
            </div>}
            {voirPanier && typeof document !== "undefined" && <Panier lignes={panier} email={email} accent={accent} maj={majPanier} fermer={() => setVoirPanier(false)} />}
        </div>
    )
}
BoutiqueLive.defaultProps = { email: "asso-acs@laposte.net", accent: "#3f6b2c", nombre: 0, sombre: false }
addPropertyControls(BoutiqueLive, {
    email: { type: ControlType.String, title: "E-mail", defaultValue: "asso-acs@laposte.net" },
    accent: { type: ControlType.Color, title: "Lien", defaultValue: "#3f6b2c" },
    nombre: { type: ControlType.Number, title: "Nombre max", defaultValue: 0, min: 0, step: 1, displayStepper: true },
    sombre: { type: ControlType.Boolean, title: "Fond sombre", defaultValue: false },
})
