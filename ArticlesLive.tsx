// ArticlesLive.tsx — articles « Cultiver » rédigés dans l'administration (onglet Cultiver › Articles),
// présentés comme les guides : cartes sur la page Cultiver (mode « liste ») et page complète /article#<slug> (mode « article »).
// Mise en forme du texte : une ligne vide sépare les paragraphes ; « ## » en début de ligne = intertitre ;
// « - » = liste à puces ; **gras** ; _italique_ ; [photo 2] et [photo 3] placent les photos supplémentaires.
import * as React from "react"
import { addPropertyControls, ControlType } from "framer"
import { sb, memoLire, memoEcrire, imgLeger } from "./AcsBase.tsx"

const serif = "'Fraunces', Georgia, serif"
const sans = "'Poppins', system-ui, sans-serif"
type Article = { id: string; slug: string; titre: string; source?: string; chapo?: string; photo_url?: string; corps: string; photo2_url?: string; legende2?: string; photo3_url?: string; legende3?: string; auteur_nom?: string }

function enLigne(t: string, k: string) {
    // **gras**, _italique_ et liens
    return t.split(/(\*\*[^*]+\*\*|https?:\/\/[^\s)]+|(?<![\w])_[^_\n]+_(?![\w]))/g).map((x, i) =>
        !x ? null : /^\*\*.+\*\*$/.test(x) ? <strong key={k + i} style={{ color: "var(--ct-tok-SyM5YMWPl, var(--token-SyM5YMWPl, #1d1612))", fontWeight: 600 }}>{x.slice(2, -2)}</strong>
            : /^_.+_$/.test(x) ? <em key={k + i}>{x.slice(1, -1)}</em>
            : /^https?:\/\//.test(x) ? <a key={k + i} href={x} target="_blank" rel="noopener" style={{ color: "var(--ct-tok-pNfoNdE3R, var(--token-pNfoNdE3R, #3f6b2c))" }}>{x.replace(/^https?:\/\//, "")}</a>
                : x)
}

function Photo({ url, legende }: { url?: string; legende?: string }) {
    if (!url) return null
    return <figure style={{ margin: "28px 0" }}><img src={url} alt={legende || ""} loading="lazy" style={{ display: "block", width: "100%", height: "auto" }} />{legende && <figcaption style={{ fontSize: 14, color: "var(--ct-tok-UvgZ28Xx9, var(--token-UvgZ28Xx9, #6b5d50))", marginTop: 8 }}>{legende}</figcaption>}</figure>
}

export function Corps({ a }: { a: Article }) {
    const blocs = (a.corps || "").replace(/\r/g, "").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean)
    return <div style={{ fontFamily: sans, color: "var(--ct-tok-jU_1uxxJ6, var(--token-jU_1uxxJ6, #3a3027))", fontSize: 17, lineHeight: 1.75 }}>
        {blocs.map((b, i) => {
            if (/^\[photo ?2\]$/i.test(b)) return <Photo key={i} url={a.photo2_url} legende={a.legende2} />
            if (/^\[photo ?3\]$/i.test(b)) return <Photo key={i} url={a.photo3_url} legende={a.legende3} />
            // image placée dans le texte : ![légende](adresse)
            const im = b.match(/^!\[([^\]]*)\]\((https?:[^)\s]+)\)$/)
            if (im) return <Photo key={i} url={im[2]} legende={im[1]} />
            if (b.startsWith("## ")) return <h2 key={i} style={{ fontFamily: serif, fontSize: 26, lineHeight: 1.25, color: "var(--ct-tok-SyM5YMWPl, var(--token-SyM5YMWPl, #1d1612))", margin: "36px 0 12px", fontWeight: 600 }}>{b.slice(3)}</h2>
            const l = b.split("\n")
            // lexique : liste dont chaque ligne est « - **Terme** : définition » → tableau terme / définition
            const defs = l.map((x) => x.match(/^[-•] \*\*(.+?)\*\*\s*:\s*(.+)$/))
            if (l.length > 1 && defs.every(Boolean)) return <dl key={i} style={{ margin: "0 0 22px", display: "grid", gridTemplateColumns: "minmax(110px, max-content) minmax(0, 1fr)", columnGap: 20, rowGap: 0, borderTop: "1px solid var(--cl-e2d8c8, #e2d8c8)" }}>
                {defs.map((d, j) => <React.Fragment key={j}>
                    <dt style={{ fontWeight: 600, color: "var(--ct-tok-SyM5YMWPl, var(--token-SyM5YMWPl, #1d1612))", padding: "10px 0", borderBottom: "1px solid var(--cl-e2d8c8, #e2d8c8)" }}>{d![1]}</dt>
                    <dd style={{ margin: 0, padding: "10px 0", borderBottom: "1px solid var(--cl-e2d8c8, #e2d8c8)" }}>{enLigne(d![2], `${i}-${j}-`)}</dd>
                </React.Fragment>)}
            </dl>
            if (l.every((x) => /^[-•] /.test(x))) return <ul key={i} style={{ margin: "0 0 18px", paddingLeft: 22 }}>{l.map((x, j) => <li key={j} style={{ marginBottom: 6 }}>{enLigne(x.slice(2), `${i}-${j}-`)}</li>)}</ul>
            return <p key={i} style={{ margin: "0 0 18px" }}>{l.map((x, j) => <React.Fragment key={j}>{enLigne(x, `${i}-${j}-`)}{j < l.length - 1 && <br />}</React.Fragment>)}</p>
        })}
    </div>
}

