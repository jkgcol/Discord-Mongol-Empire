create table if not exists public.privacy_consents (
  id uuid default gen_random_uuid() primary key,
  discord_user_id text,
  agreed_at timestamptz not null,
  marketing_agreed boolean not null default false,
  consent_version text not null,
  ip_address text
);
