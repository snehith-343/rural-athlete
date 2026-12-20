/**
 * RuralAthlete — Authenticated Home Page Scripts
 * - Hamburger drawer control
 * - Ultra-smooth momentum-interpolated scroll video synchronization
 * - Cinematic title reveal with athletic gold glow
 * - Real Supabase stats & local fallback
 * - Scouting portal search and filter queries
 */

document.addEventListener("DOMContentLoaded", async () => {
  const allowed = await initAuthSession();   // must be first — redirects if unauthenticated or scout
  if (!allowed) return;
  initHamburgerNavigation();
  initSmoothScrollVideoHero();
  loadRealPlatformStatistics();
});

/* ==========================================================================
   1. Session Verification, Role-Based Routing & Header Badge
   ========================================================================== */
async function initAuthSession() {
  // requireAuth() redirects to login.html if there is no real Supabase session
  const user = await requireAuth();
  if (!user) return false; // redirect already issued

  const profile = typeof ensureProfileExists === "function"
    ? await ensureProfileExists(user)
    : null;

  const fetchedRole = typeof getUserRole === "function"
    ? await getUserRole(user.id)
    : null;

  const role = typeof resolveEffectiveRole === "function"
    ? resolveEffectiveRole(user, fetchedRole || profile?.role)
    : (fetchedRole || profile?.role || (user.user_metadata?.requested_role === "scout" ? "scout" : "athlete"));

  // Scouts are always routed to their dedicated Scout Dashboard
  if (role === "scout" || role === "scout_pending") {
    window.location.replace("scout-dashboard.html");
    return false;
  }

  const navDashboardLink = document.getElementById("navDashboardLink");
  const navAdminItem = document.getElementById("navAdminItem");
  if (role === "admin") {
    if (navDashboardLink) {
      navDashboardLink.href = "admin-dashboard.html";
      navDashboardLink.textContent = "👑 Admin Dashboard";
    }
    if (navAdminItem) navAdminItem.style.display = "block";
  } else {
    if (navDashboardLink) {
      navDashboardLink.href = "athlete-dashboard.html";
      navDashboardLink.textContent = "📊 Athlete Dashboard";
    }
    if (navAdminItem) navAdminItem.style.display = "none";
  }

  const roleLabels = {
    admin: "Admin",
    scout: "Coach / Scout",
    scout_pending: "Scout (Pending)",
    athlete: "Athlete"
  };
  const roleLabel = roleLabels[role] || "Athlete";

  const userRoleBadge = document.getElementById("userRoleBadge");
  if (userRoleBadge) {
    const name = profile?.full_name || user.user_metadata?.full_name || (user.email ? user.email.split("@")[0] : "Member");
    userRoleBadge.textContent = `${name} • ${roleLabel}`;
  }

  return true;
}

/* ==========================================================================
   2. Hamburger Navigation Drawer
   ========================================================================== */
function initHamburgerNavigation() {
  const hamburgerBtn = document.getElementById("hamburgerBtn");
  const navDrawer = document.getElementById("navDrawer");
  const drawerBackdrop = document.getElementById("drawerBackdrop");
  const closeDrawerBtn = document.getElementById("closeDrawerBtn");
  const signOutBtn = document.getElementById("signOutBtn");

  function openMenu() {
    hamburgerBtn?.classList.add("active");
    navDrawer?.classList.add("open");
    drawerBackdrop?.classList.add("active");
    document.body.style.overflow = "hidden";
  }

  function closeMenu() {
    hamburgerBtn?.classList.remove("active");
    navDrawer?.classList.remove("open");
    drawerBackdrop?.classList.remove("active");
    document.body.style.overflow = "";
  }

  hamburgerBtn?.addEventListener("click", () => {
    if (navDrawer?.classList.contains("open")) {
      closeMenu();
    } else {
      openMenu();
    }
  });

  closeDrawerBtn?.addEventListener("click", closeMenu);
  drawerBackdrop?.addEventListener("click", closeMenu);

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && navDrawer?.classList.contains("open")) {
      closeMenu();
    }
  });

  signOutBtn?.addEventListener("click", signOutUser);
}

/* ==========================================================================
   3. Ultra-Smooth Momentum-Interpolated Hero Video Animation
   ========================================================================== */