function useArticles(slug?: string, attendre = false) {
    const cle = "articles:" + (slug || "")
    const [liste, setListe] = React.useState<Article[] | null>(() => (attendre ? null : memoLire<Article[]>(cle)))
    React.useEffect(() => {
        if (attendre) return
        setListe(memoLire<Article[]>(cle))
        const c = sb(); if (!c) return setListe([])
        // liste des cartes : sans le corps des articles (le plus lourd), chargé seulement sur la page de l'article
        const champs = slug ? "*" : "id,slug,titre,source,chapo,photo_url,auteur_nom,cree_le"
        const requete = (avecNouveaux: boolean) => {
            let q = c.from("articles").select(champs + (avecNouveaux && !slug ? ",favori,publie_le,thematique" : "")).eq("publie", true).order("ordre").order("cree_le")
            if (slug) q = q.eq("slug", slug)
            return q
        }
        // « favori » et « date de l'article » : si la base ne les connaît pas encore, la liste s'affiche quand même
        requete(true).then(({ data, error }: any) => {
            if (!error) { setListe(data ?? []); memoEcrire(cle, data ?? []); return }
            requete(false).then(({ data: d2, error: e2 }: any) => { if (e2) return; setListe(d2 ?? []); memoEcrire(cle, d2 ?? []) })
        })
    }, [slug, attendre])
    return liste
}

const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."]
const dateArticle = (a: Article) => String((a as any).publie_le || (a as any).cree_le || "")
const moisAn = (d: string) => (d ? `${MOIS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` : "")

function Carte({ a, lien }: { a: Article; lien: string }) {
    const repere = a.source || [a.auteur_nom ? `Par ${a.auteur_nom}` : "", moisAn(dateArticle(a))].filter(Boolean).join(" · ")
    const theme = (a as any).thematique as string | undefined
    return (
        <a href={`${lien}#${a.slug}`} style={{ display: "flex", flexDirection: "column", background: "var(--cb-tok-OBbwrOGFr, var(--token-OBbwrOGFr, #fbf7ef))", textDecoration: "none", color: "var(--ct-tok-SyM5YMWPl, var(--token-SyM5YMWPl, #1d1612))" }}>
            <div style={{ position: "relative", height: 200, background: "var(--cb-tok-rn_U1u7Lc, var(--token-rn_U1u7Lc, #e6dccb))", overflow: "hidden" }}>{a.photo_url && <img {...imgLeger(a.photo_url)} alt="" loading="lazy" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />}</div>
            <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 10, fontFamily: sans }}>
                {(theme || repere) && <span style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 10px", fontSize: 13, fontWeight: 600, color: "var(--ct-tok-UvgZ28Xx9, var(--token-UvgZ28Xx9, #6b5d50))" }}>
                    {theme && <span style={{ fontSize: 11, letterSpacing: "0.08em", textTransform: "uppercase", padding: "3px 8px", background: "var(--cb-tok-rn_U1u7Lc, var(--token-rn_U1u7Lc, #e6dccb))", color: "var(--ct-tok-SyM5YMWPl, var(--token-SyM5YMWPl, #1d1612))" }}>{theme}</span>}
                    {repere && <span>{repere}</span>}
                </span>}
                <span style={{ fontFamily: serif, fontSize: 24, lineHeight: 1.2, fontWeight: 600 }}>{a.titre}</span>
                {a.chapo && <span style={{ fontSize: 16, lineHeight: 1.6, color: "var(--ct-tok-iacwQz0ur, var(--token-iacwQz0ur, #4a3f35))" }}>{a.chapo}</span>}
            </div>
        </a>
    )
}

