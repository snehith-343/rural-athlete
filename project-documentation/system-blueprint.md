# RuralAthlete — System Architecture Blueprint

This document describes the complete technical architecture of the existing **RuralAthlete** web application: static HTML/CSS/JS frontend pages, shared Supabase configuration, Supabase cloud services, session management, security/RLS model, and external dependencies.

---

## 1. High-Level System Architecture

```mermaid
flowchart LR
    subgraph Browser["Client Browser (Static HTML / CSS / JS)"]
        direction TB
        PublicPages["Public Pages<br/>index.html, register.html, login.html"]
        ProtectedPages["Protected / Auth-Aware Pages<br/>home.html, talent-flow.html, talent-score.html,<br/>upload-certificate.html, assessment.html,<br/>athlete-dashboard.html, scout-dashboard.html, admin-dashboard.html"]
        SharedJS["Shared Config & Helpers<br/>supabase-config.js<br/>(supabaseClient, requireAuth, ensureProfileExists,<br/>getCurrentUser, signOutUser)"]
        PageJS["Page Logic<br/>home.js, script.js, inline &lt;script&gt; blocks"]
        Assets["Static Assets<br/>style.css, auth.css, home.css<br/>earth-background.mp4, scrolling.mp4, center-character.png"]
    end

    subgraph ExternalCDN["External CDN & Browser APIs"]
        SupaCDN["jsDelivr CDN<br/>@supabase/supabase-js@2"]
        GeoAPI["Browser Geolocation API<br/>(navigator.geolocation in talent-flow.html)"]
    end

    subgraph SupabaseCloud["Supabase Project (rufwicjnomnbkwpdryxo.supabase.co)"]
        SupaAuth["Supabase Auth (GoTrue)<br/>signUp, signInWithPassword,<br/>getSession, getUser, signOut"]
        SupaDB["Supabase Postgres + PostgREST (RLS Enforced)<br/>profiles, athlete_profiles, assessments,<br/>certificates, verified_opportunities"]
        SupaStorage["Supabase Storage<br/>Bucket: 'certificates' (PDF uploads)"]
    end

    PublicPages --> SharedJS
    ProtectedPages --> SharedJS
    ProtectedPages --> PageJS
    PublicPages --> Assets
    ProtectedPages --> Assets

    SupaCDN -->|Loads window.supabase| SharedJS
    PageJS -->|Optional location assist| GeoAPI

    SharedJS <-->|HTTPS + Publishable Key| SupaAuth
    PageJS <-->|HTTPS + Session JWT| SupaDB
    PageJS <-->|HTTPS + Session JWT| SupaStorage
```

---

## 2. Frontend Inventory (Verified Files)

### 2.1 HTML Pages (11 Files)
| Page | Theme CSS | Auth Protection | Primary Purpose |
|---|---|---|---|
| `index.html` | `style.css` | Public | Cinematic opening stage with Register & Sign In panels |
| `register.html` | `auth.css` | Public | Athlete / Coach-Scout registration form (`signUp`) |
| `login.html` | `auth.css` | Public | Email/password login (`signInWithPassword`) + dodging button arena |
| `home.html` | `home.css` | `requireAuth()` via `home.js` | Main authenticated landing page, scroll video hero, live stats, scouting portal |
| `talent-flow.html` | `home.css` | **None on load** (checks session on Step 3) | 3-step athlete onboarding & assessment wizard |
| `talent-score.html` | `home.css` | **None on load** (empty state if no session) | Displays latest `assessments` record & score breakdown |
| `upload-certificate.html` | `home.css` | **None on load** (checks session on submit) | PDF certificate upload (≤10 MB) & submission status list |
| `assessment.html` | `style.css` | `requireAuth()` | Standalone sports performance assessment submission form |
| `athlete-dashboard.html` | Inline `<style>` | `getSession()` redirect | Athlete profile summary & assessment history |
| `scout-dashboard.html` | `style.css` + inline | `requireAuth()` | Coach/Scout approval status check & placeholder search UI |
| `admin-dashboard.html` | `home.css` + inline | `requireAuth()` | Members directory (`profiles`) & scout approval button |

### 2.2 JavaScript Modules
| File | Loaded By | Responsibilities |
|---|---|---|
| `supabase-config.js` | All pages except `index.html` | Initializes `supabaseClient` / `window.supabaseClient` with `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`; exports `ensureProfileExists()`, `requireAuth()`, `getCurrentUser()`, `signOutUser()`. |
| `home.js` | `home.html` | Runs `initAuthSession()` (`requireAuth()`), drawer navigation, `requestAnimationFrame` scroll-driven video scrubbing (`#scrollVideo`), `loadRealPlatformStatistics()`, and `initScoutingPortal()`. |
| `script.js` | `index.html` | Minimal entrance opacity script for `.cinematic-stage`. |

