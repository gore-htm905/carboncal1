-- =====================================================================
-- EcoTrack — Feedback and Review Management Migration
-- File:    20261014120000_user_feedback.sql
-- Target:  Supabase project ldmwbxqjpunbuzxxpzkv
--
-- HOW TO RUN
--   Supabase Dashboard -> SQL Editor -> New query -> paste -> Run.
--   Safe to run more than once (every statement is guarded).
--
-- WHAT THIS DOES
--   1. Creates the dedicated public.user_feedback table for storing reviews,
--      suggestions, and bug reports.
--   2. Creates public.feedback_admins table to securely identify authorized
--      project owners/administrators.
--   3. Enables and configures strict Row Level Security (RLS) on both tables:
--      - Public/anon and authenticated users can INSERT feedback.
--      - Only 'new' status is allowed on insert (prevents client status tampering).
--      - Authenticated users can view only their own feedback.
--      - Anonymous users cannot SELECT any feedback.
--      - Only authorized administrators in public.feedback_admins can view ALL
--        feedback and update review statuses.
--   4. Creates helper RPC functions:
--      - public.is_feedback_admin()
--      - public.check_is_feedback_admin()
--      - public.update_feedback_status()
--      - public.get_feedback_admin_summary()
--      - public.add_feedback_admin_by_email()
--
-- NON-REGRESSION GUARANTEE
--   Does NOT alter, drop, or recreate any existing tables (profiles, assessments,
--   challenges, user_challenges, streaks). All existing policies, triggers,
--   and RPC functions remain untouched.
-- =====================================================================

begin;

create schema if not exists public;

-- ---------------------------------------------------------------------
-- 1. USER FEEDBACK TABLE
-- ---------------------------------------------------------------------
create table if not exists public.user_feedback (
    id          uuid primary key default gen_random_uuid(),
    user_id     uuid references auth.users(id) on delete set null,
    name        text not null,
    email       text not null,
    category    text not null,
    rating      integer not null,
    message     text not null,
    created_at  timestamptz not null default now(),
    status      text not null default 'new',

    -- Constraints
    constraint user_feedback_name_len check (length(trim(name)) >= 2),
    constraint user_feedback_category_check check (category in ('Review', 'Suggestion', 'Bug Report')),
    constraint user_feedback_rating_range check (rating >= 1 and rating <= 5),
    constraint user_feedback_message_len check (length(trim(message)) >= 5),
    constraint user_feedback_status_check check (status in ('new', 'reviewed', 'resolved'))
);

-- Ensure constraints exist if table was already created without them
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'user_feedback_name_len') then
    alter table public.user_feedback add constraint user_feedback_name_len check (length(trim(name)) >= 2);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'user_feedback_category_check') then
    alter table public.user_feedback add constraint user_feedback_category_check check (category in ('Review', 'Suggestion', 'Bug Report'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'user_feedback_rating_range') then
    alter table public.user_feedback add constraint user_feedback_rating_range check (rating >= 1 and rating <= 5);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'user_feedback_message_len') then
    alter table public.user_feedback add constraint user_feedback_message_len check (length(trim(message)) >= 5);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'user_feedback_status_check') then
    alter table public.user_feedback add constraint user_feedback_status_check check (status in ('new', 'reviewed', 'resolved'));
  end if;
end $$;

-- Indexes for performance and filtering
create index if not exists idx_user_feedback_created_at
  on public.user_feedback (created_at desc);

create index if not exists idx_user_feedback_user_id
  on public.user_feedback (user_id)
  where user_id is not null;

create index if not exists idx_user_feedback_status
  on public.user_feedback (status);

create index if not exists idx_user_feedback_category
  on public.user_feedback (category);

-- ---------------------------------------------------------------------
-- 2. FEEDBACK ADMINS TABLE (Owner Authorization)
-- ---------------------------------------------------------------------
create table if not exists public.feedback_admins (
    user_id     uuid primary key references auth.users(id) on delete cascade,
    email       text unique,
    created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 3. ROW-LEVEL SECURITY ENABLING
-- ---------------------------------------------------------------------
alter table public.user_feedback   enable row level security;
alter table public.feedback_admins enable row level security;

-- ---------------------------------------------------------------------
-- 4. ADMIN AUTHORIZATION FUNCTIONS
-- ---------------------------------------------------------------------

-- Internal check if current session belongs to an authorized feedback admin
create or replace function public.is_feedback_admin()
returns boolean
language sql
security definer
set search_path = public, pg_temp
stable
as $$
  select exists (
    select 1
      from public.feedback_admins
     where user_id = auth.uid()
  );
$$;

-- Public callable RPC to check if caller is an admin
create or replace function public.check_is_feedback_admin()
returns boolean
language sql
security definer
set search_path = public, pg_temp
stable
as $$
  select public.is_feedback_admin();
$$;

-- ---------------------------------------------------------------------
-- 5. POLICIES FOR public.feedback_admins
-- ---------------------------------------------------------------------
-- Drop existing policies on feedback_admins to ensure clean state
drop policy if exists feedback_admins_select_own on public.feedback_admins;
create policy feedback_admins_select_own on public.feedback_admins
  for select to authenticated
  using (user_id = auth.uid());

-- No insert/update/delete policies for anon or authenticated:
-- Admins can only be added directly via SQL Editor or by the database superuser.

-- ---------------------------------------------------------------------
-- 6. POLICIES FOR public.user_feedback
-- ---------------------------------------------------------------------
-- Drop existing policies on user_feedback
drop policy if exists user_feedback_insert_anon on public.user_feedback;
drop policy if exists user_feedback_insert_auth on public.user_feedback;
drop policy if exists user_feedback_select_policy on public.user_feedback;
drop policy if exists user_feedback_update_admin on public.user_feedback;
drop policy if exists user_feedback_delete_admin on public.user_feedback;

-- 6.1 INSERT Policy for Anonymous users
-- Allows guest submissions with null user_id and enforced 'new' status
create policy user_feedback_insert_anon on public.user_feedback
  for insert to anon
  with check (
    user_id is null
    and status = 'new'
  );

-- 6.2 INSERT Policy for Authenticated users
-- Must match auth.uid() or be null, with enforced 'new' status
create policy user_feedback_insert_auth on public.user_feedback
  for insert to authenticated
  with check (
    (user_id = auth.uid() or user_id is null)
    and status = 'new'
  );

-- 6.3 SELECT Policy
-- Authenticated users can read their OWN feedback.
-- Authorized administrators (in feedback_admins) can read ALL feedback.
-- Anonymous visitors cannot read any feedback.
create policy user_feedback_select_policy on public.user_feedback
  for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_feedback_admin()
  );

