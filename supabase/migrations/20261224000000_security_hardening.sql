-- =====================================================================
-- EcoTrack — Non-Destructive Security Hardening Migration
-- File:    20261224000000_security_hardening.sql
-- Target:  Supabase project ldmwbxqjpunbuzxxpzkv
--
-- STATUS:  FOR MANUAL REVIEW & APPROVAL ONLY.
--          Do NOT run automatically. Review every statement before
--          executing in Supabase Dashboard -> SQL Editor.
--
-- WHAT THIS DOES (strictly additive / non-destructive):
--   1. Revokes inherited/broad UPDATE privileges on public.profiles from
--      public, anon, and authenticated, then grants UPDATE strictly on
--      (name, timezone) to authenticated.
--   2. Revokes all default/inherited privileges on public.feedback_admins
--      from public, anon, and authenticated, then grants SELECT only to
--      authenticated (RLS further restricts rows to user_id = auth.uid()).
--   3. Revokes all default/inherited privileges on public.user_feedback
--      from public, anon, and authenticated, then re-grants only the
--      minimum required privileges (no table-level UPDATE or TRUNCATE).
--   4. Revokes default PUBLIC/anon EXECUTE privileges on the four
--      feedback-related SECURITY DEFINER RPCs and grants EXECUTE only
--      to authenticated (add_feedback_admin_by_email remains restricted
--      to postgres/service_role).
--   5. Adds maximum-length and basic email-format CHECK constraints to
--      public.user_feedback using NOT VALID so existing rows are never
--      deleted or blocked while all NEW inserts are validated.
--
-- NON-REGRESSION GUARANTEE:
--   - Does NOT drop any table or delete any row.
--   - Does NOT remove any user account, assessment history, or streak.
--   - Does NOT disable RLS or alter existing RLS ownership rules.
--   - Safe to run more than once (idempotent).
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Restrict column-level UPDATE grants on public.profiles
--    Users may update only their display name and timezone.
--    Server-side handle_new_user() and ensure_personal_rows() run as
--    SECURITY DEFINER; et_profiles_touch trigger still updates updated_at.
-- ---------------------------------------------------------------------
revoke update on public.profiles from public, anon, authenticated;
grant update (name, timezone) on public.profiles to authenticated;

-- ---------------------------------------------------------------------
-- 2. Lock down table-level privileges on public.feedback_admins
--    Prevents inherited INSERT/UPDATE/DELETE/TRUNCATE privileges
--    (note: PostgreSQL RLS does not block TRUNCATE).
-- ---------------------------------------------------------------------
revoke all on public.feedback_admins from public, anon, authenticated;
grant select on public.feedback_admins to authenticated;

-- ---------------------------------------------------------------------
-- 3. Lock down table-level privileges on public.user_feedback
--    Re-grants strictly INSERT for anon, and INSERT/SELECT/DELETE +
--    column-scoped UPDATE (status) for authenticated.
-- ---------------------------------------------------------------------
revoke all on public.user_feedback from public, anon, authenticated;
grant insert on public.user_feedback to anon, authenticated;
grant select, delete on public.user_feedback to authenticated;
grant update (status) on public.user_feedback to authenticated;

-- ---------------------------------------------------------------------
-- 4. Restrict EXECUTE privileges on feedback SECURITY DEFINER functions
--    Removes default PUBLIC/anon EXECUTE access while keeping
--    authenticated access intact for RLS and the admin portal.
-- ---------------------------------------------------------------------
revoke all on function public.is_feedback_admin() from public, anon;
grant execute on function public.is_feedback_admin() to authenticated;

revoke all on function public.check_is_feedback_admin() from public, anon;
grant execute on function public.check_is_feedback_admin() to authenticated;

revoke all on function public.update_feedback_status(uuid, text) from public, anon;
grant execute on function public.update_feedback_status(uuid, text) to authenticated;

revoke all on function public.get_feedback_admin_summary() from public, anon;
grant execute on function public.get_feedback_admin_summary() to authenticated;

