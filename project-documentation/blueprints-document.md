# RuralAthlete — Complete Technical Blueprint Document
**System Version:** 1.0 (Production Blueprint)  
**Target Platform:** RuralAthlete Grassroots Sports Discovery  
**Architecture:** Vanilla HTML5, CSS3, JavaScript (ES6+), Supabase Authentication, PostgreSQL & Storage  
**Document Type:** Formal System Architecture & Database Blueprint Specification  

---

## Table of Contents
1. [End-to-End System Architecture Blueprint](#1-end-to-end-system-architecture-blueprint)
2. [Frontend Component & Asset Manifest](#2-frontend-component--asset-manifest)
3. [Client Modules & Authentication Configuration](#3-client-modules--authentication-configuration)
4. [Data Flow Sequence Blueprints](#4-data-flow-sequence-blueprints)
5. [Database Blueprint & Entity-Relationship Diagram (ERD)](#5-database-blueprint--entity-relationship-diagram-erd)
6. [Complete Schema Specifications & Data Dictionary](#6-complete-schema-specifications--data-dictionary)
7. [Stored Procedures & Database Functions](#7-stored-procedures--database-functions)
8. [Row Level Security (RLS) Policy Audit](#8-row-level-security-rls-policy-audit)
9. [Supabase User Synchronization Analysis & Blueprint](#9-supabase-user-synchronization-analysis--blueprint)

---

## 1. End-to-End System Architecture Blueprint

This blueprint outlines the multi-tiered architecture connecting the client browser layer, external CDN resources, and Supabase cloud services.

```mermaid
graph TB
    subgraph ClientTier ["Client Browser Tier (Static Web Client)"]
        subgraph Pages ["HTML Page Components"]
            Index["index.html (Opening Cinematic Page)"]
            AuthPages["register.html / login.html (Auth Portals)"]
            Hub["home.html (Platform Hub & Scouting)"]
            AssessmentPages["talent-flow.html / talent-score.html"]
            UploadPage["upload-certificate.html (Certificate Upload)"]
            Dashboards["admin-dashboard.html / athlete-dashboard.html / scout-dashboard.html"]
        end

        subgraph CoreScripts ["Client-Side Modules & State"]
            SupaConfig["supabase-config.js\n- createClient initialization\n- requireAuth() session guard\n- getCurrentUser() / signOutUser()"]
            HomeJS["home.js\n- Momentum scroll video lerp\n- Database platform statistics\n- Scouting portal query builder"]
            PageLogic["Inline Page Controllers\n- Step indicators\n- Validation\n- Local flow states"]
        end

        subgraph AssetLayers ["Styles & Media Assets"]
            Stylesheets["style.css (Cinematic & Navigation)\nauth.css (Dark Space Auth Theme)\nhome.css (Hub & Portal Styles)"]
            VideoMedia["earth-background.mp4\nscrolling.mp4\ncenter-character.png"]
        end
    end

    subgraph CDNTier ["External Content Delivery Networks"]
        SupabaseLib["jsdelivr CDN: @supabase/supabase-js@2"]
    end

    subgraph SupabaseCloud ["Supabase Backend as a Service (BaaS) Tier"]
        subgraph AuthCore ["Supabase Identity & Auth Engine"]
            UsersTable["auth.users (Managed Credentials & Metadata)"]
            JWTIssuance["JWT Token Issuance (Access & Refresh Tokens)"]
            SessionManager["Session Persistence (Browser LocalStorage)"]
        end

        subgraph PostgresEngine ["PostgreSQL Relational Database"]
            T_Profiles["public.profiles (User Roles & Scout Approval)"]
            T_Athlete["public.athlete_profiles (Demographics & Sports Details)"]
            T_Assessments["public.assessments (Performance Testing & Scores)"]
            T_Certificates["public.certificates (Sports Award Metadata)"]
            T_Opportunities["public.verified_opportunities (Trial Statistics)"]
            Func_Metrics["get_platform_metrics() (Stored Procedure)"]
        end

        subgraph StorageCore ["Supabase Object Storage"]
            Bucket_Certs["Storage Bucket: 'certificates'\n(Uploaded PDF Tournament Awards)"]
        end

        subgraph SecurityBoundary ["Database Security Policies"]
            RLS_Rules["PostgreSQL Row Level Security (RLS)\n- auth.uid() = user_id\n- Scout visibility checks"]
        end
    end

    %% Wiring
    CoreScripts -->|Imports Library| SupabaseLib
    SupaConfig -->|Initializes Client| SupabaseLib
    AuthPages -->|auth.signUp() / auth.signInWithPassword()| AuthCore
    SupaConfig -->|auth.getSession() / auth.signOut()| AuthCore
    Hub -->|PostgREST Query| PostgresEngine
    AssessmentPages -->|Upsert athlete_profiles & insert assessments| PostgresEngine
    UploadPage -->|Binary PDF Upload| Bucket_Certs
    UploadPage -->|Metadata Insert| PostgresEngine
    Dashboards -->|Select & Update Profiles| PostgresEngine
    PostgresEngine --- SecurityBoundary
```

---

## 2. Frontend Component & Asset Manifest

### 2.1 Complete HTML Page Inventory

| File Path | Functional Purpose | Target Roles | Access Protection | Outbound Links |
| :--- | :--- | :--- | :--- | :--- |
| `index.html` | High-impact cinematic entrance with rotating Earth background | Public visitors | Public | `register.html`, `login.html` |
| `register.html` | Role selection (Athlete vs Scout), user details, password registration | New users | Public | `login.html`, `index.html` |
| `login.html` | Supabase email/password authentication portal | Returning users | Public | `home.html`, `register.html`, `index.html` |
| `home.html` | Main hub: scroll video hero, live metrics, grassroots scouting portal | Authenticated users | Protected (`requireAuth`) | `talent-flow.html`, `talent-score.html`, `upload-certificate.html`, `admin-dashboard.html`, `login.html` |
| `talent-flow.html` | Guided 3-step personal demographics and sports assessment flow | Athletes | Protected (`requireAuth`) | `talent-score.html` |
| `talent-score.html` | Radial dial displaying provisional talent score & individual metrics | Athletes & Scouts | Protected (`requireAuth`) | `home.html`, `upload-certificate.html` |
| `upload-certificate.html` | File dropzone uploading sports awards for official verification | Athletes | Protected (`requireAuth`) | `home.html` |
| `athlete-dashboard.html` | Dedicated athlete account overview and readiness status | Athletes | Protected (`requireAuth`, role: athlete) | `login.html`, `assessment.html` |
| `scout-dashboard.html` | Scout verification status portal (`scout_pending` vs approved) | Coaches & Scouts | Protected (`requireAuth`) | `index.html`, `athlete-dashboard.html`, `login.html` |
| `admin-dashboard.html` | Platform founder directory: user counts, filters, scout approval | Platform Admins | Protected (`requireAuth`) | `home.html` |
| `assessment.html` | Direct physical performance metric entry form | Athletes | Protected (`requireAuth`) | `index.html` |

### 2.2 Stylesheets & Media Inventory

- **`style.css`**: Defines baseline CSS variables, cinematic entrance typography, floating glassmorphic navbars, character glow pedestals, and responsive breakpoints.
- **`auth.css`**: Dedicated dark space styling for authentication pages (`login.html` and `register.html`). Contains video backdrop blur filters, glowing input focus states, role toggles, and alert boxes.
- **`home.css`**: Layout framework for the authenticated platform hub. Implements sticky headers, sliding navigation drawer, video hero sticky container, and candidate discovery cards.
- **`earth-background.mp4` / `assets/earth-background.mp4`**: Ambient planetary backdrop video.
- **`scrolling.mp4` / `assets/scrolling.mp4`**: High-definition football action video synchronized with page scroll depth.
- **`center-character.png`**: Hero athlete graphic showcased on the opening stage.

---

## 3. Client Modules & Authentication Configuration

### 3.1 `supabase-config.js` Architecture

The client configuration module acts as the single point of contact with Supabase:

```javascript
// Endpoint and Public Key Configuration
const SUPABASE_URL = "https://rufwicjnomnbkwpdryxo.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_ExIVpryX9JI_xzO1AIarBg_y4BG-bOF";
```

#### Core Exported Utilities:
1. **`initSupabase()`**: Self-invoking initializer verifying the CDN library `window.supabase.createClient`. Configures automatic session persistence, token refresh, and URL hash session detection.
2. **`requireAuth()`**: Route guard invoked at the top of every protected page. Calls `supabaseClient.auth.getSession()`. If no active user session exists, triggers immediate `window.location.replace("login.html")`.
3. **`getCurrentUser()`**: Resolves the active user object without throwing errors or redirecting, suitable for non-blocking checks.
4. **`signOutUser()`**: Terminates the remote session via `supabaseClient.auth.signOut()`, purges local tokens, and redirects to `login.html`.

---

## 4. Data Flow Sequence Blueprints

### 4.1 Protected Page Initialization & Session Guard

```mermaid
sequenceDiagram
    autonumber
    actor Browser as User Browser
    participant Page as HTML / JS Controller
    participant Config as supabase-config.js
    participant SupaAuth as Supabase Auth Engine
    participant DB as Postgres Database

    Browser->>Page: Navigates to protected page (e.g. home.html)
    Page->>Config: requireAuth()
    Config->>SupaAuth: getSession()
    
    alt Active Session Valid
        SupaAuth-->>Config: Returns Session & User Object
        Config-->>Page: Return user
        Page->>DB: Query user records & platform metrics
        DB-->>Page: Return dataset
        Page->>Browser: Render page contents
    else Session Missing / Expired
        SupaAuth-->>Config: Session null / expired
        Config->>Browser: window.location.replace("login.html")
    end
```

### 4.2 Talent Assessment Submission & Score Calculation

```mermaid
sequenceDiagram
    autonumber
    actor Athlete as Athlete Browser
    participant Flow as talent-flow.html
    participant SupaDB as Supabase Database

    Athlete->>Flow: Submits Step 1 (Personal demographics)
    Flow->>Flow: Validate & buffer to athleteFlowState.personal
    Athlete->>Flow: Submits Step 2 (Sports discipline details)
    Flow->>Flow: Validate & buffer to athleteFlowState.sports
    Athlete->>Flow: Submits Step 3 (Physical test measurements)
    Flow->>Flow: Compute Talent Score Algorithm (Benchmark 0-100)
    
    Flow->>SupaDB: upsert('athlete_profiles', personalDetails)
    SupaDB-->>Flow: 200 OK
    Flow->>SupaDB: insert('assessments', metricsAndScore)
    SupaDB-->>Flow: 201 Created
    
    Flow->>Athlete: Display Success Banner & Redirect to talent-score.html
```

---

## 5. Database Blueprint & Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    auth_users ||--|| profiles : "identifies (1:1)"
    auth_users ||--o| athlete_profiles : "has athlete profile (1:1)"
    auth_users ||--o{ assessments : "submits testing (1:N)"
    auth_users ||--o{ certificates : "uploads awards (1:N)"
    auth_users ||--o{ verified_opportunities : "awarded to (1:N)"
    auth_users ||--o{ certificates : "verified by (scout/admin)"

    auth_users {
        uuid id PK
        string email
        timestamptz created_at
        timestamptz last_sign_in_at
        jsonb raw_user_meta_data
    }

    profiles {
        uuid id PK,FK "references auth.users(id) on delete cascade"
        text full_name "User display name"
        text email "User contact email"
        text district "default 'Dakshina Kannada'"
        text taluk "default 'Mangaluru'"
        text role "check: athlete, scout_pending, scout, admin"
        boolean is_approved "default false"
        timestamptz created_at
        timestamptz updated_at
    }

    athlete_profiles {
        uuid id PK "gen_random_uuid()"
        uuid user_id FK "unique, references auth.users(id) on delete cascade"
        text full_name
        integer age "check: 8 to 60"
        text gender "check: Male, Female, Other"
        text state "default 'Karnataka'"
        text district "default 'Dakshina Kannada'"
        text taluk "default 'Mangaluru'"
        text village
        text phone
        text sports_category
        text playing_position
        text training_experience
        text achievements
        timestamptz created_at
        timestamptz updated_at
    }

    assessments {
        uuid id PK "gen_random_uuid()"
        uuid user_id FK "references auth.users(id) on delete cascade"
        text sport
        numeric sprint_100m "seconds (5,2)"
        numeric long_jump "meters (5,2)"
        numeric vertical_jump "cm (5,2)"
        numeric endurance_beep "laps (4,1)"
        text sport_specific_metric
        text video_url
        integer talent_score "check: 0 to 100"
        boolean provisional_score "default true"
        text verification_status "check: Self-Reported, Pending Review, Verified, Rejected"
        text visibility "check: public, scouts_only, hidden"
        timestamptz created_at
        timestamptz updated_at
    }

    certificates {
        uuid id PK "gen_random_uuid()"
        uuid user_id FK "references auth.users(id) on delete cascade"
        text tournament_name
        text award_title
        text sports_category
        text file_path "Storage path in bucket"
        text file_name "Original uploaded PDF name"
        text visibility "check: public, scout_only"
        text verification_status "check: Pending, Verified, Rejected"
        uuid verified_by FK "references auth.users(id)"
        timestamptz created_at
    }

    verified_opportunities {
        uuid id PK "gen_random_uuid()"
        uuid athlete_id FK "references auth.users(id) on delete cascade"
        uuid scout_id FK "references auth.users(id)"
        text opportunity_title
        text organization
        text status "check: Confirmed, In Progress, Completed"
        timestamptz confirmed_at
    }
```

---

## 6. Complete Schema Specifications & Data Dictionary

### 6.1 `public.profiles`
Primary registry linking Supabase Auth identities to application-level roles and administrative status.

| Column | Data Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | — | Primary Key, FK -> `auth.users(id)` ON DELETE CASCADE | Maps 1:1 with Supabase Auth UID |
| `full_name` | `text` | NO | — | — | Athlete or Scout's full name |
| `email` | `text` | NO | — | — | Contact email address |
| `district` | `text` | NO | `'Dakshina Kannada'` | — | Administrative district |
| `taluk` | `text` | NO | `'Mangaluru'` | — | Sub-district / Taluk location |
| `role` | `text` | NO | `'athlete'` | CHECK in (`athlete`, `scout_pending`, `scout`, `admin`) | Platform access role |
| `is_approved`| `boolean`| NO | `false` | — | Scout authorization approval flag |
| `created_at` | `timestamptz` | NO | `now()` | — | Record creation timestamp |
| `updated_at` | `timestamptz` | NO | `now()` | — | Record update timestamp |

### 6.2 `public.athlete_profiles`
Detailed athletic demographics populated via Step 1 and Step 2 of `talent-flow.html`.

| Column | Data Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | Primary Key | Unique athlete profile record ID |
| `user_id` | `uuid` | NO | — | UNIQUE, FK -> `auth.users(id)` ON DELETE CASCADE | 1:1 User association |
| `full_name` | `text` | NO | — | — | Athlete display name |
| `age` | `integer` | YES | — | CHECK (`age >= 8 AND age <= 60`) | Age for competition division |
| `gender` | `text` | YES | — | CHECK in (`Male`, `Female`, `Other`) | Athletic division category |
| `state` | `text` | NO | `'Karnataka'` | — | State origin |
| `district` | `text` | NO | `'Dakshina Kannada'` | — | District origin |
| `taluk` | `text` | NO | `'Mangaluru'` | — | Specific taluk location |
| `village` | `text` | YES | — | — | Specific village or hometown |
| `phone` | `text` | YES | — | — | Emergency or contact number |
| `sports_category` | `text` | NO | — | — | Football, Athletics, Kabaddi, etc. |
| `playing_position`| `text` | YES | — | — | Striker, Sprinter, Raider, etc. |
| `training_experience` | `text` | YES | — | — | Years of training or club background |
| `achievements` | `text` | YES | — | — | Notable past accomplishments |
| `created_at` | `timestamptz` | NO | `now()` | — | Profile creation audit timestamp |
| `updated_at` | `timestamptz` | NO | `now()` | — | Profile update audit timestamp |

### 6.3 `public.assessments`
Physical assessment testing data and calculated talent scores.

| Column | Data Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | Primary Key | Unique assessment record ID |
| `user_id` | `uuid` | NO | — | FK -> `auth.users(id)` ON DELETE CASCADE | Athlete who completed testing |
| `sport` | `text` | NO | — | — | Sport tested |
| `sprint_100m` | `numeric(5,2)` | YES | — | — | 100-meter sprint speed in seconds |
| `long_jump` | `numeric(5,2)` | YES | — | — | Long jump distance in meters |
| `vertical_jump` | `numeric(5,2)` | YES | — | — | Vertical jump height in centimeters |
| `endurance_beep`| `numeric(4,1)` | YES | — | — | Beep test score or shuttle laps |
| `sport_specific_metric` | `text` | YES | — | — | Sport-specific metric description |
| `video_url` | `text` | YES | — | — | External video showcase URL |
| `talent_score` | `integer` | YES | — | CHECK (`talent_score >= 0 AND <= 100`) | Calculated aggregate score (0-100) |
| `provisional_score` | `boolean` | NO | `true` | — | True if self-reported; False if verified |
| `verification_status` | `text` | NO | `'Self-Reported'` | CHECK in (`Self-Reported`, `Pending Review`, `Verified`, `Rejected`) | Accreditation verification badge |
| `visibility` | `text` | NO | `'public'` | CHECK in (`public`, `scouts_only`, `hidden`) | Discoverability control |
| `created_at` | `timestamptz` | NO | `now()` | — | Record creation timestamp |
| `updated_at` | `timestamptz` | NO | `now()` | — | Record update timestamp |

### 6.4 `public.certificates`
Document records tracking uploaded awards in Supabase Storage (`certificates` bucket).

| Column | Data Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | Primary Key | Unique certificate record ID |
| `user_id` | `uuid` | NO | — | FK -> `auth.users(id)` ON DELETE CASCADE | Uploader athlete ID |
| `tournament_name` | `text` | NO | — | — | Title of meet or competition |
| `award_title` | `text` | NO | — | — | e.g. "Gold Medal", "State Finalist" |
| `sports_category` | `text` | NO | — | — | Sport discipline |
| `file_path` | `text` | NO | — | — | Storage object path in `'certificates'` bucket |
| `file_name` | `text` | NO | — | — | Original uploaded PDF filename |
| `visibility` | `text` | NO | `'public'` | CHECK in (`public`, `scout_only`) | Access scope |
| `verification_status` | `text` | NO | `'Pending'` | CHECK in (`Pending`, `Verified`, `Rejected`) | Admin review outcome |
| `verified_by` | `uuid` | YES | — | FK -> `auth.users(id)` | Reviewing scout or admin ID |
| `created_at` | `timestamptz` | NO | `now()` | — | Submission timestamp |

### 6.5 `public.verified_opportunities`
Platform statistics tracking confirmed trials, selections, and opportunities.

| Column | Data Type | Nullable | Default | Constraints | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `id` | `uuid` | NO | `gen_random_uuid()` | Primary Key | Opportunity ID |
| `athlete_id` | `uuid` | NO | — | FK -> `auth.users(id)` ON DELETE CASCADE | Selected athlete |
| `scout_id` | `uuid` | YES | — | FK -> `auth.users(id)` | Connecting scout/coach |
| `opportunity_title`| `text` | NO | — | — | Event or camp title |
| `organization` | `text` | NO | — | — | Academy, club, or association |
| `status` | `text` | NO | `'Confirmed'` | CHECK in (`Confirmed`, `In Progress`, `Completed`) | Execution status |
| `confirmed_at` | `timestamptz` | NO | `now()` | — | Confirmation timestamp |

---

## 7. Stored Procedures & Database Functions

### `public.get_platform_metrics()`
- **Type**: PL/pgSQL Function (`security definer`)
- **Return Type**: `json`
- **Definition**:
  ```sql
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
  ```

---

## 8. Row Level Security (RLS) Policy Audit

| Table | Policy Name | Command | Expression / Rule |
| :--- | :--- | :--- | :--- |
| `profiles` | "Public can view approved athletes or basic profiles" | `SELECT` | `USING (true)` |
| `profiles` | "Users can insert their own profile on signup" | `INSERT` | `WITH CHECK (auth.uid() = id)` |
| `profiles` | "Users can update their own permitted fields" | `UPDATE` | `USING (auth.uid() = id) WITH CHECK (auth.uid() = id)` |
| `athlete_profiles` | "Public and scouts can view discoverable athlete profiles" | `SELECT` | `USING (true)` |
| `athlete_profiles` | "Athletes can insert their own athlete profile" | `INSERT` | `WITH CHECK (auth.uid() = user_id)` |
| `athlete_profiles` | "Athletes can update their own athlete profile" | `UPDATE` | `USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)` |
| `assessments` | "Select assessments according to visibility" | `SELECT` | `USING (auth.uid() = user_id OR visibility = 'public' OR (visibility = 'scouts_only' AND EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('scout', 'admin') AND profiles.is_approved = true)))` |
| `assessments` | "Athletes can submit assessments" | `INSERT` | `WITH CHECK (auth.uid() = user_id)` |
| `assessments` | "Athletes can update their own unverified assessments" | `UPDATE` | `USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id)` |
| `certificates` | "Certificates viewable by owner or authorized users" | `SELECT` | `USING (auth.uid() = user_id OR visibility = 'public' OR (visibility = 'scout_only' AND EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.role IN ('scout', 'admin') AND profiles.is_approved = true)))` |
| `certificates` | "Users can upload certificate records" | `INSERT` | `WITH CHECK (auth.uid() = user_id)` |
| `verified_opportunities` | "Verified opportunities are visible to all for platform statistics" | `SELECT` | `USING (true)` |

---

## 9. Supabase User Synchronization Analysis & Blueprint

### 9.1 Root Cause: Why Registered Users Were Not Visible in Table Editor

1. When a user creates an account via `register.html`, `supabaseClient.auth.signUp()` registers the user in Supabase's internal **`auth.users`** identity table.
2. In `register.html` line 262, the application assumed an automated PostgreSQL trigger automatically inserted a corresponding row into **`public.profiles`**.
3. In `schema.sql`, that trigger was never defined.
4. As a result:
   - All registered and logged-in members are visible in the Supabase Studio sidebar under **Authentication > Users** (showing Email, User UID, and `last_sign_in_at`).
   - The **Table Editor > profiles** table remains at **0 rows** until the trigger is created.

### 9.2 The SQL Trigger Blueprint (Execute in Supabase SQL Editor)

```sql
-- 1. Create the trigger handler function
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, district, taluk, role, is_approved)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', 'Athlete'),
    new.email,
    coalesce(new.raw_user_meta_data->>'district', 'Dakshina Kannada'),
    coalesce(new.raw_user_meta_data->>'taluk', 'Mangaluru'),
    case 
      when coalesce(new.raw_user_meta_data->>'requested_role', 'athlete') = 'scout' then 'scout_pending'
      else 'athlete'
    end,
    false
  );
  return new;
end;
$$;

-- 2. Bind the trigger to Supabase auth.users
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
```
*(Documented for user execution in the Supabase Dashboard SQL Editor per project safety rules).*
