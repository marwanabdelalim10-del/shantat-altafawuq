-- Shantat Al-Tafawuq — Permanent Student Scientific Q&A Knowledge Bank (Phase 12c)
-- - Stores anonymized scientific study questions & verified Egyptian-curriculum answers (ZERO PII).
-- - Eliminates duplicate AI calls when multiple students ask the same question.
-- - Feeds the Student Q&A Forum directly with most-asked verified questions (ordered by ask_count).

create table if not exists public.tutor_qa_bank (
  id uuid primary key default gen_random_uuid(),
  qa_key text not null unique,
  grade_id text not null,
  subject_id text not null,
  lesson_title text not null,
  question_text text not null,
  answer_text text not null,
  verified_status text not null default 'auto_verified' check (verified_status in ('auto_verified', 'admin_verified', 'hidden')),
  publish_to_forum boolean not null default true,
  ask_count integer not null default 1 check (ask_count >= 1),
  engine text not null default 'gemini-verified',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_tutor_qa_grade_subject_lesson
  on public.tutor_qa_bank (grade_id, subject_id, lesson_title, ask_count desc);

alter table public.tutor_qa_bank enable row level security;

drop policy if exists "tutor_qa_public_read" on public.tutor_qa_bank;
create policy "tutor_qa_public_read" on public.tutor_qa_bank
  for select using (verified_status <> 'hidden' and publish_to_forum = true);

grant select on public.tutor_qa_bank to anon, authenticated;
grant select, insert, update, delete on public.tutor_qa_bank to service_role;
