// Ancienne page des guides (CMS) : renvoie vers la page article correspondante, désormais modifiable dans l'administration.
import * as React from "react"

/**
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight any
 */
export default function RedirectionGuide(props: any) {
    React.useEffect(() => { try { const s = location.pathname.split("/").filter(Boolean).pop(); if (s && location.pathname.startsWith("/guides/")) location.replace("/article#" + s) } catch (e) {} }, [])
    return <div style={{ width: 1, height: 1, overflow: "hidden" }} aria-hidden />
}
