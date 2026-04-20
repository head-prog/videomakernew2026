-- =====================================================
-- REEL — Supabase Database Schema
-- Run these in your Supabase SQL Editor in order
-- =====================================================

-- Enable required extensions
create extension if not exists "uuid-ossp";

-- =====================================================
-- 1. PROFILES (extends auth.users)
-- =====================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  avatar_url text,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    new.raw_user_meta_data->>'full_name',
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- =====================================================
-- 2. MUSIC LIBRARY (shared across users)
-- =====================================================
create table if not exists public.music (
  id uuid primary key default uuid_generate_v4(),
  title text not null,
  artist text,
  file_path text not null,
  duration numeric,
  mood text,
  is_public boolean default true,
  created_at timestamptz default now() not null
);

-- =====================================================
-- 3. PROJECTS
-- =====================================================
create table if not exists public.projects (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  title text not null,
  status text default 'draft' check (status in ('draft', 'rendering', 'completed', 'failed')),
  template text default 'cinematic',
  music_id uuid references public.music(id) on delete set null,
  output_url text,
  thumbnail_url text,
  progress int default 0,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

create index if not exists projects_user_id_idx on public.projects(user_id);
create index if not exists projects_updated_at_idx on public.projects(updated_at desc);

-- Auto-update updated_at
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists projects_updated_at on public.projects;
create trigger projects_updated_at
  before update on public.projects
  for each row execute procedure public.touch_updated_at();

-- =====================================================
-- 4. PROJECT MEDIA
-- =====================================================
create table if not exists public.project_media (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid references public.projects(id) on delete cascade not null,
  file_path text not null,
  file_type text not null check (file_type in ('image', 'video')),
  duration numeric default 3,
  order_index int not null,
  thumbnail_url text,
  created_at timestamptz default now() not null
);

create index if not exists project_media_project_idx on public.project_media(project_id, order_index);

-- =====================================================
-- 5. RENDER JOBS
-- =====================================================
create table if not exists public.render_jobs (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid references public.projects(id) on delete cascade not null,
  status text default 'queued' check (status in ('queued', 'processing', 'completed', 'failed')),
  progress int default 0,
  error_message text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz default now() not null
);

create index if not exists render_jobs_project_idx on public.render_jobs(project_id);
create index if not exists render_jobs_status_idx on public.render_jobs(status);

-- =====================================================
-- 6. ROW LEVEL SECURITY
-- =====================================================
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.project_media enable row level security;
alter table public.render_jobs enable row level security;
alter table public.music enable row level security;

-- Profiles policies
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile" on public.profiles
  for update using (auth.uid() = id);

-- Projects policies
drop policy if exists "Users manage own projects" on public.projects;
create policy "Users manage own projects" on public.projects
  for all using (auth.uid() = user_id);

-- Project media policies
drop policy if exists "Users manage own project media" on public.project_media;
create policy "Users manage own project media" on public.project_media
  for all using (
    exists (
      select 1 from public.projects
      where projects.id = project_media.project_id
        and projects.user_id = auth.uid()
    )
  );

-- Render jobs policies
drop policy if exists "Users view own render jobs" on public.render_jobs;
create policy "Users view own render jobs" on public.render_jobs
  for select using (
    exists (
      select 1 from public.projects
      where projects.id = render_jobs.project_id
        and projects.user_id = auth.uid()
    )
  );

drop policy if exists "Users create own render jobs" on public.render_jobs;
create policy "Users create own render jobs" on public.render_jobs
  for insert with check (
    exists (
      select 1 from public.projects
      where projects.id = render_jobs.project_id
        and projects.user_id = auth.uid()
    )
  );

-- Music — public read
drop policy if exists "Anyone can view public music" on public.music;
create policy "Anyone can view public music" on public.music
  for select using (is_public = true);

-- =====================================================
-- 7. STORAGE BUCKETS
-- Run in Supabase Dashboard > Storage > Create Buckets:
--   1. 'uploads'  → Private (user media)
--   2. 'outputs'  → Public  (rendered videos)
--   3. 'music'    → Public  (music library)
--   4. 'thumbnails' → Public (project thumbnails)
-- =====================================================

-- Storage policies for 'uploads' bucket
-- Users can only upload/read files in their own folder: {user_id}/...
-- Run these AFTER creating the buckets:

/*
-- Allow authenticated users to upload to their folder
create policy "Users upload to own folder" on storage.objects
  for insert with check (
    bucket_id = 'uploads'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Allow users to read their own files
create policy "Users read own files" on storage.objects
  for select using (
    bucket_id = 'uploads'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Allow users to delete their own files
create policy "Users delete own files" on storage.objects
  for delete using (
    bucket_id = 'uploads'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Public read for outputs, music, thumbnails
create policy "Public read outputs" on storage.objects
  for select using (bucket_id = 'outputs');

create policy "Public read music" on storage.objects
  for select using (bucket_id = 'music');

create policy "Public read thumbnails" on storage.objects
  for select using (bucket_id = 'thumbnails');
*/

-- =====================================================
-- 8. SEED MUSIC LIBRARY (optional — add real files later)
-- =====================================================
insert into public.music (title, artist, file_path, duration, mood) values
  ('Golden Hour', 'Ambient Studio', 'music/golden-hour.mp3', 180, 'calm'),
  ('City Lights', 'Synthwave Co.', 'music/city-lights.mp3', 210, 'upbeat'),
  ('Mountain Echo', 'Indie Folk', 'music/mountain-echo.mp3', 240, 'cinematic'),
  ('Summer Breeze', 'Lo-fi Dreams', 'music/summer-breeze.mp3', 195, 'chill'),
  ('Epic Sunrise', 'Orchestra Plus', 'music/epic-sunrise.mp3', 165, 'epic'),
  ('Late Night Drive', 'Neon', 'music/late-night-drive.mp3', 220, 'moody')
on conflict do nothing;
