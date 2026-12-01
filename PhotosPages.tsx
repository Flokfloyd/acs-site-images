// Photos des pages : remplace l'image d'origine d'un cadre par celle choisie dans l'administration (table images_site).
// Sans photo choisie, l'image posée dans Framer reste affichée.
import * as React from "react"
import type { ComponentType } from "react"
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./AcsBase.tsx"

export const EMPLACEMENTS: { cle: string; nom: string; ou: string; defaut: string }[] = [
    { cle: "accueil-hero", nom: "Grand visuel d’accueil", ou: "Accueil, en haut de page (format portrait)", defaut: "https://framerusercontent.com/images/CTYtkJRIUC4IhBjE3svg2JvSAw.jpg?scale-down-to=512" },
    { cle: "accueil-salon", nom: "Affiche du salon", ou: "Accueil, section Salon", defaut: "https://framerusercontent.com/images/QPHsCP02Ppu64H5qk4ErSEM0PI.jpg?scale-down-to=512" },
    { cle: "accueil-association", nom: "Photo de l’association", ou: "Accueil, section L’association", defaut: "https://framerusercontent.com/images/ylXj9lGxg4xhquDzQPO84zEZpI.jpg?scale-down-to=512" },
    { cle: "page-salon", nom: "En-tête Salon", ou: "Page Salon", defaut: "https://framerusercontent.com/images/V9vNJQuqHXYndfVCEN1zTtHeg.jpg?scale-down-to=512" },
    { cle: "page-association", nom: "En-tête L’association", ou: "Page L’association", defaut: "https://framerusercontent.com/images/iIVUFH0jRRuu4b6rtMNVIpdowu8.jpg?scale-down-to=512" },
    { cle: "page-boutique", nom: "En-tête Boutique", ou: "Page Boutique", defaut: "https://framerusercontent.com/images/KmFcDxc11rk1WE1FhaJdflWYfs.jpg?scale-down-to=512" },
]

const CACHE = "acs-images-site"
let memoire: Record<string, { url: string; alt?: string }> | null = null
try { memoire = JSON.parse(localStorage.getItem(CACHE) || "null") } catch (e) {}
let enCours: Promise<Record<string, { url: string; alt?: string }>> | null = null
function charger() {
    if (!enCours) enCours = fetch(`${SUPABASE_URL}/rest/v1/images_site?select=cle,url,alt`, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } })
        .then((r) => (r.ok ? r.json() : []))
        .then((rows: any[]) => {
            const m: Record<string, { url: string; alt?: string }> = {}
            for (const r of rows || []) if (r.url) m[r.cle] = { url: r.url, alt: r.alt || undefined }
            memoire = m; try { localStorage.setItem(CACHE, JSON.stringify(m)) } catch (e) {}
            return m
        })
        .catch(() => memoire || {})
    return enCours
}

function usePhoto(cle: string) {
    const [p, setP] = React.useState(memoire?.[cle] ?? null)
    React.useEffect(() => { let vivant = true; charger().then((m) => vivant && setP(m[cle] ?? null)); return () => { vivant = false } }, [cle])
    return p
}

function remplacer(cle: string) {
    return (Component: ComponentType<any>): ComponentType<any> => (props: any) => {
        const p = usePhoto(cle)
        if (!p) return <Component {...props} />
        const bg = props.background && typeof props.background === "object" ? props.background : { fit: "fill" }
        return <Component {...props} background={{ ...bg, src: p.url, srcSet: undefined, alt: p.alt ?? bg.alt ?? "" }} />
    }
}

export function withPhotoAccueilHero(Component): ComponentType {
    return remplacer("accueil-hero")(Component)
}
export function withPhotoAccueilSalon(Component): ComponentType {
    return remplacer("accueil-salon")(Component)
}
export function withPhotoAccueilAssociation(Component): ComponentType {
    return remplacer("accueil-association")(Component)
}
export function withPhotoPageSalon(Component): ComponentType {
    return remplacer("page-salon")(Component)
}
export function withPhotoPageAssociation(Component): ComponentType {
    return remplacer("page-association")(Component)
}
export function withPhotoPageBoutique(Component): ComponentType {
    return remplacer("page-boutique")(Component)
}
