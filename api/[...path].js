export default async function handler(req, res) {
  const backendUrl = process.env.SOGNO_API_URL;
  if (!backendUrl) {
    res.status(503).json({
      error: "The ordering backend is not connected yet. Configure SOGNO_API_URL in Vercel after deploying the API service.",
    });
    return;
  }

  let target;
  try {
    target = new URL(req.url, backendUrl.endsWith("/") ? backendUrl : `${backendUrl}/`);
  } catch {
    res.status(500).json({ error: "Invalid ordering backend URL configuration." });
    return;
  }

  const headers = new Headers();
  for (const name of ["accept", "content-type", "cookie", "user-agent", "x-forwarded-for"]) {
    const value = req.headers[name];
    if (typeof value === "string") headers.set(name, value);
  }

  let body;
  if (!['GET', 'HEAD'].includes(req.method || 'GET')) {
    body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
  }

  try {
    const upstream = await fetch(target, { method: req.method, headers, body, redirect: "manual" });
    res.status(upstream.status);
    const contentType = upstream.headers.get("content-type");
    if (contentType) res.setHeader("content-type", contentType);
    const cacheControl = upstream.headers.get("cache-control");
    if (cacheControl) res.setHeader("cache-control", cacheControl);
    const setCookies = upstream.headers.getSetCookie?.() || [upstream.headers.get("set-cookie")].filter(Boolean);
    if (setCookies.length) res.setHeader("set-cookie", setCookies);
    const payload = Buffer.from(await upstream.arrayBuffer());
    res.send(payload);
  } catch {
    res.status(502).json({ error: "The ordering service is temporarily unreachable. Please retry or contact the store." });
  }
}
