-- Distributed authentication rate-limit table for serverless deployments
create table if not exists public.auth_rate_limits (
  rate_key text primary key,
  failures integer not null default 0,
  reset_at timestamptz not null,
  updated_at timestamptz not null default now()
);

alter table public.auth_rate_limits enable row level security;

-- No public/anon policies: only SUPABASE_SERVICE_ROLE_KEY may read or write.
create index if not exists idx_auth_rate_limits_reset_at
  on public.auth_rate_limits (reset_at);
