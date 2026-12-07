// AcsBase.ts — configuration partagée de l'espace membre ACS
// Renseigner les deux valeurs ci-dessous (Supabase > Project Settings > API).
// La clé « anon » est publique par conception : la sécurité repose sur les
// règles d'accès (RLS) définies dans la base.
// @ts-ignore — import par URL, résolu par Framer à l’exécution
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4"
type SupabaseClient = any

// rubriques de l’espace adhérent, dans l’ordre de la page (menu « Membres » et menu mobile)
export const LIENS_MEMBRE: [string, string][] = [["Vue d’ensemble", ""], ["Mon profil", "#profil"], ["Ma collection", "#collection"], ["Contribuer", "#sondages"], ["Discussion", "#discussion"], ["Annuaire", "#annuaire"]]
export const SUPABASE_URL = "https://ofpouorpbhnnxwuihyyu.supabase.co"
export const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9mcG91b3JwYmhubnh3dWloeXl1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTUxOTIzMzYsImV4cCI6MjExMDc2ODMzNn0.Mo5s56R7lIQZT-kPa6I6hAYey87GlGmw_6t2EXPFevc"

// Un seul client pour toute la page (menu, bouton Membres, espace membre), partagé via window
export function sb(): SupabaseClient | null {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null
    if (typeof window === "undefined") return null
    const w = window as any
    if (!w.__acsSupabase) w.__acsSupabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: "acs-auth", lock: async (_n: string, _t: number, fn: () => Promise<any>) => await fn() } })
    return w.__acsSupabase
}

// ---- lectures partagées : une seule demande à la base par information et par page ----
// (le bouton Membres, le menu mobile, les portes d’accès… demandent la même chose : la première demande sert à tous)
// Attention : une requête Supabase se relance à chaque .then() ; on garde donc une vraie promesse.
export function partage<T = any>(cle: string, lire: () => PromiseLike<T>, dureeMs = 30000): Promise<T> {
    if (typeof window === "undefined") return Promise.resolve(lire())
    const w = window as any, m: Map<string, { t: number; p: Promise<T> }> = (w.__acsPartage ||= new Map())
    const e = m.get(cle)
    if (e && Date.now() - e.t < dureeMs) return e.p
    const p = Promise.resolve().then(lire).then((v) => v)
    m.set(cle, { t: Date.now(), p })
    p.catch(() => m.delete(cle))
    return p
}
export function oublierPartage(prefixe = "") { const m = (typeof window !== "undefined" && (window as any).__acsPartage) as Map<string, any> | undefined; if (m) for (const k of [...m.keys()]) if (k.startsWith(prefixe)) m.delete(k) }
// mémoire de la dernière visite (dans ce navigateur) : on affiche tout de suite, puis on met à jour en silence
export function memoLire<T = any>(cle: string): T | null { try { const v = localStorage.getItem("acs-m-" + cle); return v == null ? null : (JSON.parse(v) as T) } catch (e) { return null } }
export function memoEcrire(cle: string, v: any) { try { localStorage.setItem("acs-m-" + cle, JSON.stringify(v)) } catch (e) {} }
// pages réservées aux adhérents ou ouvertes à tous (réglage de l’administration)
export function pagesAcces(): Promise<{ page: string; reserve: boolean }[]> {
    const c = sb(); if (!c) return Promise.resolve([])
    return partage("pages_acces", () => c.from("pages_acces").select("page,reserve").then(({ data }: any) => { if (data) memoEcrire("pages_acces", data); return data ?? memoLire("pages_acces") ?? [] }))
}
export function estMembre(email: string): Promise<boolean> {
    const c = sb(); if (!c || !email) return Promise.resolve(false)
    return partage("est_membre:" + email.toLowerCase(), () => c.rpc("est_membre").then(({ data }: any) => data === true))
}
export function estAdmin(email: string): Promise<boolean> {
    const c = sb(); if (!c || !email) return Promise.resolve(false)
    return partage("est_admin:" + email.toLowerCase(), () => c.rpc("est_admin").then(({ data }: any) => data === true))
}
// prénom, nom, cotisation et rôle de la personne connectée (bouton Membres, menu mobile)
export function adherentLeger(email: string): Promise<{ prenom?: string; nom?: string; cotisation_annee?: number; role?: string } | null> {
    const c = sb(); if (!c || !email) return Promise.resolve(null)
    return partage("adh:" + email.toLowerCase(), () => c.from("adherents").select("prenom,nom,cotisation_annee,role").eq("email", email.toLowerCase()).maybeSingle().then(({ data }: any) => data ?? null))
}
// à la déconnexion : rien de la personne ne reste dans ce navigateur
export function oublierMemoires() {
    oublierPartage()
    try { Object.keys(localStorage).filter((x) => x.startsWith("acs-m-") && x !== "acs-m-pages_acces").forEach((x) => localStorage.removeItem(x)) } catch (e) {}
}

