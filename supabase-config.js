/**
 * RuralAthlete — Supabase Configuration & Auth Helpers
 *
 * This project uses Supabase's modern "publishable key" format
 * (sb_publishable_...) which is fully compatible with @supabase/supabase-js@2.
 *
 * SAFE for frontend/browser code — governed by Row Level Security (RLS).
 * NEVER put the service-role / sb_secret_ key here.
 */

const SUPABASE_URL = "https://rufwicjnomnbkwpdryxo.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_ExIVpryX9JI_xzO1AIarBg_y4BG-bOF";

// ---------------------------------------------------------------------------
// Initialise Supabase JS v2 client (exposed on both global scope and window)
// ---------------------------------------------------------------------------
var supabaseClient = null;
if (typeof window !== "undefined") {
  window.supabaseClient = null;
}

(function initSupabase() {
  if (typeof window === "undefined") return;

  if (!window.supabase || typeof window.supabase.createClient !== "function") {
    console.error("[RuralAthlete] Supabase CDN not loaded — place its <script> tag BEFORE supabase-config.js.");
    return;
  }

  try {
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
    window.supabaseClient = supabaseClient;
    console.log("[RuralAthlete] Supabase client ready.");
  } catch (err) {
    console.error("[RuralAthlete] createClient failed:", err.message);
  }
})();

// ---------------------------------------------------------------------------
// Schema-resilient helpers: work cleanly against both the live Supabase tables
// (profiles, assessments, scout_applications) and the extended schema.sql.
// ---------------------------------------------------------------------------
function isMissingColumnOrTableError(err) {
  if (!err) return false;
  const msg = String(err.message || err.details || "").toLowerCase();
  return (
    err.code === "42703" ||
    err.code === "42P01" ||
    err.code === "PGRST204" ||
    err.code === "PGRST205" ||
    msg.includes("does not exist") ||
    msg.includes("schema cache")
  );
}

// ---------------------------------------------------------------------------
// ensureScoutApplicationExists — records a pending application in
// public.scout_applications (including scout_name) for scout accounts.
// ---------------------------------------------------------------------------
async function ensureScoutApplicationExists(userId, scoutName) {
  if (!supabaseClient || !userId) return null;

  try {
    const { data: existing, error: selectErr } = await supabaseClient
      .from("scout_applications")
      .select("*")
      .eq("id", userId)
      .maybeSingle();

    if (selectErr) {
      if (!isMissingColumnOrTableError(selectErr)) {
        console.warn("[RuralAthlete] scout_applications lookup warning:", selectErr.message);
      }
      return null;
    }

    if (existing) {
      if (scoutName && !existing.scout_name && Object.prototype.hasOwnProperty.call(existing, "scout_name")) {
        const { data: updatedApp } = await supabaseClient
          .from("scout_applications")
          .update({ scout_name: scoutName })
          .eq("id", userId)
          .select("*")
          .maybeSingle();
        return updatedApp || existing;
      }
      return existing;
    }

    const rowWithName = {
      id: userId,
      scout_name: scoutName || "Scout",
      status: "pending"
    };

    let { data: inserted, error: insertErr } = await supabaseClient
      .from("scout_applications")
      .insert(rowWithName)
      .select("*")
      .maybeSingle();

    // Fall back without scout_name if column has not been added in Supabase yet
    if (insertErr && isMissingColumnOrTableError(insertErr)) {
      const retry = await supabaseClient
        .from("scout_applications")
        .insert({ id: userId, status: "pending" })
        .select("*")
        .maybeSingle();
      inserted = retry.data;
      insertErr = retry.error;
    }

    if (insertErr) {
      console.warn("[RuralAthlete] scout_applications insert warning:", insertErr.message);
      return null;
    }

    return inserted;
  } catch (err) {
    console.warn("[RuralAthlete] ensureScoutApplicationExists error:", err.message);
    return null;
  }
}

