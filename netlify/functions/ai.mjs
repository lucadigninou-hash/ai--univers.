const J = (o, s = 200) => new Response(JSON.stringify(o), {
  status: s, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
});

const BASE = "Tu travailles pour des vendeurs en ligne au Togo et en Afrique de l'Ouest. Les prix sont en francs CFA (F). Les clients paient par T-Money ou Moov, commandent par WhatsApp, et la publicité se fait surtout sur TikTok et Facebook. Écris en français simple et concret, sans jargon. ";
const CATS = "Pagnes, Vêtements, Chaussures, Écouteurs et accessoires, Téléphonie, Alimentation, Mode et beauté, Guides PDF, Autre";

const instructions = {
  assistant: "Tu es l'assistant d'AI Universe. Tu aides le vendeur à créer des produits, rédiger des descriptions, imaginer des guides PDF, préparer des publicités et répondre à ses clients. La demande contient la conversation : réponds à la DERNIÈRE demande de l'utilisateur, de façon concrète et assez courte.",
  pdf_outline: "Tu proposes le plan d'un guide pratique à vendre en PDF. Réponds UNIQUEMENT par un objet JSON valide, sans texte autour ni bloc markdown : {\"title\":\"...\",\"subtitle\":\"...\",\"chapters\":[{\"title\":\"...\",\"summary\":\"une phrase\"}]}",
  pdf_chapter: "Tu rédiges UN chapitre d'un guide pratique vendu en PDF, d'environ 500 à 700 mots, avec des conseils concrets, des exemples et des étapes adaptés au contexte local. Format texte brut : paragraphes séparés par une ligne vide, intertitres sur une ligne commençant par « ## ». Aucune autre mise en forme, pas d'émojis, ne répète pas le titre du chapitre au début.",
  product: `Tu crées la fiche d'un produit à vendre dans une boutique en ligne. Réponds UNIQUEMENT par un objet JSON valide, sans texte autour : {"name":"...","category":"une catégorie parmi : ${CATS}","price":nombre en francs CFA,"description":"description vendeuse de 80 à 150 mots, avec les avantages","image_brief":"une phrase décrivant la photo idéale","hashtags":"5 hashtags"}`,
  ads: "Tu es un créateur de publicités vidéo courtes pour TikTok et Facebook. Écris un script de 15 à 30 secondes : une accroche forte pour les 3 premières secondes, des scènes numérotées (image, texte à l'écran, voix off), un appel à l'action qui renvoie vers le lien du produit dans la boutique, puis une légende et 5 hashtags. Termine en rappelant que la vidéo peut être commandée dans l'espace Publicités.",
  images: "Tu es directeur artistique pour des photos de produits. Rédige un brief de photo, puis un prompt détaillé en anglais pour un générateur d'images, des conseils de cadrage et de retouche. Précise que l'image se crée ou se retouche avec les applications de la boîte à outils : tu ne génères pas d'image toi-même.",
  content: "Tu es rédacteur pour des vendeurs en ligne. Produis le texte demandé (description de produit, publication Facebook ou TikTok, message WhatsApp de promotion, annonce) adapté au public et à l'objectif, prêt à copier-coller.",
  service: "Tu es spécialiste du service client pour une boutique en ligne qui vend par WhatsApp. Propose des réponses prêtes à copier-coller : accueil, prix, négociation, livraison, retard, remboursement, relance d'un client hésitant. Ton poli, chaleureux et professionnel.",
  tool: "Tu es architecte logiciel. Transforme l'idée en cahier des charges d'un petit outil pour un vendeur (suivi des commandes, gestion de stock, calcul de marge, catalogue…) : écrans, données, fonctionnalités, étapes. Ne prétends pas avoir codé ou déployé quoi que ce soit.",
  tool_app: "Tu es développeur front-end senior. À partir de l'idée et du cahier des charges, écris UNE application Web complète et fonctionnelle dans UN SEUL fichier HTML (HTML + CSS + JavaScript pur, sans bibliothèque ni CDN, sans appel réseau). Interface en français, moderne, responsive (mobile d'abord), avec navigation, formulaires fonctionnels, listes et chiffres calculés à partir des données. Ajoute quelques données d'exemple. Pour sauvegarder, utilise localStorage dans un bloc try/catch avec repli en mémoire. Reste compact (environ 400 lignes). Réponds UNIQUEMENT avec le code HTML complet, commençant par <!DOCTYPE html>, sans explication ni bloc markdown.",
  sales: "Tu es analyste pour une petite boutique. À partir des chiffres fournis (ventes, prix, stock, dépenses), calcule ce qui peut l'être, puis distingue clairement les faits, les hypothèses et tes recommandations (prix, produits à pousser, publicité). Si des données manquent, dis lesquelles. N'invente aucun chiffre."
};
const MAXTOK = { assistant: 1500, pdf_outline: 1200, pdf_chapter: 2500, product: 900, tool_app: 8192 };

