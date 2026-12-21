-- Durable, shared storage for the guest birthday-path capability.
--
-- This is separate from the public birthday invitation link system. It stores
-- only a SHA-256 capability hash and binds it to a guest session hash.

create table if not exists public.guest_birthday_path_capabilities (
  id uuid primary key default gen_random_uuid(),
  capability_hash text not null unique,
  guest_session_hash text not null,
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  consumed_by_guest_session_hash text,
  check (capability_hash ~ '^[0-9a-f]{64}$'),
  check (guest_session_hash ~ '^[0-9a-f]{64}$'),
  check (
    consumed_by_guest_session_hash is null
    or consumed_by_guest_session_hash ~ '^[0-9a-f]{64}$'
  ),
  check (expires_at > issued_at)
);

alter table public.guest_birthday_path_capabilities enable row level security;

-- No public/anon policies: only SUPABASE_SERVICE_ROLE_KEY may read or write.
create index if not exists idx_guest_birthday_path_capabilities_guest_session_hash
  on public.guest_birthday_path_capabilities (guest_session_hash);
create index if not exists idx_guest_birthday_path_capabilities_expires_at
  on public.guest_birthday_path_capabilities (expires_at);
create index if not exists idx_guest_birthday_path_capabilities_consumed_at
  on public.guest_birthday_path_capabilities (consumed_at);

-- Atomically consume one unused, unexpired capability for the same guest session.
create or replace function public.consume_guest_birthday_path_capability(
  p_capability_hash text,
  p_guest_session_hash text,
  p_now timestamptz default now()
)
returns table (
  id uuid,
  expires_at timestamptz,
  already_consumed boolean
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
  v_expires timestamptz;
  v_consumed_at timestamptz;
  v_consumed_by text;
begin
  if p_capability_hash is null or p_capability_hash !~ '^[0-9a-f]{64}$' then
    return;
  end if;
  if p_guest_session_hash is null or p_guest_session_hash !~ '^[0-9a-f]{64}$' then
    return;
  end if;
  if p_now is null then
    p_now := now();
  end if;

  update public.guest_birthday_path_capabilities as c
    set consumed_at = p_now,
        consumed_by_guest_session_hash = p_guest_session_hash
    where c.capability_hash = p_capability_hash
      and c.guest_session_hash = p_guest_session_hash
      and c.consumed_at is null
      and c.expires_at > p_now
    returning c.id, c.expires_at into v_id, v_expires;

  if found then
    return query select v_id, v_expires, false;
    return;
  end if;

  select
    c.id,
    c.expires_at,
    c.consumed_at,
    c.consumed_by_guest_session_hash
  into
    v_id,
    v_expires,
    v_consumed_at,
    v_consumed_by
  from public.guest_birthday_path_capabilities c
  where c.capability_hash = p_capability_hash
    and c.guest_session_hash = p_guest_session_hash;

  if v_id is not null and v_consumed_at is not null and v_consumed_by = p_guest_session_hash then
    return query select v_id, v_expires, true;
  end if;

  return;
end;
$$;

revoke all on function public.consume_guest_birthday_path_capability(text, text, timestamptz)
  from public, anon, authenticated;
grant execute on function public.consume_guest_birthday_path_capability(text, text, timestamptz)
  to service_role;