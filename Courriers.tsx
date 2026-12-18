// Courriers.tsx — Communication › Courriers papier : étiquettes d'adresse, bulletin d'adhésion pré-rempli, lettre (convocation…).
// Tout est mis en page ici et imprimé depuis le navigateur : les adresses ne sortent pas de l'ordinateur.
// Les textes des modèles (adresse de retour, téléphones…) sont gardés dans la table « courriers_modeles », réservée aux administrateurs.
import * as React from "react"
import { C, serif } from "./AcsBase.tsx"
import { sb, input } from "./EspaceMembre.tsx"
import { box, label, btn, small, muted } from "./GalerieMembres.tsx"
import { useEmailContact, useTarif } from "./EditionTextes.tsx"

type Foyer = { id: string; prenom: string; nom: string; conjoint: string; adresse: string; code_postal: string; ville: string; email: string; telephone: string; cotisation_annee: number | null; date_naissance?: string | null; telephone_fixe?: string | null; conjoint_naissance?: string | null; conjoint_email?: string | null; conjoint_telephone?: string | null }
type Doc = "etiquettes" | "bulletin" | "lettre"
type Etiq = { l: number; h: number; cols: number; rows: number; haut: number; gauche: number; ecartH: number; ecartV: number; police: number; debut: number }
type Modele = {
    annee: string; demiTarif: string; retour: string; telephones: string; site: string; salon: string; presentation: string; declaration: string
    titre: string; sousTitre: string; corps: string; signature: string; etiq: Etiq
}

const LOGO_URL = "https://cdn.jsdelivr.net/gh/Flokfloyd/acs-site-images@main/3-logos/acs-clair.png"
// le logo est gardé en mémoire (data:) pour qu'il soit déjà là dans la fenêtre d'impression
let LOGO = LOGO_URL
const chargerLogo = () => fetch(LOGO_URL).then((r) => r.blob()).then((b) => new Promise<void>((ok) => { const f = new FileReader(); f.onload = () => { LOGO = String(f.result); ok() }; f.readAsDataURL(b) })).catch(() => {})
const ANNEE = new Date().getFullYear()
const DEFAUT: Modele = {
    annee: String(new Date().getMonth() >= 9 ? ANNEE + 1 : ANNEE),
    demiTarif: "10 €",
    retour: "[nom et adresse de la personne qui reçoit les bulletins]",
    telephones: "[téléphones du bureau]",
    site: "www.armorique-cactus-succulentes.com",
    salon: "N’oubliez pas notre salon des plantes exotiques, les 12 et 13 juin {annee} à la salle polyvalente de Bédée.",
    presentation: "## Notre priorité : partager !\nL’association, créée en janvier 2015, a pour but de faire partager notre passion pour les plantes succulentes, cactus, caudex et autres plantes de milieux arides. Des sorties mensuelles chez les producteurs ou chez les adhérents nous permettent de partager nos connaissances, de découvrir des jardins ou des serres où les plantes en pleine terre s’épanouissent pour le plaisir de nos yeux.\n\nQuelques réunions sont organisées ; les dates sont données en début d’année et les thèmes choisis pour faire des ateliers ou pour visionner quelques photos sur des dossiers bien précis. Nous participons aussi à quelques expositions.\n\nL’assemblée générale, où nous pouvons nous réunir pour faire un point sur l’association et élire le nouveau bureau, et notre exposition de juin, où les producteurs et amateurs viennent nous faire découvrir leurs plus beaux sujets et enrichir nos collections personnelles, sont les deux points forts de l’année.\n\nUn tarif unique, que vous soyez seul ou en couple, et un demi-tarif à partir de juillet.",
    declaration: "Déclare solliciter mon adhésion à l’association Armorique Cactus Succulentes. Je déclare avoir reçu un exemplaire des statuts (et éventuellement du règlement intérieur) de l’association, dont j’ai pu prendre connaissance. Je m’engage à respecter toutes les obligations des membres de l’association qui y figurent. Je déclare avoir été informé(e) des dispositions de la loi du 6 janvier 1978 qui règle le droit de communication des données personnelles me concernant dans le fichier des membres de l’association. J’autorise l’association ACS à publier mes informations dans l’annuaire destiné aux adhérents.",
    titre: "Convocation à l’assemblée générale annuelle",
    sousTitre: "[date de l’AG]",
    corps: "J’ai le plaisir de vous inviter à l’assemblée générale ordinaire annuelle de l’A.C.S., qui se tiendra non pas au siège social mais à l’adresse où nous avons l’habitude de nous retrouver pour les réunions : salle du centre social, rue Joseph Filaux, 35137 Bédée.\n\n## 9 h à 9 h 30 : accueil des adhérents\n- Émargement de la liste établie selon le fichier des adhérents {annee_precedente} à jour de leur cotisation pour l’année {annee}.\n- Seuls les membres figurant sur cette liste auront droit de vote et seront éligibles à un poste du bureau.\n- Les nouveaux adhérents ayant réglé leur cotisation pour l’année {annee} sont bien sûr cordialement invités, mais n’auront pas droit de vote.\n- Les décisions sont adoptées à la majorité des membres présents, par vote à main levée ou, à la demande d’au moins 50 % des présents ou du bureau, par vote à bulletin secret (article 3-1 du règlement intérieur).\n\n## 9 h 30 : assemblée générale\nOrdre du jour :\n- Désignation du président de séance et du secrétaire de séance.\n- Compte rendu des activités {annee_precedente} présenté par le président.\n- Approbation du compte rendu.\n- Bilan financier {annee_precedente} présenté par le trésorier.\n- Prévisions de l’agenda {annee} présentées par le président.\n- Questions diverses.\n- Les élections des membres du bureau se feront à la suite de l’assemblée générale.\n- L’assemblée sera suivie d’un apéritif de l’amitié et d’un buffet.\n\nPour les retardataires, et pour que tout se déroule dans les règles, merci de bien vouloir renouveler votre adhésion avant les votes. Des bulletins d’adhésion seront disponibles. Pour ceux qui ne peuvent être présents, nous vous joignons le bulletin à nous renvoyer par courrier, accompagné de votre règlement, à {retour}.\n\nÀ la suite de l’assemblée générale, nous vous convions à un repas pour finir cette journée. Le repas est à la charge de l’association. Merci de nous signaler votre participation par e-mail, par téléphone ou à l’aide du formulaire d’inscription sur l’agenda du site de l’association.",
    signature: "Le président,",
    etiq: { l: 61, h: 41, cols: 3, rows: 7, haut: 5, gauche: 13.5, ecartH: 0, ecartV: 0, police: 11, debut: 1 },
}

