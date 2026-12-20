# RuralAthlete — 10 Enhancements Implementation Plan

## Overview
This plan covers the 10 requested enhancements for the RuralAthlete vanilla HTML/CSS/JS + Supabase application, preserving existing styling, animations, routes, and data.

---

## Implementation Order & Phases

### Phase 1: Registration Password 4-Rule Live Validation (#1)
- **Files affected:** `register.html`, `supabase-config.js` (optional shared validator helper), `schema.sql` (if backend check/trigger needed; note Supabase Auth password policy is configured in Supabase Dashboard -> Authentication -> Providers -> Email, plus we can add a client-side + Edge Function/RPC or auth check).
- **Changes:**
  - Add a real-time 4-point validation checklist directly below `#password` in `register.html`:
    1. Minimum 8 characters
    2. At least one alphabet letter (`A–Z` / `a–z`)
    3. At least one number (`0–9`)
    4. At least one special character (`!@#$%^&*`)
  - Dynamically turn each rule green (`✓`) as the user types.
  - Disable the submit button until all 4 rules pass.
  - Enforce the same 4 rules on submission and document/configure Supabase Auth minimum password requirements.
- **Test cases:**
  - Typing partial passwords updates individual checkmarks.
  - Submit button remains disabled until all 4 rules pass.
  - Submitting with valid password succeeds.

### Phase 2: Forgot Password Flow (#2)
- **Files affected:** `login.html`, new `reset-password.html` (or dedicated reset view).
- **Changes:**
  - Add a "Forgot Password?" link below the password input in `login.html` that opens a password recovery modal/form calling `supabaseClient.auth.resetPasswordForEmail(email, { redirectTo })`.
  - Create `reset-password.html` listening to `supabaseClient.auth.onAuthStateChange` for the `PASSWORD_RECOVERY` event.
  - Enforce the same 4-rule password validation from #1 on the new password form and call `supabaseClient.auth.updateUser({ password })`.
  - Document exact Redirect URLs to whitelist in Supabase Dashboard.
- **Test cases:**
  - Requesting reset email sends recovery link.
  - Opening recovery link triggers `PASSWORD_RECOVERY` and allows setting a new 4-rule-compliant password.

