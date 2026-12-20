import handler from "../netlify/functions/ai.mjs";

export default async function (req, res) {
  const request = new Request("https://site.local" + (req.url || "/api/ai"), {
    method: req.method,
    headers: req.headers,
    body: req.method === "POST" ? JSON.stringify(req.body ?? {}) : undefined
  });
  const r = await handler(request);
  res.status(r.status);
  r.headers.forEach((v, k) => res.setHeader(k, v));
  res.send(await r.text());
}