const esc = (s: string) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!)
// petit balisage des textes : « ## » titre, « - » puce, ligne vide = paragraphe
function balise(t: string) {
    const out: string[] = []; let liste = false
    for (const l of String(t || "").split("\n")) {
        const s = l.trim()
        if (s.startsWith("- ")) { if (!liste) { out.push("<ul>"); liste = true } out.push(`<li>${esc(s.slice(2))}</li>`); continue }
        if (liste) { out.push("</ul>"); liste = false }
        if (!s) continue
        out.push(s.startsWith("## ") ? `<h3>${esc(s.slice(3))}</h3>` : `<p>${esc(s)}</p>`)
    }
    if (liste) out.push("</ul>")
    return out.join("")
}
const nomComplet = (f: Foyer) => `${f.prenom || ""} ${String(f.nom || "").toUpperCase()}`.trim()
const prenomsFoyer = (f: Foyer) => [f.prenom, String(f.conjoint || "").trim().split(/\s+/)[0]].filter(Boolean).join(", ")
const sansAcc = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
// la rue seule : l'adresse saisie contient souvent déjà « , 35000 Rennes » (et parfois « France ») ; on l'enlève, puis on coupe les lignes trop longues aux virgules
function rueLignes(f: Foyer): string[] {
    let a = String(f.adresse || "").replace(/\r/g, "").trim()
    a = a.replace(/[,\s]*france\s*$/i, "")
    const cp = String(f.code_postal || "").trim()
    if (cp) { const i = a.lastIndexOf(cp); if (i > 0) { const reste = sansAcc(a.slice(i + cp.length).replace(/[,\s.]/g, "")); if (!reste || reste === sansAcc(String(f.ville || "").replace(/[,\s.]/g, ""))) a = a.slice(0, i) } }
    a = a.replace(/[,\s]+$/, "")
    // morceaux en double (« 3, rue X, 3, rue X ») et numéro isolé (« 3, rue X » → « 3 rue X »)
    a = a.split("\n").map((ligne) => {
        const vus = new Set<string>(), m: string[] = []
        for (const x of ligne.split(/\s*,\s*/)) { const k = sansAcc(x).replace(/\s+/g, " ").trim(); if (!k || vus.has(k)) continue; vus.add(k); m.push(x.trim()) }
        const r: string[] = []
        for (let i = 0; i < m.length; i++) { if (/^\d+\s*(bis|ter|[a-d])?$/i.test(m[i]) && m[i + 1]) { r.push(`${m[i]} ${m[i + 1]}`); i++ } else r.push(m[i]) }
        return r.join(", ")
    }).join("\n")
    const out: string[] = []
    for (const l of a.split("\n")) { const x = l.trim(); if (!x) continue; if (x.length > 32 && x.includes(",")) out.push(...x.split(/\s*,\s*/).filter(Boolean)); else out.push(x) }
    return out
}
const villeLigne = (f: Foyer) => `${f.code_postal || ""} ${f.ville || ""}`.trim()
const lignesAdresse = (f: Foyer) => [nomComplet(f), f.conjoint || "", ...rueLignes(f), villeLigne(f)].map((x) => String(x).trim()).filter(Boolean)

