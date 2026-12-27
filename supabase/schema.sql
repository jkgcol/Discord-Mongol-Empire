create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  email text unique,
  password_hash text,
  discord_user_id text unique,
  discord_username text,
  is_verified boolean not null default false,
  roles_synced_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  author_profile_id uuid references public.profiles(id) on delete cascade,
  author_name text not null,
  is_verified boolean not null default false,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.comments enable row level security;

create policy "deny_direct_profiles" on public.profiles for all using (false);
create policy "deny_direct_comments" on public.comments for all using (false);
