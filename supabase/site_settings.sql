-- Site-wide on/off switches controlled from the admin panel.
-- Run once in Supabase Dashboard → SQL Editor.
create table if not exists public.site_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);

-- Only the server (service role) reads/writes this table; no public access needed.
alter table public.site_settings enable row level security;

-- Certificates section is hidden on the public site by default.
insert into public.site_settings (key, value)
values ('show_certificates', 'false'::jsonb)
on conflict (key) do nothing;
