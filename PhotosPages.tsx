// Photos des pages : remplace l'image d'origine d'un cadre par celle choisie dans l'administration (table images_site).
// Sans photo choisie, l'image posée dans Framer reste affichée. En mode édition (administrateurs), un clic sur la photo permet de la changer.
import type { ComponentType } from "react"
import { remplacerPhoto, enregistrerPhotos } from "./EditionTextes.tsx"

export const EMPLACEMENTS: { cle: string; nom: string; ou: string; defaut: string }[] = [
    { cle: "accueil-hero", nom: "Grand visuel d’accueil", ou: "Accueil, en haut de page (format portrait)", defaut: "https://framerusercontent.com/images/CTYtkJRIUC4IhBjE3svg2JvSAw.jpg?scale-down-to=512" },
    { cle: "accueil-salon", nom: "Affiche du salon", ou: "Accueil, section Salon", defaut: "https://framerusercontent.com/images/QPHsCP02Ppu64H5qk4ErSEM0PI.jpg?scale-down-to=512" },
    { cle: "accueil-association", nom: "Photo de l’association", ou: "Accueil, section L’association", defaut: "https://framerusercontent.com/images/ylXj9lGxg4xhquDzQPO84zEZpI.jpg?scale-down-to=512" },
    { cle: "page-salon", nom: "En-tête Salon", ou: "Page Salon", defaut: "https://framerusercontent.com/images/V9vNJQuqHXYndfVCEN1zTtHeg.jpg?scale-down-to=512" },
    { cle: "page-association", nom: "En-tête L’association", ou: "Page L’association", defaut: "https://framerusercontent.com/images/iIVUFH0jRRuu4b6rtMNVIpdowu8.jpg?scale-down-to=512" },
    { cle: "page-boutique", nom: "En-tête Boutique", ou: "Page Boutique", defaut: "https://framerusercontent.com/images/KmFcDxc11rk1WE1FhaJdflWYfs.jpg?scale-down-to=512" },
]

// le remplacement et l'édition sur la page sont faits par EditionTextes.tsx (même panneau que les textes)
enregistrerPhotos(EMPLACEMENTS)
const remplacer = remplacerPhoto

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
