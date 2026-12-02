// Ancienne page des guides (CMS) : renvoie vers la page article correspondante, désormais modifiable dans l'administration.
// Rechargement complet : Framer intercepte location.replace et garderait l'ancienne page affichée sous la nouvelle adresse.
import * as React from "react"

/**
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight any
 */
export default function RedirectionGuide(props: any) {
    React.useEffect(() => { try { const s = location.pathname.split("/").filter(Boolean).pop(); if (s && location.pathname.startsWith("/guides/")) { history.replaceState(null, "", "/article#" + s); location.reload() } } catch (e) {} }, [])
    return <div style={{ width: 1, height: 1, overflow: "hidden" }} aria-hidden />
}
