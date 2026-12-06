-- BLOOM 2.2 — Supabase setup
-- Run this script once in Supabase Dashboard > SQL Editor > New query.
create table if not exists public.wellness_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.wellness_profiles enable row level security;

drop policy if exists "Users can read their own wellness profile" on public.wellness_profiles;
create policy "Users can read their own wellness profile"
on public.wellness_profiles for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can insert their own wellness profile" on public.wellness_profiles;
create policy "Users can insert their own wellness profile"
on public.wellness_profiles for insert
to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Users can update their own wellness profile" on public.wellness_profiles;
create policy "Users can update their own wellness profile"
on public.wellness_profiles for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

grant select, insert, update on public.wellness_profiles to authenticated;
