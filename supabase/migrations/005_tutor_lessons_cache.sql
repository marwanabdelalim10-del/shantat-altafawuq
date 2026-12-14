-- Shantat Al-Tafawuq — Canonical Master-Teacher Lesson Cache (Phase 12b)
-- Generates each full lesson ONCE and serves the exact same high-quality
-- explanation to every student forever (zero repeated AI cost, 100% consistency).

create table if not exists public.tutor_lessons (
  lesson_key text primary key,
  grade_id text not null,
  subject_id text not null,
  unit_title text,
  lesson_title text not null,
  version smallint not null default 1,
  engine text not null default 'gemini-master',
  segments jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_tutor_lessons_grade_subject
  on public.tutor_lessons (grade_id, subject_id);

alter table public.tutor_lessons enable row level security;

drop policy if exists "tutor_lessons_public_read" on public.tutor_lessons;
create policy "tutor_lessons_public_read" on public.tutor_lessons
  for select using (true);

grant select on public.tutor_lessons to anon, authenticated;
grant select, insert, update, delete on public.tutor_lessons to service_role;
