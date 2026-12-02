-- Per-guide overrides for the "Try the scraper" box on guide pages (hide it, heading, buttons).
-- Run in the Supabase SQL editor after 0003_roles.sql. Safe to run again.
alter table public.guides add column if not exists cta_box jsonb not null default '{}'::jsonb;
