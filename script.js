/**
 * RuralAthlete — Opening Page Interaction
 * - Starts fresh: clears localStorage/sessionStorage and does not auto-detect old sessions
 * - Keeps Sign In (left) -> register.html and Login (right) -> login.html
 */

(function clearSavedSessionsOnLoad() {
  try {
    localStorage.clear();
    sessionStorage.clear();
  } catch (err) {
    console.warn("[RuralAthlete] Storage clear notice:", err.message);
  }
})();

document.addEventListener("DOMContentLoaded", async () => {
  const stage = document.querySelector(".cinematic-stage");
  if (stage) {
    stage.style.opacity = "1";
  }

  if (window.supabaseClient) {
    try {
      await supabaseClient.auth.signOut({ scope: "local" });
    } catch (err) {
      console.warn("[RuralAthlete] Local session reset notice:", err.message);
    }
  }
});