const VERT = "#4f7a32", ENCRE = "#1d1612", FILET = "#cfdcc4", TEINTE = "#f1f5ec"
// variables utilisables dans les textes : {annee}, {annee_precedente}, {tarif}, {demi_tarif}, {email}, {telephones}, {retour}
type Ctx = { m: Modele; tarif: string; mail: string }
const rempl = (t: string, c: Ctx) => String(t || "").replace(/\{(annee_precedente|annee|tarif|demi_tarif|email|telephones|retour)\}/g, (_, k) =>
    ({ annee: c.m.annee, annee_precedente: String(Number(c.m.annee) - 1), tarif: c.tarif, demi_tarif: c.m.demiTarif, email: c.mail, telephones: c.m.telephones, retour: c.m.retour } as any)[k] ?? "")

const CSS = `@page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;font-family:Poppins,Arial,sans-serif;color:${ENCRE};-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{width:210mm;height:297mm;position:relative;overflow:hidden;page-break-after:always;background:#fff}.page:last-child{page-break-after:auto}
.serif{font-family:Fraunces,Georgia,serif}.sur{font-size:6.8pt;letter-spacing:.16em;text-transform:uppercase;color:${VERT};font-weight:600}
h3{font-size:7.6pt;letter-spacing:.14em;text-transform:uppercase;color:${VERT};font-weight:600;margin:9pt 0 4pt;padding-left:6pt;border-left:2.5px solid ${VERT};line-height:1.25}
p{margin:0 0 5pt}ul{margin:0 0 5pt;padding:0;list-style:none}li{position:relative;padding-left:11pt;margin:0 0 2.5pt}li:before{content:"";position:absolute;left:2pt;top:.55em;width:3.5pt;height:3.5pt;background:${VERT}}
.ch{display:grid;grid-template-columns:27mm 1fr;align-items:end;margin-bottom:4.2pt}.ch .l{font-size:8pt;color:#5b524b}.ch .v{border-bottom:.8px dotted #8c837b;min-height:13pt;padding:0 2pt 1pt;font-weight:600;font-size:10pt}
.case{display:flex;align-items:center;gap:5pt;font-size:9pt;margin-bottom:4pt}.case:before{content:"";flex:none;width:8.5pt;height:8.5pt;border:1px solid ${ENCRE};}
.bloc{border:1px solid ${FILET};padding:7pt 9pt}
@media screen{body{background:#d9d3c8}.page{margin:0 auto 8mm;box-shadow:0 2px 12px rgba(0,0,0,.25)}}`
const POLICES = `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Poppins:ital,wght@0,400;0,500;0,600;0,700;1,400&display=block">`

function htmlEtiquettes(foyers: Foyer[], e: Etiq, test = false) {
    const parPage = e.cols * e.rows, cases: (Foyer | null)[] = [...Array(Math.max(0, e.debut - 1)).fill(null), ...foyers]
    const pages: string[] = []
    const pos = (k: number) => { const c = k % e.cols, r = Math.floor(k / e.cols); return `left:${e.gauche + c * (e.l + e.ecartH)}mm;top:${e.haut + r * (e.h + e.ecartV)}mm;width:${e.l}mm;height:${e.h}mm` }
    const etiquette = (f: Foyer) => {
        const rue = rueLignes(f)
        return `<div class="nm">${esc(nomComplet(f))}</div>${f.conjoint ? `<div>${esc(f.conjoint)}</div>` : ""}${rue.map((x) => `<div>${esc(x)}</div>`).join("")}<div class="cp">${esc(`${f.code_postal || ""} ${String(f.ville || "").toUpperCase()}`.trim())}</div>`
    }
    for (let i = 0; i < Math.max(1, cases.length); i += parPage) {
        const items = test ? Array(parPage).fill(0).map((_, k) => `<div class="et test" style="${pos(k)}">${k + 1}</div>`) :
            cases.slice(i, i + parPage).map((f, k) => f ? `<div class="et" style="${pos(k)}"><div class="in">${etiquette(f)}</div></div>` : "")
        pages.push(`<div class="page">${items.join("")}</div>`)
        if (test) break
    }
    return `<style>${CSS}.et{position:absolute;display:flex;align-items:center;padding:0 5mm 0 6mm;font-size:${e.police}pt;line-height:1.32}
.in{border-left:2px solid ${VERT};padding-left:3.2mm}.nm{font-weight:700;letter-spacing:.01em}.cp{font-weight:600;letter-spacing:.03em;margin-top:1pt}
.et.test{justify-content:center;border:1px dashed #9a9a9a;font-size:14pt;color:#999}.in{max-width:100%;overflow-wrap:anywhere}</style>${pages.join("")}
<script>(function(){function ajuster(){document.querySelectorAll(".et:not(.test)").forEach(function(e){var i=e.querySelector(".in"),t=${e.police};e.style.fontSize=t+"pt";while(t>6&&(i.offsetHeight>e.clientHeight-2||i.scrollWidth>i.clientWidth+1)){t-=0.25;e.style.fontSize=t+"pt"}})}ajuster();if(document.fonts&&document.fonts.ready)document.fonts.ready.then(ajuster)})()<\/script>`
}

