# RuralAthlete — User Flowchart

This document maps all verified user journeys, decision points, authentication gates, and error/recovery paths in the existing **RuralAthlete** application.

---

## 1. Entry, Registration & Login Flow (Verified)

```mermaid
flowchart TD
    Start([Visitor opens index.html]) --> Choice{Choose Action Panel}

    Choice -->|Create Account| RegPage[register.html]
    Choice -->|Sign In| LoginPage[login.html]

    %% Registration Flow
    RegPage --> RegRole{Select Role}
    RegRole -->|athlete| RegForm[Fill Name, Email, Password >= 6, District, Taluk]
    RegRole -->|scout| RegForm

    RegForm --> RegValidate{All fields filled &<br/>password >= 6 chars?}
    RegValidate -->|No| RegErr1[Show #alertError validation message]
    RegErr1 --> RegForm

    RegValidate -->|Yes| RegSDK{supabaseClient initialized?}
    RegSDK -->|No| RegErr2[Show service unavailable error]
    RegSDK -->|Yes| SupaSignUp[Call supabaseClient.auth.signUp with user_metadata]

    SupaSignUp --> SignUpRes{authError or empty identities?}
    SignUpRes -->|authError| RegErr3[Show 'Registration failed: ...']
    SignUpRes -->|identities empty| RegErr4[Show 'Account already exists']
    SignUpRes -->|Success| CheckSession{authData.session returned?}

    CheckSession -->|No - Email confirm ON| ConfirmMsg[Show 'Check email to confirm before logging in']
    ConfirmMsg --> LoginPage

    CheckSession -->|Yes - Session active| EnsureProfReg[ensureProfileExists inserts row in public.profiles]
    EnsureProfReg --> RegSuccess[Show success & redirect after 2s]
    RegSuccess --> LoginPage

    %% Login Flow
    LoginPage --> LoginInput[Enter Email & Password]
    LoginInput --> DodgeCheck{Password length 1..5<br/>or lastLoginFailed?}
    DodgeCheck -->|Yes - Hover/Near arena| DodgeAnim[Button dodges inside .button-arena<br/>Label: 'Wrong!']
    DodgeAnim --> LoginInput

    DodgeCheck -->|No - 0 or >= 6 chars| CenterBtn[Button centered: 'Sign In']
    CenterBtn --> LoginSubmit[Submit loginForm]

    LoginSubmit --> LoginValid{Email & Password present<br/>and length >= 6?}
    LoginValid -->|No| LoginErr1[Show validation error & dodge if short]
    LoginErr1 --> LoginInput

    LoginValid -->|Yes| LoginSDK{supabaseClient initialized?}
    LoginSDK -->|No| LoginErr2[Show SDK unavailable error]
    LoginSDK -->|Yes| SupaSignIn[Call supabaseClient.auth.signInWithPassword]

    SupaSignIn --> SignInRes{error or no data.session?}
    SignInRes -->|Yes| LoginErr3[Show 'Authentication failed: ...' & trigger dodge]
    LoginErr3 --> LoginInput

    SignInRes -->|Success| EnsureProfLogin[ensureProfileExists creates public.profiles row if missing]
    EnsureProfLogin --> LoginOk[Show 'Signed in successfully! Redirecting...' 1s]
    LoginOk --> HomePage[home.html]
```

---

## 2. Protected Pages, Session Verification & Logout Flow

```mermaid
flowchart TD
    Direct([Visitor opens a page directly]) --> WhichPage{Which page?}

    %% Strictly Protected via requireAuth() or getSession()
    WhichPage -->|home.html| HomeGuard[home.js -> requireAuth]
    WhichPage -->|assessment.html| AssessGuard[inline script -> requireAuth]
    WhichPage -->|scout-dashboard.html| ScoutGuard[inline script -> requireAuth]
    WhichPage -->|admin-dashboard.html| AdminGuard[inline script -> requireAuth]
    WhichPage -->|athlete-dashboard.html| AthGuard[inline script -> getSession check]

    HomeGuard --> HasSess{Valid Supabase session?}
    AssessGuard --> HasSess
    ScoutGuard --> HasSess
    AdminGuard --> HasSess
    AthGuard --> HasSess

    HasSess -->|No / Error| RedirLogin[Redirect via window.location.replace to login.html]
    HasSess -->|Yes| RenderPage[Render authenticated content]

    %% Pages WITHOUT automatic redirect guard
    WhichPage -->|talent-flow.html| FlowOpen[Loads page without redirect;<br/>checks session only on Step 3 submit]
    WhichPage -->|talent-score.html| ScoreOpen[Loads page without redirect;<br/>shows empty state if no session]
    WhichPage -->|upload-certificate.html| CertOpen[Loads page without redirect;<br/>errors on submit if not logged in]

    %% Logout Path
    RenderPage --> LogoutAction{User clicks Sign Out / Log out}
    LogoutAction -->|home.html drawer| SignOutFn[signOutUser -> supabaseClient.auth.signOut]
    LogoutAction -->|athlete-dashboard.html header| AthLogout[supabaseClient.auth.signOut]
    SignOutFn --> GoLogin[Redirect to login.html]
    AthLogout --> GoLogin
```