### 2.3 CSS & Media Assets
| Asset Type | Files Observed | Notes |
|---|---|---|
| Stylesheets | `style.css`, `auth.css`, `home.css` | Opening/dark pages (`style.css`), auth cards (`auth.css`), white authenticated portal (`home.css`). |
| Videos & Images | `earth-background.mp4`, `scrolling.mp4`, `center-character.png` | Present in root and mirrored in `assets/` and `media/` (plus `assets/center-character_jpeg.png`, `assets/scrolling.jpeg.mp4`). |
| NPM Dependency | `package.json` (`gsap: ^3.15.1`), `node_modules/gsap/` | Installed locally, **not imported or referenced** in any HTML/JS file. |

---

## 3. Data Flow & Session Management

```mermaid
sequenceDiagram
    autonumber
    participant U as User (Browser)
    participant P as Protected Page (e.g. home.html)
    participant C as supabase-config.js
    participant LS as Browser Storage (Supabase Session)
    participant A as Supabase Auth API
    participant DB as Supabase PostgREST (Postgres + RLS)

    U->>P: Navigate to login.html & submit credentials
    P->>A: signInWithPassword({ email, password })
    A-->>P: Session (access_token JWT + refresh_token + user)
    P->>LS: Persist session (persistSession: true)
    P->>DB: ensureProfileExists(user) -> SELECT / INSERT public.profiles
    P-->>U: Redirect to home.html

    U->>P: Open or refresh home.html
    P->>C: requireAuth()
    C->>LS: auth.getSession() (autoRefreshToken: true)
    alt Session missing or expired
        C-->>U: window.location.replace("login.html")
    else Valid session
        C-->>P: Return session.user
        P->>DB: Query tables with Bearer access_token
        DB-->>P: RLS-filtered rows
    end

    U->>P: Click Sign Out
    P->>C: signOutUser()
    C->>A: auth.signOut()
    C->>LS: Clear persisted session
    C-->>U: Redirect to login.html
```

### Configuration Details (`supabase-config.js`)
- **Project URL:** `https://rufwicjnomnbkwpdryxo.supabase.co`
- **Public Key:** `SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`) — frontend-safe publishable key. **No `service_role` or `sb_secret_` key is present anywhere in frontend code.**
- **Client Options:**
  - `persistSession: true` — stores session in browser `localStorage` so page refreshes stay authenticated.
  - `autoRefreshToken: true` — automatically refreshes short-lived access JWTs using the refresh token.
  - `detectSessionInUrl: true` — parses auth tokens from URL fragments (e.g., email confirmation redirects).

---

## 4. Authorization & Row Level Security (RLS) Overview

| Layer | Mechanism | Current State (Verified) |
|---|---|---|
| Page Access | `requireAuth()` or `getSession()` | Enforced on `home.html`, `assessment.html`, `athlete-dashboard.html`, `scout-dashboard.html`, `admin-dashboard.html`. **Missing** on `talent-flow.html`, `talent-score.html`, `upload-certificate.html`. |
| Role-Based Page Access | Client-side `profile.role` checks | `athlete-dashboard.html` checks `profile.role === 'athlete'`; `scout-dashboard.html` checks `scout_pending` / `scout`; **`admin-dashboard.html` does NOT check `profile.role === 'admin'`** (any authenticated user can open it). |
| Database Access | Postgres RLS (`schema.sql`) | Enabled on all 5 tables in `schema.sql`: `profiles`, `athlete_profiles`, `assessments`, `certificates`, `verified_opportunities`. |
| RLS Gaps Identified | Policy review (`schema.sql`) | 1. `profiles` `SELECT` is `using (true)` (emails publicly readable).<br/>2. `profiles` `UPDATE` is `using (auth.uid() = id)` — blocks `admin-dashboard.html` from approving another user's scout account unless an admin policy exists in live DB.<br/>3. `profiles` `UPDATE` comment notes preventing role self-escalation, but no `WITH CHECK` expression or column restriction enforces that yet. |

---

## 5. External Services & Dependencies

1. **Supabase (`rufwicjnomnbkwpdryxo.supabase.co`)** — Auth (GoTrue), Postgres REST API (PostgREST), and Storage (`certificates` bucket).
2. **jsDelivr CDN** — Serves `https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2` across all authenticated and auth pages. An offline environment or blocked CDN prevents `window.supabase` from loading.
3. **Browser Geolocation API** — Optional user-initiated location lookup in `talent-flow.html` (`navigator.geolocation.getCurrentPosition`). Does not call any external geocoding API; sets District dropdown to `Dakshina Kannada` on permission grant.
