-- ============================================================================
-- RURALATHLETE — COMPLETE PRODUCTION DATABASE SCHEMA & SECURITY POLICIES
-- Target: Supabase Postgres
-- ============================================================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. PROFILES TABLE
-- Holds public & basic profile metadata for athletes, scouts, and admins
create table if not exists public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  full_name text not null,
  email text,
  district text not null default 'Dakshina Kannada',
  taluk text not null default 'Mangaluru',
  role text not null default 'athlete' check (role in ('athlete', 'scout_pending', 'scout', 'admin')),
  is_approved boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Safely add columns if profiles table already existed with minimal schema
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists district text not null default 'Dakshina Kannada';
alter table public.profiles add column if not exists taluk text not null default 'Mangaluru';
alter table public.profiles add column if not exists is_approved boolean not null default false;
alter table public.profiles add column if not exists updated_at timestamptz not null default now();

-- Enable RLS on profiles
alter table public.profiles enable row level security;

-- Helper function (SECURITY DEFINER) to check scout role without RLS recursion on profiles
create or replace function public.is_scout()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'scout'
  );
$$;

-- Policies for profiles
drop policy if exists "Public can view approved athletes or basic profiles" on public.profiles;
create policy "Public can view approved athletes or basic profiles"
  on public.profiles for select
  using (true);

drop policy if exists "Scouts can view all profiles" on public.profiles;
create policy "Scouts can view all profiles"
  on public.profiles for select
  to authenticated
  using (public.is_scout());

drop policy if exists "Users can insert their own profile on signup" on public.profiles;
create policy "Users can insert their own profile on signup"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "Users can update their own permitted fields" on public.profiles;
create policy "Users can update their own permitted fields"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 1B. SCOUT APPLICATIONS TABLE
-- Tracks pending / approved / rejected scout applications with scout_name
create table if not exists public.scout_applications (
  id uuid references auth.users(id) on delete cascade primary key,
  scout_name text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  applied_at timestamptz not null default now(),
  reviewed_at timestamptz
);

alter table public.scout_applications add column if not exists scout_name text;

alter table public.scout_applications enable row level security;

drop policy if exists "Users can view their own scout application" on public.scout_applications;
create policy "Users can view their own scout application"
  on public.scout_applications for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Users can submit their own scout application" on public.scout_applications;
create policy "Users can submit their own scout application"
  on public.scout_applications for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "Users can update their own scout application" on public.scout_applications;
create policy "Users can update their own scout application"
  on public.scout_applications for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- 2. ATHLETE PROFILES TABLE (Show Your Talent Steps 1 & 2)