---

## 3. Athlete Journey (Assessment, Talent Score & Certificates)

```mermaid
flowchart TD
    Home([home.html - Authenticated]) --> AthChoice{Athlete Action}

    %% Path A: 3-Step Talent Flow (Verified)
    AthChoice -->|Click 'Start Assessment Flow'| FlowPage[talent-flow.html]
    FlowPage --> Step1[Step 1: Personal Info<br/>Name, Age, Gender, Phone, State, District, Taluk, Village]
    Step1 -->|Optional| GeoBtn[Request Browser Geolocation]
    GeoBtn -->|Granted| SetDK[Sets District to Dakshina Kannada]
    GeoBtn -->|Denied/Unsupported| Step1
    Step1 -->|Continue| Step1Valid{Valid age 8-60 & required fields?}
    Step1Valid -->|No| Alert1[Browser alert validation]
    Step1Valid -->|Yes| Step2[Step 2: Sports Info<br/>Category, Custom Sport, Position, Training Exp, Achievements]

    Step2 -->|Back| Step1
    Step2 -->|Continue| Step2Valid{Position filled?}
    Step2Valid -->|No| Alert2[Browser alert validation]
    Step2Valid -->|Yes| Step3[Step 3: Performance Metrics<br/>100m Sprint, Long Jump, Vertical Jump, Endurance, Video URL, Visibility]

    Step3 -->|Back| Step2
    Step3 -->|Submit| CalcScore[Compute provisional talent_score 0-100 client-side]
    CalcScore --> FlowSess{session.user.id exists?}
    FlowSess -->|Yes| SaveFlow[Upsert athlete_profiles & Insert assessments in Supabase]
    FlowSess -->|No - Unverified gap| SkipSave[Skips DB writes silently & shows success]
    SaveFlow --> FlowDone[Show provisional score & redirect after 2.2s]
    SkipSave --> FlowDone
    FlowDone --> TalentScore[talent-score.html]

    %% Path B: Talent Score View (Verified)
    AthChoice -->|Drawer -> Talent Score| TalentScore
    TalentScore --> QueryLatest[Query latest row in assessments by user_id]
    QueryLatest -->|Found| ShowMetrics[Display Talent Index dial, metrics, verification_status, visibility]
    QueryLatest -->|None / Not logged in| EmptyScore[Show 'No Assessment Records Found' + link to talent-flow.html]

    %% Path C: Upload Certificate (Verified)
    AthChoice -->|Drawer -> Upload Certificate<br/>or Talent Score link| CertPage[upload-certificate.html]
    CertPage --> PickPDF[Select PDF <= 10 MB]
    PickPDF -->|Invalid type or > 10MB| CertErr1[Show inline error alert]
    PickPDF -->|Valid PDF| SubmitCert[Submit Certificate Form]
    SubmitCert --> CertAuth{session.user.id exists?}
    CertAuth -->|No| CertErr2[Show 'You must be logged in to upload certificates']
    CertAuth -->|Yes| StorageUpload[Upload file to Supabase Storage bucket 'certificates']
    StorageUpload -->|Logs warning if bucket missing/fails| InsertCertDB[Insert metadata into public.certificates]
    InsertCertDB -->|dbError| CertErr3[Show DB error alert]
    InsertCertDB -->|Success| ReloadCerts[Show success & reload list from public.certificates]

    %% Path D: Standalone Assessment & Athlete Dashboard (Partial / Mismatched)
    DirectAssess([Direct URL: assessment.html]) --> AssessSubmit[Submit Sport, Sprint, Long Jump, Vertical Jump, Endurance]
    AssessSubmit --> InsertAssess[Insert into public.assessments with user_id]
    InsertAssess -->|Error| AssessErr[Show 'Could not save the assessment: ...']
    InsertAssess -->|Success| AssessOk[Show 'Assessment saved to your RuralAthlete account']

    DirectDash([Direct URL: athlete-dashboard.html]) --> CheckAthRole{profile.role === 'athlete'?}
    CheckAthRole -->|No| RoleNotice[Show notice for non-athlete accounts]
    CheckAthRole -->|Yes| LoadHist[Query public.assessments by user_id]
    DirectDash -->|Click 'Start Sports Assessment'| Intercepted[JS event.preventDefault intercepts link!<br/>Shows 'next feature we will build' message]
```

