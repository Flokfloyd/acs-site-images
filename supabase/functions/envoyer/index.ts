// Fonction Supabase « envoyer » : envoie une campagne ou un e-mail ponctuel via Brevo.
// Réservée aux administrateurs (vérifié avec la session de la personne connectée).
// Secrets à définir dans Supabase (Edge Functions → Secrets) : BREVO_API_KEY, EXPEDITEUR_EMAIL, SITE_URL
import { createClient } from "npm:@supabase/supabase-js@2"

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } })

const echapper = (s: string) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
// logo de l’association pour fond sombre (image publique servie par jsDelivr, aucune lecture Supabase)
const LOGO = "https://cdn.jsdelivr.net/gh/Flokfloyd/acs-site-images@70e2bb0c6d885e7937a51607fcdacfdd5dc0cf5a/3-logos/acs-noir.png"

// couleurs du site
const NOIR = "#16120f", CARTE = "#1e1915", FILET = "#3a322c", CLAIR = "#f6f0e6", TEXTE = "#e4dccf", DOUX = "#cfc6b8", GRIS = "#8a8078", VERT = "#9bbd8a"
const SANS = "Arial,Helvetica,sans-serif", SERIF = "Georgia,'Times New Roman',serif"
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"]
const MOIS_COURT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."]
const JOURS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."]
const jour = (iso: string) => { const [a, m, j] = iso.split("-").map(Number); return new Date(Date.UTC(a, m - 1, j)) }
const euros = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ",")) + " €"

// carré de date, comme dans l’agenda du site : « SAM. / 14 / MARS » ou « 12 AU / 13 / JUIN »
function paveDate(e: any) {
  const petit = (t: string) => `<div style="font-family:${SANS};font-size:11px;line-height:14px;letter-spacing:1.5px;text-transform:uppercase;color:${VERT}">${echapper(t)}</div>`
  if (!e.date_debut) return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="74" style="background:#2a3a22;border:1px solid #4f7a3c"><tr><td align="center" style="padding:10px 4px;font-family:${SANS};font-size:11px;line-height:15px;color:${VERT}">${echapper(e.date_label || "À venir")}</td></tr></table>`
  const d = jour(e.date_debut), f = e.date_fin && e.date_fin !== e.date_debut ? jour(e.date_fin) : null
  const haut = f ? (f.getUTCMonth() !== d.getUTCMonth() ? `${d.getUTCDate()} ${MOIS_COURT[d.getUTCMonth()].replace(".", "")} au` : `${d.getUTCDate()} au`) : JOURS[d.getUTCDay()]
  const x = f ?? d
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="74" style="background:#2a3a22;border:1px solid #4f7a3c"><tr><td align="center" style="padding:8px 2px 9px">${petit(haut)}<div style="font-family:${SERIF};font-size:32px;line-height:36px;color:${CLAIR}">${x.getUTCDate()}</div>${petit(MOIS_COURT[x.getUTCMonth()])}</td></tr></table>`
}

// boutons côte à côte, qui passent l’un sous l’autre sur un écran étroit
function bouton(texte: string, lien: string, plein: boolean) {
  return `<a href="${echapper(lien)}" style="display:inline-block;width:170px;box-sizing:border-box;margin:0 8px 8px 0;padding:11px 0;text-align:center;white-space:nowrap;${plein ? `background:${VERT};` : ""}border:1px solid ${VERT};font-family:${SANS};font-size:14px;font-weight:bold;line-height:18px;color:${plein ? NOIR : VERT};text-decoration:none">${echapper(texte)}</a>`
}

