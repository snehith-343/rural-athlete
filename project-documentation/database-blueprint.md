# RuralAthlete — Database Blueprint

This blueprint is derived strictly from [`schema.sql`](../schema.sql) and verified queries in the HTML/JS source files. Items referenced in frontend code that do not appear in `schema.sql` are explicitly marked as **Missing / Unverified**.

---

## 1. Entity-Relationship Diagram (Verified in `schema.sql`)

```mermaid
erDiagram
    AUTH_USERS {
        uuid id PK
        text email
        jsonb raw_user_meta_data
    }

    PROFILES {
        uuid id PK, FK "references auth.users(id) on delete cascade"
        text full_name
        text email
        text district
        text taluk
        text role "athlete | scout_pending | scout | admin"
        boolean is_approved
        timestamptz created_at
        timestamptz updated_at
    }

    ATHLETE_PROFILES {
        uuid id PK
        uuid user_id UK, FK "references auth.users(id) on delete cascade"
        text full_name
        integer age "8..60"
        text gender "Male | Female | Other"
        text state
        text district
        text taluk
        text village
        text phone
        text sports_category
        text playing_position
        text training_experience
        text achievements
        timestamptz created_at
        timestamptz updated_at
    }

    ASSESSMENTS {
        uuid id PK
        uuid user_id FK "references auth.users(id) on delete cascade"
        text sport
        numeric sprint_100m
        numeric long_jump
        numeric vertical_jump
        numeric endurance_beep
        text sport_specific_metric
        text video_url
        integer talent_score "0..100"
        boolean provisional_score
        text verification_status "Self-Reported | Pending Review | Verified | Rejected"
        text visibility "public | scouts_only | hidden"
        timestamptz created_at
        timestamptz updated_at
    }

    CERTIFICATES {
        uuid id PK
        uuid user_id FK "references auth.users(id) on delete cascade"
        text tournament_name
        text award_title
        text sports_category
        text file_path
        text file_name
        text visibility "public | scout_only"
        text verification_status "Pending | Verified | Rejected"
        uuid verified_by FK "references auth.users(id)"
        timestamptz created_at
    }

    VERIFIED_OPPORTUNITIES {
        uuid id PK
        uuid athlete_id FK "references auth.users(id) on delete cascade"
        uuid scout_id FK "references auth.users(id)"
        text opportunity_title
        text organization
        text status "Confirmed | In Progress | Completed"
        timestamptz confirmed_at
    }

    AUTH_USERS ||--|| PROFILES : "1:1 (id)"
    AUTH_USERS ||--o| ATHLETE_PROFILES : "1:0..1 (user_id unique)"
    AUTH_USERS ||--o{ ASSESSMENTS : "1:N (user_id)"
    AUTH_USERS ||--o{ CERTIFICATES : "1:N owns (user_id)"
    AUTH_USERS ||--o{ CERTIFICATES : "0..N verifies (verified_by)"
    AUTH_USERS ||--o{ VERIFIED_OPPORTUNITIES : "1:N athlete (athlete_id)"
    AUTH_USERS ||--o{ VERIFIED_OPPORTUNITIES : "0..N scout (scout_id)"
```

---

## 2. Table & Column Specifications (`schema.sql`)

### 2.1 `public.profiles`
- **Primary Key:** `id uuid` → `references auth.users(id) on delete cascade`
- **Columns:** `id`, `full_name` (not null), `email` (not null), `district` (`'Dakshina Kannada'`), `taluk` (`'Mangaluru'`), `role` (`'athlete' | 'scout_pending' | 'scout' | 'admin'`, default `'athlete'`), `is_approved` (default `false`), `created_at`, `updated_at`.
- **Used By:**
  - `supabase-config.js` (`ensureProfileExists`)
  - `home.js` (athlete & scout counts)
  - `athlete-dashboard.html` (role & profile display)
  - `scout-dashboard.html` (role & approval status)
  - `admin-dashboard.html` (member directory & scout approval)

### 2.2 `public.athlete_profiles`
- **Primary Key:** `id uuid default gen_random_uuid()`
- **Foreign Key:** `user_id uuid unique not null` → `references auth.users(id) on delete cascade`
- **Columns:** `full_name`, `age` (`8..60`), `gender` (`Male | Female | Other`), `state` (`'Karnataka'`), `district`, `taluk`, `village`, `phone`, `sports_category`, `playing_position`, `training_experience`, `achievements`, `created_at`, `updated_at`.
- **Used By:** `talent-flow.html` (upsert), `home.js` (scouting portal query).

### 2.3 `public.assessments`
- **Primary Key:** `id uuid default gen_random_uuid()`
- **Foreign Key:** `user_id uuid not null` → `references auth.users(id) on delete cascade`
- **Columns:** `sport`, `sprint_100m`, `long_jump`, `vertical_jump`, `endurance_beep`, `sport_specific_metric`, `video_url`, `talent_score` (`0..100`), `provisional_score` (default `true`), `verification_status` (`Self-Reported | Pending Review | Verified | Rejected`), `visibility` (`public | scouts_only | hidden`), `created_at`, `updated_at`.
- **Used By:** `talent-flow.html` (insert), `assessment.html` (insert), `talent-score.html` (select latest), `athlete-dashboard.html` (select history), `home.js` (count & nested select).

