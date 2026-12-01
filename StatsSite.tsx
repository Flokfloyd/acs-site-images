// StatsSite.tsx — mesure d'audience du site, sans cookie ni identifiant :
// chaque page vue ajoute 1 au compteur du jour pour cette adresse, avec le poids téléchargé
// (mesuré par le navigateur, réparti entre le site Framer, la base Supabase et le reste).
// Les adhérents connectés sont comptés une fois par jour.
import { sb, SUPABASE_URL, SUPABASE_ANON_KEY } from "./AcsBase.tsx"

const SITES = ["acs-armorique-cactus-succulentes.framer.website", "armorique-cactus-succulentes.com", "www.armorique-cactus-succulentes.com"]
let lance = false

function classer(u: string): "site" | "base" | "autres" {
    try {
        const h = new URL(u, location.href).hostname
        if (h.endsWith("supabase.co")) return "base"
        if (h === location.hostname || h.endsWith("framerusercontent.com") || h.endsWith("framer.com") || h.endsWith("framer.website")) return "site"
    } catch (e) {}
    return "autres"
}

export function lancerStatistiques() {
    if (lance || typeof window === "undefined") return
    lance = true
    if (!SITES.includes(location.hostname) || (navigator as any).webdriver) return
    try { performance.setResourceTimingBufferSize(2000) } catch (e) {}
    let courant: { chemin: string; t0: number; entree: boolean } | null = null
    const envoyer = () => {
        if (!courant) return
        const v = courant; courant = null
        const o = { site: 0, base: 0, autres: 0 }
        try {
            if (v.entree) { const n: any = performance.getEntriesByType("navigation")[0]; if (n) o.site += n.transferSize || 0 }
            for (const e of performance.getEntriesByType("resource") as any[]) if (e.startTime >= v.t0) o[classer(e.name)] += e.transferSize || 0
        } catch (e) {}
        fetch(`${SUPABASE_URL}/rest/v1/rpc/noter_visite`, {
            method: "POST", keepalive: true,
            headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, "Content-Type": "application/json" },
            body: JSON.stringify({ p_chemin: v.chemin, p_entree: v.entree, p_site: Math.round(o.site), p_base: Math.round(o.base), p_autres: Math.round(o.autres) }),
        }).catch(() => {})
    }
    const vue = (entree: boolean) => {
        const chemin = (location.pathname.replace(/\/+$/, "") || "/").toLowerCase()
        if (courant && courant.chemin === chemin) return
        envoyer()
        courant = { chemin, t0: entree ? 0 : performance.now(), entree }
    }
    vue(true)
    // navigation interne du site (sans rechargement)
    for (const m of ["pushState", "replaceState"] as const) {
        const orig = history[m].bind(history)
        ;(history as any)[m] = (...a: any[]) => { const r = orig(...a); setTimeout(() => vue(false), 0); return r }
    }
    window.addEventListener("popstate", () => vue(false))
    // fin de visite : on envoie la dernière page avec ce qu'elle a chargé
    window.addEventListener("pagehide", envoyer)
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") envoyer() })
    // adhérent connecté : une fois par jour suffit (la base ignore les doublons)
    const c = sb()
    if (c) {
        const noter = () => c.rpc("noter_connexion").then(() => {}, () => {})
        c.auth.getSession().then(({ data }: any) => { if (data?.session) noter() })
        c.auth.onAuthStateChange((e: string) => { if (e === "SIGNED_IN") noter() })
    }
}