-- 6.4 UPDATE Policy
-- Only authorized feedback administrators can update records (e.g. status)
create policy user_feedback_update_admin on public.user_feedback
  for update to authenticated
  using (
    public.is_feedback_admin()
  )
  with check (
    public.is_feedback_admin()
  );

-- 6.5 DELETE Policy
-- Only authorized feedback administrators can delete records if needed
create policy user_feedback_delete_admin on public.user_feedback
  for delete to authenticated
  using (
    public.is_feedback_admin()
  );

-- ---------------------------------------------------------------------
-- 7. GRANTS & PERMISSIONS
-- ---------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

-- Grants on feedback_admins
grant select on public.feedback_admins to authenticated;
revoke all on public.feedback_admins from anon;

-- Grants on user_feedback
grant insert on public.user_feedback to anon, authenticated;
grant select on public.user_feedback to authenticated;
grant update (status) on public.user_feedback to authenticated;
grant delete on public.user_feedback to authenticated;
revoke all on public.user_feedback from anon;
grant insert on public.user_feedback to anon; -- re-grant only insert to anon

-- Function execution grants
grant execute on function public.is_feedback_admin() to authenticated;
grant execute on function public.check_is_feedback_admin() to authenticated;

-- ---------------------------------------------------------------------
-- 8. SECURE RPC FUNCTIONS FOR OWNER DASHBOARD
-- ---------------------------------------------------------------------

-- 8.1 Status updater RPC with strict authorization
create or replace function public.update_feedback_status(
  p_feedback_id uuid,
  p_status text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_row public.user_feedback%rowtype;
begin
  if not public.is_feedback_admin() then
    raise exception 'Unauthorized: Only feedback administrators can update review status'
      using errcode = '42501';
  end if;

  if p_status not in ('new', 'reviewed', 'resolved') then
    raise exception 'Invalid status. Allowed values: new, reviewed, resolved'
      using errcode = '22023';
  end if;

  update public.user_feedback
     set status = p_status
   where id = p_feedback_id
   returning * into v_row;

  if not found then
    raise exception 'Feedback record not found'
      using errcode = 'P0002';
  end if;

  return to_jsonb(v_row);
end;
$$;
grant execute on function public.update_feedback_status(uuid, text) to authenticated;

-- 8.2 Summary statistics RPC for Admin Header
create or replace function public.get_feedback_admin_summary()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_total int;
  v_new int;
  v_reviewed int;
  v_resolved int;
  v_avg_rating numeric;
begin
  if not public.is_feedback_admin() then
    raise exception 'Unauthorized: Only feedback administrators can view summary statistics'
      using errcode = '42501';
  end if;

  select count(*),
         count(*) filter (where status = 'new'),
         count(*) filter (where status = 'reviewed'),
         count(*) filter (where status = 'resolved'),
         round(coalesce(avg(rating), 0), 2)
    into v_total, v_new, v_reviewed, v_resolved, v_avg_rating
    from public.user_feedback;

  return jsonb_build_object(
    'total', v_total,
    'new', v_new,
    'reviewed', v_reviewed,
    'resolved', v_resolved,
    'avg_rating', v_avg_rating
  );
end;
$$;
grant execute on function public.get_feedback_admin_summary() to authenticated;

-- 8.3 Convenience helper to assign admin role by email (Run only in Supabase SQL Editor)
create or replace function public.add_feedback_admin_by_email(admin_email text)
returns text
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  target_user_id uuid;
begin
  select id into target_user_id from auth.users where lower(email) = lower(trim(admin_email));
  if target_user_id is null then
    return 'User with email "' || admin_email || '" not found in auth.users. Please register the account first.';
  end if;

  insert into public.feedback_admins (user_id, email)
  values (target_user_id, lower(trim(admin_email)))
  on conflict (user_id) do update set email = excluded.email;

  return 'Success: User ' || admin_email || ' (ID: ' || target_user_id || ') is now an authorized feedback administrator.';
end;
$$;
-- Revoke from public/anon/authenticated so only postgres/service_role can run it in SQL editor
revoke execute on function public.add_feedback_admin_by_email(text) from public, anon, authenticated;

commit;
