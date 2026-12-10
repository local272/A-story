-- Phase 4: Structured story content tables & private media storage bucket
-- Run this in Supabase Dashboard -> SQL Editor

-- 1. Relationship Timeline Events
create table if not exists public.timeline_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  event_date text not null,
  description text not null default '',
  image_path text,
  sort_order integer not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Personal Memories & Photo Gallery
create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  title text not null default '',
  caption text not null default '',
  description text not null default '',
  memory_date text not null default '',
  image_path text not null,
  sort_order integer not null default 0,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Ten Reasons I Love You (slots 1..10)
create table if not exists public.love_reasons (
  id uuid primary key default gen_random_uuid(),
  reason_number integer not null unique check (reason_number between 1 and 10),
  title text not null,
  message text not null,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security (server routes use SUPABASE_SERVICE_ROLE_KEY after verifying owner/guest auth)
alter table public.timeline_events enable row level security;
alter table public.memories enable row level security;
alter table public.love_reasons enable row level security;

create index if not exists idx_timeline_events_order
  on public.timeline_events (sort_order asc, created_at asc);

create index if not exists idx_memories_order
  on public.memories (sort_order asc, created_at asc);

create index if not exists idx_love_reasons_number
  on public.love_reasons (reason_number asc);

-- 4. Private Storage Bucket for Photographs (signed URLs generated server-side only)
insert into storage.buckets (id, name, public)
values ('story-media', 'story-media', false)
on conflict (id) do update set public = false;