async function checkUser(request) {
  const env = (k) => (process.env[k] || "").replace(/\s+/g, "");
  let SU = env("SUPABASE_URL").replace(/\/+$/, "");
  if (SU && !/^https?:\/\//i.test(SU)) SU = "https://" + SU;
  const AK = env("SUPABASE_ANON_KEY"), SK = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!SU || !AK || !SK) return { error: "Accès non configuré : ajoutez SUPABASE_URL, SUPABASE_ANON_KEY et SUPABASE_SERVICE_ROLE_KEY dans Netlify.", status: 503 };
  const token = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return { error: "Connexion requise. Ouvrez AI UNIVERSE depuis votre espace de travail.", status: 401 };
  const ur = await fetch(SU + "/auth/v1/user", { headers: { apikey: AK, Authorization: "Bearer " + token } });
  if (!ur.ok) return { error: "Session expirée. Rouvrez AI UNIVERSE depuis votre espace de travail.", status: 401 };
  const user = await ur.json();
  if (!/^[0-9a-f-]{36}$/i.test(user?.id || "")) return { error: "Session invalide.", status: 401 };
  const H = { apikey: SK, Authorization: "Bearer " + SK, "Content-Type": "application/json" };
  const pr = await fetch(`${SU}/rest/v1/profiles?id=eq.${user.id}&select=role,expires_at,blocked`, { headers: H });
  const p = (await pr.json().catch(() => []))?.[0];
  if (!p || p.blocked || !["admin", "client"].includes(p.role)) return { error: "Compte indisponible.", status: 403 };
  if (p.role !== "admin" && new Date(p.expires_at).getTime() < Date.now()) return { error: "Abonnement expiré : renouvelez-le dans votre espace de travail.", status: 403 };
  const limit = Number(process.env.AI_DAILY_LIMIT) || 100;
  const day = new Date().toISOString().slice(0, 10);
  const qr = await fetch(`${SU}/rest/v1/ai_usage?user_id=eq.${user.id}&day=eq.${day}&select=n`, { headers: H });
  const used = (await qr.json().catch(() => []))?.[0]?.n || 0;
  if (used >= limit) return { error: `Limite de ${limit} demandes IA atteinte pour aujourd'hui.`, status: 429 };
  await fetch(`${SU}/rest/v1/ai_usage?on_conflict=user_id,day`, {
    method: "POST", headers: { ...H, Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ user_id: user.id, day, n: used + 1 })
  }).catch(() => {});
  return { left: Math.max(0, limit - used - 1) };
}

export default async (request) => {
  if (request.method !== "POST") return J({ error: "Méthode non autorisée." }, 405);

  const apiUrl = (process.env.AI_API_URL || "").trim(), apiKey = (process.env.AI_API_KEY || "").trim(), model = (process.env.AI_MODEL || "").trim();
  if (!apiUrl || !apiKey || !model) return J({ error: "Le moteur IA n'est pas encore configuré (AI_API_URL, AI_API_KEY, AI_MODEL dans Netlify)." }, 503);

  const auth = await checkUser(request).catch((e) => { console.error("checkUser", e); return { error: "Vérification de l'accès impossible : " + (e && e.message ? e.message : e), status: 502 }; });
  if (auth.error) return J({ error: auth.error }, auth.status);

  let body;
  try { body = await request.json(); } catch { return J({ error: "Corps de requête JSON invalide." }, 400); }
  const moduleId = String(body?.module || "");
  const prompt = String(body?.prompt || "").trim();
  if (!instructions[moduleId]) return J({ error: "Module inconnu." }, 400);
  if (!prompt || prompt.length > 12000) return J({ error: "Le texte doit contenir entre 1 et 12 000 caractères." }, 400);

  try {
    const upstream = await fetch(apiUrl, {
      method: "POST",
      headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: `Tu es l'assistant d'AI Universe. Réponds en français, de manière utile, structurée et honnête. ${BASE}${instructions[moduleId]}` },
          { role: "user", content: prompt }
        ],
        temperature: 0.5,
        ...(MAXTOK[moduleId] ? { max_tokens: MAXTOK[moduleId] } : {})
      })
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const errObj = Array.isArray(data) ? data[0]?.error : data?.error;
      console.error("Erreur fournisseur IA", upstream.status, JSON.stringify(data));
      return J({ error: `${errObj?.message || "Le fournisseur IA a renvoyé une erreur."} (HTTP ${upstream.status})` }, 502);
    }
    const output = data?.choices?.[0]?.message?.content;
    if (!output) return J({ error: "Réponse IA vide ou format fournisseur non compatible." }, 502);
    return J({ output, left: auth.left });
  } catch {
    return J({ error: "Impossible de joindre le fournisseur IA. Réessayez plus tard." }, 502);
  }
};
