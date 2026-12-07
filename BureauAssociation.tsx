// BureauAssociation.tsx — le bureau sur la page « L'association »
// Lu dans la base (fonction public.bureau_public) : prénom, nom et fonction des adhérents
// qui ont une « Fonction au bureau » dans leur fiche, dans l'ordre d'affichage choisi.
// Se met donc à jour tout seul quand on modifie une fiche dans l'administration.
import * as React from "react"
import { sb, serif } from "./AcsBase.tsx"

type Membre = { prenom?: string | null; nom?: string | null; fonction: string }

// affiché le temps du chargement, ou si la base ne répond pas
const SECOURS: Membre[] = [
    { prenom: "Georges", nom: "Meunier", fonction: "Président" },
    { prenom: "Aline", nom: "Quélin Lechevranton", fonction: "Vice-trésorière" },
    { prenom: "Pascal", nom: "Teillet", fonction: "Secrétaire" },
    { prenom: "Brigitte", nom: "Bossard", fonction: "Secrétaire à la communication" },
]

/**
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight auto
 */
export default function BureauAssociation() {
    const [liste, setListe] = React.useState<Membre[]>(SECOURS)
    React.useEffect(() => {
        const client = sb(); if (!client) return
        client.rpc("bureau_public").then(({ data, error }: any) => { if (!error && Array.isArray(data) && data.length) setListe(data) })
    }, [])
    return (
        <div style={{ width: "100%", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: 16 }}>
            {liste.map((m, i) => (
                <div key={i} style={{ background: "var(--cb-tok-eCQx0pVz6, var(--token-eCQx0pVz6, #1f1915))", border: "1px solid var(--cl-rgba-246-240-230-0p14, rgba(246,240,230,0.14))", padding: 24, display: "flex", flexDirection: "column", gap: 10 }}>
                    <h3 style={{ margin: 0, fontFamily: serif, fontWeight: 600, fontSize: 24, lineHeight: 1.2, letterSpacing: "-0.02em", color: "var(--ct-tok-m5lT7anRs, var(--token-m5lT7anRs, rgb(255, 253, 249)))" }}>{[m.prenom, m.nom].filter(Boolean).join(" ")}</h3>
                    <p style={{ margin: 0, fontFamily: "Poppins, sans-serif", fontSize: 16, lineHeight: 1.6, letterSpacing: "-0.02em", color: "var(--ct-tok-Go0XBLfCt, var(--token-Go0XBLfCt, rgb(185, 212, 168)))" }}>{m.fonction}</p>
                </div>
            ))}
        </div>
    )
}