### Phase 3: Role-Based Route Protection & Scout Verification (#9 & #10)
- **Files affected:** `supabase-config.js`, `schema.sql` (migration), `register.html`, `login.html`, `athlete-dashboard.html`, `scout-dashboard.html`, `assessment.html`, `upload-certificate.html`, `admin-dashboard.html`, `talent-score.html`, plus Supabase Edge Function (or `SECURITY DEFINER` RPC) for `SCOUT_INVITE_CODE` verification.
- **Changes:**
  - **Frontend Route Guards:** Add `requireAuth(allowedRoles)` helper in `supabase-config.js` and invoke it on protected pages (`athlete-dashboard.html`, `scout-dashboard.html`, `admin-dashboard.html`, `assessment.html`, `upload-certificate.html`). Redirect unauthorized roles to their appropriate dashboard or `login.html`.
  - **Scout Registration & Anti-Fake Login (#10):**
    - Require email verification before activating any Scout account.
    - Add Scout credentials fields (Organization/Club Name + Official Scout ID + optional Invite Code) to `register.html` when Scout role is selected.
    - Validate `SCOUT_INVITE_CODE` server-side (via Edge Function or `SECURITY DEFINER` RPC reading a server secret/config, never in frontend JS). If valid, set `is_scout_verified = true` (and `role = 'scout'`); otherwise default `is_scout_verified = false` (`role = 'scout_pending'`).
    - Enforce via Supabase RLS and UI that unverified Scouts are blocked from viewing sensitive athlete contact details, certificates, or full records, showing a "Pending Scout Verification" notice.
  - **RLS Policies (#9):** Update `schema.sql` with strict RLS policies on `profiles`, `athlete_profiles`, `assessments`, `certificates`, and `scout_applications` so Athletes cannot query Scout-only data and Scouts cannot modify Athlete records.
- **Test cases:**
  - Athlete visiting `/scout-dashboard.html` is redirected.
  - Unverified Scout sees "Pending Scout Verification" and RLS blocks sensitive athlete data.
  - Scout with valid server-side invite code is verified.

### Phase 4: Year-Wise Profile & Assessment Upgrade + Talent Score Chart (#3 & #8)
- **Files affected:** `schema.sql` (migration), `assessment.html`, `athlete-dashboard.html`, `talent-score.html`.
- **Changes:**
  - **Database (#3):** Add `assessment_year integer not null default extract(year from now())::integer` to `public.assessments` (and `academic_year` alias/column if needed) with a unique constraint `unique (user_id, assessment_year)`. Backfill existing rows with `extract(year from created_at)::integer` without overwriting or deleting historical records.
  - **UI (#3):** Add year selector to `assessment.html` / `athlete-dashboard.html` so athletes can submit/update their current year's assessment while preserving past years' records.
  - **Chart (#8):** On `athlete-dashboard.html`, render a lightweight SVG/CSS bar or line chart showing Talent Score progression across years (e.g., `2024: 68 → 2025: 76`).
- **Test cases:**
  - Submitting 2025 assessment, then 2026 assessment preserves 2025 record.
  - Re-submitting 2026 updates 2026 record without creating a duplicate.
  - Chart renders year-wise progression accurately.

### Phase 5: Fix "Verified Assessments: 0" Bug & Certificate File Validation + Scout Preview (#6 & #7)
- **Files affected:** `scout-dashboard.html`, `upload-certificate.html`, `schema.sql` (Storage RLS / signed URL support).
- **Changes:**
  - **Bug Fix (#6):** Inspect `scout-dashboard.html` around line 1052 (`assessmentsOnly.filter((r) => r.verificationStatus === "Verified")`) and data mapping to see why `statVerifiedCount` is `0` when cards show `verified` badges (likely case-sensitivity `"verified"` vs `"Verified"`, or `is_verified` / `status` field mismatch). Align filter/counter logic.
  - **Certificate Validation (#7):** In `upload-certificate.html`, strictly validate file type (`.pdf`, `.jpg`, `.jpeg`, `.png`) and max size (`5 MB`), showing clear error messages.
  - **Scout Preview (#7):** In `scout-dashboard.html`, add a "View Certificate" button on athlete cards when a certificate exists, using `supabaseClient.storage.from('certificates').createSignedUrl(path, 60)` (or public URL fallback if bucket is public) to securely preview/open it.
- **Test cases:**
  - `statVerifiedCount` matches the number of verified badges displayed.
  - Uploading `.exe` or `> 5 MB` file is rejected with a clear error.
  - Verified Scout can click "View Certificate" to open/preview the certificate.

### Phase 6: Delete Certificate & Video URL + Delete Athlete Account (#4 & #5)
- **Files affected:** `athlete-dashboard.html`, `upload-certificate.html`, `assessment.html`, `schema.sql` (RPC / Edge Function for account deletion).
- **Changes:**
  - **Delete Certificate & Video URL (#4):** Add "Delete" / "Remove" buttons next to uploaded certificates and submitted video URLs. Require explicit `confirm()` / modal confirmation before deleting the file from Supabase Storage and clearing the DB reference, updating the UI immediately.
  - **Delete Athlete Account (#5):** Add a "Danger Zone" section at the bottom of `athlete-dashboard.html` with a "Delete Account" button. Show a confirmation modal requiring the user to type `DELETE`. On confirmation, call a secure server-side Edge Function or `SECURITY DEFINER` RPC (using `service_role` / `auth.admin.deleteUser` or deleting `auth.users` row) to delete public DB records, Storage files, and `auth.users` record, then sign out and redirect to `index.html` / `login.html`.
- **Test cases:**
  - Canceling confirmation leaves certificate/video/account intact.
  - Confirming certificate/video deletion removes Storage object and DB reference.
  - Confirming account deletion removes DB records, Storage files, and `auth.users` entry, allowing clean re-registration.

---

## Security & Data Protection Notes
- **No `service_role` key in frontend code.** Account deletion of `auth.users` and `SCOUT_INVITE_CODE` validation must run server-side (Supabase Edge Function or `SECURITY DEFINER` Postgres function).
- **Backward-compatible migrations:** All `schema.sql` changes use `add column if not exists`, `create table if not exists`, and safe backfills. No tables dropped or truncated.
- **Environment / Dashboard Configuration Required:**
  - Supabase Dashboard -> Authentication -> URL Configuration: whitelist Redirect URLs for password reset and email verification.
  - Supabase Dashboard -> Authentication -> Providers -> Email: enable email confirmation and 8+ char password policy.
  - Edge Function secret: `SCOUT_INVITE_CODE` (and `SUPABASE_SERVICE_ROLE_KEY` for account deletion).