---

## 4. Scouting, Discovery & Admin Approval Journeys

```mermaid
flowchart TD
    %% Home Scouting Portal (Verified)
    HomePortal([home.html - Section E: Scouting Portal]) --> FilterForm[Filter by Taluk, Sport, Age Division<br/>Note: Min Score dropdown is UI-only]
    FilterForm --> QueryAthletes[Query athlete_profiles joined with assessments]
    QueryAthletes -->|Results > 0| RenderCards[Render candidate cards with name, sport, taluk, age, score, badge]
    QueryAthletes -->|0 results or error| EmptyPortal[Show 'No matching candidates found']

    %% Coach/Scout Dashboard (Partial / Placeholder)
    ScoutDash([Direct URL: scout-dashboard.html]) --> FetchScoutProf[Query public.profiles for current user.id]
    FetchScoutProf --> ScoutRole{profile.role & is_approved}
    ScoutRole -->|scout_pending| PendingMsg[Show 'Pending administrator approval']
    ScoutRole -->|scout & is_approved| ApprovedMsg[Show 'Approved' & prompt to search]
    ScoutRole -->|athlete / other| OtherMsg[Show account type notice]
    ApprovedMsg --> ScoutSearchSubmit[Submit Discover Athletes search form]
    ScoutSearchSubmit --> PlaceholderMsg[Placeholder handler: search not yet connected]

    %% Admin Directory (Verified UI + RLS Caveat)
    AdminMenu([home.html Drawer -> Admin Members Directory]) --> AdminPage[admin-dashboard.html]
    AdminPage --> LoadAll[Query all rows from public.profiles]
    LoadAll --> FilterTabs[Filter tabs: All / Athletes / Scouts / Pending]
    FilterTabs --> ApproveClick[Click 'Approve' on pending scout]
    ApproveClick --> UpdateRole[Update public.profiles set role='scout', is_approved=true]
    UpdateRole -->|Success| RefreshAdmin[Update table & metrics]
    UpdateRole -->|RLS Error if updating another user| AdminErr[Alert 'Could not approve member: ...']
```

---

## Summary of Verified vs. Incomplete User Flows

| Flow | Status | Notes |
|---|---|---|
| Registration (`register.html`) | **Verified** | Calls `supabaseClient.auth.signUp`, shows real errors, creates `profiles` row when session exists |
| Login & Dodge Button (`login.html`) | **Verified** | Calls `signInWithPassword`, shows real errors, dodges on short/rejected password, ensures `profiles` row |
| Protected Home & Logout (`home.html`, `home.js`) | **Verified** | Enforces `requireAuth()`, displays user badge, signs out via `signOutUser()` |
| 3-Step Talent Flow (`talent-flow.html`) | **Verified (with caveat)** | No redirect guard on page load; if unauthenticated on Step 3 submit, skips DB writes without error |
| Talent Score (`talent-score.html`) | **Verified (no redirect)** | Shows empty state instead of redirecting when unauthenticated |
| Certificate Upload (`upload-certificate.html`) | **Verified (storage unverified)** | Validates PDF ≤ 10MB, attempts Storage bucket `'certificates'`, inserts into `certificates` table |
| Standalone Assessment (`assessment.html`) | **Verified** | Protected by `requireAuth()`, inserts into `assessments` (`user_id` column) |
| Athlete Dashboard (`athlete-dashboard.html`) | **Partial** | Redirects if unauthenticated, loads history, but `#assessmentBtn` prevents navigation to `assessment.html` and score card is static |
| Scout Dashboard (`scout-dashboard.html`) | **Partial / Placeholder** | Shows status from `profiles`, but athlete search form is a static placeholder |
| Admin Directory (`admin-dashboard.html`) | **Partial (RLS-limited)** | Protected by `requireAuth()`, lists `profiles`, but any logged-in user can open it and `schema.sql` lacks an admin `UPDATE` policy for other users |
