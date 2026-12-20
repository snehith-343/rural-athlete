# RuralAthlete — Page Navigation Map

This document maps every existing HTML page in the **RuralAthlete** project, its purpose, access protection, and all verified navigation links, form redirects, and discrepancies.

---

## 1. Visual Page Navigation Graph

```mermaid
flowchart TD
    Index["index.html<br/>(Opening Stage - Public)"]
    Register["register.html<br/>(Create Account - Public)"]
    Login["login.html<br/>(Sign In - Public)"]
    Home["home.html<br/>(Authenticated Portal)"]
    TalentFlow["talent-flow.html<br/>(3-Step Assessment Wizard)"]
    TalentScore["talent-score.html<br/>(Talent Score Breakdown)"]
    UploadCert["upload-certificate.html<br/>(Upload PDF Certificate)"]
    AdminDash["admin-dashboard.html<br/>(Admin Members Directory)"]
    AthleteDash["athlete-dashboard.html<br/>(Athlete Dashboard)"]
    ScoutDash["scout-dashboard.html<br/>(Coach & Scout Dashboard)"]
    Assessment["assessment.html<br/>(Standalone Assessment)"]

    %% Public Entry Links
    Index -->|Create Account btn| Register
    Index -->|Sign In btn| Login

    Register -->|Log In here link| Login
    Register -->|Back to Opening Page| Index
    Register -->|Signup w/ active session 2s| Login

    Login -->|Register here link| Register
    Login -->|Back to Opening Page| Index
    Login -->|Auth success 1s| Home

    %% Home Page & Drawer Links
    Home -->|Brand logo / Home| Home
    Home -->|Start Assessment Flow CTA| TalentFlow
    Home -->|Drawer: Talent Score| TalentScore
    Home -->|Drawer: Upload Certificate| UploadCert
    Home -->|Drawer: Admin Directory| AdminDash
    Home -->|Drawer: Sign Out| Login
    Home -.->|Auth guard fail| Login

    %% Sub-flows from Home
    TalentFlow -->|Header / Return to Home| Home
    TalentFlow -->|Step 3 submit success 2.2s| TalentScore

    TalentScore -->|Header / Back to Home| Home
    TalentScore -->|Upload Tournament Certificate| UploadCert
    TalentScore -->|Empty state CTA| TalentFlow

    UploadCert -->|Header / Back to Home| Home

    AdminDash -->|Header / Back to Site| Home
    AdminDash -.->|Auth guard fail| Login

    %% Standalone / Legacy-linked Pages (Not linked from home.html)
    AthleteDash -->|Log out btn| Login
    AthleteDash -.->|Session fail| Login
    AthleteDash -.->|assessmentBtn clicked:<br/>JS prevents navigation!| Assessment

    ScoutDash -->|Nav: Home| Index
    ScoutDash -->|Nav: Athlete Dashboard| AthleteDash
    ScoutDash -->|Nav: Login| Login
    ScoutDash -.->|Auth guard fail| Login

    Assessment -->|Nav: Home| Index
    Assessment -->|Nav: Dashboard| AthleteDash
    Assessment -->|Nav: Login| Login
    Assessment -.->|Auth guard fail| Login
```

> **Legend:** Solid arrows (`-->`) are clickable links or active redirects. Dotted arrows (`-.->`) are auth-guard redirects or prevented links.

---

## 2. Complete Page-by-Page Inventory (All 11 Pages)

