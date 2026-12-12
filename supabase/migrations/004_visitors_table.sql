-- Persistent anonymous visitors & guest presence tracking (zero PII: device_id hash + grade + last_seen_at)
create table if not exists public.visitors (
  device_id text primary key,
  grade text not null default '3sec',
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

alter table public.visitors enable row level security;

-- Service role only (server-side API tracks anonymous device counts for Admin Dashboard)
grant select, insert, update, delete on public.visitors to service_role;