const jma = (d?: string | null) => (d && /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(8, 10) + "/" + d.slice(5, 7) + "/" + d.slice(0, 4) : "")
function htmlBulletin(f: Foyer, c: Ctx) {
    const { m, tarif } = c
    const [cp, cn] = String(f.conjoint || "").trim().split(/\s+(.+)/)
    const ch = (t: string, v = "") => `<div class="ch"><span class="l">${t}</span><span class="v">${esc(v) || "&nbsp;"}</span></div>`
    return `<div class="page" style="padding:8mm 14mm 7mm">
<div style="display:grid;grid-template-columns:44mm 1fr 34mm;align-items:center;gap:5mm">
<img src="${LOGO}" style="width:44mm;display:block">
<div style="text-align:center"><div class="sur">Armorique Cactus Succulentes</div><div class="serif" style="font-size:21pt;font-weight:600;line-height:1.1;margin-top:3pt">Bulletin d’adhésion ${esc(m.annee)}</div></div>
<div style="border:1.5px solid ${VERT};background:${TEINTE};text-align:center;padding:5pt 4pt"><div class="sur" style="font-size:6.3pt">Cotisation</div><div class="serif" style="font-size:20pt;font-weight:600;line-height:1.05;color:${VERT}">${esc(tarif)}</div><div style="font-size:6.8pt;color:#5b524b">seul ou en couple</div></div></div>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:0 9mm;margin-top:5mm">
<div><h3 style="margin-top:0">Adhérent</h3>${ch("Nom", String(f.nom || "").toUpperCase())}${ch("Prénom", f.prenom)}${ch("Date de naissance", jma(f.date_naissance))}${ch("E-mail", f.email)}${ch("Portable", f.telephone)}</div>
<div><h3 style="margin-top:0">Conjoint</h3>${ch("Nom", (cn || "").toUpperCase())}${ch("Prénom", cp || "")}${ch("Date de naissance", jma(f.conjoint_naissance))}${ch("E-mail", f.conjoint_email || "")}${ch("Portable", f.conjoint_telephone || "")}</div></div>
<div style="margin-top:2mm"><h3>Adresse</h3><div style="display:grid;grid-template-columns:1fr;gap:0">${ch("Rue", rueLignes(f).join(", "))}</div>
<div style="display:grid;grid-template-columns:1fr 1.5fr 1fr;gap:0 6mm">${ch("Code postal", f.code_postal)}${ch("Ville", f.ville)}<div class="ch" style="grid-template-columns:11mm 1fr"><span class="l">Fixe</span><span class="v">${esc(f.telephone_fixe || "") || "&nbsp;"}</span></div></div></div>
<div style="display:grid;grid-template-columns:1.45fr 1fr 1fr;gap:4mm;margin-top:3mm">
<div class="bloc"><div class="sur" style="margin-bottom:5pt">Règlement</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:0 6pt"><span class="case">Espèces</span><span class="case">Chèque</span><span class="case">Carte bancaire</span><span class="case">Virement</span><span class="case" style="grid-column:1/-1">Paiement en ligne (site internet)</span></div></div>
<div class="bloc"><div class="sur" style="margin-bottom:5pt">Formule</div><span class="case">${esc(tarif)} · année complète</span><span class="case">${esc(m.demiTarif)} · à partir de juillet</span></div>
<div class="bloc"><div class="sur">Date et signature</div></div></div>
<div style="font-size:7.1pt;line-height:1.4;margin-top:3mm;color:#5b524b;text-align:justify">${esc(rempl(m.declaration, c))}</div>
<div style="margin-top:2.5mm;font-size:8.6pt;text-align:center;background:${TEINTE};padding:4pt 6pt">Bulletin à renvoyer, avec votre règlement, à <b>${esc(m.retour)}</b></div>
<div style="border-top:1px dashed #8c837b;margin:4mm 0 3.5mm;position:relative"><span style="position:absolute;left:-1mm;top:-8pt;background:#fff;padding-right:3pt;font-size:10pt;color:#8c837b">✂</span></div>
<div style="display:grid;grid-template-columns:1.08fr 1fr;gap:0 8mm;font-size:8.2pt;line-height:1.38">
<div style="text-align:justify">${balise(rempl(m.presentation, c))}
<table style="border-collapse:collapse;width:100%;text-align:center;margin:5pt 0 6pt;font-size:8.3pt"><tr style="background:${TEINTE}"><td style="border:1px solid ${FILET};padding:3pt">Tarif annuel · seul ou couple</td><td style="border:1px solid ${FILET};padding:3pt">À partir de juillet</td></tr><tr><td class="serif" style="border:1px solid ${FILET};padding:3pt;font-size:12pt;font-weight:600;color:${VERT}">${esc(tarif)}</td><td class="serif" style="border:1px solid ${FILET};padding:3pt;font-size:12pt;font-weight:600;color:${VERT}">${esc(m.demiTarif)}</td></tr></table>
<div style="font-size:8pt;line-height:1.5"><b>Nous joindre</b> · ${esc(c.mail)}<br><b>Site</b> · ${esc(m.site)}<br><b>Téléphones</b> · ${esc(m.telephones)}</div></div>
<div style="border:1px solid ${FILET};padding:5mm 6mm 4mm;text-align:center;display:flex;flex-direction:column;align-items:center">
<img src="${LOGO}" style="width:34mm;margin-bottom:2mm"><div class="sur">Bienvenue</div>
<div class="serif" style="font-size:13pt;font-weight:600;margin:3pt 0 1pt">${esc(nomComplet(f))}</div>${f.conjoint ? `<div class="serif" style="font-size:13pt;font-weight:600">${esc(f.conjoint)}</div>` : ""}
<p style="margin-top:7pt">Vous venez de vous inscrire ou de renouveler votre adhésion à l’association Armorique Cactus Succulentes. Nous sommes heureux de vous compter parmi nous pour l’année ${esc(m.annee)}.</p>
<div style="width:100%;margin-top:5pt;background:${TEINTE};border-left:2.5px solid ${VERT};text-align:left;padding:6pt 8pt"><div class="sur" style="margin-bottom:2pt">Reçu</div>Cotisation ${esc(m.annee)} à l’association ACS, d’un montant de <b>${esc(tarif)}</b>.</div>
<p style="margin-top:7pt;font-style:italic">${esc(rempl(m.salon, c))}</p></div></div></div>`
}