// bloc gris pulsé à la place de « Chargement… » : la page garde sa forme pendant le chargement, sans saut à l’arrivée
export function Squelette({ lignes = 3, titre = true, hauteur, clair }: { lignes?: number; titre?: boolean; hauteur?: number | string; clair?: boolean }) {
    const fond = clair ? "rgba(29,22,18,0.08)" : "rgba(246,240,230,0.08)"
    const barre = (h: number, w: string, k: number): any => <div key={k} style={{ height: h, width: w, background: fond, animation: "acsPouls 1.4s ease-in-out infinite", animationDelay: `${k * 0.08}s` }} />
    return (
        <div role="status" aria-label="Chargement" style={{ display: "grid", gap: 12, minHeight: hauteur }}>
            <style>{"@keyframes acsPouls{0%,100%{opacity:.5}50%{opacity:1}}@media (prefers-reduced-motion: reduce){[role=status] div{animation:none!important}}"}</style>
            {titre && barre(24, "38%", 0)}
            {Array.from({ length: lignes }, (_, i) => barre(14, `${92 - (i % 3) * 14}%`, i + 1))}
        </div>
    )
}

// Couleurs de l’espace membre et de l’administration.
// CH : valeurs brutes, pour les endroits qui exigent une vraie couleur (dessins SVG, impressions, calculs).
// C : les mêmes couleurs, reliées aux styles de couleur du site dans Framer (--token-…) ; la valeur
// entre parenthèses est utilisée telle quelle si le style n’existe pas. Rendu identique aujourd’hui ;
// c’est ce qui permettra plus tard un thème clair automatique.
export const CH = {
    bg: "#15100d",
    panel: "#241c17",
    panel2: "#2e241e",
    line: "rgba(246,240,230,0.16)",
    txt: "#f6f0e6",
    mute: "rgba(246,240,230,0.66)",
    accent: "#9bbd8a",
    accentDark: "#1d1612",
    danger: "#e08a73",
}
const TOKENS: Record<keyof typeof CH, string> = { bg: "DhFyvqA2j", panel: "JbaoOeCjO", panel2: "vu8GhVPKL", line: "sFXcVgPbv", txt: "E8mvkF4lo", mute: "uURXXwZn3", accent: "MiHhg4nfF", accentDark: "SyM5YMWPl", danger: "prYr71iZc" }
export const C = Object.fromEntries(Object.entries(CH).map(([k, v]) => [k, `var(--token-${TOKENS[k as keyof typeof CH]}, ${v})`])) as typeof CH

export const font = { fontFamily: "Poppins, sans-serif", fontSize: 15, lineHeight: 1.5 }
export const serif = "Fraunces, Georgia, serif"

// Images hébergées par Framer : on demande au CDN une version réduite (1024 px sur le plus grand côté)
// au lieu de l'original. C'est largement assez pour les vignettes, nettes même sur écran haute définition ;
// la photo agrandie garde l'original.
export function imgLeger(u?: string | null, _tailles?: string): { src?: string } {
    if (!u || !/framerusercontent\.com\/images\//.test(u) || /scale-down-to/.test(u)) return { src: u || undefined }
    return { src: u.split("?")[0] + "?scale-down-to=1024" }
}
