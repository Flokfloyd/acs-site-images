// Ancienne page des guides (CMS) : renvoie vers la page article correspondante, désormais modifiable dans l'administration.
// Framer intercepte les changements d'adresse (location.replace, reload…) : on passe donc par son propre routeur
// pour qu'il affiche réellement la page /article ; à défaut, rechargement complet.
import * as React from "react"
import { useRouter } from "framer"

/**
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight any
 */
export default function RedirectionGuide(props: any) {
    const router: any = useRouter()
    React.useEffect(() => {
        let s = ""
        try { s = location.pathname.split("/").filter(Boolean).pop() || "" } catch (e) {}
        if (!s || !location.pathname.startsWith("/guides/")) return
        // retour arrière depuis l'article : on saute cette page intermédiaire au lieu de renvoyer vers l'article
        // (repéré par l'identifiant de l'entrée d'historique : un nouveau clic crée une nouvelle entrée)
        try {
            const cle = (window as any).navigation?.currentEntry?.key
            if (cle) { if (sessionStorage.getItem("acs-guide-redir") === cle) { history.back(); return } sessionStorage.setItem("acs-guide-redir", cle) }
        } catch (e) {}
        const t = setTimeout(() => {
            try {
                const routes = router?.routes || {}
                const id = Object.keys(routes).find((k) => routes[k]?.path === "/article")
                if (id && router?.navigate) { router.navigate(id, s); return }
            } catch (e) {}
            location.href = "/article#" + s
        }, 0)
        return () => clearTimeout(t)
    }, [])
    return <div style={{ width: 1, height: 1, overflow: "hidden" }} aria-hidden />
}
