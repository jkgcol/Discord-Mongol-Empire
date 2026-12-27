import crypto from "crypto";

export default function handler(req, res) {
  const clientId = process.env.DISCORD_CLIENT_ID;
  const siteUrl = process.env.SITE_URL;

  if (!clientId || !siteUrl) {
    return res.status(500).send("Missing OAuth config");
  }

  const state = crypto.randomBytes(24).toString("hex");
  const redirectUri = encodeURIComponent(`${siteUrl}/api/callback/discord`);

  res.setHeader(
    "Set-Cookie",
    `dme_oauth_state=${state}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600`
  );

  const url =
    `https://discord.com/oauth2/authorize?client_id=${clientId}` +
    `&response_type=code&redirect_uri=${redirectUri}&scope=identify&state=${state}`;

  res.redirect(302, url);
}