// ---------------------------------------------------------------------------
// ensureProfileExists — inserts a row in public.profiles if missing and
// creates a scout_applications row when the user is a scout.
// ---------------------------------------------------------------------------
async function ensureProfileExists(user, fallbackMeta = {}) {
  if (!supabaseClient || !user || !user.id) return null;

  try {
    const { data: existing, error: selectError } = await supabaseClient
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    if (selectError) {
      console.warn("[RuralAthlete] Profile lookup warning:", selectError.message);
      return null;
    }

    const meta = user.user_metadata || {};
    const fullName = fallbackMeta.full_name || meta.full_name || (user.email ? user.email.split("@")[0] : "Member");
    const requestedRole = fallbackMeta.requested_role || meta.requested_role || meta.role || "athlete";
    const isScout = requestedRole === "scout" || requestedRole === "scout_pending";

    if (existing) {
      const updates = {};
      if (isScout && existing.role === "athlete") {
        updates.role = "scout";
        if (Object.prototype.hasOwnProperty.call(existing, "is_approved")) {
          updates.is_approved = false;
        }
      }
      if (!existing.email && (user.email || fallbackMeta.email)) {
        updates.email = user.email || fallbackMeta.email;
      }

      let currentProfile = existing;
      if (Object.keys(updates).length > 0) {
        const { data: updatedProfile, error: updateError } = await supabaseClient
          .from("profiles")
          .update(updates)
          .eq("id", user.id)
          .select("*")
          .maybeSingle();

        if (!updateError && updatedProfile) {
          currentProfile = updatedProfile;
        } else if (updateError && isMissingColumnOrTableError(updateError) && updates.role) {
          const { data: minUpdated } = await supabaseClient
            .from("profiles")
            .update({ role: updates.role })
            .eq("id", user.id)
            .select("*")
            .maybeSingle();
          if (minUpdated) currentProfile = minUpdated;
        }
      }

      if (currentProfile.role === "scout" || currentProfile.role === "scout_pending" || isScout) {
        await ensureScoutApplicationExists(user.id, currentProfile.full_name || fullName);
      }
      return currentProfile;
    }

    const district = fallbackMeta.district || meta.district || "Dakshina Kannada";
    const taluk = fallbackMeta.taluk || meta.taluk || "Mangaluru";
    const targetRole = isScout ? "scout" : "athlete";

    const extendedRow = {
      id: user.id,
      full_name: fullName,
      email: user.email || fallbackMeta.email || "",
      district: district,
      taluk: taluk,
      role: targetRole,
      is_approved: !isScout
    };

    let { data: inserted, error: insertError } = await supabaseClient
      .from("profiles")
      .insert(extendedRow)
      .select("*")
      .maybeSingle();

    // Fall back to minimal columns if optional columns (taluk, email, is_approved) do not exist
    if (insertError && isMissingColumnOrTableError(insertError)) {
      const minimalRow = {
        id: user.id,
        full_name: fullName,
        district: district,
        role: targetRole
      };
      const retry = await supabaseClient
        .from("profiles")
        .insert(minimalRow)
        .select("*")
        .maybeSingle();
      inserted = retry.data;
      insertError = retry.error;
    }

    if (insertError) {
      console.warn("[RuralAthlete] Profile insert warning:", insertError.message);
      return null;
    }

    if (isScout) {
      await ensureScoutApplicationExists(user.id, fullName);
    }

    return inserted;
  } catch (err) {
    console.warn("[RuralAthlete] ensureProfileExists error:", err.message);
    return null;
  }
}

// ---------------------------------------------------------------------------
// requireAuth — redirect to login if no active session. Returns user or null.
// ---------------------------------------------------------------------------
async function requireAuth() {
  if (!supabaseClient) {
    window.location.replace("login.html");
    return null;
  }
  const { data: { session }, error } = await supabaseClient.auth.getSession();
  if (error || !session?.user) {
    window.location.replace("login.html");
    return null;
  }
  return session.user;
}

// ---------------------------------------------------------------------------
// getCurrentUser — returns authenticated user or null (no localStorage fallback)
// ---------------------------------------------------------------------------
async function getCurrentUser() {
  if (!supabaseClient) return null;
  const { data: { session }, error } = await supabaseClient.auth.getSession();
  if (error || !session) return null;
  return session.user || null;
}

// ---------------------------------------------------------------------------
// signOutUser — sign out from Supabase, redirect to login
// ---------------------------------------------------------------------------
async function signOutUser() {
  if (supabaseClient) {
    const { error } = await supabaseClient.auth.signOut();
    if (error) console.error("[RuralAthlete] Sign-out error:", error.message);
  }
  window.location.href = "login.html";
}

