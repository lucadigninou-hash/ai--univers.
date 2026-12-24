// api/generate.js — AI Universe
// Vidéo : Gemini. Image : fal.ai.
// Variables Vercel : GEMINI_API_KEY (et FAL_KEY pour les images)
// Accès : admin ou travailleur connecté à UCL WORKSPACE
import { Readable } from "node:stream";

export const config = { maxDuration: 300 };
const GEMINI = "https://generativelanguage.googleapis.com/v1beta/";
const SB = "https://azgcdenovlfkuvlveikg.supabase.co";
const SB_KEY = "sb_publishable_oM1VkDKoZasnoC82rFCtmw_XTf8upk2"; // clé publique, déjà dans index.html

async function isStaff(authorization) {
  const h = { apikey: SB_KEY, Authorization: authorization || "" };
  const u = await fetch(SB + "/auth/v1/user", { headers: h });
  if (!u.ok) return false;
  const { id } = await u.json();
  const p = await fetch(SB + "/rest/v1/profiles?select=role,blocked&id=eq." + id, { headers: h });
  if (!p.ok) return false;
  const [me] = await p.json();
  return Boolean(me && !me.blocked && ["admin", "worker"].includes(me.role));
}

const QUEUE = "https://queue.fal.run/";
const IMAGE_MODEL = "fal-ai/flux/schnell";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST uniquement" });
  const { GEMINI_API_KEY, FAL_KEY } = process.env;

  const { type, prompt, image, mime_type, file_id, download, status_url, response_url } = req.body || {};
  if (!(await isStaff(req.headers.authorization)))
    return res.status(401).json({ error: "Réservé à l'équipe connectée" });
  const video = type === "video" || Boolean(file_id);
  if (!(video ? GEMINI_API_KEY : FAL_KEY))
    return res.status(500).json({ error: "Clé API manquante dans Vercel" });

  const headers = video
    ? { "x-goog-api-key": GEMINI_API_KEY, "Content-Type": "application/json" }
    : { Authorization: "Key " + FAL_KEY, "Content-Type": "application/json" };

  try {
    // 2e étape : suivre une demande en cours
    if (status_url) {
      if (![status_url, response_url].every((u) => String(u).startsWith(QUEUE)))
        return res.status(400).json({ error: "Adresse refusée" });
      const s = await (await fetch(status_url, { headers })).json();
      if (s.status !== "COMPLETED") return res.json({ status: s.status || "ERREUR", detail: s.detail });
      const r = await fetch(response_url, { headers });
      const data = await r.json();
      const url = data.images?.[0]?.url;
      if (!r.ok || !url) return res.status(502).json({ error: "La génération a échoué" });
      return res.json({ status: "COMPLETED", url });
    }

    // Vidéo, suivi et téléchargement
    if (file_id) {
      if (!/^[\w-]+$/.test(file_id)) return res.status(400).json({ error: "Identifiant refusé" });
      if (!download) {
        const f = await (await fetch(GEMINI + "files/" + file_id, { headers })).json();
        return res.json({ state: f.state || "FAILED", detail: f.error?.message });
      }
      const d = await fetch(GEMINI + "files/" + file_id + ":download?alt=media", { headers });
      if (!d.ok) return res.status(502).json({ error: "Téléchargement impossible" });
      res.setHeader("Content-Type", "video/mp4");
      return Readable.fromWeb(d.body).pipe(res);
    }

    if (!["image", "video"].includes(type) || !prompt)
      return res.status(400).json({ error: "type et prompt requis" });
    const text = String(prompt).slice(0, 1500);

    // Vidéo Gemini : 8 secondes, verticale
    if (type === "video") {
      const input = image
        ? [{ type: "image", data: image, mime_type: mime_type || "image/jpeg" }, { type: "text", text }]
        : text;
      const r = await fetch(GEMINI + "interactions", {
        method: "POST",
        headers,
        body: JSON.stringify({
          model: "gemini-omni-1.2-flash",
          input,
          response_format: { type: "video", aspect_ratio: "9:16", duration: "8s", delivery: "uri" },
        }),
      });
      const data = await r.json();
      const uri = data.steps?.flatMap((s) => s.content || []).find((c) => c.type === "video")?.uri;
      const id = uri?.match(/files\/([\w-]+)/)?.[1];
      if (!id) return res.status(502).json({ error: data.error?.message || "Gemini n'a pas renvoyé de vidéo" });
      return res.json({ file_id: id });
    }

    // Image fal.ai
    const r = await fetch(QUEUE + IMAGE_MODEL, {
      method: "POST",
      headers,
      body: JSON.stringify({ prompt: text, image_size: "portrait_16_9" }),
    });
    const data = await r.json();
    if (!r.ok) return res.status(502).json({ error: data.detail || "fal.ai a refusé la demande" });
    return res.json({ status_url: data.status_url, response_url: data.response_url });
  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
}
