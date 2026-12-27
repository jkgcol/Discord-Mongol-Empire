import crypto from "crypto";

function verifySession(token, secret) {
  if (!token || !token.includes(".")) return null;
  const [data, sig] = token.split(".");
  const expected = crypto.createHmac("sha256", secret).update(data).digest("base64url");
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  const payload = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
  if (!payload.exp || Date.now() > payload.exp) return null;
  return payload;
}

function parseCookies(header = "") {
  return Object.fromEntries(
    header
      .split(";")
      .map(v => v.trim().split("="))
      .filter(([k, ...rest]) => k && rest.length > 0)
      .map(([k, ...rest]) => [k, rest.join("=")])
  );
}

export default async function handler(req, res) {
  const sbUrl = process.env.SUPABASE_URL;
  const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const headers = { apikey: sbKey, Authorization: `Bearer ${sbKey}` };

  if (req.method === "GET") {
    const r = await fetch(
      `${sbUrl}/rest/v1/comments?select=id,author_name,is_verified,body,created_at&order=created_at.desc&limit=50`,
      { headers }
    );
    const data = await r.json();
    return res.status(200).json({ comments: Array.isArray(data) ? data : [] });
  }

  if (req.method === "POST") {
    const cookies = parseCookies(req.headers.cookie);
    const session = verifySession(cookies.dme_session, process.env.SESSION_SECRET);
    if (!session || !session.verified) {
      return res.status(401).json({ error: "Discord verification required" });
    }

    const body = String(req.body?.body || "").trim();
    if (body.length < 1 || body.length > 500) {
      return res.status(400).json({ error: "Comment must be 1-500 chars" });
    }

    const r = await fetch(`${sbUrl}/rest/v1/comments`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify([{
        author_profile_id: session.pid,
        author_name: session.name,
        is_verified: true,
        body
      }])
    });
    if (!r.ok) return res.status(500).json({ error: "Save failed" });
    const created = await r.json();
    return res.status(201).json({ comment: created[0] });
  }

  return res.status(405).json({ error: "Method not allowed" });
}
