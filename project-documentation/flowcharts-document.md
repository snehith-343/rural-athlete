# RuralAthlete — Complete Flowcharts Document
**System Version:** 1.0 (Production Blueprint)  
**Target Platform:** RuralAthlete Grassroots Sports Discovery  
**Architecture:** Vanilla HTML5, CSS3, JavaScript (ES6+), Supabase Authentication & PostgreSQL  
**Document Type:** Formal System & User Flowchart Specification  

---

## Table of Contents
1. [Platform User Journey Overview](#1-platform-user-journey-overview)
2. [Registration & Account Creation Flow](#2-registration--account-creation-flow)
3. [Sign In & Authentication Lifecycle](#3-sign-in--authentication-lifecycle)
4. [Athlete 3-Step Talent Assessment Flow](#4-athlete-3-step-talent-assessment-flow)
5. [Talent Score Calculation & Analytics Flow](#5-talent-score-calculation--analytics-flow)
6. [Certificate Upload & Verification Flow](#6-certificate-upload--verification-flow)
7. [Coach & Scout Discovery Journey](#7-coach--scout-discovery-journey)
8. [Admin Management & Approval Flow](#8-admin-management--approval-flow)
9. [Session Guard & Protected Access Flow](#9-session-guard--protected-access-flow)
10. [Site-Wide Page Navigation State Machine](#10-site-wide-page-navigation-state-machine)
11. [Current Implementation & Verification Matrix](#11-current-implementation--verification-matrix)

---

## 1. Platform User Journey Overview

This high-level flowchart depicts how unauthenticated visitors transition into authenticated athletes, scouts, or platform administrators.

```mermaid
flowchart TD
    Start(["Visitor Opens index.html"]) --> HeroAction{"Select Action"}
    
    HeroAction -->|"Click 'Create Account'"| RegisterPage["register.html\n(Registration Portal)"]
    HeroAction -->|"Click 'Sign In'"| LoginPage["login.html\n(Authentication Portal)"]
    
    %% Registration
    RegisterPage --> RegSubmit["Submit Registration Form\n(Role, Name, Email, Password, District, Taluk)"]
    RegSubmit --> SupaReg{"supabase.auth.signUp()"}
    SupaReg -->|"Email Confirm Enabled"| NoticeConfirm["Notice: Please verify link in email"]
    SupaReg -->|"Immediate Session"| RegRedirect["Auto-redirect to login.html (2s)"]
    NoticeConfirm --> LoginPage
    RegRedirect --> LoginPage
    
    %% Login
    LoginPage --> LoginSubmit["Submit Credentials (Email + Password)"]
    LoginSubmit --> SupaAuth{"supabase.auth.signInWithPassword()"}
    SupaAuth -->|"Invalid Credentials"| ShowLoginErr["Display Error Alert Banner\n(Button Remains Stable)"]
    SupaAuth -->|"Session Established"| HomeRedirect["Redirect to home.html (1.2s)"]
    
    %% Authenticated Experience
    HomeRedirect --> Home["home.html\n(Authenticated Dashboard Hub)"]
    
    Home --> UserAction{"User Selects Pathway"}
    UserAction -->|"Athlete: Step into Pipeline"| TalentFlow["talent-flow.html\n(3-Step Talent Assessment)"]
    UserAction -->|"Athlete: Review Ratings"| TalentScore["talent-score.html\n(Talent Dial & Metrics)"]
    UserAction -->|"Athlete: Submit Proof"| UploadCert["upload-certificate.html\n(Upload PDF Award)"]
    UserAction -->|"Scout: Filter Talent"| ScoutPortal["home.html#scouting-portal\n(Filter by Taluk, Sport, Score)"]
    UserAction -->|"Admin: Manage Members"| AdminDash["admin-dashboard.html\n(Directory & Scout Approval)"]
    UserAction -->|"Sign Out"| SignOutProcess["signOutUser() -> Clears Session -> login.html"]
```

---

## 2. Registration & Account Creation Flow

Captures the decision branches, input validations, and metadata storage during account creation on `register.html`.

```mermaid
flowchart TD
    A["User Arrives at register.html"] --> B["Select Role: Athlete vs Coach/Scout"]
    B --> C["Fill Name, Email, Password, District, Taluk"]
    C --> D{"Form Validation"}
    
    D -->|"Empty Required Field"| E1["Show Alert: 'Please fill out all required fields'"]
    D -->|"Password < 6 Characters"| E2["Show Alert: 'Password must be at least 6 characters'"]
    D -->|"Supabase Client Missing"| E3["Show Alert: 'Authentication service unavailable'"]
    
    D -->|"Inputs Valid"| F["Disable Submit Button & Show 'Creating Account...'"]
    F --> G["Execute supabaseClient.auth.signUp() with metadata:\n(full_name, district, taluk, requested_role)"]
    
    G --> H{"Supabase Auth Outcome"}
    H -->|"Error (e.g. Rate Limit / Invalid Email)"| I1["Re-enable Button & Display authError.message"]
    H -->|"Duplicate Email (identities length = 0)"| I2["Show Alert: 'Account already exists. Please log in.'"]
    H -->|"Success without Session (Confirm Req.)"| J1["Show Banner: 'Check email & confirm link before login'"]
    H -->|"Success with Session (Auto-confirmed)"| J2["Show Banner: 'Account created successfully!'\nRedirect to login.html (2000ms)"]
```

---

## 3. Sign In & Authentication Lifecycle

Documents credential verification on `login.html`, error recovery, and redirect timing.

```mermaid
flowchart TD
    L1["User Arrives at login.html"] --> L2["Enter Email Address & Password"]
    L2 --> L3{"Client-side Check"}
    
    L3 -->|"Missing Email or Password"| L_Err1["Display Alert: 'Please enter both email and password'"]
    L3 -->|"Password < 6 Characters"| L_Err2["Display Alert: 'Password must be at least 6 characters'"]
    
    L3 -->|"Inputs Complete"| L4["Disable Button -> Display 'Signing In...'"]
    L4 --> L5["Call supabaseClient.auth.signInWithPassword({ email, password })"]
    
    L5 --> L6{"Supabase Response"}
    L6 -->|"Error / Wrong Password"| L_Fail["Re-enable Button ('Sign In')\nShow Real Supabase Error in Alert Box\nButton Stays Firmly in Place"]
    L6 -->|"No Session Returned"| L_NoSess["Re-enable Button\nShow Alert: 'Login did not return a session'"]
    L6 -->|"Success (Session Active)"| L_Pass["Persist Session to LocalStorage\nShow Alert: 'Signed in successfully! Redirecting...'\nForward window.location.href to home.html (1200ms)"]
    
    L_Fail --> L2
    L_Err1 --> L2
    L_Err2 --> L2
```

---

## 4. Athlete 3-Step Talent Assessment Flow

Detailed operational flow of the guided pipeline implemented in `talent-flow.html`.

```mermaid
flowchart TD
    StartFlow["Athlete enters talent-flow.html"] --> CheckSess{"Active Session?"}
    CheckSess -->|"No"| LoginRedirect["Redirect to login.html"]
    CheckSess -->|"Yes"| Step1UI["Render Step 1: Personal Profile"]

    subgraph S1 ["Step 1: Personal Demographic Details"]
        Step1UI --> S1_Inputs["Enter Full Name, Age, Gender, Phone, District, Taluk, Village"]
        S1_Inputs --> S1_Validate{"Inputs Valid?"}
        S1_Validate -->|"Missing Info"| S1_Alert["Show Field Validation Warning"]
        S1_Validate -->|"Valid"| S1_Save["Save to athleteFlowState.personal\nAdvance Active Tab to Step 2"]
    end

    subgraph S2 ["Step 2: Sports Discipline & History"]
        S1_Save --> Step2UI["Render Step 2: Discipline & Background"]
        Step2UI --> S2_Inputs["Select Sport (Football, Athletics, Kabaddi, etc.)\nEnter Playing Position, Training Experience, Achievements"]
        S2_Inputs --> S2_Validate{"Discipline Selected?"}
        S2_Validate -->|"No"| S2_Alert["Select Sports Category to Proceed"]
        S2_Validate -->|"Yes"| S2_Save["Save to athleteFlowState.sports\nAdvance Active Tab to Step 3"]
    end

    subgraph S3 ["Step 3: Performance Assessment Submission"]
        S2_Save --> Step3UI["Render Step 3: Physical Performance Measurements"]
        Step3UI --> S3_Inputs["Enter 100m Sprint (s), Long Jump (m), Vertical Jump (cm), Endurance\nOptional: Video URL & Profile Visibility (Public / Scouts Only)"]
        S3_Inputs --> S3_Calc["Compute Provisional Talent Score Formula (Max 100 Points)"]
        S3_Calc --> S3_DB1["supabaseClient.from('athlete_profiles').upsert(...)"]
        S3_DB1 --> S3_DB2["supabaseClient.from('assessments').insert(...)"]
        S3_DB2 --> S3_Done["Display Success Confirmation Banner\nAuto-redirect to talent-score.html (2200ms)"]
    end
```

---

## 5. Talent Score Calculation & Analytics Flow

Calculates physical benchmarking and populates data in `talent-score.html`.

```mermaid
flowchart LR
    subgraph Inputs ["Physical Performance Inputs"]
        InSprint["100m Sprint\n(Target: 10.8s = 40 pts)"]
        InLongJump["Long Jump\n(Target: 6.5m = 30 pts)"]
        InVertJump["Vertical Jump\n(Target: 70cm = 30 pts)"]
        InEndurance["Endurance Shuttle / Beep Test"]
    end

    subgraph CalculationEngine ["Talent Score Algorithm (talent-flow.html)"]
        Base["Base Score: 52"] --> CalcSprint["Sprint Component (10 to 40 pts)"]
        Base --> CalcLJ["Long Jump Component (10 to 30 pts)"]
        Base --> CalcVJ["Vertical Jump Component (10 to 30 pts)"]
        CalcSprint & CalcLJ & CalcVJ --> Aggregate["Weighted Aggregate (Capped 0 - 100)"]
    end

    subgraph DisplayLayer ["talent-score.html Presentation"]
        Aggregate --> DialGauge["Radial Dial Gauge (#displayScore)"]
        Aggregate --> DetailCards["Metric Breakdown Cards\n- Sprint Time\n- Jump Distances\n- Verification Status\n- Visibility Tier"]
        DetailCards --> UpgradeAction["Next Step: Upload Official Certificate -> upload-certificate.html"]
    end
```

---

## 6. Certificate Upload & Verification Flow

Maps document uploads to Supabase Object Storage and database records in `upload-certificate.html`.

```mermaid
flowchart TD
    U1["Athlete accesses upload-certificate.html"] --> U2{"Verify Active Session"}
    U2 -->|"No Session"| U_Login["Redirect to login.html"]
    U2 -->|"Active Session"| U3["Render Certificate Form & Historical Submissions"]
    
    U3 --> U4["User Selects PDF File + Inputs Tournament Name, Award Title, Sport, Visibility"]
    U4 --> U5{"File is Valid PDF?"}
    U5 -->|"No / Non-PDF"| U_FileErr["Show Alert: 'Please select a valid PDF file'"]
    
    U5 -->|"Valid PDF"| U6["Generate File Path: certificates/{userId}_{timestamp}.pdf"]
    U6 --> U7["Upload Binary to Supabase Storage: bucket 'certificates'"]
    U7 --> U8["Insert Record into public.certificates:\n(user_id, tournament_name, award_title, file_path, status='Pending')"]
    
    U8 --> U9{"Database Confirmation"}
    U9 -->|"Error"| U_DBErr["Display Storage / DB Error Message"]
    U9 -->|"Success"| U10["Show Success: 'Certificate submitted for verification!'\nReset Form & Refresh Submissions List"]
```

---

## 7. Coach & Scout Discovery Journey

Flowchart of candidate discovery on `home.html` (Grassroots Scouting Portal).

```mermaid
flowchart TD
    S1["Scout / Coach visits home.html#scouting-portal"] --> S2["Select Search Filters:\n- Taluk (Mangaluru, Bantwal, Puttur, etc.)\n- Sport Category (Football, Athletics, etc.)\n- Age Division (U-14, U-17, U-21, Senior)\n- Minimum Talent Score (40+, 60+, 80+)"]
    
    S2 --> S3["Click 'Search Candidates' (#portalFilterForm)"]
    S3 --> S4["Construct Query to athlete_profiles joined with assessments"]
    S4 --> S5["Execute Supabase Query"]
    
    S5 --> S6{"Matching Candidates Found?"}
    S6 -->|"Count = 0"| S_Empty["Display #portalEmpty Card\n('No matching candidates found - try adjusting filters')"]
    S6 -->|"Count > 0"| S_Grid["Render Candidate Cards into #candidatesGrid:\n- Full Name\n- Sport & Position\n- Location (Taluk, Karnataka)\n- Age Division\n- Talent Score (e.g. 78/100)\n- Verification Badge (Verified vs Self-Reported)"]
```

---

## 8. Admin Management & Approval Flow

Flowchart of administrative moderation and scout accreditation in `admin-dashboard.html`.

```mermaid
flowchart TD
    Adm1["Administrator navigates to admin-dashboard.html"] --> Adm2{"Session Check"}
    Adm2 -->|"No Session"| AdmLogin["Redirect to login.html"]
    Adm2 -->|"Authenticated"| Adm3["Execute loadMembers(): Query public.profiles ORDER BY created_at DESC"]
    
    Adm3 --> Adm4["Update Metric Counters:\n- Total Members\n- Registered Athletes\n- Coaches / Scouts\n- Dakshina Kannada Athletes"]
    
    Adm4 --> Adm5["Render Members Directory Table"]
    Adm5 --> AdmFilter{"Select Tab Filter"}
    AdmFilter -->|"All Members"| FilterAll["Display All Registered Records"]
    AdmFilter -->|"Athletes Only"| FilterAthletes["Filter profiles where role = 'athlete'"]
    AdmFilter -->|"Coaches / Scouts"| FilterScouts["Filter profiles where role includes 'scout'"]
    AdmFilter -->|"Pending Approval"| FilterPending["Filter profiles where is_approved = false"]
    
    FilterPending --> AdmApprove["Click '✓ Approve' on Pending Scout Record"]
    AdmApprove --> AdmUpdate["Execute supabaseClient.from('profiles').update({\n  role: 'scout',\n  is_approved: true\n}).eq('id', userId)"]
    AdmUpdate --> AdmRefresh["Update In-Memory Member Record & Refresh UI Badge to 'Active'"]
```

---

## 9. Session Guard & Protected Access Flow

Enforces authentication on all protected pages via `requireAuth()` in `supabase-config.js`.

```mermaid
flowchart TD
    Request["Browser accesses Protected Page:\n(home.html, talent-score.html, upload-certificate.html,\nathlete-dashboard.html, scout-dashboard.html, admin-dashboard.html)"]
    
    Request --> CheckConfig{"supabase-config.js initialized?"}
    CheckConfig -->|"No (CDN / Script Fail)"| FallbackLogin["window.location.replace('login.html')"]
    
    CheckConfig -->|"Yes"| ExecGuard["Execute requireAuth()"]
    ExecGuard --> CallSess["supabaseClient.auth.getSession()"]
    
    CallSess --> EvalSess{"Active Session & User?"}
    EvalSess -->|"Null or Expired"| FallbackLogin
    EvalSess -->|"Valid User Session"| ResolveUser["Return session.user Object\nAllow Page Initialization"]
    
    ResolveUser --> CheckPageSpecific{"Page Role Constraints"}
    CheckPageSpecific -->|"athlete-dashboard.html"| CheckAth{"profile.role == 'athlete'?"}
    CheckAth -->|"No"| AthNotice["Display 'This page is for athlete accounts only'"]
    CheckAth -->|"Yes"| LoadAth["Render Athlete Metrics & Profile Data"]
    
    CheckPageSpecific -->|"scout-dashboard.html"| CheckScout{"profile.is_approved == true?"}
    CheckScout -->|"No"| ScoutPending["Display 'Application is pending administrator approval'"]
    CheckScout -->|"Yes"| LoadScout["Enable Scout Candidate Search Tools"]
```

---

## 10. Site-Wide Page Navigation State Machine

Comprehensive map of all 11 existing pages and transitions between them.

```mermaid
stateDiagram-v2
    [*] --> index.html : Visitor Lands

    index.html --> register.html : Click "Create Account"
    index.html --> login.html : Click "Sign In"
    
    register.html --> index.html : Click "Back to Opening Page"
    register.html --> login.html : Click "Log In here" or on Successful Signup
    
    login.html --> index.html : Click "Back to Opening Page"
    login.html --> register.html : Click "Register here"
    login.html --> home.html : Successful Authentication (Session Issued)

    state home.html {
        [*] --> MainDashboard
        MainDashboard --> HeroScrollVideo : Scroll down
        MainDashboard --> LivePlatformStats : View live metrics
        MainDashboard --> ScoutingPortal : Filter candidates
    }

    home.html --> talent_flow.html : Click "Start Assessment Flow"
    home.html --> talent_score.html : Drawer -> "Talent Score"
    home.html --> upload_certificate.html : Drawer -> "Upload Certificate"
    home.html --> admin_dashboard.html : Drawer -> "Admin Directory"
    home.html --> login.html : Drawer -> "Sign Out" (signOutUser)

    state talent_flow.html {
        Step1_Personal --> Step2_Discipline : Validate Step 1
        Step2_Discipline --> Step3_Performance : Validate Step 2
        Step3_Performance --> [*] : Submit Assessment & Compute Score
    }

    talent_flow.html --> talent_score.html : Auto-forward on Submission
    talent_score.html --> home.html : Click "Back to Home"
    talent_score.html --> upload_certificate.html : Click "Upload Tournament Certificate"
    upload_certificate.html --> home.html : Click "Back to Home"
    admin_dashboard.html --> home.html : Click "RURAL ATHLETE" Brand
```

---

## 11. Current Implementation & Verification Matrix

| Flowchart Component | Implementation File(s) | Verification Status | Operational Notes |
| :--- | :--- | :--- | :--- |
| **Opening Cinematic Stage** | `index.html`, `script.js`, `style.css` | **[Verified Working]** | Rotating earth backdrop, natural character placement. |
| **User Registration** | `register.html`, `supabase-config.js` | **[Verified Working]** | Captures role, name, email, district/taluk; calls `signUp()`. |
| **User Sign In** | `login.html`, `supabase-config.js` | **[Verified Working]** | Stable stationary button; real error alerts. |
| **Session Enforcement** | `supabase-config.js` (`requireAuth`) | **[Verified Working]** | Guards all protected routes; auto-redirects invalid sessions. |
| **Interactive Video Hero** | `home.html`, `home.js`, `home.css` | **[Verified Working]** | Scroll lerp animation synchronized with `scrolling.mp4`. |
| **Talent Assessment Pipeline** | `talent-flow.html` | **[Verified Working]** | 3-step demographic and performance test form with auto-save. |
| **Talent Score Gauge** | `talent-score.html` | **[Verified Working]** | Radial dial displaying benchmarked scores (0-100). |
| **Scouting Search Portal** | `home.html`, `home.js` | **[Verified Working]** | Filters candidates by taluk, sport, division, and score. |
| **Certificate PDF Upload** | `upload-certificate.html` | **[Verified Working]** | Uploads to Supabase storage bucket `'certificates'`. |
| **Admin Member Directory** | `admin-dashboard.html` | **[Verified Working]** | Member metrics and scout approval updates in `public.profiles`. |
| **Scout Standalone Search** | `scout-dashboard.html` | **[Planned / Scaffolded]** | Displays account status; search engine planned. |
| **Database Sync Trigger** | Supabase Postgres SQL | **[Action Required]** | Execute `on_auth_user_created` trigger in SQL editor. |
