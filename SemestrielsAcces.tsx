// SemestrielsAcces.tsx — accès aux pages des semestriels (partagé par la liseuse de l'accueil et la page Semestriels)
// · pages 1 à 5 (aperçu) : publiques ;
// · pages suivantes : dans l'espace de stockage privé « semestriels-complets », lisibles seulement par les adhérents
//   (ou par tous si la page Semestriels est ouverte à tous dans l'administration), par liens temporaires d'une heure.
//   Les règles sont dans la base : une adresse devinée ne donne rien.
// · numéros ajoutés en PDF : le PDF est privé ; un aperçu public (pages 1 à 5 en images) est généré par l'administration.
import * as React from "react"
import { sb } from "./AcsBase.tsx"

export const APERCU = 5
export const ESPACE_PRIVE = "semestriels-complets"
const GH = "https://cdn.jsdelivr.net/gh/Flokfloyd/acs-site-images@main/4-pages/"
export const nomPage = (n: number, p: number) => `n${n}/p-${String(p).padStart(2, "0")}.jpg`
// pages 1 à 5 des anciens numéros, restées publiques
export const pagePublique = (n: number, p: number) => GH + nomPage(n, p)

const cache = new Map<string, Promise<Record<number, string>>>()
// liens temporaires des pages 6 et suivantes d'un numéro en images
export function liensPrives(n: number, total: number): Promise<Record<number, string>> {
    const k = n + ":" + total
    if (!cache.has(k)) cache.set(k, (async () => {
        const c = sb(); if (!c) return {}
        const pages = Array.from({ length: Math.max(0, total - APERCU) }, (_, i) => APERCU + 1 + i)
        // liens gardés 20 h dans le navigateur (valables 24 h) : même adresse d'une visite à l'autre,
        // donc les pages déjà vues sont reprises du cache du navigateur au lieu d'être retéléchargées
        const cleLs = "acs-liens-sem-" + k
        try {
            const m = JSON.parse(localStorage.getItem(cleLs) || "null")
            if (m && m.fin > Date.now() && m.r && Object.keys(m.r).length === pages.length) return m.r as Record<number, string>
        } catch (e) {}
        const { data, error } = await c.storage.from(ESPACE_PRIVE).createSignedUrls(pages.map((p) => nomPage(n, p)), 86400)
        const r: Record<number, string> = {}
        // transition : une page pas encore copiée dans l'espace privé se lit encore à son ancienne adresse
        pages.forEach((p, i) => { const d: any = data?.[i]; r[p] = d?.signedUrl || pagePublique(n, p) })
        if (error || !data) cache.delete(k)
        else { try { localStorage.setItem(cleLs, JSON.stringify({ fin: Date.now() + 20 * 3600 * 1000, r })) } catch (e) {} }
        setTimeout(() => cache.delete(k), 20 * 3600 * 1000)
        return r
    })())
    return cache.get(k)!
}
export function useLiensPrives(n: number, total: number, actif: boolean) {
    const [l, setL] = React.useState<Record<number, string>>({})
    React.useEffect(() => { if (!actif) { setL({}); return } let vivant = true; liensPrives(n, total).then((r) => vivant && setL(r)); return () => { vivant = false } }, [n, total, actif])
    return l
}
// adresse d'une page d'un numéro en images : aperçu public, sinon lien temporaire (null tant qu'il n'est pas arrivé)
export const urlPage = (n: number, p: number, liens: Record<number, string>) => (p <= APERCU ? pagePublique(n, p) : liens[p] ?? null)

// ——— numéros en PDF ———
export const estPrive = (v?: string | null) => String(v || "").startsWith("prive:")
const cachePdf = new Map<string, Promise<string | null>>()
export function lienPdf(v: string): Promise<string | null> {
    if (!estPrive(v)) return Promise.resolve(v)
    if (!cachePdf.has(v)) cachePdf.set(v, (async () => {
        const c = sb(); if (!c) return null
        const [espace, ...ch] = v.replace(/^prive:/, "").split("/")
        const { data, error } = await c.storage.from(espace).createSignedUrl(ch.join("/"), 3600)
        if (error) { cachePdf.delete(v); return null }
        setTimeout(() => cachePdf.delete(v), 50 * 60 * 1000)
        return data.signedUrl
    })())
    return cachePdf.get(v)!
}
export function useLienPdf(v: string | null | undefined, actif: boolean) {
    const [u, setU] = React.useState<string | null>(null)
    React.useEffect(() => { setU(null); if (!v || !actif) return; let vivant = true; lienPdf(v).then((r) => vivant && setU(r)); return () => { vivant = false } }, [v, actif])
    return u
}
// aperçu public (pages 1 à 5) d'un numéro en PDF privé
export function apercuPdf(n: number, p: number) {
    const c = sb(); if (!c) return ""
    return c.storage.from("semestriels").getPublicUrl("apercu/" + nomPage(n, p)).data.publicUrl
}

