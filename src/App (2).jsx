import React, { useState } from "react";
import { jsPDF } from "jspdf";
import {
  ArrowRight, Bot, Boxes, Check, Code2, Download, ExternalLink, FileText,
  Headset, Image, Megaphone, Menu, MessageSquareText, Package, ShieldCheck,
  Sparkles, Store, TrendingUp, WandSparkles, Wrench, X
} from "lucide-react";

const WORKSPACE = "https://lucadigninou-hash.github.io/ucl-workspace/";
const SHOP = WORKSPACE + "boutique.html";
const CATS = ["Pagnes", "Vêtements", "Chaussures", "Écouteurs et accessoires", "Téléphonie", "Alimentation", "Mode et beauté", "Guides PDF", "Autre"];

const modules = [
  { id: "assistant", title: "Assistant IA", desc: "Demandez-lui ce que vous voulez créer : idées, textes, conseils pour votre boutique.", icon: Bot, tag: "Assistant", color: "blue" },
  { id: "pdf", title: "Créateur de PDF", desc: "Un sujet, un plan, des chapitres rédigés : obtenez un guide PDF prêt à vendre.", icon: FileText, tag: "Nouveau", color: "violet" },
  { id: "product", title: "Fiche produit", desc: "Nom, description, prix conseillé et catégorie, prêts à coller dans Ma boutique.", icon: Package, tag: "Boutique", color: "green" },
  { id: "ads", title: "Pub & vidéo", desc: "Scripts de pubs courtes pour TikTok et Facebook, à commander dans Publicités.", icon: Megaphone, tag: "Publicité", color: "orange" },
  { id: "images", title: "Images produit", desc: "Briefs et prompts pour vos photos, à créer avec la boîte à outils.", icon: Image, tag: "Création", color: "pink" },
  { id: "content", title: "Textes & réseaux", desc: "Publications Facebook et TikTok, messages WhatsApp, annonces.", icon: MessageSquareText, tag: "Rédaction", color: "yellow" },
  { id: "service", title: "Service client", desc: "Réponses prêtes à copier pour vos clients : prix, livraison, relances.", icon: Headset, tag: "Clients", color: "cyan" },
  { id: "tool", title: "Outil sur mesure", desc: "Une petite application pour votre activité : commandes, stock, marges.", icon: Wrench, tag: "Mini-application", color: "slate" },
  { id: "sales", title: "Bilan de mes ventes", desc: "Collez vos chiffres : l'IA analyse et conseille.", icon: TrendingUp, tag: "Pilotage", color: "blue" },
  { id: "toolbox", title: "Boîte à outils", desc: "Applications de retouche photo, d'images IA et de montage vidéo.", icon: Boxes, tag: "Applications", color: "violet" }
];
const groups = [["CRÉER", ["assistant", "pdf"]], ["VENDRE", ["product", "ads", "images", "content", "service"]], ["OUTILS", ["tool", "sales", "toolbox"]]];

const prompts = {
  ads: "Décrivez le produit, son prix, ses avantages, le public visé et la plateforme (TikTok ou Facebook). Ajoutez le lien du produit si vous l'avez.",
  images: "Décrivez la photo voulue : produit, décor, lumière, style, format (carré, vertical) et ce qu'il faut éviter.",
  content: "Indiquez le type de texte (publication, message WhatsApp, annonce), le produit, le public, le ton et l'objectif.",
  service: "Décrivez la situation : client qui hésite, demande de prix, retard de livraison, négociation… et votre produit.",
  tool: "Décrivez l'outil voulu : par exemple « suivre mes commandes et mon stock de pagnes » ou « calculer ma marge par produit ».",
  sales: "Collez vos chiffres : produits vendus, prix, quantités, dépenses de publicité, stock. Indiquez la période."
};

const TOOLBOX = [
  ["Retouche photo", [["Photopea", "https://www.photopea.com"], ["Canva", "https://www.canva.com"], ["Pixlr", "https://pixlr.com"], ["Adobe Express", "https://new.express.adobe.com"], ["Remove.bg (retirer le fond)", "https://www.remove.bg"], ["Squoosh (alléger une image)", "https://squoosh.app"]]],
  ["Créer des images avec l'IA", [["Leonardo", "https://leonardo.ai"], ["Ideogram", "https://ideogram.ai"], ["Bing Image Creator", "https://www.bing.com/images/create"], ["Adobe Firefly", "https://firefly.adobe.com"]]],
  ["Vidéo et montage", [["CapCut", "https://www.capcut.com"], ["Kling AI", "https://klingai.com"], ["Runway", "https://runwayml.com"], ["HeyGen", "https://www.heygen.com"], ["VEED", "https://www.veed.io"]]]
];