### 2.4 `public.certificates`
- **Primary Key:** `id uuid default gen_random_uuid()`
- **Foreign Keys:** `user_id uuid not null` → `auth.users(id) on delete cascade`; `verified_by uuid` → `auth.users(id)`.
- **Columns:** `tournament_name`, `award_title`, `sports_category`, `file_path`, `file_name`, `visibility` (`public | scout_only`), `verification_status` (`Pending | Verified | Rejected`), `verified_by`, `created_at`.
- **Used By:** `upload-certificate.html` (insert & select).

### 2.5 `public.verified_opportunities`
- **Primary Key:** `id uuid default gen_random_uuid()`
- **Foreign Keys:** `athlete_id uuid not null` → `auth.users(id) on delete cascade`; `scout_id uuid` → `auth.users(id)`.
- **Columns:** `opportunity_title`, `organization`, `status` (`Confirmed | In Progress | Completed`), `confirmed_at`.
- **Used By:** `home.js` (counts rows where `status = 'Confirmed'`).

### 2.6 Database Function (`schema.sql`)
- `public.get_platform_metrics()` (`security definer`) — returns JSON with `total_athletes`, `total_scouts`, `verified_opportunities`, `completed_assessments`. Defined in `schema.sql`, **not currently called** by frontend JS (which runs separate `.select(..., { count: 'exact', head: true })` queries instead).

---

## 3. Existing Row Level Security (RLS) Policies (`schema.sql`)

| Table | Operation | Policy Name | Rule |
|---|---|---|---|
| `profiles` | `SELECT` | Public can view approved athletes or basic profiles | `using (true)` |
| `profiles` | `INSERT` | Users can insert their own profile on signup | `with check (auth.uid() = id)` |
| `profiles` | `UPDATE` | Users can update their own permitted fields | `using (auth.uid() = id) with check (auth.uid() = id)` |
| `athlete_profiles` | `SELECT` | Public and scouts can view discoverable athlete profiles | `using (true)` |
| `athlete_profiles` | `INSERT` | Athletes can insert their own athlete profile | `with check (auth.uid() = user_id)` |
| `athlete_profiles` | `UPDATE` | Athletes can update their own athlete profile | `using (auth.uid() = user_id) with check (auth.uid() = user_id)` |
| `assessments` | `SELECT` | Select assessments according to visibility | Owner OR `visibility = 'public'` OR (`visibility = 'scouts_only'` & approved scout/admin in `profiles`) |
| `assessments` | `INSERT` | Athletes can submit assessments | `with check (auth.uid() = user_id)` |
| `assessments` | `UPDATE` | Athletes can update their own unverified assessments | `using (auth.uid() = user_id) with check (auth.uid() = user_id)` |
| `certificates` | `SELECT` | Certificates viewable by owner or authorized users | Owner OR `visibility = 'public'` OR (`visibility = 'scout_only'` & approved scout/admin in `profiles`) |
| `certificates` | `INSERT` | Users can upload certificate records | `with check (auth.uid() = user_id)` |
| `verified_opportunities` | `SELECT` | Verified opportunities are visible to all for platform statistics | `using (true)` |

---

## 4. Missing, Mismatched, or Unverified Database Items

1. **Embedded Join Relationship (`home.js` line 238–241):**
   `home.js` runs `.from('athlete_profiles').select('..., assessments ( talent_score, verification_status, visibility )')`. In `schema.sql`, `athlete_profiles` and `assessments` both reference `auth.users(id)`, **not each other**. Without a direct FK between `athlete_profiles.user_id` and `assessments.user_id` in the live database, PostgREST returns a relationship error and `home.js` shows `0 candidates found`.
2. **Upsert Conflict Target in `talent-flow.html` (line 648):**
   `talent-flow.html` calls `.from('athlete_profiles').upsert({ user_id: userId, ... })` without `{ onConflict: 'user_id' }`. Because `athlete_profiles` has a surrogate PK `id` and a separate `unique` constraint on `user_id`, calling `upsert` without `onConflict: 'user_id'` can fail with a unique violation on a second submission.
3. **Admin Update Policy on `profiles`:**
   `schema.sql` has no `UPDATE` policy allowing `role = 'admin'` users to update another user's `role` / `is_approved` in `admin-dashboard.html`.
4. **Role Escalation Guard on `profiles`:**
   `schema.sql` line 40 contains a comment about preventing role/approval self-escalation, but the `UPDATE` policy currently allows a user to update any column on their own row (`role`, `is_approved`) if no trigger or column restriction exists in the live DB.
5. **Sensitive Fields Exposed by `using (true)`:**
   - `profiles` exposes `email` via `using (true)`.
   - `athlete_profiles` exposes `phone` and `village` via `using (true)` even though `talent-flow.html` states phone numbers are never published to public search results.
6. **Auth Trigger & Storage Policies Not in `schema.sql`:**
   - No `on_auth_user_created` Postgres trigger is defined in `schema.sql` (handled client-side via `ensureProfileExists()` when session is active).
   - Storage bucket `'certificates'` and its `storage.objects` RLS policies are referenced in `upload-certificate.html` but are not defined in `schema.sql` and cannot be verified locally.
7. **Live Supabase State:**
   Whether the live Supabase project (`rufwicjnomnbkwpdryxo`) has additional triggers, FKs, or policies beyond `schema.sql` cannot be verified from workspace files alone.
