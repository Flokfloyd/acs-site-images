// Fonction Supabase « helloasso » : paiement des adhésions par HelloAsso, avec activation immédiate de l'accès.
//
//  - { action: "payer", email, prenom, nom, formule: "couple"|"don", montant?, infos }  → crée un paiement HelloAsso (Checkout) au tarif de la campagne
//                                                    en cours et renvoie l'adresse de la page de paiement sécurisée.
//  - { action: "verifier", checkoutIntentId }       → au retour sur le site : relit le paiement chez HelloAsso et,
//                                                    s'il est validé, active l'adhésion tout de suite.
//  - notification HelloAsso (eventType « Order »)   → même activation ; la commande est TOUJOURS relue chez HelloAsso
//                                                    avant d'être crue (une notification seule ne suffit pas).
//
// Activation : fiche adhérent créée ou mise à jour (cotisation_annee), ligne dans « adhesions » (sans doublon),
// et, pour un nouveau compte, code de connexion envoyé par e-mail (comme la fonction « codes »).
//
// Secrets (Edge Functions → Secrets) : HELLOASSO_CLIENT_ID, HELLOASSO_CLIENT_SECRET, BREVO_API_KEY, EXPEDITEUR_EMAIL,
// SITE_URL (facultatif). À déployer SANS vérification JWT (HelloAsso appelle la fonction sans jeton Supabase).
import { createClient } from "npm:@supabase/supabase-js@2"

const ORGA = "armorique-cactus-succulentes"
const API = "https://api.helloasso.com"
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } })
const emailOk = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)
const dateOk = (t: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(t ?? "")) ? String(t) : undefined)
const propre = (t: unknown, n = 60) => String(t ?? "").replace(/[<>]/g, "").trim().slice(0, n)

// ---------- jeton HelloAsso (valable ~30 min) ----------
let jeton: { v: string; fin: number } | null = null
async function ha(chemin: string, init: RequestInit = {}) {
  if (!jeton || Date.now() > jeton.fin) {
    const r = await fetch(`${API}/oauth2/token`, {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "client_credentials", client_id: Deno.env.get("HELLOASSO_CLIENT_ID") ?? "", client_secret: Deno.env.get("HELLOASSO_CLIENT_SECRET") ?? "" }),
    })
    if (!r.ok) throw new Error(`HelloAsso (connexion) ${r.status}`)
    const d = await r.json()
    jeton = { v: d.access_token, fin: Date.now() + (Math.max(60, (d.expires_in ?? 1800) - 120)) * 1000 }
  }
  const r = await fetch(`${API}/v5${chemin}`, { ...init, headers: { ...(init.headers || {}), Authorization: `Bearer ${jeton.v}`, "Content-Type": "application/json", accept: "application/json" } })
  if (!r.ok) throw new Error(`HelloAsso ${r.status} : ${(await r.text()).slice(0, 300)}`)
  return r.json()
}

const svc = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } })
const site = () => (Deno.env.get("SITE_URL") || "https://acs-armorique-cactus-succulentes.framer.website").replace(/\/$/, "")

// campagne en cours : la plus récente déjà ouverte, sinon la prochaine
async function campagne() {
  const { data, error } = await svc().from("campagnes_adhesion").select("*").order("annee")
  if (error) throw new Error("Lecture des campagnes impossible : " + error.message)
  const auj = new Date().toISOString().slice(0, 10)
  const l = data ?? []
  return [...l].filter((c) => c.ouverture <= auj).pop() ?? l[0] ?? { annee: new Date().getFullYear(), tarif: 20, demi_tarif: 10 }
}