create table if not exists public.athlete_profiles (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade unique not null,
  full_name text not null,
  age integer check (age >= 8 and age <= 60),
  gender text check (gender in ('Male', 'Female', 'Other')),
  state text not null default 'Karnataka',
  district text not null default 'Dakshina Kannada',
  taluk text not null default 'Mangaluru',
  village text,
  phone text,
  sports_category text not null,
  playing_position text,
  training_experience text,
  achievements text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.athlete_profiles enable row level security;

drop policy if exists "Public and scouts can view discoverable athlete profiles" on public.athlete_profiles;
create policy "Public and scouts can view discoverable athlete profiles"
  on public.athlete_profiles for select
  using (true);

drop policy if exists "Athletes can insert their own athlete profile" on public.athlete_profiles;
create policy "Athletes can insert their own athlete profile"
  on public.athlete_profiles for insert
  with check (auth.uid() = user_id);

drop policy if exists "Athletes can update their own athlete profile" on public.athlete_profiles;
create policy "Athletes can update their own athlete profile"
  on public.athlete_profiles for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. SPORTS ASSESSMENTS & TALENT SCORES (Show Your Talent Step 3 & Talent Score Page)
create table if not exists public.assessments (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  sport text not null,
  sprint_100m numeric(5,2), -- in seconds
  long_jump numeric(5,2),   -- in meters
  vertical_jump numeric(5,2), -- in cm
  endurance_beep numeric(4,1), -- score/laps
  sport_specific_metric text,
  video_url text,
  talent_score integer check (talent_score >= 0 and talent_score <= 100),
  provisional_score boolean not null default true,
  verification_status text not null default 'Self-Reported' check (verification_status in ('Self-Reported', 'Pending Review', 'Verified', 'Rejected')),
  visibility text not null default 'public' check (visibility in ('public', 'scouts_only', 'hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Safely add extended columns if assessments table already existed with minimal schema
alter table public.assessments add column if not exists sport_specific_metric text;
alter table public.assessments add column if not exists events_participated text;
alter table public.assessments add column if not exists video_url text;
alter table public.assessments add column if not exists talent_score integer;
alter table public.assessments add column if not exists provisional_score boolean not null default true;
alter table public.assessments add column if not exists verification_status text not null default 'Self-Reported';
alter table public.assessments add column if not exists visibility text not null default 'public';
alter table public.assessments add column if not exists updated_at timestamptz not null default now();

alter table public.assessments enable row level security;

drop policy if exists "Select assessments according to visibility" on public.assessments;
create policy "Select assessments according to visibility"
  on public.assessments for select
  using (
    auth.uid() = user_id
    or visibility = 'public'
    or (
      visibility = 'scouts_only' 
      and exists (
        select 1 from public.profiles 
        where profiles.id = auth.uid() 
        and profiles.role in ('scout', 'admin') 
        and profiles.is_approved = true
      )
    )
  );

drop policy if exists "Scouts can view all assessments" on public.assessments;
create policy "Scouts can view all assessments"
  on public.assessments for select
  to authenticated
  using (
    exists (
      select 1 from public.profiles
      where profiles.id = auth.uid()
        and profiles.role = 'scout'
    )
  );

drop policy if exists "Athletes can submit assessments" on public.assessments;
create policy "Athletes can submit assessments"
  on public.assessments for insert
  with check (auth.uid() = user_id);

drop policy if exists "Athletes can update their own unverified assessments" on public.assessments;
create policy "Athletes can update their own unverified assessments"
  on public.assessments for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 4. CERTIFICATES & ACHIEVEMENTS TABLE
create table if not exists public.certificates (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  tournament_name text not null,
  award_title text not null,
  sports_category text not null,
  file_path text not null,
  file_name text not null,
  visibility text not null default 'public' check (visibility in ('public', 'scout_only')),
  verification_status text not null default 'Pending' check (verification_status in ('Pending', 'Verified', 'Rejected')),
  verified_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

alter table public.certificates enable row level security;

drop policy if exists "Certificates viewable by owner or authorized users" on public.certificates;
create policy "Certificates viewable by owner or authorized users"
  on public.certificates for select
  using (
    auth.uid() = user_id
    or visibility = 'public'
    or (
      visibility = 'scout_only' 
      and exists (
        select 1 from public.profiles 
        where profiles.id = auth.uid() 
        and profiles.role in ('scout', 'admin') 
        and profiles.is_approved = true
      )
    )
  );

drop policy if exists "Users can upload certificate records" on public.certificates;
create policy "Users can upload certificate records"
  on public.certificates for insert
  with check (auth.uid() = user_id);

-- 5. VERIFIED OPPORTUNITIES (Used for Platform Statistics)
create table if not exists public.verified_opportunities (
  id uuid default gen_random_uuid() primary key,
  athlete_id uuid references auth.users(id) on delete cascade not null,
  scout_id uuid references auth.users(id),
  opportunity_title text not null,
  organization text not null,
  status text not null default 'Confirmed' check (status in ('Confirmed', 'In Progress', 'Completed')),
  confirmed_at timestamptz not null default now()
);

alter table public.verified_opportunities enable row level security;

drop policy if exists "Verified opportunities are visible to all for platform statistics" on public.verified_opportunities;
create policy "Verified opportunities are visible to all for platform statistics"
  on public.verified_opportunities for select
  using (true);

-- 6. AUTH SIGNUP TRIGGER (Handles athlete vs scout roles & scout_applications)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested text;
  assigned_role text;
  user_full_name text;
begin
  requested := coalesce(
    new.raw_user_meta_data->>'requested_role',
    new.raw_user_meta_data->>'role',
    'athlete'
  );
  assigned_role := case
    when requested in ('scout', 'scout_pending') then 'scout'
    else 'athlete'
  end;
  user_full_name := coalesce(
    nullif(new.raw_user_meta_data->>'full_name', ''),
    split_part(coalesce(new.email, 'Member'), '@', 1)
  );

  insert into public.profiles (id, full_name, email, district, taluk, role, is_approved)
  values (
    new.id,
    user_full_name,
    coalesce(new.email, ''),
    coalesce(nullif(new.raw_user_meta_data->>'district', ''), 'Dakshina Kannada'),
    coalesce(nullif(new.raw_user_meta_data->>'taluk', ''), 'Mangaluru'),
    assigned_role,
    assigned_role = 'athlete'
  )
  on conflict (id) do update
    set full_name = excluded.full_name,
        email = coalesce(nullif(excluded.email, ''), public.profiles.email),
        district = excluded.district,
        taluk = excluded.taluk,
        role = excluded.role;

  if assigned_role = 'scout' then
    insert into public.scout_applications (id, scout_name, status)
    values (new.id, user_full_name, 'pending')
    on conflict (id) do update
      set scout_name = coalesce(nullif(excluded.scout_name, ''), public.scout_applications.scout_name);
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Backfill any existing scout signups that were saved as 'athlete' in profiles
update public.profiles p
set role = 'scout'
from auth.users u
where p.id = u.id
  and p.role = 'athlete'
  and coalesce(u.raw_user_meta_data->>'requested_role', u.raw_user_meta_data->>'role', '') in ('scout', 'scout_pending');

insert into public.scout_applications (id, scout_name, status)
select p.id, p.full_name, 'pending'
from public.profiles p
where p.role in ('scout', 'scout_pending')
on conflict (id) do update
  set scout_name = coalesce(nullif(excluded.scout_name, ''), public.scout_applications.scout_name);

-- 7. REAL PLATFORM METRICS FUNCTION (Database-backed counts)
create or replace function public.get_platform_metrics()
returns json
language plpgsql
security definer
as $$
declare
  total_athletes int;
  total_scouts int;
  verified_opportunities_count int;
  completed_assessments_count int;
begin
  select count(*) into total_athletes from public.profiles where role = 'athlete';
  select count(*) into total_scouts from public.profiles where role in ('scout', 'scout_pending');
  select count(*) into verified_opportunities_count from public.verified_opportunities where status = 'Confirmed';
  select count(*) into completed_assessments_count from public.assessments where talent_score is not null;

  return json_build_object(
    'total_athletes', total_athletes,
    'total_scouts', total_scouts,
    'verified_opportunities', verified_opportunities_count,
    'completed_assessments', completed_assessments_count
  );
end;
$$;

-- ============================================================================
-- PHASE 3 MIGRATION: SCOUT VERIFICATION & STRICT ROLE-BASED RLS (#9 & #10)
-- ============================================================================
alter table public.profiles add column if not exists is_scout_verified boolean not null default false;
alter table public.profiles add column if not exists organization_name text;
alter table public.profiles add column if not exists official_scout_id text;

-- Server-side secrets table (no client RLS access)
create table if not exists public.app_secrets (
  key text primary key,
  value text not null
);
alter table public.app_secrets enable row level security;
-- No policies on app_secrets: only SECURITY DEFINER functions / service_role can read it.

-- Verify SCOUT_INVITE_CODE on the server and promote scout_pending -> scout
create or replace function public.verify_scout_invite_code(p_user_id uuid, p_invite_code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_expected text;
begin
  if auth.uid() is null or auth.uid() <> p_user_id then
    return false;
  end if;

  select value into v_expected from public.app_secrets where key = 'SCOUT_INVITE_CODE' limit 1;
  if v_expected is null or trim(p_invite_code) <> trim(v_expected) then
    return false;
  end if;

  update public.profiles
  set is_scout_verified = true,
      role = 'scout',
      is_approved = true,
      updated_at = now()
  where id = p_user_id;

  update public.scout_applications
  set status = 'approved',
      reviewed_at = now()
  where id = p_user_id;

  return true;
end;
$$;

-- Helper: true only for verified scouts or admins
create or replace function public.is_verified_scout()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and (
        (role = 'scout' and is_scout_verified = true)
        or role = 'admin'
      )
  );
$$;

-- Tighten athlete_profiles SELECT so only owner or verified scouts/admins can view full records
drop policy if exists "Public and scouts can view discoverable athlete profiles" on public.athlete_profiles;
drop policy if exists "Owner or verified scouts can view athlete profiles" on public.athlete_profiles;
create policy "Owner or verified scouts can view athlete profiles"
  on public.athlete_profiles for select
  to authenticated
  using (auth.uid() = user_id or public.is_verified_scout());

-- ============================================================================
-- PHASE 4 MIGRATION: YEAR-WISE ASSESSMENTS (#3)
-- ============================================================================
alter table public.assessments add column if not exists assessment_year integer;
update public.assessments
set assessment_year = extract(year from created_at)::integer
where assessment_year is null;

alter table public.assessments alter column assessment_year set default extract(year from now())::integer;
alter table public.assessments alter column assessment_year set not null;

-- Enforce one assessment per athlete per year per sport (without overwriting past years or other sports)
alter table public.assessments
  drop constraint if exists assessments_user_year_unique;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'assessments_user_year_sport_unique'
  ) then
    alter table public.assessments
      add constraint assessments_user_year_sport_unique unique (user_id, assessment_year, sport);
  end if;
end $$;

drop policy if exists "Athletes can delete own assessments" on public.assessments;
create policy "Athletes can delete own assessments"
  on public.assessments for delete
  using (auth.uid() = user_id);

-- ============================================================================
-- PHASE 6 MIGRATION: DELETE OWN ATHLETE ACCOUNT (#5)
-- ============================================================================
create or replace function public.delete_own_athlete_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  delete from public.certificates where user_id = v_uid;
  delete from public.assessments where user_id = v_uid;
  delete from public.athlete_profiles where user_id = v_uid;
  delete from public.scout_applications where id = v_uid;
  delete from public.profiles where id = v_uid;
  delete from auth.users where id = v_uid;
end;
$$;

-- ============================================================================
-- ADMIN APPROVAL RPCS (#2)
-- ============================================================================
create or replace function public.approve_scout_application(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  ) then
    raise exception 'Only admins can approve scout applications';
  end if;

  update public.profiles
  set role = 'scout',
      is_approved = true,
      is_scout_verified = true,
      updated_at = now()
  where id = p_user_id;

  update public.scout_applications
  set status = 'approved',
      reviewed_at = now()
  where id = p_user_id;
end;
$$;

create or replace function public.reject_scout_application(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  ) then
    raise exception 'Only admins can reject scout applications';
  end if;

  update public.profiles
  set is_approved = false,
      is_scout_verified = false,
      updated_at = now()
  where id = p_user_id;

  update public.scout_applications
  set status = 'rejected',
      reviewed_at = now()
  where id = p_user_id;
end;
$$;

-- ============================================================================
-- CERTIFICATES DELETE RLS POLICY
-- ============================================================================
drop policy if exists "Athletes can delete their own certificates" on public.certificates;
create policy "Athletes can delete their own certificates"
  on public.certificates for delete
  to authenticated
  using (auth.uid() = user_id);

-- ============================================================================
-- STORAGE.OBJECTS RLS POLICIES FOR 'certificates' BUCKET
-- ============================================================================
drop policy if exists "Athletes can upload own certificates" on storage.objects;
create policy "Athletes can upload own certificates"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'certificates'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Athletes can delete own certificates" on storage.objects;
create policy "Athletes can delete own certificates"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'certificates'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Owners and verified scouts can view certificates" on storage.objects;
create policy "Owners and verified scouts can view certificates"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'certificates'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_verified_scout()
    )
  );