function htmlLettre(f: Foyer, c: Ctx) {
    const { m } = c
    return `<div class="page" style="padding:12mm 18mm 11mm 20mm;font-size:9.4pt;line-height:1.42">
<div style="display:flex;align-items:center;gap:7mm"><img src="${LOGO}" style="width:46mm;display:block"><div style="border-left:1px solid ${FILET};padding-left:7mm"><div class="sur">Armorique Cactus Succulentes</div>
<div class="serif" style="font-size:17pt;font-weight:600;line-height:1.15;margin-top:3pt">${esc(rempl(m.titre, c))}</div>${m.sousTitre ? `<div style="font-weight:600;color:${VERT};font-size:11pt;margin-top:3pt">${esc(rempl(m.sousTitre, c))}</div>` : ""}</div></div>
<div style="position:absolute;left:110mm;top:47mm;width:85mm;font-size:10.5pt;line-height:1.42">${lignesAdresse(f).map((x, i) => i === 0 ? `<b>${esc(x)}</b>` : esc(x)).join("<br>")}</div>
<div style="margin-top:54mm">Bonjour ${esc(prenomsFoyer(f))},</div>
<div style="margin-top:3mm;text-align:justify">${balise(rempl(m.corps, c))}</div>
<div style="display:flex;justify-content:space-between;align-items:flex-start;margin-top:4mm;padding-top:3mm;border-top:1px solid ${FILET}">
<div style="font-size:8.4pt;color:#5b524b;line-height:1.55">${esc(c.mail)}${m.telephones ? `<br>${esc(m.telephones)}` : ""}<br>${esc(m.site)}</div>
<div style="text-align:center;min-width:60mm">${esc(rempl(m.signature, c)).replace(/,\s*/, ",<br>")}</div></div></div>`
}

const enveloppe = (corps: string, titre: string) => `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${esc(titre)}</title>${POLICES}</head><body>${corps}</body></html>`

