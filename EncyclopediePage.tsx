// EncyclopediePage.tsx — page « Encyclopédie » (/encyclopedie, hors menu) : genres de la carte et fiches des espèces.
// Réservée aux adhérents connectés (même fonctionnement que les pages Galerie et Agenda).
// Lien direct vers une fiche : /encyclopedie#encyclopedie-Genre-espece
import * as React from "react"
import { addPropertyControls, ControlType } from "framer"
import { ReserveAdherents } from "./GaleriePage.tsx"
import Encyclopedie from "./Encyclopedie.tsx"
import { useDonneesCarte, COTE_MONDE, pt, MELANGES_SUBSTRAT } from "./CarteMonde.tsx"

function lireHash(): { g: string | null; e: string | null } {
    const m = (typeof location !== "undefined" ? location.hash : "").match(/^#encyclopedie(?:-([A-Za-z×-]+?))?(?:-([^-][^#]*))?$/)
    return m ? { g: m[1] || null, e: m[2] ? decodeURIComponent(m[2]).replace(/_/g, " ") : null } : { g: null, e: null }
}

function Contenu({ moi, retour }: { moi: any; retour: string }) {
    const donnees = useDonneesCarte()
    const ref = React.useRef<HTMLDivElement>(null)
    const [w, setW] = React.useState(1000)
    React.useEffect(() => {
        const el = ref.current; if (!el) return
        const maj = () => setW(el.clientWidth || window.innerWidth)
        maj()
        if (typeof ResizeObserver === "undefined") { window.addEventListener("resize", maj); return () => window.removeEventListener("resize", maj) }
        const ro = new ResizeObserver(maj); ro.observe(el); return () => ro.disconnect()
    }, [])
    const [h] = React.useState(lireHash)
    const auteur = [moi?.prenom, moi?.nom ? String(moi.nom).charAt(0).toUpperCase() + "." : ""].filter(Boolean).join(" ") || String(moi?.email || "").split("@")[0]
    return (
        <div ref={ref} style={{ width: "100%", minWidth: 0 }}>
            <Encyclopedie donnees={donnees} outils={{ COTE_MONDE, pt, MELANGES: MELANGES_SUBSTRAT }} genreInitial={h.g} especeInitiale={h.e}
                email={String(moi?.email || "")} auteur={auteur} etroit={w < 760} large={w >= 1040} onFermer={() => { window.location.href = retour }} />
        </div>
    )
}

/**
 * @framerSupportedLayoutWidth any-prefer-fixed
 * @framerSupportedLayoutHeight auto
 */
export default function EncyclopediePage(props: { pageConnexion: string; retour: string }) {
    return <ReserveAdherents pageConnexion={props.pageConnexion}
        texte="L’encyclopédie des genres et des espèces est réservée aux adhérents : connectez-vous à l’espace adhérent pour la consulter."
        contenu={(moi) => <Contenu moi={moi} retour={props.retour || "/cultiver#carte"} />} />
}

addPropertyControls(EncyclopediePage, {
    pageConnexion: { type: ControlType.String, title: "Page de connexion", defaultValue: "/espace-membre" },
    retour: { type: ControlType.String, title: "Retour", defaultValue: "/cultiver#carte" },
})