-- Keep admin-assignment helper strictly restricted to postgres/service_role
revoke execute on function public.add_feedback_admin_by_email(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 5. Add defensive max-length and email-format constraints to user_feedback
--    Using NOT VALID preserves existing rows while enforcing limits on
--    all new writes.
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_constraint
     where conname = 'user_feedback_name_max_len'
       and conrelid = 'public.user_feedback'::regclass
  ) then
    alter table public.user_feedback
      add constraint user_feedback_name_max_len
      check (char_length(name) <= 120) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
     where conname = 'user_feedback_email_format_check'
       and conrelid = 'public.user_feedback'::regclass
  ) then
    alter table public.user_feedback
      add constraint user_feedback_email_format_check
      check (
        char_length(email) <= 254
        and email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$'
      ) not valid;
  end if;

  if not exists (
    select 1 from pg_constraint
     where conname = 'user_feedback_message_max_len'
       and conrelid = 'public.user_feedback'::regclass
  ) then
    alter table public.user_feedback
      add constraint user_feedback_message_max_len
      check (char_length(message) <= 5000) not valid;
  end if;
end $$;

commit;

-- =====================================================================
-- READ-ONLY VERIFICATION QUERIES (run after executing above)
-- =====================================================================
-- 1. Effective table-level privileges (confirm NO TRUNCATE / broad UPDATE):
--    select table_name, grantee, privilege_type
--      from information_schema.table_privileges
--     where table_schema = 'public'
--       and table_name in (
--         'profiles', 'assessments', 'challenges',
--         'user_challenges', 'streaks', 'user_feedback', 'feedback_admins'
--       )
--       and grantee in ('PUBLIC', 'anon', 'authenticated')
--     order by table_name, grantee, privilege_type;
--
-- 2. Effective column-level UPDATE privileges on profiles & user_feedback:
--    select table_name, column_name, grantee, privilege_type
--      from information_schema.column_privileges
--     where table_schema = 'public'
--       and table_name in ('profiles', 'user_feedback')
--       and grantee in ('PUBLIC', 'anon', 'authenticated')
--       and privilege_type = 'UPDATE'
--     order by table_name, grantee, column_name;
--
-- 3. Confirm RLS is enabled on all application tables:
--    select schemaname, tablename, rowsecurity
--      from pg_tables
--     where schemaname = 'public'
--       and tablename in (
--         'profiles', 'assessments', 'challenges',
--         'user_challenges', 'streaks', 'user_feedback', 'feedback_admins'
--       )
--     order by tablename;
--
-- 4. Inventory active RLS policies (verify no leftover permissive policies):
--    select tablename, policyname, roles, cmd, qual, with_check
--      from pg_policies
--     where schemaname = 'public'
--     order by tablename, policyname;
--
-- 5. Confirm SECURITY DEFINER functions and EXECUTE grants:
--    select p.proname as function_name,
--           pg_get_function_identity_arguments(p.oid) as args,
--           p.prosecdef as security_definer,
--           p.proconfig as config,
--           r.grantee,
--           r.privilege_type
--      from pg_proc p
--      join pg_namespace n on n.oid = p.pronamespace
--      left join information_schema.routine_privileges r
--        on r.routine_schema = n.nspname
--       and r.routine_name = p.proname
--     where n.nspname = 'public'
--       and p.proname in (
--         'is_feedback_admin', 'check_is_feedback_admin',
--         'update_feedback_status', 'get_feedback_admin_summary',
--         'add_feedback_admin_by_email', 'handle_new_user',
--         'ensure_personal_rows', 'get_community_stats',
--         'get_today_challenge', 'get_my_dashboard',
--         'get_my_history', 'complete_daily_challenge',
--         'expire_stale_challenges'
--       )
--     order by p.proname, r.grantee;
--
-- 6. Check inherited role memberships for anon / authenticated:
--    select r.rolname as role_name, m.rolname as member_of
--      from pg_auth_members am
--      join pg_roles r on r.oid = am.member
--      join pg_roles m on m.oid = am.roleid
--     where r.rolname in ('anon', 'authenticated')
--     order by r.rolname, m.rolname;
--
-- 7. Optional (only after checking existing feedback rows pass):
--    alter table public.user_feedback validate constraint user_feedback_name_max_len;
--    alter table public.user_feedback validate constraint user_feedback_email_format_check;
--    alter table public.user_feedback validate constraint user_feedback_message_max_len;
