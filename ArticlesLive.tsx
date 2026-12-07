// ArticlesLive.tsx — articles « Cultiver » rédigés dans l'administration (onglet Cultiver › Articles),
// présentés comme les guides : cartes sur la page Cultiver (mode « liste ») et page complète /article#<slug> (mode « article »).
// Mise en forme du texte : une ligne vide sépare les paragraphes ; « ## » en début de ligne = intertitre ;
// « - » = liste à puces ; **gras** ; _italique_ ; [photo 2] et [photo 3] placent les photos supplémentaires.
import * as React from "react"
import { addPropertyControls, ControlType } from "framer"
import { sb, memoLire, memoEcrire } from "./AcsBase.tsx"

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
        let q = c.from("articles").select(slug ? "*" : "id,slug,titre,source,chapo,photo_url,auteur_nom").eq("publie", true).order("ordre").order("cree_le")
        if (slug) q = q.eq("slug", slug)
        q.then(({ data, error }: any) => { if (error) return; setListe(data ?? []); memoEcrire(cle, data ?? []) })
    }, [slug, attendre])
    return liste
}

function Liste({ lien }: { lien: string }) {
    const liste = useArticles()
    const ref = React.useRef<HTMLDivElement>(null)
    const [cols, setCols] = React.useState(3)
    React.useEffect(() => {
        const el = ref.current; if (!el) return
        const ro = new ResizeObserver(() => { const w = el.clientWidth; setCols(w < 600 ? 1 : w < 900 ? 2 : 3) })
        ro.observe(el); return () => ro.disconnect()
    }, [])
    // sans article publié, le bloc disparaît (pas d'espace vide sous les guides) ; sinon il prolonge la grille des guides
    if (liste && liste.length === 0) return <div ref={ref}><style>{`[data-framer-name="Articles (gérés dans l’administration)"]{display:none!important}`}</style></div>
    return (
        <div ref={ref} style={{ width: "100%", marginTop: 0 }}>
            {liste && liste.length > 0 && <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: 24 }}>
                {liste.map((a) => (
                    <a key={a.id} href={`${lien}#${a.slug}`} style={{ display: "flex", flexDirection: "column", background: "var(--cb-tok-OBbwrOGFr, var(--token-OBbwrOGFr, #fbf7ef))", textDecoration: "none", color: "var(--ct-tok-SyM5YMWPl, var(--token-SyM5YMWPl, #1d1612))" }}>
                        <div style={{ position: "relative", height: 200, background: "var(--cb-tok-rn_U1u7Lc, var(--token-rn_U1u7Lc, #e6dccb))", overflow: "hidden" }}>{a.photo_url && <img src={a.photo_url} alt="" loading="lazy" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />}</div>
                        <div style={{ padding: 24, display: "flex", flexDirection: "column", gap: 10, fontFamily: sans }}>
                            {(a.source || a.auteur_nom) && <span style={{ fontSize: 13, fontWeight: 600, color: "var(--ct-tok-UvgZ28Xx9, var(--token-UvgZ28Xx9, #6b5d50))" }}>{a.source || `Par ${a.auteur_nom}`}</span>}
                            <span style={{ fontFamily: serif, fontSize: 24, lineHeight: 1.2, fontWeight: 600 }}>{a.titre}</span>
                            {a.chapo && <span style={{ fontSize: 16, lineHeight: 1.6, color: "var(--ct-tok-iacwQz0ur, var(--token-iacwQz0ur, #4a3f35))" }}>{a.chapo}</span>}
                        </div>
                    </a>
                ))}
            </div>}
        </div>
    )
}

// le site fournit Poppins en 400, 500 et 600 : le gras des articles utilise 600 (pas de police externe à charger)
const CSS_ARTICLE = `.acs-article strong,.acs-article dt{font-weight:600!important;color:#1d1612!important}
.acs-article em{font-style:italic!important}
.acs-article dl{display:grid!important;grid-template-columns:minmax(110px,max-content) minmax(0,1fr)!important}`

function Page({ retour }: { retour: string }) {
    // l'article n'est dessiné qu'une fois la page montée dans le navigateur, avec l'adresse réelle
    // (à l'ouverture depuis un autre écran, l'ancre #article n'est pas toujours encore en place au premier rendu)
    const [slug, setSlug] = React.useState<string | null>(null)
    React.useEffect(() => {
        const f = () => setSlug(decodeURIComponent(location.hash.slice(1)))
        f(); const t = setTimeout(f, 300)
        window.addEventListener("hashchange", f); window.addEventListener("popstate", f)
        return () => { clearTimeout(t); window.removeEventListener("hashchange", f); window.removeEventListener("popstate", f) }
    }, [])
    const liste = useArticles(slug === null ? undefined : slug || "__aucun__", slug === null)
    const a = liste?.[0]
    React.useEffect(() => { if (a) document.title = `${a.titre} | A.C.S.` }, [a])
    if (!liste) return <div style={{ minHeight: "60vh", background: "var(--cb-tok-jJEdZAe14, var(--token-jJEdZAe14, #16120f))" }} />
    if (!a) return (
        <div style={{ background: "var(--cb-tok-jJEdZAe14, var(--token-jJEdZAe14, #16120f))", color: "var(--ct-tok-E8mvkF4lo, var(--token-E8mvkF4lo, #f6f0e6))", padding: "96px 40px", fontFamily: sans, minHeight: "50vh" }}>
            <div style={{ maxWidth: 880, margin: "0 auto" }}><p>Article introuvable.</p><a href={retour} style={{ color: "var(--ct-tok-MiHhg4nfF, var(--token-MiHhg4nfF, #9bbd8a))" }}>← Tous les guides</a></div>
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
    return mode === "article" ? <Page retour={retour} /> : <Liste lien={lien} />
}

addPropertyControls(ArticlesLive, {
    mode: { type: ControlType.Enum, title: "Affichage", options: ["liste", "article"], optionTitles: ["Cartes (page Cultiver)", "Article complet"], defaultValue: "liste" },
    lien: { type: ControlType.String, title: "Page article", defaultValue: "/article", hidden: (p: any) => p.mode === "article" },
    retour: { type: ControlType.String, title: "Lien retour", defaultValue: "/cultiver", hidden: (p: any) => p.mode !== "article" },
})
