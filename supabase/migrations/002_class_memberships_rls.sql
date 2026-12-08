-- Add RLS policies for class_memberships (students manage own memberships; teachers read their classes' memberships)
create policy "class_memberships_student_own" on public.class_memberships
  for all using (
    student_id in (select id from public.profiles where auth_user_id = auth.uid())
  );

create policy "class_memberships_teacher_read" on public.class_memberships
  for select using (
    class_id in (
      select id from public.classes
      where teacher_id in (select id from public.profiles where auth_user_id = auth.uid())
    )
  );