/* ---------- accès (jeton transmis par l'espace de travail) ---------- */
const TK = "aiu_token";
function getToken() {
  try {
    const t = new URLSearchParams(window.location.hash.slice(1)).get("t");
    if (t) { sessionStorage.setItem(TK, t); window.history.replaceState(null, "", window.location.pathname + window.location.search); }
    return sessionStorage.getItem(TK);
  } catch { return null; }
}
async function callAI(module, prompt) {
  const token = getToken();
  if (!token) throw Object.assign(new Error("Connexion requise."), { code: 401 });
  const r = await fetch("/api/ai", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify({ module, prompt })
  });
  const d = await r.json().catch(() => ({}));
  if (r.status === 401) { sessionStorage.removeItem(TK); throw Object.assign(new Error(d.error || "Session expirée."), { code: 401 }); }
  if (!r.ok) throw new Error(d.error || "Le service IA n'a pas répondu.");
  return d;
}

/* ---------- utilitaires ---------- */
function extractHtml(text) {
  let s = String(text || "").trim();
  const fenced = s.match(/```(?:html)?\s*([\s\S]*?)```/i);
  if (fenced) s = fenced[1].trim();
  const start = s.search(/<!doctype html|<html/i);
  if (start > 0) s = s.slice(start);
  return s;
}
function parseJson(t) {
  const a = t.indexOf("{"), b = t.lastIndexOf("}");
  return JSON.parse(t.slice(a, b + 1));
}
const clean = s => String(s || "").replace(/[‘’]/g, "'").replace(/[“”«»]/g, '"').replace(/[–—]/g, "-").replace(/…/g, "...").replace(/[•·]/g, "-").replace(/→/g, "->").replace(/\*\*|__/g, "").replace(/[^\n\x20-\x7E\xA0-\xFF]/g, "");
const slug = s => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "guide";
function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
const copy = t => navigator.clipboard && navigator.clipboard.writeText(t);