// carte de l’événement lié à la campagne : date, titre, heure · lieu · prix, puis deux boutons
function carteEvenement(e: any, site: string) {
  const salon = /salon/i.test(e.titre || "")
  const infos = [e.heure, e.lieu, Number(e.prix) > 0 ? `${euros(Number(e.prix))} par personne` : "Gratuit"].filter(Boolean).map((t) => echapper(String(t))).join("&nbsp;&nbsp;·&nbsp;&nbsp;")
  const principal = salon ? bouton("Voir le salon", `${site}/salon`, true) : bouton(e.inscription_ouverte ? "Je m’inscris" : "Voir dans l’agenda", `${site}/agenda`, true)
  // « Ajouter à l’agenda » ouvre une page du site qui fabrique l’entrée d’agenda dans le navigateur (rien n’est lu dans la base)
  const q = new URLSearchParams({ t: e.titre || "", d: e.date_debut || "", f: e.date_fin || "", h: e.heure || "", l: e.lieu || "", u: salon ? `${site}/salon` : `${site}/agenda` })
  const agenda = e.date_debut ? `${bouton("Ajouter à l’agenda", `${site}/ajouter-agenda?${q}`, false)}` : ""
  return `<tr><td style="padding:6px 0 28px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border:1px solid ${FILET};background:${CARTE}"><tr>
<td width="104" align="center" valign="middle" style="padding:18px 0">${paveDate(e)}</td>
<td valign="middle" style="padding:18px 20px;border-left:1px solid ${FILET};font-family:${SANS}">
<div style="font-family:${SERIF};font-size:18px;line-height:24px;color:${CLAIR};margin:0 0 6px">${echapper(e.titre)}</div>
<div style="font-family:${SANS};font-size:13.5px;line-height:21px;color:${DOUX};margin:0 0 16px"><span style="color:${DOUX}">${infos}</span></div>
<div style="margin:0 0 -8px">${principal}${agenda}</div>
</td></tr></table></td></tr>`
}

