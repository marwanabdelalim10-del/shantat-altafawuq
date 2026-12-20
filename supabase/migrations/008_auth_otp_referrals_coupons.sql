-- Shantat Al-Tafawuq — Auth OTP, Phone Readiness, Referrals, Coupons & Usage Metrics (008)
-- All sensitive tables (otp_codes, coupons, usage_metrics) have RLS enabled and revoke anon/authenticated access.
-- All reads/writes flow strictly through Vercel serverless routes using SUPABASE_SERVICE_ROLE_KEY.

-- 1. Extend public.profiles with verification, referral, AI bonus credits, and plan fields
alter table if exists public.profiles
  add column if not exists phone_verified boolean not null default false,
  add column if not exists referral_code text unique,
  add column if not exists referred_by text,
  add column if not exists ai_bonus_credits integer not null default 0,
  add column if not exists questions_solved_count integer not null default 0,
  add column if not exists plan_tier text not null default 'free',
  add column if not exists plan_expires_at timestamptz;

-- 2. Hashed single-use OTP codes (email & future phone verification, password reset)
create table if not exists public.otp_codes (
  id uuid primary key default gen_random_uuid(),
  identifier text not null,
  channel text not null check (channel in ('email', 'phone')),
  purpose text not null check (purpose in ('verify_email', 'verify_phone', 'reset_password')),
  code_hash text not null,
  attempts integer not null default 0,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_otp_codes_lookup
  on public.otp_codes (identifier, channel, purpose, expires_at desc);

alter table public.otp_codes enable row level security;
revoke all on public.otp_codes from anon, authenticated;
grant select, insert, update, delete on public.otp_codes to service_role;

-- 3. Discount coupons managed exclusively by verified admins
create table if not exists public.coupons (
  code text primary key,
  discount_type text not null check (discount_type in ('percent', 'fixed')),
  discount_value numeric not null check (discount_value > 0),
  max_uses integer not null default 100,
  used_count integer not null default 0,
  active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.coupons enable row level security;
revoke all on public.coupons from anon, authenticated;
grant select, insert, update, delete on public.coupons to service_role;

-- 4. Daily aggregated AI / TTS usage metrics for Admin Dashboard
create table if not exists public.usage_metrics (
  day date not null,
  metric_key text not null,
  count bigint not null default 0,
  primary key (day, metric_key)
);

alter table public.usage_metrics enable row level security;
revoke all on public.usage_metrics from anon, authenticated;
grant select, insert, update, delete on public.usage_metrics to service_role;