function buildPdf(g, chapters, author) {
  const d = new jsPDF({ unit: "mm", format: "a4" });
  const M = 20, TW = 170;
  d.setFillColor(20, 36, 61); d.rect(0, 0, 210, 297, "F");
  d.setTextColor(255, 210, 74); d.setFont("helvetica", "bold"); d.setFontSize(28);
  const tl = d.splitTextToSize(clean(g.title), TW); d.text(tl, M, 110);
  d.setFont("helvetica", "normal"); d.setFontSize(14); d.setTextColor(255, 255, 255);
  d.text(d.splitTextToSize(clean(g.subtitle), TW), M, 110 + tl.length * 12 + 8);
  d.setFontSize(11); d.text(clean(author), M, 270);
  chapters.forEach((c, i) => {
    d.addPage(); let y = M;
    d.setTextColor(20, 36, 61); d.setFont("helvetica", "bold"); d.setFontSize(20);
    const t = d.splitTextToSize((i + 1) + ". " + clean(c.title), TW); d.text(t, M, y + 6); y += t.length * 9 + 8;
    for (const raw of clean(c.text).split("\n")) {
      const ln = raw.trim();
      if (!ln) { y += 3; continue; }
      const h = ln.startsWith("#");
      d.setFont("helvetica", h ? "bold" : "normal"); d.setFontSize(h ? 14 : 11);
      if (h) y += 2;
      for (const l of d.splitTextToSize(ln.replace(/^#+\s*/, ""), TW)) {
        if (y > 280) { d.addPage(); y = M; }
        d.text(l, M, y); y += h ? 7 : 5.6;
      }
      if (h) y += 1;
    }
  });
  return d;
}
function coverBlob(title) {
  return new Promise(res => {
    const c = document.createElement("canvas"); c.width = 1200; c.height = 900;
    const x = c.getContext("2d");
    const gr = x.createLinearGradient(0, 0, 1200, 900); gr.addColorStop(0, "#14243d"); gr.addColorStop(1, "#2a2f7a");
    x.fillStyle = gr; x.fillRect(0, 0, 1200, 900);
    x.fillStyle = "#ffd24a"; x.font = "bold 80px system-ui,sans-serif"; x.textBaseline = "top";
    let line = "", y = 250;
    for (const k of title.split(" ")) {
      const t = line + k + " ";
      if (x.measureText(t).width > 1000 && line) { x.fillText(line, 100, y); y += 100; line = k + " "; } else line = t;
    }
    x.fillText(line, 100, y);
    x.fillStyle = "#fff"; x.font = "36px system-ui,sans-serif"; x.fillText("Guide PDF", 100, 760);
    c.toBlob(res, "image/jpeg", 0.85);
  });
}

/* ---------- Créateur de PDF ---------- */
function PdfStudio({ ask }) {
  const [f, setF] = useState({ topic: "", audience: "", n: 6, author: "" });
  const [g, setG] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [stage, setStage] = useState("form");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [next, setNext] = useState(0);
  const set = (k, v) => setF(p => ({ ...p, [k]: v }));

  async function makeOutline() {
    if (f.topic.trim().length < 5) return setErr("Indiquez le sujet du guide.");
    setBusy(true); setErr("");
    try {
      const t = await ask("pdf_outline", `Sujet : ${f.topic}\nPublic : ${f.audience || "débutants"}\nNombre de chapitres : ${f.n}`);
      const o = parseJson(t);
      if (!o.title || !Array.isArray(o.chapters) || !o.chapters.length) throw new Error("Plan illisible, réessayez.");
      setG({ title: String(o.title), subtitle: String(o.subtitle || ""), outline: o.chapters.slice(0, 8).map(c => ({ title: String(c.title), summary: String(c.summary || "") })) });
      setChapters([]); setNext(0); setStage("outline");
    } catch (e) { setErr(e.message || "Erreur."); }
    setBusy(false);
  }
  async function write(from) {
    setBusy(true); setErr(""); setStage("writing"); setNext(from);
    const acc = from === 0 ? [] : [...chapters];
    try {
      for (let i = from; i < g.outline.length; i++) {
        setNext(i);
        const c = g.outline[i];
        const t = await ask("pdf_chapter", `Guide : « ${g.title} »\nSujet : ${f.topic}\nPublic : ${f.audience || "débutants"}\nChapitre ${i + 1} sur ${g.outline.length} : « ${c.title} »\nRésumé : ${c.summary}\nPlan complet : ${g.outline.map(x => x.title).join(" ; ")}`);
        acc[i] = { title: c.title, text: t.trim() };
        setChapters([...acc]);
      }
      setStage("done");
    } catch (e) { setErr(e.message || "Erreur."); }
    setBusy(false);
  }
  const description = g ? (g.subtitle ? g.subtitle + "\n\n" : "") + "Au sommaire :\n" + g.outline.map((c, i) => (i + 1) + ". " + c.title).join("\n") : "";
  const words = chapters.reduce((a, c) => a + (c ? c.text.split(/\s+/).length : 0), 0);

  return (
    <div className="studio">
      {stage === "form" && <>
        <p className="workbench-desc">L'IA propose un plan, rédige chaque chapitre, puis vous obtenez un PDF prêt à vendre dans Ma boutique.</p>
        <label>Sujet du guide</label>
        <input value={f.topic} onChange={e => set("topic", e.target.value)} placeholder="Ex. : Réussir sa première vente en ligne" />
        <label>Pour qui ?</label>
        <input value={f.audience} onChange={e => set("audience", e.target.value)} placeholder="Ex. : jeunes qui débutent dans la vente" />
        <label>Nombre de chapitres</label>
        <select value={f.n} onChange={e => set("n", Number(e.target.value))}>{[4, 5, 6, 7, 8].map(n => <option key={n}>{n}</option>)}</select>
        <label>Votre nom ou celui de votre boutique (affiché sur la couverture)</label>
        <input value={f.author} onChange={e => set("author", e.target.value)} />
        <button className="run-button" disabled={busy} onClick={makeOutline}>{busy ? <><span className="spinner" /> Création du plan...</> : <><WandSparkles size={16} /> Proposer un plan</>}</button>
      </>}
      {stage === "outline" && g && <>
        <h3 className="studio-title">{g.title}</h3>
        <p className="workbench-desc">{g.subtitle}</p>
        <ol className="plan">{g.outline.map((c, i) => <li key={i}><b>{c.title}</b><span>{c.summary}</span></li>)}</ol>
        <button className="run-button" disabled={busy} onClick={() => write(0)}><FileText size={16} /> Rédiger le guide</button>
        <div className="row-actions">
          <button className="copy-button" onClick={makeOutline} disabled={busy}>Autre plan</button>
          <button className="copy-button" onClick={() => { setStage("form"); setG(null); }}>Recommencer</button>
        </div>
        <p className="hint">La rédaction utilise une demande IA par chapitre.</p>
      </>}
      {stage === "writing" && g && <>
        <h3 className="studio-title">Rédaction en cours...</h3>
        <div className="bar"><i style={{ width: Math.round(next / g.outline.length * 100) + "%" }} /></div>
        <p className="hint">{busy ? `Chapitre ${next + 1} sur ${g.outline.length} : ${g.outline[next].title}` : `Arrêté au chapitre ${next + 1} sur ${g.outline.length}`}</p>
        {!busy && <button className="run-button" onClick={() => write(next)}>Reprendre</button>}
      </>}
      {stage === "done" && g && <>
        <h3 className="studio-title">✅ Guide prêt : {g.title}</h3>
        <p className="hint">{chapters.length} chapitres · environ {words} mots</p>
        <div className="row-actions">
          <button className="run-button" onClick={() => saveBlob(buildPdf(g, chapters, f.author).output("blob"), slug(g.title) + ".pdf")}><Download size={16} /> Télécharger le PDF</button>
          <button className="copy-button" onClick={async () => saveBlob(await coverBlob(g.title), slug(g.title) + "-couverture.jpg")}><Download size={15} /> Image de couverture</button>
        </div>
        <h3 className="studio-title" style={{ marginTop: 18 }}>Pour le vendre dans Ma boutique</h3>
        <label>Description proposée</label>
        <textarea readOnly rows={7} value={description} />
        <button className="copy-button" onClick={() => copy(description)}><Check size={15} /> Copier la description</button>
        <p className="hint">Dans Ma boutique → Ajouter → Produit PDF : collez la description, ajoutez l'image de couverture comme photo et le PDF comme fichier.</p>
        <div className="row-actions">
          <a className="link-button" href={SHOP} target="_blank" rel="noopener noreferrer"><Store size={15} /> Ouvrir Ma boutique</a>
          <button className="copy-button" onClick={() => { setStage("form"); setG(null); setChapters([]); }}>Créer un autre guide</button>
        </div>
      </>}
      {err && <div className="alert error">{err}</div>}
    </div>
  );
}

/* ---------- Fiche produit ---------- */
function ProductStudio({ ask }) {
  const [kind, setKind] = useState("physical");
  const [idea, setIdea] = useState("");
  const [p, setP] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function run() {
    if (idea.trim().length < 5) return setErr("Décrivez votre idée en une phrase.");
    setBusy(true); setErr("");
    try {
      const t = await ask("product", `Type : ${kind === "pdf" ? "produit PDF" : "produit à livrer"}\nIdée : ${idea}`);
      const o = parseJson(t);
      setP({ name: o.name, category: CATS.includes(o.category) ? o.category : "Autre", price: String(o.price || ""), description: o.description, image_brief: o.image_brief, hashtags: o.hashtags });
    } catch (e) { setErr(e.message || "Erreur."); }
    setBusy(false);
  }
  const fields = p ? [["Nom", "name"], ["Catégorie", "category"], ["Prix conseillé (F)", "price"], ["Description", "description"], ["Idée de photo", "image_brief"], ["Hashtags", "hashtags"]] : [];
  return (
    <div className="studio">
      <p className="workbench-desc">Décrivez votre idée en une phrase : l'IA prépare la fiche, que vous collez dans Ma boutique → Ajouter un produit.</p>
      <label>Type de produit</label>
      <select value={kind} onChange={e => setKind(e.target.value)}><option value="physical">Produit à livrer</option><option value="pdf">Produit PDF</option></select>
      <label>Votre idée</label>
      <textarea rows={3} value={idea} onChange={e => setIdea(e.target.value)} placeholder="Ex. : pagne wax rouge, motifs africains, 6 yards" />
      <button className="run-button" disabled={busy} onClick={run}>{busy ? <><span className="spinner" /> Création...</> : <><WandSparkles size={16} /> Générer la fiche</>}</button>
      {err && <div className="alert error">{err}</div>}
      {p && <div className="result-panel">
        <div className="result-title"><Sparkles size={17} /> Fiche proposée</div>
        {fields.map(([l, k]) => <div className="field" key={k}>
          <label>{l}</label>
          {k === "description" ? <textarea rows={6} value={p[k] || ""} onChange={e => setP({ ...p, [k]: e.target.value })} /> : <input value={p[k] || ""} onChange={e => setP({ ...p, [k]: e.target.value })} />}
          <button className="copy-button" onClick={() => copy(p[k] || "")}><Check size={14} /> Copier</button>
        </div>)}
        <a className="link-button" href={SHOP} target="_blank" rel="noopener noreferrer"><Store size={15} /> Ouvrir Ma boutique</a>
      </div>}
    </div>
  );
}

/* ---------- Assistant (conversation) ---------- */
function Chat({ ask }) {
  const [msgs, setMsgs] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const ideas = ["Écris la description d'un pagne wax", "Donne-moi 5 idées de guides PDF à vendre", "Écris un script de pub de 20 secondes pour des écouteurs"];
  async function send(t) {
    const q = (t ?? text).trim();
    if (!q || busy) return;
    const next = [...msgs, { role: "user", content: q }];
    setMsgs(next); setText(""); setBusy(true); setErr("");
    try {
      const tr = next.slice(-10).map(m => (m.role === "user" ? "Utilisateur : " : "Assistant : ") + m.content).join("\n\n").slice(-11000);
      const out = await ask("assistant", tr + "\n\nRéponds à la dernière demande de l'utilisateur.");
      setMsgs([...next, { role: "assistant", content: out }]);
    } catch (e) { setErr(e.message || "Erreur."); }
    setBusy(false);
  }
  return (
    <div className="studio">
      <p className="workbench-desc">Demandez ce que vous voulez créer : descriptions, idées de produits, scripts de publicité, messages clients...</p>
      {!msgs.length && <div className="chips">{ideas.map(x => <button key={x} className="chip" onClick={() => send(x)}>{x}</button>)}</div>}
      <div className="chat">{msgs.map((m, i) => <div key={i} className={"bubble " + (m.role === "user" ? "me" : "ai")}>{m.content}</div>)}{busy && <div className="bubble ai">...</div>}</div>
      <textarea rows={3} value={text} onChange={e => setText(e.target.value)} placeholder="Votre demande..." />
      <div className="row-actions">
        <button className="run-button" disabled={busy} onClick={() => send()}><WandSparkles size={16} /> Envoyer</button>
        {msgs.length > 0 && <button className="copy-button" onClick={() => setMsgs([])}>Effacer</button>}
      </div>
      {err && <div className="alert error">{err}</div>}
    </div>
  );
}

/* ---------- Boîte à outils ---------- */
function Toolbox() {
  return (
    <div className="studio">
      <p className="workbench-desc">Retouchez ou améliorez ce que l'IA a préparé avec ces applications. Beaucoup existent aussi en application à installer sur votre téléphone.</p>
      {TOOLBOX.map(([c, l]) => <div key={c}><div className="tool-cat">{c}</div><div className="chips">{l.map(([n, u]) => <a key={n} className="chip" href={u} target="_blank" rel="noopener noreferrer">{n} <ExternalLink size={11} /></a>)}</div></div>)}
    </div>
  );
}

/* ---------- Application ---------- */
export default function App() {
  const [authed, setAuthed] = useState(() => !!getToken());
  const [left, setLeft] = useState(null);
  const [active, setActive] = useState("assistant");
  const [prompt, setPrompt] = useState("");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [appHtml, setAppHtml] = useState("");
  const [appLoading, setAppLoading] = useState(false);
  const [appError, setAppError] = useState("");
  const current = modules.find(m => m.id === active) || modules[0];
  const Icon = current.icon;
  const custom = ["assistant", "pdf", "product", "toolbox"].includes(active);

  async function ask(module, text) {
    try {
      const d = await callAI(module, text);
      if (typeof d.left === "number") setLeft(d.left);
      return d.output;
    } catch (e) { if (e.code === 401) setAuthed(false); throw e; }
  }
  async function runAssistant(e) {
    e.preventDefault();
    if (!prompt.trim()) { setError("Décrivez d'abord ce que vous souhaitez réaliser."); return; }
    setLoading(true); setError(""); setResult(""); setAppHtml(""); setAppError("");
    try { setResult((await ask(active, prompt.trim())) || "Aucun résultat retourné."); }
    catch (err) { setError(err.message || "Une erreur est survenue."); }
    setLoading(false);
  }
  async function generateApp() {
    setAppLoading(true); setAppError(""); setAppHtml("");
    try {
      const plan = result.length > 8000 ? result.slice(0, 8000) : result;
      const out = await ask("tool_app", `Idée de départ :\n${prompt.trim().slice(0, 2000)}\n\nCahier des charges :\n${plan}`);
      const html = extractHtml(out);
      if (!/<html|<!doctype/i.test(html)) throw new Error("Le résultat n'est pas une application valide. Réessayez.");
      setAppHtml(html);
    } catch (err) { setAppError(err.message || "Une erreur est survenue."); }
    setAppLoading(false);
  }
  function chooseModule(id) {
    setAppHtml(""); setAppError(""); setActive(id); setPrompt(""); setResult(""); setError(""); setMobileNav(false);
  }

  if (!authed) return (
    <div className="gate">
      <div className="gate-card">
        <div className="brand-mark"><Sparkles size={22} /></div>
        <h1>AI Universe</h1>
        <p>Cet espace est réservé aux abonnés de UCL WORKSPACE. Ouvrez-le depuis votre espace de travail pour y accéder.</p>
        <a className="link-button" href={WORKSPACE}>Aller à mon espace de travail</a>
      </div>
    </div>
  );

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? "open" : ""}`}>
        <div className="brand">
          <div className="brand-mark"><Sparkles size={21} /></div>
          <div><strong>AI Universe</strong><span>WORKSPACE IA</span></div>
          <button className="icon-button close-nav" onClick={() => setMobileNav(false)} aria-label="Fermer"><X size={18} /></button>
        </div>
        {groups.map(([label, ids]) => <React.Fragment key={label}>
          <p className="nav-label">{label}</p>
          {ids.map(id => { const m = modules.find(x => x.id === id); const MI = m.icon; return (
            <button key={id} className={`nav-item ${active === id ? "selected" : ""}`} onClick={() => chooseModule(id)}>
              <MI size={18} /> {m.title}{id === "pdf" && <span className="new-pill">NEW</span>}
            </button>); })}
        </React.Fragment>)}
        <div className="sidebar-bottom">
          <div className="credit-card">
            <div className="credit-top"><span>DEMANDES IA</span><Sparkles size={15} /></div>
            <strong>{left == null ? "Incluses dans votre abonnement" : left + " restantes aujourd'hui"}</strong>
            <p>Le quota se renouvelle chaque jour.</p>
          </div>
          <a className="nav-item" href={SHOP}><Store size={18} /> Ma boutique</a>
          <a className="nav-item" href={WORKSPACE}><ArrowRight size={18} /> Espace de travail</a>
        </div>
      </aside>

      {mobileNav && <button className="mobile-scrim" onClick={() => setMobileNav(false)} aria-label="Fermer le menu" />}

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button menu-toggle" onClick={() => setMobileNav(true)} aria-label="Ouvrir le menu"><Menu size={20} /></button>
          <div className="breadcrumbs">AI Universe <span>/</span> <strong>{current.title}</strong></div>
          <div className="top-actions">
            <span className="status"><i /> {left == null ? "Système prêt" : left + " demandes restantes"}</span>
            <a className="upgrade-button" href={WORKSPACE}>← Espace de travail</a>
          </div>
        </header>

        <div className="content">
          <section className="welcome-row">
            <div>
              <div className="eyebrow"><span className="eyebrow-dot" /> CRÉER · VENDRE · PROMOUVOIR</div>
              <h1>Vos produits, créés avec l'IA<span>.</span></h1>
              <p>Créez vos produits et vos guides PDF, préparez vos publicités, puis vendez-les dans votre boutique.</p>
            </div>
            <div className="welcome-decoration"><div className="orb orb-one" /><div className="orb orb-two" /><Sparkles size={36} /></div>
          </section>

          <section className="module-section">
            <div className="section-heading"><div><h2>Votre boîte à outils</h2><p>Choisissez un module pour commencer.</p></div><button className="text-button" onClick={() => setShowAll(!showAll)}>{showAll ? "Réduire" : "Voir les modules"} <ArrowRight size={15} /></button></div>
            <div className="module-grid">
              {modules.slice(0, showAll ? modules.length : 4).map(m => {
                const MIcon = m.icon;
                return <button key={m.id} className={`module-card ${active === m.id ? "active" : ""}`} onClick={() => chooseModule(m.id)}>
                  <div className={`module-icon ${m.color}`}><MIcon size={20} /></div>
                  <span className="module-tag">{m.tag}</span>
                  <strong>{m.title}</strong>
                  <p>{m.desc}</p>
                  <span className="card-arrow"><ArrowRight size={16} /></span>
                </button>;
              })}
            </div>
          </section>

          <section className="workbench">
            <div className="workbench-heading">
              <div className={`workbench-icon ${current.color}`}><Icon size={21} /></div>
              <div><div className="workbench-kicker">ESPACE DE TRAVAIL IA</div><h2>{current.title}</h2></div>
            </div>
            {active === "assistant" && <Chat ask={ask} />}
            {active === "pdf" && <PdfStudio ask={ask} />}
            {active === "product" && <ProductStudio ask={ask} />}
            {active === "toolbox" && <Toolbox />}
            {!custom && <>
              <p className="workbench-desc">{current.desc}</p>
              <form onSubmit={runAssistant}>
                <label htmlFor="task-prompt">Que souhaitez-vous réaliser ?</label>
                <textarea id="task-prompt" value={prompt} onChange={e => setPrompt(e.target.value)} placeholder={prompts[active]} rows={5} />
                <div className="form-footer"><span><ShieldCheck size={15} /> Chaque demande compte dans votre quota du jour.</span><button className="run-button" disabled={loading}>{loading ? <><span className="spinner" /> Traitement...</> : <><WandSparkles size={17} /> Lancer l'assistant <ArrowRight size={16} /></>}</button></div>
              </form>
              {error && <div className="alert error">{error}</div>}
              {result && <div className="result-panel">
                <div className="result-title"><Sparkles size={17} /> Résultat de l'assistant</div>
                <pre>{result}</pre>
                <div className="row-actions">
                  <button className="copy-button" onClick={() => copy(result)}><Check size={15} /> Copier le résultat</button>
                  {active === "ads" && <a className="link-button" href={`https://wa.me/22893192043?text=${encodeURIComponent("Bonjour, je souhaite commander une vidéo publicitaire.\n\nMa demande : " + prompt)}`} target="_blank" rel="noopener noreferrer"><Megaphone size={15} /> Commander la vidéo</a>}
                  {active === "images" && <button className="copy-button" onClick={() => chooseModule("toolbox")}><Boxes size={15} /> Ouvrir la boîte à outils</button>}
                </div>
                {active === "tool" && <button className="build-button" onClick={generateApp} disabled={appLoading}>{appLoading ? <><span className="spinner" /> Génération en cours (jusqu'à 1 minute)...</> : <><Code2 size={16} /> Générer l'application</>}</button>}
              </div>}
              {appError && <div className="alert error">{appError}</div>}
              {appHtml && <div className="app-preview"><div className="result-title"><Code2 size={17} /> Aperçu de votre application</div><iframe title="Aperçu de l'application" srcDoc={appHtml} sandbox="allow-scripts allow-forms allow-modals" /><button className="copy-button" onClick={() => saveBlob(new Blob([appHtml], { type: "text/html;charset=utf-8" }), "mon-outil.html")}><Download size={15} /> Télécharger le fichier HTML</button></div>}
            </>}
          </section>

          <footer className="footer"><span>© 2026 AI Universe · UCL WORKSPACE</span><span>Créer, vendre, promouvoir.</span></footer>
        </div>
      </main>
    </div>
  );
}