// options : titre (objet de la campagne, affiché en grand), evt (événement lié), exposant (pied de page adapté)
function enHtml(texte: string, site: string, o: { exposant?: boolean; titre?: string; evt?: any } = {}) {
  const corps = echapper(texte)
    .replace(/(https?:\/\/[^\s<]+)/g, `<a href="$1" style="color:${VERT};overflow-wrap:anywhere;word-break:break-word">$1</a>`)
    .split(/\n{2,}/).map((p) => `<p style="margin:0 0 16px;font-family:${SANS};font-size:15px;line-height:1.65;color:${TEXTE}">${p.replace(/\n/g, "<br>")}</p>`).join("")
  const now = new Date()
  const surtitre = `${o.exposant ? "Salon des plantes de Bédée" : "Lettre aux adhérents"} · ${MOIS[now.getMonth()]} ${now.getFullYear()}`
  const lien = (t: string, h: string) => `<a href="${h}" style="color:${VERT};text-decoration:none">${t}</a>`
  const point = `<span style="color:#5a5048">&nbsp;&nbsp;·&nbsp;&nbsp;</span>`
  const mention = o.exposant
    ? `Vous recevez cet e-mail car vous avez demandé un emplacement au Salon des Plantes de l’ACS.<br>Pour ne plus en recevoir, répondez simplement à ce message.`
    : `Vous recevez cet e-mail en tant qu’adhérent de l’association.<br>Pour ne plus en recevoir, décochez l’option dans votre <a href="${site}/espace-membre#profil" style="color:${GRIS}">profil</a>.`
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"></head>
<body style="margin:0;padding:0;background:${NOIR}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${NOIR}" style="background:${NOIR}"><tr><td align="center" style="padding:36px 16px 28px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:560px">
<tr><td align="center" style="padding:0 0 26px"><a href="${site}"><img src="${LOGO}" width="230" alt="A.C.S. · Armorique Cactus Succulentes" style="display:block;border:0;width:230px;max-width:70%;height:auto"></a></td></tr>
<tr><td style="border-top:1px solid ${FILET};font-size:0;line-height:0">&nbsp;</td></tr>
${o.titre ? `<tr><td style="padding:30px 0 0;font-family:${SANS};font-size:12px;letter-spacing:2px;text-transform:uppercase;color:${VERT}">${echapper(surtitre)}</td></tr>
<tr><td style="padding:10px 0 18px;font-family:${SERIF};font-size:28px;line-height:1.25;color:${CLAIR}">${echapper(o.titre)}</td></tr>` : `<tr><td style="padding:28px 0 0;font-size:0;line-height:0">&nbsp;</td></tr>`}
<tr><td style="font-family:${SANS};font-size:15px;line-height:1.65;color:${TEXTE}">${corps}</td></tr>
${o.evt ? carteEvenement(o.evt, site) : ""}
<tr><td style="padding:18px 0 0"><div style="border-top:1px solid ${FILET};font-size:0;line-height:0">&nbsp;</div></td></tr>
<tr><td align="center" style="padding:20px 0 0;font-family:${SERIF};font-size:14px;color:${DOUX}">Armorique Cactus Succulentes · Bédée (35)</td></tr>
<tr><td align="center" style="padding:8px 0 0;font-family:${SANS};font-size:13px">${lien("Le site", site)}${point}${o.exposant ? lien("Le salon", `${site}/salon`) : lien("Espace membre", `${site}/espace-membre`) + point + lien("Le salon", `${site}/salon`)}</td></tr>
<tr><td align="center" style="padding:16px 0 0;font-family:${SANS};font-size:11.5px;line-height:1.5;color:${GRIS}">${mention}</td></tr>
</table></td></tr></table></body></html>`
}

// événement lié : une seule lecture par envoi, quel que soit le nombre de destinataires
async function lireEvenement(db: any, id?: string | null) {
  if (!id) return null
  const { data } = await db.from("evenements").select("titre,date_debut,date_fin,date_label,heure,lieu,prix,inscription_ouverte").eq("id", id).maybeSingle()
  return data ?? null
}

// tag : permet de retrouver ensuite les statistiques de l'envoi (reçus, ouverts, cliqués, erreurs)
async function brevo(cle: string, expediteur: string, sujet: string, html: string, dest: { email: string; prenom?: string | null }[], tag: string) {
  let envoyes = 0
  for (let i = 0; i < dest.length; i += 90) {
    const lot = dest.slice(i, i + 90)
    const r = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": cle, "Content-Type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { name: "ACS Armorique Cactus Succulentes", email: expediteur },
        subject: sujet,
        htmlContent: html,
        tags: [tag],
        messageVersions: lot.map((d) => ({ to: [{ email: d.email, ...(d.prenom ? { name: d.prenom } : {}) }] })),
      }),
    })
    if (!r.ok) throw new Error(`Brevo ${r.status} : ${await r.text()}`)
    envoyes += lot.length
  }
  return envoyes
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors })
  try {
    const cle = Deno.env.get("BREVO_API_KEY")
    const expediteur = Deno.env.get("EXPEDITEUR_EMAIL")
    const site = (Deno.env.get("SITE_URL") || "https://acs-armorique-cactus-succulentes.framer.website").replace(/\/$/, "")
    if (!cle || !expediteur) return json({ erreur: "Envoi non configuré : secrets BREVO_API_KEY et EXPEDITEUR_EMAIL manquants." }, 500)

    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    })
    const { data: admin } = await db.rpc("est_admin")
    if (admin !== true) return json({ erreur: "Réservé aux administrateurs." }, 403)
    const { data: u } = await db.auth.getUser()
    const corps = await req.json()

    // E-mail ponctuel (confirmation d'inscription, message à quelques personnes)
    if (corps.a) {
      const dest = (corps.a as string[]).map((email) => ({ email }))
      const evt = await lireEvenement(db, corps.evenement_id)
      const n = await brevo(cle, expediteur, corps.sujet, enHtml(corps.contenu, site, { titre: corps.titre || undefined, evt, exposant: !!corps.exposant }), dest, "acs-ponctuel")
      return json({ ok: true, envois: n })
    }

    // Campagne
    const { data: c, error: e1 } = await db.from("campagnes").select("*").eq("id", corps.campagne_id).single()
    if (e1 || !c) return json({ erreur: "Campagne introuvable." }, 404)
    if (c.statut === "envoyee") return json({ erreur: "Cette campagne a déjà été envoyée." }, 400)
    const { data: dest, error: e2 } = await db.rpc("destinataires", { c: c.id })
    if (e2) return json({ erreur: e2.message }, 400)
    if (!dest?.length) return json({ erreur: "Aucun destinataire pour cette cible." }, 400)
    try {
      const evt = await lireEvenement(db, c.evenement_id)
      const n = await brevo(cle, expediteur, c.sujet, enHtml(c.contenu, site, { titre: c.sujet, evt, exposant: String(c.cible).startsWith("exposants") }), dest, c.cible === "test" ? "acs-test" : `acs-campagne-${c.id}`)
      await db.from("campagnes").update({ statut: c.cible === "test" ? "brouillon" : "envoyee", envoyee_le: new Date().toISOString(), nb_envois: n, erreur: null }).eq("id", c.id)
      if (c.dans_espace && ["tous", "a_jour", "retard"].includes(c.cible)) await db.from("messages").insert({ sujet: c.sujet, contenu: c.contenu, auteur: u?.user?.email ?? null })
      return json({ ok: true, envois: n })
    } catch (err) {
      await db.from("campagnes").update({ statut: "erreur", erreur: String(err) }).eq("id", c.id)
      throw err
    }
  } catch (err) {
    return json({ erreur: String((err as Error).message || err) }, 500)
  }
})