function useColonnes(): [React.RefObject<HTMLDivElement>, number] {
    const ref = React.useRef<HTMLDivElement>(null)
    const [cols, setCols] = React.useState(3)
    React.useEffect(() => {
        const el = ref.current; if (!el) return
        const ro = new ResizeObserver(() => { const w = el.clientWidth; setCols(w < 600 ? 1 : w < 900 ? 2 : 3) })
        ro.observe(el); return () => ro.disconnect()
    }, [])
    return [ref, cols]
}

// page Cultiver : les 3 articles favoris (cochés dans l'administration ; à défaut, les 3 premiers), puis « Tous les articles »
function Liste({ lien }: { lien: string }) {
    const liste = useArticles()
    const [ref, cols] = useColonnes()
    // sans article publié, le bloc disparaît (pas d'espace vide sous les guides) ; sinon il prolonge la grille des guides
    if (liste && liste.length === 0) return <div ref={ref}><style>{`[data-framer-name="Articles (gérés dans l’administration)"]{display:none!important}`}</style></div>
    const favoris = (liste || []).filter((a: any) => a.favori)
    const montres = (favoris.length ? favoris : liste || []).slice(0, 3)
    return (
        <div ref={ref} style={{ width: "100%", marginTop: 0 }}>
            {montres.length > 0 && <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: 24 }}>
                {montres.map((a) => <Carte key={a.id} a={a} lien={lien} />)}
            </div>}
            {liste && liste.length > montres.length && (
                <div style={{ display: "flex", justifyContent: "center", marginTop: 32 }}>
                    <a href={`${lien}#tous`} style={{ display: "inline-flex", alignItems: "center", gap: 10, minHeight: 48, padding: "0 24px", border: "1px solid var(--cl-tok-SyM5YMWPl, var(--token-SyM5YMWPl, #1d1612))", color: "var(--ct-tok-SyM5YMWPl, var(--token-SyM5YMWPl, #1d1612))", fontFamily: sans, fontSize: 15, fontWeight: 600, textDecoration: "none" }}>
                        Tous les articles ({liste.length}) <span aria-hidden>→</span>
                    </a>
                </div>
            )}
        </div>
    )
}