// ——— administration : mise à l'abri des pages et aperçus des PDF ———
const PDFJS = "https://esm.sh/pdfjs-dist@4.4.168/build/pdf.min.mjs"
const PDFJS_WORKER = "https://esm.sh/pdfjs-dist@4.4.168/build/pdf.worker.min.mjs"
async function rendrePage(url: string, p: number): Promise<Blob> {
    const lib: any = await import(/* @vite-ignore */ PDFJS)
    lib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER
    const doc = await lib.getDocument({ url }).promise
    const page = await doc.getPage(p)
    const v1 = page.getViewport({ scale: 1 }), vp = page.getViewport({ scale: 1400 / v1.height })
    const cv = document.createElement("canvas"); cv.width = Math.round(vp.width); cv.height = Math.round(vp.height)
    await page.render({ canvasContext: cv.getContext("2d"), viewport: vp }).promise
    return await new Promise<Blob>((ok) => cv.toBlob((b) => ok(b!), "image/jpeg", 0.86))
}
export type EtatSemestriel = { n: number; total: number; pdf: string | null; prives: number; apercus: number; aFaire: boolean }
// état de chaque numéro publié : pages 6+ copiées dans l'espace privé (numéros en images), aperçu public (numéros en PDF privé)
export async function etatSemestriels(client: any): Promise<{ ok: boolean; t?: string; l: EtatSemestriel[] }> {
    const { data, error } = await client.from("semestriels").select("numero,nb_pages,pdf_url").order("numero")
    if (error) return { ok: false, t: error.message, l: [] }
    const test = await client.storage.from(ESPACE_PRIVE).list("", { limit: 1 })
    if (test.error) return { ok: false, t: "L’espace privé des semestriels n’existe pas encore dans la base (script « 42. Semestriels privés » à passer).", l: [] }
    const l: EtatSemestriel[] = []
    for (const r of data ?? []) {
        const total = r.nb_pages || 16
        if (r.pdf_url) {
            const a = await client.storage.from("semestriels").list(`apercu/n${r.numero}`, { limit: 50 })
            const apercus = (a.data ?? []).length
            l.push({ n: r.numero, total, pdf: r.pdf_url, prives: estPrive(r.pdf_url) ? total : 0, apercus, aFaire: !estPrive(r.pdf_url) || apercus < Math.min(APERCU, total) })
        } else {
            const pr = await client.storage.from(ESPACE_PRIVE).list(`n${r.numero}`, { limit: 100 })
            const prives = (pr.data ?? []).length
            l.push({ n: r.numero, total, pdf: null, prives, apercus: APERCU, aFaire: prives < total - APERCU })
        }
    }
    return { ok: true, l }
}
// fait ce qui manque ; retourne un compte rendu
export async function protegerSemestriels(client: any, suivi: (t: string) => void): Promise<string> {
    const e = await etatSemestriels(client)
    if (!e.ok) return e.t || "Impossible."
    let copies = 0, apercus = 0
    // couverture laissée vide : la page 1 de l'aperçu en tient lieu
    const couvrir = (n: number) => client.from("semestriels").update({ couverture_url: client.storage.from("semestriels").getPublicUrl("apercu/" + nomPage(n, 1)).data.publicUrl }).eq("numero", n).is("couverture_url", null)
    for (const s of e.l.filter((x) => x.pdf && !x.aFaire && x.apercus > 0)) await couvrir(s.n)
    for (const s of e.l.filter((x) => x.aFaire)) {
        if (!s.pdf) {
            // numéro en images : pages 6+ copiées dans l'espace privé
            for (let p = APERCU + 1; p <= s.total; p++) {
                suivi(`N°${s.n} : page ${p}/${s.total}`)
                const r = await fetch(pagePublique(s.n, p)); if (!r.ok) continue
                const up = await client.storage.from(ESPACE_PRIVE).upload(nomPage(s.n, p), await r.blob(), { cacheControl: "86400", contentType: "image/jpeg", upsert: true })
                if (up.error) return "Copie interrompue : " + up.error.message
                copies++
            }
            continue
        }
        let v = s.pdf
        // PDF encore public : déplacé dans l'espace privé
        if (!estPrive(v)) {
            suivi(`N°${s.n} : mise à l’abri du PDF`)
            const r = await fetch(v); if (!r.ok) return `PDF du N°${s.n} introuvable.`
            const chemin = `pdf/n${s.n}-${Date.now()}.pdf`
            const up = await client.storage.from(ESPACE_PRIVE).upload(chemin, await r.blob(), { cacheControl: "86400", contentType: "application/pdf", upsert: true })
            if (up.error) return "Copie interrompue : " + up.error.message
            const nv = `prive:${ESPACE_PRIVE}/${chemin}`
            const m = await client.from("semestriels").update({ pdf_url: nv }).eq("numero", s.n)
            if (m.error) return m.error.message
            const ancien = v.split("/object/public/semestriels/")[1]
            if (ancien) await client.storage.from("semestriels").remove([decodeURIComponent(ancien)])
            v = nv
        }
        // aperçu public : pages 1 à 5 en images
        const url = await lienPdf(v); if (!url) return `Lecture du PDF du N°${s.n} impossible.`
        for (let p = 1; p <= Math.min(APERCU, s.total); p++) {
            suivi(`N°${s.n} : aperçu, page ${p}/${APERCU}`)
            const up = await client.storage.from("semestriels").upload("apercu/" + nomPage(s.n, p), await rendrePage(url, p), { cacheControl: "86400", contentType: "image/jpeg", upsert: true })
            if (up.error) return "Aperçu interrompu : " + up.error.message
            apercus++
        }
        await couvrir(s.n)
    }
    return copies || apercus ? `Fait : ${copies} page${copies > 1 ? "s" : ""} mise${copies > 1 ? "s" : ""} à l’abri, ${apercus} page${apercus > 1 ? "s" : ""} d’aperçu créée${apercus > 1 ? "s" : ""}.` : "Tout est déjà à l’abri."
}
