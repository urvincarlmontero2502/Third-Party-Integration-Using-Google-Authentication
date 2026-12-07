create table if not exists public.google_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  google_id text not null unique,
  full_name text not null,
  email text not null,
  profile_picture text,
  created_at timestamptz not null default now()
);

alter table public.google_profiles enable row level security;

drop policy if exists "Users can insert their own Google profile"
  on public.google_profiles;
create policy "Users can insert their own Google profile"
  on public.google_profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users can update their own Google profile"
  on public.google_profiles;
create policy "Users can update their own Google profile"
  on public.google_profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Users can view their own Google profile"
  on public.google_profiles;
create policy "Users can view their own Google profile"
  on public.google_profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

grant select, insert, update on public.google_profiles to authenticated;