function initSmoothScrollVideoHero() {
  const heroContainer = document.getElementById("signatureHero");
  const scrollVideo = document.getElementById("scrollVideo");
  const heroTitleWrapper = document.getElementById("heroTitleWrapper");

  if (!heroContainer) return;

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReducedMotion) {
    scrollVideo.autoplay = true;
    scrollVideo.loop = true;
    scrollVideo.play().catch(() => {});
    if (heroTitleWrapper) {
      heroTitleWrapper.style.opacity = "1";
      heroTitleWrapper.style.transform = "scale(1)";
    }
    return;
  }

  if (scrollVideo) scrollVideo.pause();

  let targetProgress = 0;
  let currentProgress = 0;
  let isTicking = false;

  function calculateTargetProgress() {
    const rect = heroContainer.getBoundingClientRect();
    const totalScroll = heroContainer.offsetHeight - window.innerHeight;
    if (totalScroll <= 0) return;

    let p = -rect.top / totalScroll;
    targetProgress = Math.max(0, Math.min(1, p));

    if (!isTicking) {
      isTicking = true;
      requestAnimationFrame(updateVideoFrame);
    }
  }

  function updateVideoFrame() {
    // Smooth lerp interpolation factor (0.10 gives fluid video feel)
    currentProgress += (targetProgress - currentProgress) * 0.10;

    if (scrollVideo && scrollVideo.duration) {
      scrollVideo.currentTime = currentProgress * scrollVideo.duration;
    }

    // Title reveal curve: peaks between 0.35 and 0.70 of scroll depth
    if (heroTitleWrapper) {
      let alpha = 0;
      if (currentProgress >= 0.15 && currentProgress <= 0.85) {
        if (currentProgress < 0.45) {
          alpha = (currentProgress - 0.15) / 0.30;
        } else if (currentProgress <= 0.65) {
          alpha = 1;
        } else {
          alpha = 1 - (currentProgress - 0.65) / 0.20;
        }
      }
      alpha = Math.max(0, Math.min(1, alpha));

      const scale = 0.88 + alpha * 0.14;
      const translateY = (1 - alpha) * 20;

      heroTitleWrapper.style.opacity = alpha.toFixed(3);
      heroTitleWrapper.style.transform = `translateY(${translateY.toFixed(1)}px) scale(${scale.toFixed(3)})`;
    }

    // Continue animation loop if still moving
    if (Math.abs(targetProgress - currentProgress) > 0.001) {
      requestAnimationFrame(updateVideoFrame);
    } else {
      isTicking = false;
    }
  }

  window.addEventListener("scroll", calculateTargetProgress, { passive: true });
  calculateTargetProgress();
}

/* ==========================================================================
   4. Real Database-Backed Statistics from Supabase
   ========================================================================== */
async function loadRealPlatformStatistics() {
  const statAthletes = document.getElementById("statAthletes");
  const statScouts = document.getElementById("statScouts");
  const statOpportunities = document.getElementById("statOpportunities");
  const statAssessments = document.getElementById("statAssessments");

  if (!supabaseClient) {
    if (statAthletes) statAthletes.textContent = "—";
    if (statScouts) statScouts.textContent = "—";
    if (statOpportunities) statOpportunities.textContent = "—";
    if (statAssessments) statAssessments.textContent = "—";
    return;
  }

  try {
    const { count: aCount } = await supabaseClient
      .from('profiles')
      .select('*', { count: 'exact', head: true })
      .eq('role', 'athlete');

    const { count: sCount } = await supabaseClient
      .from('profiles')
      .select('*', { count: 'exact', head: true })
      .in('role', ['scout', 'scout_pending']);

    const { count: oCount } = await supabaseClient
      .from('verified_opportunities')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'Confirmed');

    const { count: asCount } = await supabaseClient
      .from('assessments')
      .select('*', { count: 'exact', head: true });

    if (statAthletes) statAthletes.textContent = aCount ?? 0;
    if (statScouts) statScouts.textContent = sCount ?? 0;
    if (statOpportunities) statOpportunities.textContent = oCount ?? 0;
    if (statAssessments) statAssessments.textContent = asCount ?? 0;
  } catch (e) {
    console.error("[RuralAthlete] Stats load error:", e.message);
    if (statAthletes) statAthletes.textContent = "—";
    if (statScouts) statScouts.textContent = "—";
    if (statOpportunities) statOpportunities.textContent = "—";
    if (statAssessments) statAssessments.textContent = "—";
  }
}