// ---------------------------------------------------------------------------
// getUserRole — fetch logged-in user's role from public.profiles
// ---------------------------------------------------------------------------
async function getUserRole(userId) {
  if (!supabaseClient || !userId) return null;
  try {
    const { data, error } = await supabaseClient
      .from("profiles")
      .select("role")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      console.warn("[RuralAthlete] Role lookup error:", error.message);
      return null;
    }
    return data?.role || null;
  } catch (err) {
    console.warn("[RuralAthlete] getUserRole failed:", err.message);
    return null;
  }
}

// ---------------------------------------------------------------------------
// getUserRoleByEmail — fetch logged-in user's role from public.profiles by email
// ---------------------------------------------------------------------------
async function getUserRoleByEmail(email, fallbackUserId) {
  if (!supabaseClient) return null;
  try {
    if (email) {
      const { data, error } = await supabaseClient
        .from("profiles")
        .select("role")
        .ilike("email", email.trim())
        .maybeSingle();

      if (!error && data?.role) {
        return data.role;
      }
    }
    if (fallbackUserId) {
      return await getUserRole(fallbackUserId);
    }
    return null;
  } catch (err) {
    console.warn("[RuralAthlete] getUserRoleByEmail failed:", err.message);
    return fallbackUserId ? await getUserRole(fallbackUserId) : null;
  }
}

// ---------------------------------------------------------------------------
// getDashboardForRole — canonical dashboard route per role
// ---------------------------------------------------------------------------
function getDashboardForRole(role) {
  if (role === "scout" || role === "scout_pending") {
    return "scout-dashboard.html";
  }
  if (role === "admin") {
    return "admin-dashboard.html";
  }
  return "home.html";
}

// ---------------------------------------------------------------------------
// resolveEffectiveRole — use DB profile role as source of truth so athletes
// cannot enter scout-only pages; fall back to metadata only if profile missing
// ---------------------------------------------------------------------------
function resolveEffectiveRole(user, dbRole) {
  if (dbRole === "admin" || dbRole === "scout" || dbRole === "scout_pending") {
    return dbRole;
  }
  const metaRole = user?.user_metadata?.requested_role || user?.user_metadata?.role;
  if (metaRole === "scout" || metaRole === "scout_pending") {
    return "scout";
  }
  return dbRole || "athlete";
}

// ---------------------------------------------------------------------------
// enforceRoleGuard — verify session and role; redirect unauthorized users
// ---------------------------------------------------------------------------
async function enforceRoleGuard(allowedRoles) {
  const user = await requireAuth();
  if (!user) return null;

  const profile = await ensureProfileExists(user);
  const fetchedRole = await getUserRole(user.id);
  const role = resolveEffectiveRole(user, fetchedRole || profile?.role);

  if (Array.isArray(allowedRoles) && !allowedRoles.includes(role)) {
    window.location.replace(getDashboardForRole(role));
    return null;
  }

  return { user, role, profile };
}

// ---------------------------------------------------------------------------
// validatePasswordRules — shared 4-rule password validator
// ---------------------------------------------------------------------------
function validatePasswordRules(password) {
  const pwd = typeof password === "string" ? password : "";
  const rules = {
    minLength: pwd.length >= 8,
    hasLetter: /[A-Za-z]/.test(pwd),
    hasNumber: /[0-9]/.test(pwd),
    hasSpecial: /[!@#$%^&*]/.test(pwd)
  };
  return {
    rules,
    isValid: rules.minLength && rules.hasLetter && rules.hasNumber && rules.hasSpecial
  };
}

// ---------------------------------------------------------------------------
// Password visibility toggle ("Show / Hide Password")
// ---------------------------------------------------------------------------
if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", () => {
    const eyeOpen = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
    const eyeClosed = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>';

    document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetId = btn.getAttribute("data-toggle-password");
        const input = document.getElementById(targetId);
        if (!input) return;
        const isHidden = input.type === "password";
        input.type = isHidden ? "text" : "password";
        btn.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
        btn.innerHTML = isHidden ? eyeClosed : eyeOpen;
      });
    });
  });
}
