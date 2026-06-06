-- ================================================================
-- SYNC2VA TRAINING PORTAL — SUPABASE SCHEMA
-- Run this entire file in your Supabase SQL Editor once.
-- ================================================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ── 1. ADMINS ──────────────────────────────────────────────────
create table if not exists admins (
  id           uuid primary key default uuid_generate_v4(),
  email        text unique not null,
  password     text not null,          -- store bcrypt hash in production
  name         text not null,
  super_admin  boolean default false,
  created_at   timestamptz default now()
);

-- Insert the super admin account (password stored as plain text for now;
-- your developer should hash with bcrypt before going live)
insert into admins (email, password, name, super_admin)
values ('johnrey@sync2va.com', 'Password123!', 'John Rey', true)
on conflict (email) do nothing;

-- ── 2. STUDENTS ────────────────────────────────────────────────
create table if not exists students (
  id               uuid primary key default uuid_generate_v4(),
  name             text not null,
  email            text unique not null,
  phone            text not null,
  course           text not null,
  password         text not null,      -- bcrypt hash in production
  has_watched      boolean default false,
  watched_seconds  integer default 0,
  video_completed  boolean default false,
  fb_page_opened   boolean default false,
  fb_clicked_at    timestamptz,
  last_page_seen   text,
  coupon_seen_at   timestamptz,
  created_at       timestamptz default now()
);

-- ── 3. BLOCKLIST ───────────────────────────────────────────────
create table if not exists blocklist (
  id          uuid primary key default uuid_generate_v4(),
  email       text unique not null,
  name        text,
  blocked_at  timestamptz default now()
);

-- ── 4. VIDEOS ──────────────────────────────────────────────────
create table if not exists videos (
  id         uuid primary key default uuid_generate_v4(),
  course     text unique not null,
  url        text default '',
  updated_at timestamptz default now()
);

-- Seed one row per course
insert into videos (course, url) values
  ('US Bookkeeping with QuickBooks', ''),
  ('Real Estate VA', ''),
  ('Medical VA', ''),
  ('Australian Bookkeeping VA (Xero)', '')
on conflict (course) do nothing;

-- ── 5. RESET TOKENS ────────────────────────────────────────────
create table if not exists reset_tokens (
  id          uuid primary key default uuid_generate_v4(),
  email       text not null,
  token       text not null,
  is_admin    boolean default false,
  expires_at  timestamptz not null,
  created_at  timestamptz default now()
);

-- ── ROW LEVEL SECURITY ─────────────────────────────────────────
-- Disable RLS for all tables (your app uses the service role key
-- from the backend API — never expose it to the browser).
alter table admins        disable row level security;
alter table students      disable row level security;
alter table blocklist     disable row level security;
alter table videos        disable row level security;
alter table reset_tokens  disable row level security;

-- ── INDEXES ────────────────────────────────────────────────────
create index if not exists idx_students_email      on students(email);
create index if not exists idx_admins_email        on admins(email);
create index if not exists idx_blocklist_email     on blocklist(email);
create index if not exists idx_reset_tokens_email  on reset_tokens(email);
create index if not exists idx_videos_course       on videos(course);