export default function Courriers() {
    const client = sb()!
    const mail = useEmailContact(), tarif = useTarif()
    const [doc, setDoc] = React.useState<Doc>("bulletin")
    const [foyers, setFoyers] = React.useState<Foyer[] | null>(null)
    const [annee, setAnnee] = React.useState<number>(ANNEE)
    const [exclus, setExclus] = React.useState<Set<string>>(new Set())
    const [q, setQ] = React.useState("")
    const [m, setM] = React.useState<Modele>(DEFAUT)
    const [modif, setModif] = React.useState(false)
    const [msg, setMsg] = React.useState<{ t: string; err: boolean } | null>(null)
    const [apercu, setApercu] = React.useState<string>("")

    const [, setLogoPret] = React.useState(false)
    React.useEffect(() => { chargerLogo().then(() => setLogoPret(true)) }, [])
    React.useEffect(() => {
        client.from("adherents").select("id,prenom,nom,conjoint,adresse,code_postal,ville,email,telephone,cotisation_annee,date_naissance,telephone_fixe,conjoint_naissance,conjoint_email,conjoint_telephone").order("nom").then(({ data }: any) => {
            const l = (data || []) as Foyer[]; setFoyers(l)
            const max = Math.max(...l.map((x) => x.cotisation_annee || 0)); if (max > 2000) setAnnee(max)
        })
        client.from("courriers_modeles").select("valeur").eq("cle", "modele").maybeSingle().then(({ data, error }: any) => {
            if (error) setMsg({ t: "Les modèles ne peuvent pas encore être enregistrés (table « courriers_modeles » à créer) : les textes par défaut sont utilisés.", err: true })
            else if (data?.valeur) setM({ ...DEFAUT, ...data.valeur, etiq: { ...DEFAUT.etiq, ...(data.valeur.etiq || {}) } })
        })
    }, [])

    const annees = Array.from(new Set((foyers || []).map((f) => f.cotisation_annee).filter(Boolean) as number[])).sort((a, b) => b - a)
    const sansAccent = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
    const deLAnnee = (foyers || []).filter((f) => f.cotisation_annee === annee)
    const choisis = deLAnnee.filter((f) => !exclus.has(f.id))
    const incomplets = choisis.filter((f) => !f.adresse || !f.code_postal || !f.ville)
    const visibles = deLAnnee.filter((f) => !q.trim() || sansAccent(`${f.prenom} ${f.nom} ${f.conjoint} ${f.ville}`).includes(sansAccent(q.trim())))
    const maj = (p: Partial<Modele>) => { setM((x) => ({ ...x, ...p })); setModif(true) }
    const majE = (p: Partial<Etiq>) => { setM((x) => ({ ...x, etiq: { ...x.etiq, ...p } })); setModif(true) }

    const html = (liste: Foyer[], test = false) => doc === "etiquettes" ? htmlEtiquettes(liste, m.etiq, test)
        : `<style>${CSS}</style>` + liste.map((f) => doc === "bulletin" ? htmlBulletin(f, { m, tarif, mail }) : htmlLettre(f, { m, tarif, mail })).join("")
    React.useEffect(() => {
        const t = setTimeout(() => setApercu(enveloppe(html(doc === "etiquettes" ? choisis : choisis.slice(0, 1)), "Aperçu")), 250)
        return () => clearTimeout(t)
    }, [doc, m, foyers, annee, exclus, tarif, mail, LOGO])

    const imprimer = (test = false) => {
        const w = window.open("", "_blank"); if (!w) return setMsg({ t: "Le navigateur a bloqué la fenêtre d’impression : autorisez les fenêtres pour ce site.", err: true })
        const nom = { etiquettes: "Étiquettes", bulletin: "Bulletins d’adhésion", lettre: "Lettres" }[doc]
        w.document.write(enveloppe(html(choisis, test), `${nom} ${m.annee}`)); w.document.close()
        const go = () => { const p = (w.document as any).fonts?.ready ?? Promise.resolve(); p.then(() => setTimeout(() => { w.focus(); w.print() }, 150)) }
        const imgs = Array.from(w.document.images); let reste = imgs.length
        if (!reste) setTimeout(go, 300); else imgs.forEach((i) => { const fin = () => { if (--reste === 0) setTimeout(go, 200) }; if (i.complete) fin(); else { i.onload = fin; i.onerror = fin } })
    }
    const enregistrer = async () => {
        const { error } = await client.from("courriers_modeles").upsert({ cle: "modele", valeur: m, modifie_le: new Date().toISOString() })
        if (error) return setMsg({ t: error.message, err: true })
        setModif(false); setMsg({ t: "Modèles enregistrés pour tous les administrateurs.", err: false })
    }

    const txt = `var(--ct-C-txt, ${C.txt})`, mute = `var(--ct-C-mute, ${C.mute})`, ligne = `var(--cl-C-line, ${C.line})`
    const Champ = ({ t, k, lignes, aide }: { t: string; k: keyof Modele; lignes?: number; aide?: string }) => (
        <label style={{ display: "flex", flexDirection: "column", gap: 4 }}><span style={label}>{t}</span>
            {lignes ? <textarea value={m[k] as string} rows={lignes} onChange={(e) => maj({ [k]: e.target.value } as any)} style={{ ...input, resize: "vertical", lineHeight: 1.5, fontSize: 14 }} />
                : <input value={m[k] as string} onChange={(e) => maj({ [k]: e.target.value } as any)} style={input} />}
            {aide && <span style={{ fontSize: 12, color: mute }}>{aide}</span>}</label>)
    const Num = ({ t, k, pas = 0.5 }: { t: string; k: keyof Etiq; pas?: number }) => (
        <label style={{ display: "flex", flexDirection: "column", gap: 4 }}><span style={{ fontSize: 12, color: mute }}>{t}</span>
            <input type="number" step={pas} value={m.etiq[k]} onChange={(e) => majE({ [k]: Number(e.target.value) } as any)} style={{ ...input, padding: "8px 10px" }} /></label>)

    if (!foyers) return <div style={box}><p style={muted}>Chargement des adhérents…</p></div>
    const DOCS: [Doc, string, string][] = [["bulletin", "Bulletin d’adhésion", "Pré-rempli, un par foyer, avec le mot de bienvenue et le reçu"], ["etiquettes", "Étiquettes d’adresse", "Planches d’autocollants, réglables"], ["lettre", "Lettre", "Convocation à l’AG ou autre courrier, adresse en face de la fenêtre de l’enveloppe"]]
    const parPage = m.etiq.cols * m.etiq.rows
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 14, color: txt }}>
            <p style={{ margin: 0, padding: "12px 14px", borderLeft: `3px solid var(--cl-C-accent, ${C.accent})`, background: "var(--cb-rgba-155-189-138-0p07, rgba(155,189,138,0.07))", fontSize: 13, lineHeight: 1.55 }}>Préparez les envois par la poste : choisissez le document, vérifiez les destinataires, puis « Imprimer ». Un foyer = une fiche adhérent (le conjoint est sur la même fiche). Les adresses restent sur cet ordinateur : rien n’est envoyé ailleurs.</p>
            <div role="group" aria-label="Document" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 8 }}>
                {DOCS.map(([k, t, d]) => { const on = doc === k; return (
                    <button key={k} aria-pressed={on} onClick={() => setDoc(k)} style={{ textAlign: "left", padding: "12px 14px", font: "inherit", cursor: "pointer", color: txt, background: on ? "var(--cb-rgba-155-189-138-0p14, rgba(155,189,138,0.14))" : `var(--cb-C-panel, ${C.panel})`, border: `${on ? 2 : 1}px solid ${on ? `var(--cl-C-accent, ${C.accent})` : ligne}` }}>
                        <div style={{ fontWeight: 600, fontSize: 15 }}>{t}</div><div style={{ fontSize: 12, color: mute, marginTop: 2, lineHeight: 1.4 }}>{d}</div></button>) })}
            </div>
            {msg && <div role="status" style={{ padding: "10px 14px", border: `1px solid ${msg.err ? `var(--cl-C-danger, ${C.danger})` : `var(--cl-C-accent, ${C.accent})`}`, fontSize: 13 }}>{msg.t}</div>}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-start" }}>
                {/* réglages et destinataires */}
                <div style={{ flex: "1 1 340px", display: "flex", flexDirection: "column", gap: 14, minWidth: 0 }}>
                    <div style={{ ...box, display: "flex", flexDirection: "column", gap: 10 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                            <span style={label}>Destinataires</span>
                            <select value={annee} onChange={(e) => { setAnnee(Number(e.target.value)); setExclus(new Set()) }} style={{ ...input, width: "auto", padding: "6px 10px" }}>
                                {annees.map((a) => <option key={a} value={a}>À jour {a} ({foyers.filter((f) => f.cotisation_annee === a).length})</option>)}
                            </select>
                        </div>
                        <div style={{ fontSize: 14 }}><b>{choisis.length}</b> foyer{choisis.length > 1 ? "s" : ""} sur {deLAnnee.length}{doc === "etiquettes" ? ` · ${Math.ceil((choisis.length + m.etiq.debut - 1) / parPage) || 0} planche(s)` : ` · ${choisis.length} page(s)`}
                            {incomplets.length > 0 && <span style={{ color: `var(--ct-C-danger, ${C.danger})` }}> · {incomplets.length} adresse(s) incomplète(s)</span>}</div>
                        <div style={{ display: "flex", gap: 6 }}>
                            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un nom, une ville" style={{ ...input, padding: "8px 10px" }} />
                            <button style={{ ...small(), flex: "none" }} onClick={() => setExclus(new Set())}>Tous</button>
                            <button style={{ ...small(), flex: "none" }} onClick={() => setExclus(new Set(deLAnnee.map((f) => f.id)))}>Aucun</button>
                        </div>
                        <div style={{ maxHeight: 230, overflowY: "auto", borderTop: `1px solid ${ligne}` }}>
                            {visibles.map((f) => (
                                <label key={f.id} style={{ display: "flex", gap: 10, alignItems: "center", padding: "6px 2px", borderBottom: `1px solid ${ligne}`, fontSize: 13, cursor: "pointer" }}>
                                    <input type="checkbox" checked={!exclus.has(f.id)} onChange={(e) => { const s = new Set(exclus); e.target.checked ? s.delete(f.id) : s.add(f.id); setExclus(s) }} style={{ width: 16, height: 16, accentColor: `var(--cb-C-accent, ${C.accent})` }} />
                                    <span style={{ flex: 1, minWidth: 0 }}>{nomComplet(f)}{f.conjoint ? <span style={{ color: mute }}> · {f.conjoint}</span> : null}</span>
                                    <span style={{ color: !f.ville ? `var(--ct-C-danger, ${C.danger})` : mute, flex: "none" }}>{f.ville || "sans adresse"}</span>
                                </label>))}
                        </div>
                    </div>

                    <div style={{ ...box, display: "flex", flexDirection: "column", gap: 12 }}>
                        <span style={label}>{doc === "etiquettes" ? "Planche d’étiquettes (en mm)" : "Textes du modèle"}</span>
                        {doc === "etiquettes" && <>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 10 }}>
                                {Num({ t: "Largeur étiquette", k: "l" })}{Num({ t: "Hauteur étiquette", k: "h" })}{Num({ t: "Colonnes", k: "cols", pas: 1 })}{Num({ t: "Lignes", k: "rows", pas: 1 })}
                                {Num({ t: "Marge du haut", k: "haut" })}{Num({ t: "Marge de gauche", k: "gauche" })}{Num({ t: "Écart horizontal", k: "ecartH" })}{Num({ t: "Écart vertical", k: "ecartV" })}
                                {Num({ t: "Taille du texte (pt)", k: "police" })}{Num({ t: "Commencer à l’étiquette n°", k: "debut", pas: 1 })}
                            </div>
                            <p style={{ ...muted, fontSize: 12 }}>Les dimensions sont écrites au dos de la boîte de planches. « Imprimer une page de test » numérote chaque case : posez la feuille sur une planche à contre-jour pour vérifier le calage. « Commencer à l’étiquette n° » permet de finir une planche entamée.</p>
                        </>}
                        {doc === "bulletin" && <>
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>{Champ({ t: "Année", k: "annee" })}{Champ({ t: "Demi-tarif", k: "demiTarif" })}</div>
                            <p style={{ ...muted, fontSize: 12 }}>Le tarif ({tarif}) et l’e-mail ({mail}) viennent des réglages du site.</p>
                            {Champ({ t: "Renvoyer le bulletin à", k: "retour" })}
                            {Champ({ t: "Téléphones", k: "telephones" })}
                            {Champ({ t: "Présentation (moitié basse, à gauche)", k: "presentation", lignes: 7, aide: "« ## » au début d’une ligne : titre ; ligne vide : nouveau paragraphe." })}
                            {Champ({ t: "Rappel du salon", k: "salon", lignes: 2 })}
                            {Champ({ t: "Déclaration de l’adhérent", k: "declaration", lignes: 4 })}
                        </>}
                        {doc === "lettre" && <>
                            {Champ({ t: "Titre", k: "titre" })}{Champ({ t: "Sous-titre (date…)", k: "sousTitre" })}
                            {Champ({ t: "Texte", k: "corps", lignes: 12, aide: "« ## » : intertitre ; « - » : puce ; ligne vide : paragraphe. Variables : {annee}, {annee_precedente}, {retour}, {telephones}, {email}. « Bonjour Prénom, Prénom » est ajouté seul." })}
                            {Champ({ t: "Signature", k: "signature" })}{Champ({ t: "Téléphones (bas de lettre)", k: "telephones" })}
                        </>}
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                            <button style={{ ...small(), opacity: modif ? 1 : 0.6 }} onClick={enregistrer} disabled={!modif}>Enregistrer les modèles</button>
                            <button style={small()} onClick={() => { if (window.confirm("Revenir aux textes et réglages par défaut ?")) { setM({ ...DEFAUT, retour: m.retour, telephones: m.telephones }); setModif(true) } }}>Textes par défaut</button>
                        </div>
                    </div>
                </div>

                {/* aperçu */}
                <div style={{ flex: "1 1 420px", display: "flex", flexDirection: "column", gap: 10, minWidth: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                        <span style={label}>Aperçu {doc !== "etiquettes" && choisis[0] ? `· ${nomComplet(choisis[0])}` : ""}</span>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                            {doc === "etiquettes" && <button style={small()} onClick={() => imprimer(true)}>Imprimer une page de test</button>}
                            <button style={{ ...btn(), padding: "10px 16px", opacity: choisis.length ? 1 : 0.5 }} disabled={!choisis.length} onClick={() => imprimer()}>Imprimer ({doc === "etiquettes" ? `${choisis.length} étiquettes` : `${choisis.length} pages`})</button>
                        </div>
                    </div>
                    <Apercu html={apercu} />
                    <p style={{ ...muted, fontSize: 12 }}>À l’impression, choisissez le format A4, l’échelle « 100 % » (ou « taille réelle ») et désactivez les en-têtes et pieds de page du navigateur.</p>
                </div>
            </div>
        </div>
    )
}

// aperçu à l'échelle d'une page A4 (794 px de large à l'écran)
function Apercu({ html }: { html: string }) {
    const ref = React.useRef<HTMLDivElement>(null)
    const [l, setL] = React.useState(420)
    React.useEffect(() => { const el = ref.current; if (!el || typeof ResizeObserver === "undefined") return; const ro = new ResizeObserver(() => setL(el.clientWidth)); ro.observe(el); return () => ro.disconnect() }, [])
    const k = l / 820
    return (
        <div ref={ref} style={{ width: "100%", height: 1140 * k, overflow: "hidden", background: "#d9d3c8", border: `1px solid var(--cl-C-line, ${C.line})` }}>
            <iframe title="Aperçu du document" srcDoc={html} style={{ width: 820, height: 1140, border: "none", transform: `scale(${k})`, transformOrigin: "0 0", background: "#d9d3c8" }} />
        </div>
    )
}
