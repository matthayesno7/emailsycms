-- Sign in with Mise from Claude (OAuth 2.1 with PKCE), for the directory-listed connector.
-- Personal connector links (/api/mcp/<key>) keep working alongside it.

-- Clients that registered themselves (dynamic client registration). Public clients only: no secrets.
create table public.oauth_clients (
  client_id text primary key,
  client_name text not null default 'Claude',
  redirect_uris text[] not null,
  created_at timestamptz not null default now()
);

-- One-time authorisation codes (10 minutes). Only the hash of a code is stored.
create table public.oauth_codes (
  code_hash text primary key,
  client_id text not null references public.oauth_clients on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  redirect_uri text not null,
  code_challenge text not null,
  scope text,
  resource text,
  expires_at timestamptz not null,
  used_at timestamptz
);

-- A sign-in from Claude is one row in api_keys, so it shows (and can be turned off) beside the
-- personal links in Mise → Claude connector. key_hash is the current access token's hash.
alter table public.api_keys
  add column kind text not null default 'link' check (kind in ('link', 'oauth')),
  add column client_id text references public.oauth_clients on delete cascade,
  add column expires_at timestamptz,
  add column refresh_hash text unique,
  add column refresh_expires_at timestamptz;

-- Only the server (service role) reads or writes these.
alter table public.oauth_clients enable row level security;
alter table public.oauth_codes enable row level security;
