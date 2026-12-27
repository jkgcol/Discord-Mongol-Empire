import { createClient } from '@supabase/supabase-js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { agreedAt, marketingAgreed, version, discordUserId } = req.body || {};
    if (!agreedAt || !version) {
      return res.status(400).json({ error: 'Invalid payload' });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceKey) {
      return res.status(500).json({ error: 'Missing Supabase config' });
    }

    const supabase = createClient(supabaseUrl, serviceKey);
    const forwarded = req.headers['x-forwarded-for'];
    const ip = Array.isArray(forwarded)
      ? forwarded[0]
      : (forwarded || '').split(',')[0].trim() || 'unknown';

    const { error } = await supabase.from('privacy_consents').insert({
      discord_user_id: discordUserId || null,
      agreed_at: agreedAt,
      marketing_agreed: Boolean(marketingAgreed),
      consent_version: String(version),
      ip_address: ip,
    });

    if (error) {
      return res.status(500).json({ error: error.message });
    }

    return res.status(200).json({ ok: true });
  } catch {
    return res.status(500).json({ error: 'Failed to save consent' });
  }
}