// page « Tous les articles » (adresse de la page article + #tous), triée par date par défaut
const TRIS: [string, string, (a: Article, b: Article) => number][] = [
    ["recents", "Les plus récents", (a, b) => dateArticle(b).localeCompare(dateArticle(a))],
    ["anciens", "Les plus anciens", (a, b) => dateArticle(a).localeCompare(dateArticle(b))],
    ["titre", "Titre (A → Z)", (a, b) => a.titre.localeCompare(b.titre, "fr")],
    ["auteur", "Auteur", (a, b) => String(a.auteur_nom || a.source || "~").localeCompare(String(b.auteur_nom || b.source || "~"), "fr") || dateArticle(b).localeCompare(dateArticle(a))],
]
function Tous({ lien, retour }: { lien: string; retour: string }) {
    const liste = useArticles()
    const [ref, cols] = useColonnes()
    const [tri, setTri] = React.useState("recents")
    const [theme, setTheme] = React.useState("")
    React.useEffect(() => { document.title = "Tous les articles | A.C.S." }, [])
    // thématiques réellement utilisées, avec leur nombre d'articles
    const themes = Array.from(new Set((liste || []).map((a: any) => a.thematique).filter(Boolean))).sort((a: any, b: any) => a.localeCompare(b, "fr")) as string[]
    const nb = (t: string) => (liste || []).filter((a: any) => a.thematique === t).length
    const mobile = cols === 1
    const etiquette: React.CSSProperties = { fontSize: 13, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--ct-tok-UvgZ28Xx9, var(--token-UvgZ28Xx9, #6b5d50))", marginRight: 6, whiteSpace: "nowrap" }
    const trie = [...(liste || [])].filter((a: any) => !theme || a.thematique === theme).sort((TRIS.find((t) => t[0] === tri) || TRIS[0])[2])
    const puce = (actif: boolean): React.CSSProperties => ({ minHeight: 40, padding: "0 14px", border: `1px solid ${actif ? "var(--cl-tok-SyM5YMWPl, var(--token-SyM5YMWPl, #1d1612))" : "var(--cl-rgba-29-22-18-0p25, rgba(29,22,18,0.25))"}`, background: actif ? "var(--cb-tok-SyM5YMWPl, var(--token-SyM5YMWPl, #1d1612))" : "transparent", color: actif ? "var(--ct-tok-OBbwrOGFr, var(--token-OBbwrOGFr, #fbf7ef))" : "var(--ct-tok-SyM5YMWPl, var(--token-SyM5YMWPl, #1d1612))", fontFamily: sans, fontSize: 14, fontWeight: 600, cursor: "pointer", borderRadius: 0 })
    return (
        <section style={{ width: "100%" }}>
            <header style={{ background: "var(--cb-tok-jJEdZAe14, var(--token-jJEdZAe14, #16120f))", padding: "clamp(56px, 8vw, 80px) clamp(20px, 4vw, 40px) clamp(40px, 5vw, 56px)" }}>
                <div style={{ maxWidth: 1120, margin: "0 auto", fontFamily: sans }}>
                    <a href={retour} style={{ color: "var(--ct-tok-Go0XBLfCt, var(--token-Go0XBLfCt, #b9d4a8))", fontSize: 13, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", textDecoration: "none" }}>← Cultiver</a>
                    <h1 style={{ fontFamily: serif, fontSize: "clamp(34px, 5vw, 52px)", lineHeight: 1.1, color: "var(--ct-tok-m5lT7anRs, var(--token-m5lT7anRs, #fffdf9))", margin: "18px 0 12px", fontWeight: 600 }}>Tous les articles</h1>
                    <p style={{ color: "var(--ct-tok-L1a5QpvCb, var(--token-L1a5QpvCb, #d8cdbb))", fontSize: 18, lineHeight: 1.6, margin: 0 }}>{liste ? `${liste.length} article${liste.length > 1 ? "s" : ""} : guides tirés du semestriel et récits d’adhérents.` : " "}</p>
                </div>
            </header>
            <div style={{ background: "var(--cb-tok-E8mvkF4lo, var(--token-E8mvkF4lo, #f6f0e6))", padding: "32px clamp(20px, 4vw, 40px) 72px" }}>
                <div ref={ref} style={{ maxWidth: 1120, margin: "0 auto" }}>
                    {/* une seule ligne : le tri à gauche, la thématique à droite ; sur téléphone, boutons en grille pleine largeur */}
                    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 24, fontFamily: sans }}>
                        <div role="group" aria-label="Trier les articles" style={mobile ? { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, width: "100%" } : { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                            {!mobile && <span style={etiquette}>Trier</span>}
                            {TRIS.map(([k, t]) => <button key={k} aria-pressed={tri === k} onClick={() => setTri(k)} style={{ ...puce(tri === k), width: mobile ? "100%" : undefined }}>{t}</button>)}
                        </div>
                        {themes.length > 0 && <label style={{ display: "flex", alignItems: "center", gap: 10, width: mobile ? "100%" : undefined }}>
                            <span style={etiquette}>Thématique</span>
                            <select value={theme} onChange={(e) => setTheme(e.target.value)} style={{ minHeight: 40, padding: "0 36px 0 12px", flex: mobile ? 1 : undefined, border: "1px solid var(--cl-rgba-29-22-18-0p25, rgba(29,22,18,0.25))", borderRadius: 0, background: "var(--cb-tok-OBbwrOGFr, var(--token-OBbwrOGFr, #fbf7ef))", color: "var(--ct-tok-SyM5YMWPl, var(--token-SyM5YMWPl, #1d1612))", fontFamily: sans, fontSize: 14, fontWeight: 600, cursor: "pointer" }}>
                                <option value="">Toutes ({(liste || []).length})</option>
                                {themes.map((t) => <option key={t} value={t}>{t} ({nb(t)})</option>)}
                            </select>
                        </label>}
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: 24 }}>
                        {trie.map((a) => <Carte key={a.id} a={a} lien={lien} />)}
                    </div>
                </div>
            </div>
        </section>
    )
}

// le site fournit Poppins en 400, 500 et 600 : le gras des articles utilise 600 (pas de police externe à charger)
const CSS_ARTICLE = `.acs-article strong,.acs-article dt{font-weight:600!important;color:#1d1612!important}
.acs-article em{font-style:italic!important}
.acs-article dl{display:grid!important;grid-template-columns:minmax(110px,max-content) minmax(0,1fr)!important}`

function Page({ retour, lien }: { retour: string; lien: string }) {
    // l'article n'est dessiné qu'une fois la page montée dans le navigateur, avec l'adresse réelle
    // (à l'ouverture depuis un autre écran, l'ancre #article n'est pas toujours encore en place au premier rendu)
    const [slug, setSlug] = React.useState<string | null>(null)
    React.useEffect(() => {
        const f = () => setSlug(decodeURIComponent(location.hash.slice(1)))
        f(); const t = setTimeout(f, 300)
        window.addEventListener("hashchange", f); window.addEventListener("popstate", f)
        return () => { clearTimeout(t); window.removeEventListener("hashchange", f); window.removeEventListener("popstate", f) }
    }, [])
    const index = slug === "" || slug === "tous"
    const liste = useArticles(slug === null || index ? undefined : slug, slug === null || index)
    const a = liste?.[0]
    React.useEffect(() => { if (a && !index) document.title = `${a.titre} | A.C.S.` }, [a, index])
    if (index) return <Tous lien={lien} retour={retour} />
    if (!liste) return <div style={{ minHeight: "60vh", background: "var(--cb-tok-jJEdZAe14, var(--token-jJEdZAe14, #16120f))" }} />
    if (!a) return (
        <div style={{ background: "var(--cb-tok-jJEdZAe14, var(--token-jJEdZAe14, #16120f))", color: "var(--ct-tok-E8mvkF4lo, var(--token-E8mvkF4lo, #f6f0e6))", padding: "96px 40px", fontFamily: sans, minHeight: "50vh" }}>
            <div style={{ maxWidth: 880, margin: "0 auto" }}><p>Article introuvable.</p><a href={`${lien}#tous`} style={{ color: "var(--ct-tok-MiHhg4nfF, var(--token-MiHhg4nfF, #9bbd8a))" }}>← Tous les articles</a></div>
        </div>
    )
    return (
        <article key={a.slug} className="acs-article" style={{ width: "100%" }}>
            <style>{CSS_ARTICLE}</style>
            <header style={{ background: "var(--cb-tok-jJEdZAe14, var(--token-jJEdZAe14, #16120f))", padding: "clamp(56px, 8vw, 80px) clamp(20px, 4vw, 40px) clamp(48px, 6vw, 64px)" }}>
                <div style={{ maxWidth: 880, margin: "0 auto", fontFamily: sans }}>
                    <a href={retour} style={{ color: "var(--ct-tok-Go0XBLfCt, var(--token-Go0XBLfCt, #b9d4a8))", fontSize: 13, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", textDecoration: "none" }}>← Cultiver{a.source ? ` · ${a.source}` : ""}</a>
                    <h1 style={{ fontFamily: serif, fontSize: "clamp(34px, 5vw, 52px)", lineHeight: 1.1, color: "var(--ct-tok-m5lT7anRs, var(--token-m5lT7anRs, #fffdf9))", margin: "18px 0 18px", fontWeight: 600 }}>{a.titre}</h1>
                    {a.chapo && <p style={{ color: "var(--ct-tok-L1a5QpvCb, var(--token-L1a5QpvCb, #d8cdbb))", fontSize: 19, lineHeight: 1.6, margin: 0 }}>{a.chapo}</p>}
                    {a.auteur_nom && <p style={{ color: "var(--ct-tok-Go0XBLfCt, var(--token-Go0XBLfCt, #b9d4a8))", fontSize: 14, fontWeight: 600, margin: "16px 0 0" }}>Par {a.auteur_nom}</p>}
                </div>
            </header>
            {a.photo_url && <div style={{ background: "var(--cb-tok-E8mvkF4lo, var(--token-E8mvkF4lo, #f6f0e6))", padding: "40px clamp(20px, 4vw, 40px) 0" }}><img src={a.photo_url} alt="" style={{ display: "block", width: "100%", maxWidth: 960, margin: "0 auto", height: "auto" }} /></div>}
            <div style={{ background: "var(--cb-tok-E8mvkF4lo, var(--token-E8mvkF4lo, #f6f0e6))", padding: "56px clamp(20px, 4vw, 40px) 72px" }}>
                <div style={{ maxWidth: 720, margin: "0 auto" }}><Corps a={a} /></div>
            </div>
        </article>
    )
}

/**
 * @framerSupportedLayoutWidth any-prefer-fixed
 * @framerSupportedLayoutHeight auto
 */
export default function ArticlesLive(props: { mode?: "liste" | "article"; lien?: string; retour?: string }) {
    const { mode = "liste", lien = "/article", retour = "/cultiver" } = props
    return mode === "article" ? <Page retour={retour} lien={lien} /> : <Liste lien={lien} />
}

addPropertyControls(ArticlesLive, {
    mode: { type: ControlType.Enum, title: "Affichage", options: ["liste", "article"], optionTitles: ["Cartes (page Cultiver)", "Article complet"], defaultValue: "liste" },
    lien: { type: ControlType.String, title: "Page article", defaultValue: "/article", hidden: (p: any) => p.mode === "article" },
    retour: { type: ControlType.String, title: "Lien retour", defaultValue: "/cultiver", hidden: (p: any) => p.mode !== "article" },
})