| # | Page | Purpose | Auth Check on Load | Outbound Navigation (Links & JS Redirects) |
|---|---|---|---|---|
| 1 | [`index.html`](../index.html) | Cinematic opening screen with Earth video backdrop & character showcase | Public | • `register.html` (`#openRegisterBtn`)<br/>• `login.html` (`#openLoginBtn`) |
| 2 | [`register.html`](../register.html) | Account creation for Athletes and Coaches/Scouts | Public | • `login.html` ("Log In here" + 2s redirect after signup when session is returned)<br/>• `index.html` ("Back to Opening Page") |
| 3 | [`login.html`](../login.html) | Supabase Auth login with runaway Sign In button arena | Public | • `home.html` (1s redirect on auth success)<br/>• `register.html` ("Register here")<br/>• `index.html` ("Back to Opening Page") |
| 4 | [`home.html`](../home.html) | Authenticated main hub: scroll hero video, purpose, live stats, Scouting Portal | `requireAuth()` (`home.js`) | • `home.html` (logo & drawer)<br/>• `talent-flow.html` ("Start Assessment Flow")<br/>• `talent-score.html` (drawer)<br/>• `upload-certificate.html` (drawer)<br/>• `admin-dashboard.html` (drawer)<br/>• `#how-it-works`, `#scouting-portal` (in-page anchors)<br/>• `login.html` (`signOutUser()` & `requireAuth()` fail) |
| 5 | [`talent-flow.html`](../talent-flow.html) | 3-step guided profile & assessment wizard | **None on load** (checks `getSession()` on Step 3 submit) | • `home.html` (logo & "Return to Home")<br/>• `talent-score.html` (2.2s redirect after Step 3 submit) |
| 6 | [`talent-score.html`](../talent-score.html) | Shows latest provisional/verified Talent Score & physical metrics | **None on load** (shows empty state if unauthenticated) | • `home.html` (logo & "Back to Home")<br/>• `talent-flow.html` (empty state CTA)<br/>• `upload-certificate.html` ("Upload Tournament Certificate") |
| 7 | [`upload-certificate.html`](../upload-certificate.html) | PDF certificate upload & verification status list | **None on load** (checks `getSession()` on submit) | • `home.html` (logo & "Back to Home") |
| 8 | [`admin-dashboard.html`](../admin-dashboard.html) | Directory of registered `profiles` & scout approval button | `requireAuth()` | • `home.html` (logo & "Back to Site")<br/>• `login.html` (`requireAuth()` fail) |
| 9 | [`athlete-dashboard.html`](../athlete-dashboard.html) | Standalone athlete profile & assessment history page | `getSession()` redirect | • `login.html` (Log out button & session fail)<br/>• `assessment.html` (`#assessmentBtn` — **currently intercepted by `event.preventDefault()`**) |
| 10 | [`scout-dashboard.html`](../scout-dashboard.html) | Coach/Scout approval status page & placeholder search | `requireAuth()` | • `index.html` (top nav "Home" & logo)<br/>• `athlete-dashboard.html` (top nav)<br/>• `login.html` (top nav & `requireAuth()` fail) |
| 11 | [`assessment.html`](../assessment.html) | Standalone single-page physical assessment form | `requireAuth()` | • `index.html` (top nav "Home" & logo)<br/>• `athlete-dashboard.html` (top nav "Dashboard")<br/>• `login.html` (top nav & `requireAuth()` fail) |

---

## 3. Navigation Discrepancies Observed

1. **Isolated Sub-App Cluster (`athlete-dashboard.html`, `scout-dashboard.html`, `assessment.html`):**
   - None of these three pages are linked from `home.html`, `login.html`, or `register.html`. They can currently only be reached by typing their URLs directly or navigating between one another.
   - Their top navigation bars link "Home" to `index.html` (the public opening page) instead of `home.html` (the authenticated portal).
2. **Intercepted Button on `athlete-dashboard.html`:**
   - `<a href="assessment.html" id="assessmentBtn">` has an inline click listener calling `event.preventDefault()` and showing `"Sports assessment is the next feature we will build."`, blocking navigation to `assessment.html`.
3. **Unlinked `talent-flow.html` / `talent-score.html` / `upload-certificate.html` Auth Guards:**
   - These three pages use `home.css` and link back to `home.html`, but do not call `requireAuth()` on initial load unlike `home.html` and `admin-dashboard.html`.
