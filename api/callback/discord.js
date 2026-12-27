import crypto from "crypto";

function signSession(payload, secret) {
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(data).digest("base64url");
  return `${data}.${sig}`;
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
  const { code, state } = req.query || {};
  const cookies = parseCookies(req.headers.cookie);

  if (!code || !state || state !== cookies.dme_oauth_state) {
    return res.status(400).send("Invalid OAuth state");
  }

  const siteUrl = process.env.SITE_URL;
  const redirectUri = `${siteUrl}/api/callback/discord`;

  const tokenRes = await fetch("https://discord.com/api/v10/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.DISCORD_CLIENT_ID,
      client_secret: process.env.DISCORD_CLIENT_SECRET,
      grant_type: "authorization_code",
      code: String(code),
      redirect_uri: redirectUri
    })
  });
  if (!tokenRes.ok) return res.status(401).send("Discord token exchange failed");
  const tokenData = await tokenRes.json();

  const userRes = await fetch("https://discord.com/api/v10/users/@me", {
    headers: { Authorization: `Bearer ${tokenData.access_token}` }
  });
  if (!userRes.ok) return res.status(401).send("Discord user fetch failed");
  const discordUser = await userRes.json();

  const guildId = process.env.DISCORD_GUILD_ID;
  const botHeaders = {
    Authorization: `Bot ${process.env.DISCORD_BOT_TOKEN}`,
    "X-Audit-Log-Reason": "Discord-Mongol-Empire verified login"
  };

  const verifierIds = String(process.env.DISCORD_VERIFIER_IDS || "")
    .split(",")
    .map(s => s.trim())
    .filter(Boolean);

  const roleIds = [
    process.env.DISCORD_ROLE_MEMBER_ID,
    process.env.DISCORD_ROLE_VERIFIED_ID,
    verifierIds.includes(discordUser.id) ? process.env.DISCORD_ROLE_VERIFIER_ID : null
  ].filter(Boolean);

  for (const roleId of roleIds) {
    const r = await fetch(
      `https://discord.com/api/v10/guilds/${guildId}/members/${discordUser.id}/roles/${roleId}`,
      { method: "PUT", headers: botHeaders }
    );
    if (!r.ok && r.status !== 404) {
      return res.status(502).send("Failed to assign Discord role");
    }
  }

  const sbUrl = process.env.SUPABASE_URL;
  const sbKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const profRes = await fetch(`${sbUrl}/rest/v1/profiles?on_conflict=discord_user_id`, {
    method: "POST",
    headers: {
      apikey: sbKey,
      Authorization: `Bearer ${sbKey}`,
      "Content-Type": "application/json",
      Prefer: "resolution=merge-duplicates,return=representation"
    },
    body: JSON.stringify([{
      discord_user_id: discordUser.id,
      discord_username: discordUser.username,
      is_verified: true,
      roles_synced_at: new Date().toISOString()
    }])
  });
  const profiles = await profRes.json();
  const profile = Array.isArray(profiles) ? profiles[0] : null;

  const sessionToken = signSession(
    {
      pid: profile?.id,
      uid: discordUser.id,
      name: discordUser.username,
      verified: true,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7
    },
    process.env.SESSION_SECRET
  );

  res.setHeader("Set-Cookie", [
    "dme_oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0",
    `dme_session=${sessionToken}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=604800`
  ]);
  res.redirect(302, `${siteUrl}/?verified=1`);
}
