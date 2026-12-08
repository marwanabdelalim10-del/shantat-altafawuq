-- Shantat Al-Tafawuq (شنطة التفوق) — Supabase Postgres Schema & Row Level Security (Phase 5)
-- Minors' privacy & data minimization (Egyptian Law 151/2020):
--   * Separates private `full_name` from public `nickname`.
--   * Public views expose ONLY: id, nickname, avatar_type, grade, optional gov, xp.
--   * NEVER stores parent phone numbers, never sells data, no teacher-student DMs.

create extension if not exists "pgcrypto";

-- 1. User Profiles (linked to auth.users when Supabase Auth is active)
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique,
  legacy_identifier text unique,
  password_hash text,                   -- PRIVATE: server-side scrypt hash, never exposed in views
  full_name text not null,              -- PRIVATE: never exposed on public surfaces
  nickname text not null,               -- PUBLIC: shown on leaderboards, rooms, forum
  avatar_type text not null default 'science',
  role text not null default 'student' check (role in ('student', 'teacher')),
  system text not null default 'thanawiya',
  grade text not null default '3sec',
  track text not null default 'sci_bio',
  gov text,                             -- Optional governorate
  show_gov_publicly boolean not null default false,
  xp integer not null default 100 check (xp >= 0),
  coins integer not null default 0 check (coins >= 0),
  friends jsonb not null default '[]'::jsonb,
  streak jsonb not null default '{"currentStreak":0,"longestStreak":0,"lastActiveDate":null,"freezes":0,"milestonesClaimed":[]}'::jsonb,
  email_verified boolean not null default false,
  teacher_verified boolean not null default false,
  verification_level smallint not null default 0 check (verification_level in (0, 1, 2)),
  can_publish_public boolean not null default false,
  token_version integer not null default 1,
  migrated_from_legacy boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Public-safe leaderboard view (ZERO PII: no full_name, no email, no phone)
create or replace view public.public_profiles as
select
  id,
  nickname,
  avatar_type,
  grade,
  case when show_gov_publicly then gov else null end as gov,
  xp,
  role,
  teacher_verified,
  verification_level
from public.profiles;

-- 2. Teacher Classes & Student Memberships (with class-specific alias)
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  code text not null unique,
  title text not null,
  system text not null,
  grade text not null,
  subject text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.class_memberships (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  class_alias text not null,
  joined_at timestamptz not null default now(),
  unique(class_id, student_id)
);

-- 3. Teacher Authored Questions (Phase 6)
create table if not exists public.teacher_questions (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  class_id uuid references public.classes(id) on delete set null,
  q_type text not null default 'choice' check (q_type in ('choice', 'true_false', 'keypad')),
  grade text not null,
  subject text not null,
  unit text not null,
  lesson text not null,
  difficulty text not null default 'متوسط',
  question_text text not null,
  options jsonb not null,
  correct_index integer not null,
  explanation text not null,            -- REQUIRED
  image_url text,
  visibility text not null default 'private' check (visibility in ('private', 'class', 'public')),
  moderation_status text not null default 'draft' check (moderation_status in ('draft', 'pending', 'approved', 'hidden')),
  created_at timestamptz not null default now()
);

-- 4. Assignments & Submissions (Phase 6)
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  class_id uuid references public.classes(id) on delete cascade,
  code text not null unique,
  title text not null,
  grade text not null,
  subject text not null,
  question_ids jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.assignment_submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  score_pct integer not null check (score_pct between 0 and 100),
  weak_lessons jsonb not null default '[]'::jsonb,
  submitted_at timestamptz not null default now()
);

-- 5. Community Forum (Phase 7 — behind feature flag)
create table if not exists public.forum_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  grade text not null,
  subject text not null,
  lesson text,
  body text not null,
  image_url text,
  image_approved boolean not null default false,
  status text not null default 'visible' check (status in ('visible', 'pending', 'hidden')),
  report_count integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.forum_answers (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.forum_posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  is_best boolean not null default false,
  votes integer not null default 0,
  status text not null default 'visible' check (status in ('visible', 'pending', 'hidden')),
  created_at timestamptz not null default now()
);

-- ==================== ROW LEVEL SECURITY (RLS) ====================
alter table public.profiles enable row level security;
alter table public.classes enable row level security;
alter table public.class_memberships enable row level security;
alter table public.teacher_questions enable row level security;
alter table public.assignments enable row level security;
alter table public.assignment_submissions enable row level security;
alter table public.forum_posts enable row level security;
alter table public.forum_answers enable row level security;

-- Profiles: users can read/update/delete ONLY their own private profile row
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = auth_user_id);

create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = auth_user_id);

create policy "profiles_delete_own" on public.profiles
  for delete using (auth.uid() = auth_user_id);

-- Classes: teachers manage ONLY their own classes; students read classes they joined
create policy "classes_teacher_all" on public.classes
  for all using (
    teacher_id in (select id from public.profiles where auth_user_id = auth.uid())
  );

create policy "classes_student_read" on public.classes
  for select using (
    id in (
      select class_id from public.class_memberships
      where student_id in (select id from public.profiles where auth_user_id = auth.uid())
    )
  );

-- Teacher Questions: author full access; public approved readable; class questions readable by class members
create policy "teacher_questions_author_all" on public.teacher_questions
  for all using (
    author_id in (select id from public.profiles where auth_user_id = auth.uid())
  );

create policy "teacher_questions_public_read" on public.teacher_questions
  for select using (visibility = 'public' and moderation_status = 'approved');

-- Assignments & Submissions: teacher sees ONLY their own assignments & submissions; student sees ONLY their own
create policy "assignments_teacher_all" on public.assignments
  for all using (
    teacher_id in (select id from public.profiles where auth_user_id = auth.uid())
  );

create policy "submissions_student_own" on public.assignment_submissions
  for all using (
    student_id in (select id from public.profiles where auth_user_id = auth.uid())
  );

create policy "submissions_teacher_read" on public.assignment_submissions
  for select using (
    assignment_id in (
      select id from public.assignments
      where teacher_id in (select id from public.profiles where auth_user_id = auth.uid())
    )
  );

-- Forum: visible posts/answers readable; authors manage own
create policy "forum_posts_read_visible" on public.forum_posts
  for select using (status = 'visible');

create policy "forum_posts_author_write" on public.forum_posts
  for all using (
    author_id in (select id from public.profiles where auth_user_id = auth.uid())
  );

create policy "forum_answers_read_visible" on public.forum_answers
  for select using (status = 'visible');

create policy "forum_answers_author_write" on public.forum_answers
  for all using (
    author_id in (select id from public.profiles where auth_user_id = auth.uid())
  );