// ---------- e-mails (Brevo), au même style que les autres e-mails de l'association (fonction « envoyer ») ----------
const LOGO = "https://cdn.jsdelivr.net/gh/Flokfloyd/acs-site-images@main/3-logos/acs-noir.png"
const NOIR = "#16120f", CARTE = "#1e1915", FILET = "#3a322c", CLAIR = "#f6f0e6", TEXTE = "#e4dccf", DOUX = "#cfc6b8", GRIS = "#8a8078", VERT = "#9bbd8a"
const SANS = "Arial,Helvetica,sans-serif", SERIF = "Georgia,'Times New Roman',serif"
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"]
const P = (t: string) => `<p style="margin:0 0 16px;font-family:${SANS};font-size:15px;line-height:1.65;color:${TEXTE}">${t}</p>`
const BOUTON = (t: string, h: string) => `<a href="${h}" style="display:inline-block;padding:11px 22px;background:${VERT};border:1px solid ${VERT};font-family:${SANS};font-size:14px;font-weight:bold;line-height:18px;color:${NOIR};text-decoration:none">${t}</a>`
const ENCADRE = (t: string) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border:1px solid ${FILET};background:${CARTE};margin:4px 0 20px"><tr><td style="padding:16px 20px;font-family:${SANS};font-size:14.5px;line-height:1.7;color:${TEXTE}">${t}</td></tr></table>`
export function gabarit(titre: string, corps: string, rubrique = "Adhésion") {
  const s = site(), now = new Date()
  const lien = (t: string, h: string) => `<a href="${h}" style="color:${VERT};text-decoration:none">${t}</a>`
  const point = `<span style="color:#5a5048">&nbsp;&nbsp;·&nbsp;&nbsp;</span>`
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"></head>
<body style="margin:0;padding:0;background:${NOIR}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${NOIR}" style="background:${NOIR}"><tr><td align="center" style="padding:36px 16px 28px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px">
<tr><td align="center" style="padding:0 0 26px"><a href="${s}"><img src="${LOGO}" width="230" alt="A.C.S. · Armorique Cactus Succulentes" style="display:block;border:0;width:230px;max-width:70%;height:auto"></a></td></tr>
<tr><td style="border-top:1px solid ${FILET};font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="padding:30px 0 0;font-family:${SANS};font-size:12px;letter-spacing:2px;text-transform:uppercase;color:${VERT}">${rubrique} · ${MOIS[now.getMonth()]} ${now.getFullYear()}</td></tr>
<tr><td style="padding:10px 0 18px;font-family:${SERIF};font-size:28px;line-height:1.25;color:${CLAIR}">${titre}</td></tr>
<tr><td style="font-family:${SANS};font-size:15px;line-height:1.65;color:${TEXTE}">${corps}</td></tr>
<tr><td style="padding:18px 0 0"><div style="border-top:1px solid ${FILET};font-size:0;line-height:0">&nbsp;</div></td></tr>
<tr><td align="center" style="padding:20px 0 0;font-family:${SERIF};font-size:14px;color:${DOUX}">Armorique Cactus Succulentes · Bédée (35)</td></tr>
<tr><td align="center" style="padding:8px 0 0;font-family:${SANS};font-size:13px">${lien("Le site", s)}${point}${lien("Espace membre", `${s}/espace-membre`)}${point}${lien("Le salon", `${s}/salon`)}</td></tr>
<tr><td align="center" style="padding:16px 0 0;font-family:${SANS};font-size:11.5px;line-height:1.5;color:${GRIS}">Vous recevez cet e-mail à la suite de votre paiement en ligne à l’association.</td></tr>
</table></td></tr></table></body></html>`
}
async function courriel(to: string, sujet: string, titre: string, corps: string, rubrique = "Adhésion") {
  const cle = Deno.env.get("BREVO_API_KEY"), expediteur = Deno.env.get("EXPEDITEUR_EMAIL")
  if (!cle || !expediteur) return
  await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST", headers: { "api-key": cle, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender: { name: "ACS Armorique Cactus Succulentes", email: expediteur }, to: [{ email: to }], subject: sujet, htmlContent: gabarit(titre, corps, rubrique), tags: [rubrique === "Boutique" ? "boutique" : "adhesion"] }),
  })
}
function nouveauCode() {
  const alpha = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
  const c = Array.from(crypto.getRandomValues(new Uint8Array(8)), (x) => alpha[x % alpha.length]).join("")
  return c.slice(0, 4) + "-" + c.slice(4)
}

// ---------- activation d'une adhésion payée ----------
type Infos = { conjoint?: string; telephone?: string; adresse?: string; code_postal?: string; ville?: string; annuaire?: boolean; date_naissance?: string; telephone_fixe?: string; conjoint_naissance?: string; conjoint_email?: string; conjoint_telephone?: string }
type Paye = { email: string; prenom: string; nom: string; annee: number; montant: number; ref: string; formule: string; infos: Infos }
async function activer(p: Paye, tarif: number) {
  const db = svc()
  const email = p.email.toLowerCase()
  const source = `HelloAsso ${p.ref}`
  const { data: deja, error: e0 } = await db.from("adhesions").select("id").eq("source", source).maybeSingle()
  if (e0) throw e0
  if (deja) return { email, deja: true }

  const { data: a, error: e1 } = await db.from("adherents").select("id, prenom, cotisation_annee, actif").eq("email", email).maybeSingle()
  if (e1) throw e1
  // coordonnées saisies au paiement : on ne remplace que par des valeurs renseignées
  const coord: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(p.infos || {})) if (v !== undefined && v !== "") coord[k] = v
  if (a) { const { error } = await db.from("adherents").update({ ...coord, cotisation_annee: Math.max(a.cotisation_annee ?? 0, p.annee), actif: true }).eq("id", a.id); if (error) throw error }
  else { const { error } = await db.from("adherents").insert({ email, prenom: p.prenom || null, nom: p.nom || null, ...coord, cotisation_annee: p.annee }); if (error) throw error }
  // la cotisation et le don sont deux recettes distinctes (comptes différents, reçu fiscal sur le don seul)
  const demi = p.formule === "Demi-année"
  const cot = demi ? p.montant : Math.min(p.montant, tarif), don = Math.round((p.montant - cot) * 100) / 100
  const { error: e2 } = await db.from("adhesions").insert({ email, annee: p.annee, montant: cot, formule: p.formule, debut: demi ? `${p.annee}-07-01` : `${p.annee}-01-01`, fin: `${p.annee}-12-31`, source })
  if (e2) throw e2
  if (don > 0) await db.from("dons").insert({ email, montant: don })

  // compte de connexion : créé avec un code personnel s'il n'existe pas encore
  let compte = false
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) break
    if (data.users.some((u) => u.email?.toLowerCase() === email)) { compte = true; break }
    if (data.users.length < 1000) break
  }
  const prenom = p.prenom || a?.prenom || ""
  const eur = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ",")) + " €"
  const recap = ENCADRE(`<b style="color:${CLAIR}">Adhésion ${p.annee}</b> · ${p.formule}<br>Montant : ${eur(p.montant)}${don > 0 ? ` (cotisation ${eur(cot)} + don ${eur(don)})` : ""}<br>Paiement : HelloAsso ${p.ref}`)
  const merci = P(`Bonjour${prenom ? " " + prenom : ""},`) + P(`Merci ! Votre adhésion ${p.annee} à l’association est enregistrée.`) + recap
  if (!compte) {
    const code = nouveauCode()
    const r = await db.auth.admin.createUser({ email, password: code, email_confirm: true })
    if (!r.error) {
      await courriel(email, "Bienvenue à l’ACS : votre code de connexion", "Bienvenue à l’association", merci
        + P("Voici votre code personnel pour vous connecter à l’espace membre :")
        + `<div style="margin:0 0 20px;padding:14px 0;text-align:center;border:1px solid ${FILET};background:${CARTE};font-family:${SANS};font-size:28px;letter-spacing:4px;font-weight:bold;color:${CLAIR}">${code}</div>`
        + P(`Sur la page de l’espace membre, saisissez votre adresse e-mail (${email}) et ce code. Vous pourrez ensuite le remplacer par un code de votre choix dans votre profil.`)
        + `<div style="margin:4px 0 22px">${BOUTON("Aller à l’espace membre", `${site()}/espace-membre`)}</div>`
        + `<p style="margin:0 0 8px;font-family:${SANS};font-size:12.5px;line-height:1.6;color:${GRIS}">Ne transmettez ce code à personne. En cas d’oubli, utilisez « Code oublié » sur la page de connexion.</p>`)
      await db.from("adherents").update({ code_envoye_le: new Date().toISOString() }).eq("email", email)
    }
  } else {
    await courriel(email, `Votre adhésion ACS ${p.annee} est enregistrée`, "Merci pour votre adhésion", merci
      + P("Votre accès à l’espace membre est à jour : semestriels, annuaire, encyclopédie, sorties et discussions.")
      + `<div style="margin:4px 0 22px">${BOUTON("Aller à l’espace membre", `${site()}/espace-membre`)}</div>`)
  }
  return { email, deja: false, nouveauCompte: !compte }
}


// ---------- boutique : commandes payées en ligne (remise lors d'un événement) ----------
// formats saisis dans l'administration, un par ligne : nom ; prix ; stock (stock facultatif)
const formatsDe = (v: string | null) => String(v || "").split("\n").map((l) => l.split(";").map((x) => x.trim())).filter((l) => l[0])
  .map(([nom, px, st]) => ({ nom, prix: Number(String(px || "").replace(",", ".").replace(/[^\d.]/g, "")) || 0, stock: st === undefined || st === "" ? null : Math.max(0, Math.round(Number(st) || 0)) }))
const ecrireFormats = (f: { nom: string; prix: number; stock: number | null }[]) => f.map((x) => [x.nom, x.prix ? String(x.prix).replace(".", ",") : "", x.stock == null ? null : String(x.stock)].filter((v) => v !== null).join(" ; ")).join("\n")
type LigneCmd = { id: string; format?: string; qte: number; nom?: string; prix?: number }
// contrôle d'une commande à partir de la base (prix et stocks réels, jamais ceux envoyés par le navigateur)
async function controlerPanier(lignes: LigneCmd[]) {
  const ids = [...new Set(lignes.map((l) => String(l.id)))]
  const { data, error } = await svc().from("produits").select("id,nom,prix,stock,variantes,actif,en_ligne").in("id", ids)
  if (error) throw error
  const out: Required<LigneCmd>[] = []
  for (const l of lignes) {
    const p = (data ?? []).find((x: any) => x.id === l.id); const q = Math.round(Number(l.qte) || 0)
    if (!p || !p.actif || !p.en_ligne || q < 1 || q > 50) return { erreur: `« ${p?.nom || "Un article"} » n’est pas disponible au paiement en ligne.` }
    const f = l.format ? formatsDe(p.variantes).find((x) => x.nom === l.format) : null
    if (l.format && !f) return { erreur: `Le format « ${l.format} » de « ${p.nom} » n’existe plus.` }
    const dispo = f && f.stock != null ? f.stock : p.stock
    const deja = out.filter((x) => x.id === p.id && (!f || x.format === f.nom)).reduce((s, x) => s + x.qte, 0)
    if (dispo != null && q + deja > dispo) return { erreur: `Il ne reste que ${dispo} « ${p.nom}${f ? " – " + f.nom : ""} ».` }
    const prix = f && f.prix > 0 ? f.prix : Number(p.prix)
    if (!(prix > 0)) return { erreur: `« ${p.nom} » n’a pas de prix.` }
    out.push({ id: p.id, format: f?.nom ?? "", qte: q, nom: p.nom + (f ? " – " + f.nom : ""), prix })
  }
  return { lignes: out, total: Math.round(out.reduce((s, x) => s + x.prix * x.qte, 0) * 100) / 100 }
}
async function enregistrerBoutique(o: any, meta: any) {
  const db = svc(), ref = `HelloAsso n°${o.id}`
  const { data: deja } = await db.from("inscriptions").select("id").eq("reference", ref).maybeSingle()
  if (deja) return { deja: true }
  const lignes: Required<LigneCmd>[] = Array.isArray(meta?.lignes) ? meta.lignes : []
  const total = (o.amount?.total ?? 0) / 100
  const email = String(o.payer?.email || meta?.email || "").toLowerCase()
  const detail = lignes.map((x) => `${x.qte} × ${x.nom} (${(x.prix * x.qte).toFixed(2).replace(".", ",")} €)`).join("\n") + `\nÀ remettre lors d'un événement de l'association.`
  const { error } = await db.from("inscriptions").insert({ email, formulaire: `Boutique en ligne : ${lignes.reduce((s, x) => s + x.qte, 0)} article(s)`, montant: total, statut: "valide", reference: ref, detail, nb_personnes: 1 })
  if (error) { if (String(error.code) === "23505") return { deja: true }; throw error } // déjà enregistrée par un appel simultané
  // décompte du stock (article ou format)
  for (const l of lignes) {
    const { data: p } = await db.from("produits").select("id,stock,variantes").eq("id", l.id).maybeSingle()
    if (!p) continue
    const f = formatsDe(p.variantes)
    const i = l.format ? f.findIndex((x) => x.nom === l.format) : -1
    if (i >= 0 && f[i].stock != null) { f[i].stock = Math.max(0, (f[i].stock as number) - l.qte); await db.from("produits").update({ variantes: ecrireFormats(f) }).eq("id", p.id) }
    else if (p.stock != null) await db.from("produits").update({ stock: Math.max(0, p.stock - l.qte) }).eq("id", p.id)
  }
  if (emailOk(email)) {
    const prenom = propre(o.payer?.firstName || meta?.prenom)
    await courriel(email, "Votre commande à la boutique de l’ACS", "Merci pour votre commande",
      P(`Bonjour${prenom ? " " + prenom : ""},`) + P("Votre paiement est bien reçu. Voici votre commande :")
      + ENCADRE(lignes.map((x) => `${x.qte} × ${x.nom} · ${(x.prix * x.qte).toFixed(2).replace(".", ",")} €`).join("<br>") + `<br><b style="color:${CLAIR}">Total : ${total.toFixed(2).replace(".", ",")} €</b><br>Paiement : ${ref}`)
      + P("Vos articles vous seront remis lors d’un prochain événement de l’association (sortie, salon, assemblée générale). Nous vous préviendrons."), "Boutique")
  }
  return { deja: false, email }
}
// ventes enregistrées directement chez HelloAsso (Tap to Pay sur place, autres formulaires) : notées pour la comptabilité
const DEBUT_VENTES = "2026-12-19"
async function enregistrerVente(o: any) {
  if (String(o.date ?? "").slice(0, 10) < DEBUT_VENTES) return
  const payes = (o.payments ?? []).filter((x: any) => ["Authorized", "Registered"].includes(x.state))
  if ((o.payments ?? []).length && !payes.length) return
  const db = svc(), ref = `HelloAsso n°${o.id}`
  const { data: deja } = await db.from("inscriptions").select("id").eq("reference", ref).maybeSingle()
  if (deja) return
  const articles = (o.items ?? []).map((it: any) => `${it.name || it.type || "Article"}${it.amount ? " (" + (it.amount / 100).toFixed(2).replace(".", ",") + " €)" : ""}`)
  const sur = /tap|tpe|terminal/i.test(`${o.formType} ${o.formSlug}`)
  await db.from("inscriptions").insert({ // une erreur de doublon (appel simultané) est sans conséquence
    email: String(o.payer?.email || "vente-sur-place@helloasso").toLowerCase(), formulaire: `${sur ? "Vente sur place" : "HelloAsso"} : ${articles[0] ? articles.join(", ").slice(0, 120) : o.formSlug || "paiement"}`,
    montant: (o.amount?.total ?? 0) / 100, statut: "valide", reference: ref, detail: `Formulaire HelloAsso : ${o.formType || "?"} ${o.formSlug || ""}`.trim(), nb_personnes: 1,
  })
}

// commande HelloAsso → paiement d'adhésion (ou null si ce n'en est pas un, ou s'il n'est pas validé)
function lireCommande(o: any, meta: any, annee: number): Paye | null {
  if (!o?.id) return null
  const payes = (o.payments ?? []).filter((x: any) => ["Authorized", "Registered"].includes(x.state))
  if ((o.payments ?? []).length && !payes.length) return null
  const type = String(o.formType ?? "")
  const adhesion = type === "Membership" || (type === "Checkout" && meta?.type === "adhesion")
  if (!adhesion) return null
  const an = Number(meta?.annee) || Number(String(o.formSlug ?? "").match(/20\d\d/)?.[0]) || annee
  const total = (o.amount?.total ?? payes.reduce((s: number, x: any) => s + (x.amount ?? 0), 0)) / 100
  const champs: Record<string, string> = {}
  for (const it of o.items ?? []) for (const cf of it.customFields ?? []) champs[String(cf.name ?? "").toLowerCase()] = String(cf.answer ?? "")
  const ch = (re: RegExp) => Object.entries(champs).find(([k]) => re.test(k))?.[1]
  const m = meta?.infos ?? {}
  const infos: Infos = {
    conjoint: propre(m.conjoint, 120) || undefined,
    telephone: propre(m.telephone || ch(/t[ée]l[ée]phone/) || o.payer?.phone, 30) || undefined,
    adresse: propre(m.adresse || ch(/adresse/) || o.payer?.address, 200) || undefined,
    code_postal: propre(m.code_postal || ch(/code postal/) || o.payer?.zipCode, 10) || undefined,
    ville: propre(m.ville || ch(/commune|ville/) || o.payer?.city, 80) || undefined,
    annuaire: typeof m.annuaire === "boolean" ? m.annuaire : ch(/annuaire/) ? /^oui/i.test(ch(/annuaire/)!) : undefined,
    date_naissance: dateOk(m.date_naissance), telephone_fixe: propre(m.telephone_fixe, 30) || undefined,
    conjoint_naissance: dateOk(m.conjoint_naissance), conjoint_email: emailOk(String(m.conjoint_email ?? "")) ? String(m.conjoint_email).toLowerCase() : undefined, conjoint_telephone: propre(m.conjoint_telephone, 30) || undefined,
  }
  return {
    infos,
    email: String(o.payer?.email || meta?.email || "").toLowerCase(), prenom: propre(o.payer?.firstName || meta?.prenom), nom: propre(o.payer?.lastName || meta?.nom),
    annee: an, montant: total, ref: `n°${o.id}`, formule: meta?.formule === "don" || /don/i.test(String(o.items?.[0]?.name ?? "")) ? "Adhésion avec don" : meta?.formule === "demi" || /demi|juillet/i.test(String(o.items?.[0]?.name ?? "")) ? "Demi-année" : "Année complète pour un couple",
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors })
  if (req.method !== "POST") return json({ erreur: "Méthode non permise." }, 405)
  try {
    const b = await req.json().catch(() => ({})) as any
    const c = await campagne()

    // 1. créer un paiement
    if (b.action === "payer") {
      const email = String(b.email ?? "").trim().toLowerCase()
      if (!emailOk(email)) return json({ erreur: "Adresse e-mail invalide." }, 400)
      const prenom = propre(b.prenom), nom = propre(b.nom)
      if (!prenom || !nom) return json({ erreur: "Prénom et nom sont nécessaires." }, 400)
      const demiOuvert = new Date().toISOString().slice(0, 10) >= `${c.annee}-07-01`
      const formule = b.formule === "don" ? "don" : b.formule === "demi" && demiOuvert ? "demi" : "couple"
      const montant = formule === "don" ? Math.round(Number(b.montant) || 0) : formule === "demi" ? (c.demi_tarif ?? 10) : c.tarif
      if (formule === "don" && (montant < c.tarif || montant > 5000)) return json({ erreur: `Le montant de l’adhésion avec don est d’au moins ${c.tarif} €.` }, 400)
      if (b.declaration !== true) return json({ erreur: "La déclaration d’adhésion doit être acceptée." }, 400)
      const i = b.infos ?? {}
      const infos = {
        conjoint: propre(i.conjoint, 120), telephone: propre(i.telephone, 30), adresse: propre(i.adresse, 200), code_postal: propre(i.code_postal, 10), ville: propre(i.ville, 80), annuaire: i.annuaire !== false,
        date_naissance: dateOk(i.date_naissance), telephone_fixe: propre(i.telephone_fixe, 30), conjoint_naissance: dateOk(i.conjoint_naissance), conjoint_email: propre(i.conjoint_email, 120), conjoint_telephone: propre(i.conjoint_telephone, 30),
      }
      if (!infos.adresse || !infos.code_postal || !infos.ville || !infos.telephone) return json({ erreur: "Adresse, code postal, ville et téléphone sont nécessaires." }, 400)
      const total = montant * 100
      const retour = `${site()}/adhesion`
      const r = await ha(`/organizations/${ORGA}/checkout-intents`, {
        method: "POST",
        body: JSON.stringify({
          totalAmount: total, initialAmount: total, itemName: formule === "don" ? `Adhésion ACS ${c.annee} avec don` : formule === "demi" ? `Adhésion ACS ${c.annee} (demi-année, à partir de juillet)` : `Adhésion ACS ${c.annee} (année complète)`,
          backUrl: `${retour}?paiement=retour`, errorUrl: `${retour}?paiement=erreur`, returnUrl: `${retour}?paiement=fini`,
          containsDonation: montant > c.tarif, payer: { firstName: prenom, lastName: nom, email },
          metadata: { type: "adhesion", annee: c.annee, email, prenom, nom, formule, declaration: true, infos },
        }),
      })
      return json({ ok: true, url: r.redirectUrl, id: r.id })
    }

    // 1 bis. boutique : paiement en ligne d'un panier (articles cochés « paiement en ligne »)
    if (b.action === "payer_boutique") {
      const email = String(b.email ?? "").trim().toLowerCase()
      if (!emailOk(email)) return json({ erreur: "Adresse e-mail invalide." }, 400)
      const prenom = propre(b.prenom), nom = propre(b.nom)
      if (!prenom || !nom) return json({ erreur: "Prénom et nom sont nécessaires." }, 400)
      const r = await controlerPanier(Array.isArray(b.lignes) ? b.lignes.slice(0, 30) : [])
      if ("erreur" in r) return json({ erreur: r.erreur }, 400)
      const retour = `${site()}/boutique`
      const ci = await ha(`/organizations/${ORGA}/checkout-intents`, {
        method: "POST",
        body: JSON.stringify({
          totalAmount: Math.round(r.total * 100), initialAmount: Math.round(r.total * 100), itemName: `Boutique ACS : ${r.lignes.reduce((s, x) => s + x.qte, 0)} article(s)`,
          backUrl: `${retour}?paiement=retour`, errorUrl: `${retour}?paiement=erreur`, returnUrl: `${retour}?paiement=fini`, containsDonation: false,
          payer: { firstName: prenom, lastName: nom, email }, metadata: { type: "boutique", email, prenom, nom, lignes: r.lignes },
        }),
      })
      return json({ ok: true, url: ci.redirectUrl, id: ci.id })
    }

    // 2. retour sur le site après paiement
    if (b.action === "verifier") {
      const id = Number(b.checkoutIntentId)
      if (!id) return json({ erreur: "Paiement inconnu." }, 400)
      const ci = await ha(`/organizations/${ORGA}/checkout-intents/${id}`)
      if (ci.metadata?.type === "boutique") {
        const o = ci.order
        if (!o?.id || !(o.payments ?? []).some((x: any) => ["Authorized", "Registered"].includes(x.state))) return json({ ok: true, paye: false })
        const r = await enregistrerBoutique(o, ci.metadata)
        return json({ ok: true, paye: true, boutique: true, ...r })
      }
      const p = lireCommande(ci.order ? { ...ci.order, formType: "Checkout" } : null, ci.metadata, c.annee)
      if (!p) return json({ ok: true, paye: false })
      const r = await activer(p, c.tarif)
      return json({ ok: true, paye: true, ...r })
    }

    // 2 bis. rattrapage : relit les dernières commandes chez HelloAsso et active celles qui ne l'ont pas été
    // (sans danger : seules les commandes réellement payées sont prises en compte, et jamais deux fois)
    if (b.action === "rattraper") {
      const l = await ha(`/organizations/${ORGA}/orders?pageSize=30&sortOrder=Desc&withDetails=true`)
      const faits: string[] = []
      for (const o of l.data ?? []) {
        let meta: any = null
        if (o.checkoutIntentId) { try { meta = (await ha(`/organizations/${ORGA}/checkout-intents/${o.checkoutIntentId}`)).metadata } catch (e) {} }
        const nomArticle = String(o.items?.[0]?.name ?? "")
        if (!meta && o.formType === "Checkout" && /^Adhésion ACS/.test(nomArticle)) meta = { type: "adhesion", annee: Number(nomArticle.match(/20\d\d/)?.[0]) || c.annee, formule: /don/.test(nomArticle) ? "don" : /demi/.test(nomArticle) ? "demi" : "couple" }
        if (meta?.type === "boutique") { const r = await enregistrerBoutique(o, meta); if (!r.deja) faits.push(`boutique n°${o.id}`); continue }
        const p = lireCommande(o, meta, c.annee)
        if (p && emailOk(p.email)) { const r = await activer(p, c.tarif); if (!r.deja) faits.push(`${p.email} ${p.annee}`) }
        else if (!p) await enregistrerVente(o)
      }
      return json({ ok: true, actives: faits })
    }

    // 3. notification HelloAsso : relue chez HelloAsso avant activation
    if (b.eventType === "Order" && b.data?.id) {
      const o = await ha(`/orders/${Number(b.data.id)}`)
      const oo = { ...o, formType: o.formType ?? b.data.formType, formSlug: o.formSlug ?? b.data.formSlug }
      let meta = b.metadata
      if (o.checkoutIntentId) { try { meta = (await ha(`/organizations/${ORGA}/checkout-intents/${o.checkoutIntentId}`)).metadata ?? meta } catch (e) {} }
      if (meta?.type === "boutique") { await enregistrerBoutique(oo, meta); return json({ ok: true }) }
      const p = lireCommande(oo, meta, c.annee)
      if (p && emailOk(p.email)) await activer(p, c.tarif)
      else if (!p) await enregistrerVente(oo)
      return json({ ok: true })
    }
    return json({ ok: true, ignore: true })
  } catch (err) {
    console.error(err)
    const m = String((err as Error).message || err)
    // refus de HelloAsso sur les données saisies (ex. prénom ou nom jugé invalide) : message lisible pour la personne
    if (/^HelloAsso 400/.test(m)) {
      const l = [...m.matchAll(/"message"\s*:\s*"([^"]+)"/g)].map((x) => x[1])
      return json({ erreur: "HelloAsso refuse certaines informations : " + (l.join(" ; ") || "vérifiez votre saisie") + "." }, 400)
    }
    return json({ erreur: m }, 500)
  }
})
