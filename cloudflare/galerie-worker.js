// Worker « acs-galerie » : sert et range les photos de la galerie A.C.S. dans le compartiment R2 « acs-galerie » (UE).
// Liaison R2 attendue : GALERIE -> acs-galerie. Aucune clé secrète ici.
//  GET    /p/g/<id>/d.jpg | v.jpg  -> photo (d = affichage, v = vignette), mise en cache 1 an
//  PUT    /p/g/<id>/d.jpg | v.jpg  -> envoi (administrateurs seulement)
//  DELETE /p/g/<id>/d.jpg | v.jpg  -> suppression (administrateurs seulement)
//  GET    /usage                   -> place occupée (administrateurs seulement)
// Les droits sont vérifiés auprès de Supabase avec la session de la personne (fonction est_admin()).
const SUPABASE = "https://ofpouorpbhnnxwuihyyu.supabase.co"
const CLE = /^g\/[0-9a-f-]{36}\/(d|v)\.jpg$/
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Max-Age": "86400",
}
const rep = (corps, statut = 200, entetes = {}) => new Response(corps, { status: statut, headers: { ...CORS, ...entetes } })
const json = (o, statut = 200) => rep(JSON.stringify(o), statut, { "Content-Type": "application/json" })

async function estAdmin(req) {
  const auth = req.headers.get("authorization") || ""
  const apikey = req.headers.get("apikey") || ""
  if (!auth.startsWith("Bearer ") || !apikey) return false
  const r = await fetch(SUPABASE + "/rest/v1/rpc/est_admin", { method: "POST", headers: { apikey, authorization: auth, "content-type": "application/json" }, body: "{}" })
  return r.ok && (await r.json()) === true
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url)
    if (req.method === "OPTIONS") return rep(null, 204)
    if (url.pathname === "/usage" && req.method === "GET") {
      if (!(await estAdmin(req))) return json({ erreur: "réservé aux administrateurs" }, 403)
      let octets = 0, nb = 0, curseur
      do {
        const l = await env.GALERIE.list({ prefix: "g/", cursor: curseur, limit: 1000 })
        for (const o of l.objects) { octets += o.size; if (o.key.endsWith("/d.jpg")) nb++ }
        curseur = l.truncated ? l.cursor : undefined
      } while (curseur)
      return json({ octets, photos: nb })
    }
    if (!url.pathname.startsWith("/p/")) return rep("A.C.S. galerie", 404)
    const cle = decodeURIComponent(url.pathname.slice(3))
    if (!CLE.test(cle)) return rep("introuvable", 404)

    if (req.method === "GET" || req.method === "HEAD") {
      const o = await env.GALERIE.get(cle)
      if (!o) return rep("introuvable", 404)
      const h = { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable", ETag: o.httpEtag }
      if (req.headers.get("if-none-match") === o.httpEtag) return rep(null, 304, h)
      return rep(req.method === "HEAD" ? null : o.body, 200, h)
    }
    if (req.method === "PUT") {
      if (!(await estAdmin(req))) return json({ erreur: "réservé aux administrateurs" }, 403)
      const corps = await req.arrayBuffer()
      if (corps.byteLength > 15e6) return json({ erreur: "photo trop lourde" }, 413)
      if (corps.byteLength < 100) return json({ erreur: "photo vide" }, 400)
      await env.GALERIE.put(cle, corps, { httpMetadata: { contentType: "image/jpeg" } })
      return json({ ok: true, cle })
    }
    if (req.method === "DELETE") {
      if (!(await estAdmin(req))) return json({ erreur: "réservé aux administrateurs" }, 403)
      await env.GALERIE.delete(cle)
      return json({ ok: true })
    }
    return rep("méthode non permise", 405)
  },
}
