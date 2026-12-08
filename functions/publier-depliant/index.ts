// Fonction Supabase « publier-depliant » : range les 6 volets du dépliant du salon dans le dépôt GitHub
// des images du site, servies ensuite gratuitement par jsDelivr (elles ne comptent plus dans le quota Supabase).
// Réservée aux administrateurs (vérifié avec la session de la personne connectée).
// Secret à définir une fois dans Supabase (Edge Functions → Secrets) : GITHUB_TOKEN
// (jeton GitHub à accès limité au seul dépôt Flokfloyd/acs-site-images, droit « Contents : Read and write »).
import { createClient } from "npm:@supabase/supabase-js@2"

const DEPOT = "Flokfloyd/acs-site-images"
const BRANCHE = "main"
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } })

async function gh(jeton: string, chemin: string, init: RequestInit = {}) {
  const r = await fetch(`https://api.github.com/repos/${DEPOT}${chemin}`, {
    ...init,
    headers: { Authorization: `Bearer ${jeton}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "acs-site", ...(init.headers ?? {}) },
  })
  if (!r.ok) throw new Error(`GitHub ${r.status} : ${(await r.text()).slice(0, 300)}`)
  return r.json()
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors })
  try {
    const jeton = Deno.env.get("GITHUB_TOKEN")
    if (!jeton) return json({ erreur: "pas-de-jeton" }, 200)
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    })
    const { data: admin } = await db.rpc("est_admin")
    if (admin !== true) return json({ erreur: "réservé aux administrateurs" }, 403)

    const { edition, volets } = await req.json() as { edition: number; volets: Record<string, string> }
    const cles = [..."ABCDEF"]
    if (!Number.isInteger(edition) || !volets || cles.some((k) => typeof volets[k] !== "string")) return json({ erreur: "demande incomplète" }, 400)
    // images JPEG en base64 uniquement, 3 Mo maximum chacune
    for (const k of cles) if (!/^[A-Za-z0-9+/=]+$/.test(volets[k]) || volets[k].length > 4_000_000) return json({ erreur: `volet ${k} invalide` }, 400)

    const dossier = `5-depliant-${edition}-${Date.now()}`
    // un seul commit pour les 6 images
    const ref = await gh(jeton, `/git/ref/heads/${BRANCHE}`)
    const base = await gh(jeton, `/git/commits/${ref.object.sha}`)
    const arbre = []
    for (const k of cles) {
      const blob = await gh(jeton, "/git/blobs", { method: "POST", body: JSON.stringify({ content: volets[k], encoding: "base64" }) })
      arbre.push({ path: `${dossier}/${k}.jpg`, mode: "100644", type: "blob", sha: blob.sha })
    }
    const tree = await gh(jeton, "/git/trees", { method: "POST", body: JSON.stringify({ base_tree: base.tree.sha, tree: arbre }) })
    const commit = await gh(jeton, "/git/commits", { method: "POST", body: JSON.stringify({ message: `Dépliant du salon ${edition} : volets publiés depuis l’administration du site`, tree: tree.sha, parents: [ref.object.sha] }) })
    await gh(jeton, `/git/refs/heads/${BRANCHE}`, { method: "PATCH", body: JSON.stringify({ sha: commit.sha }) })

    // adresse figée sur le commit : jamais d’ancienne version en cache
    const img = Object.fromEntries(cles.map((k) => [k, `https://cdn.jsdelivr.net/gh/${DEPOT}@${commit.sha}/${dossier}/${k}.jpg`]))
    return json({ img })
  } catch (e) {
    return json({ erreur: String((e as Error).message || e) }, 500)
  }
})
