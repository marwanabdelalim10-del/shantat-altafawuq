-- Shantat Al-Tafawuq — Phase 2 Security Hardening (007)
-- Drops overly permissive public/anon SELECT policies on public.tutor_lessons and public.tutor_qa_bank.
-- All client reads flow strictly through Vercel serverless routes using SUPABASE_SERVICE_ROLE_KEY.

-- 1. Harden public.tutor_lessons
alter table if exists public.tutor_lessons enable row level security;
drop policy if exists "tutor_lessons_public_read" on public.tutor_lessons;
revoke select on public.tutor_lessons from anon, authenticated;
grant select, insert, update, delete on public.tutor_lessons to service_role;

-- 2. Harden public.tutor_qa_bank
alter table if exists public.tutor_qa_bank enable row level security;
drop policy if exists "tutor_qa_public_read" on public.tutor_qa_bank;
revoke select on public.tutor_qa_bank from anon, authenticated;
grant select, insert, update, delete on public.tutor_qa_bank to service_role;
