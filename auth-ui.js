// ============================================================
// EcoTrack — Authentication UI bridge (index.html only)
// ------------------------------------------------------------
// Responsibilities:
//   1. Show "Welcome, <First Name>" in the navbar when logged in
//   2. Toggle Login button / Logout button / History / Dashboard links
//   3. Logout: sign out via Supabase Auth and clear local draft state
//   4. Guard the calculator and dashboard so access awaits session load
//
// Assessment history is stored in Supabase Postgres through eco-data.js.
// ============================================================

"use strict";

// ---------------------- State ----------------------
let currentSupabaseUser = null;
let authReadyResolve = null;
window.ecoTrackAuthReady = new Promise(function (resolve) {
  authReadyResolve = resolve;
});

function etGetCurrentUser() {
  return currentSupabaseUser;
}

// First name from a full name string.
function etFirstName(fullName) {
  return String(fullName || "").trim().split(/\s+/)[0] || "User";
}

function etClearLegacyAuthKeys() {
  try {
    localStorage.removeItem("users");
    localStorage.removeItem("currentUser");
  } catch (e) {
    // Ignore storage access errors.
  }
}

// ============================================================
// NAVBAR STATE — welcome chip, Login/Logout, History link
// ============================================================
function applyAuthState() {
  const user = etGetCurrentUser();

  const loginEls = document.querySelectorAll("[data-auth-login]");
  const logoutEls = document.querySelectorAll("[data-auth-logout]");
  const userChips = document.querySelectorAll("[data-auth-user]");
  const nameEls = document.querySelectorAll("[data-auth-name]");
  const avatarEls = document.querySelectorAll("[data-auth-avatar]");
  const historyEls = document.querySelectorAll("[data-auth-history]");
  const dashboardEls = document.querySelectorAll("[data-auth-dashboard]");

  for (let i = 0; i < nameEls.length; i++) {
    nameEls[i].textContent = user ? etFirstName(user.user_metadata?.full_name || user.email) : "";
  }
  for (let i = 0; i < avatarEls.length; i++) {
    avatarEls[i].textContent = user ? etFirstName(user.user_metadata?.full_name || user.email).charAt(0).toUpperCase() : "U";
  }
  for (let i = 0; i < userChips.length; i++) {
    userChips[i].hidden = !user;
  }
  for (let i = 0; i < logoutEls.length; i++) {
    logoutEls[i].hidden = !user;
  }
  for (let i = 0; i < loginEls.length; i++) {
    loginEls[i].hidden = !!user;
  }
  for (let i = 0; i < historyEls.length; i++) {
    historyEls[i].hidden = !user;
  }
  for (let i = 0; i < dashboardEls.length; i++) {
    dashboardEls[i].hidden = !user;
  }
}

// ============================================================
// LOGOUT — signs out from Supabase and clears draft state
// ============================================================
function bindLogoutButtons() {
  const buttons = document.querySelectorAll("[data-auth-logout]");
  for (let i = 0; i < buttons.length; i++) {
    buttons[i].addEventListener("click", async function () {
      if (typeof window.ecoTrackSupabase !== "undefined") {
        await window.ecoTrackSupabase.auth.signOut();
      }
      currentSupabaseUser = null;
      etClearLegacyAuthKeys();
      try {
        localStorage.removeItem("ecoTrack_v1");
      } catch (e) {}
      applyAuthState();
      window.location.href = "login.html";
    });
  }
}

// ============================================================
// LOGIN REQUIRED — toast message before redirecting
// ============================================================
let etLoginRedirectPending = false;

function etShowLoginToast() {
  if (document.getElementById("et-auth-toast")) return;
  const toast = document.createElement("div");
  toast.id = "et-auth-toast";
  toast.className = "et-auth-toast";
  toast.setAttribute("role", "alert");

  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "20");
  svg.setAttribute("height", "20");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");

  const circle = document.createElementNS(svgNS, "circle");
  circle.setAttribute("cx", "12");
  circle.setAttribute("cy", "12");
  circle.setAttribute("r", "10");
  const line1 = document.createElementNS(svgNS, "path");
  line1.setAttribute("d", "M12 8v4");
  const line2 = document.createElementNS(svgNS, "path");
  line2.setAttribute("d", "M12 16h.01");
  svg.appendChild(circle);
  svg.appendChild(line1);
  svg.appendChild(line2);

  const body = document.createElement("div");
  const title = document.createElement("div");
  title.className = "et-auth-toast-title";
  title.textContent = "Login required";
  const text = document.createElement("div");
  text.className = "et-auth-toast-text";
  text.appendChild(document.createTextNode("Please login first to start your assessment."));
  text.appendChild(document.createElement("br"));
  text.appendChild(document.createTextNode("Your assessment history will be saved to your Supabase account."));
  body.appendChild(title);
  body.appendChild(text);

  toast.appendChild(svg);
  toast.appendChild(body);
  document.body.appendChild(toast);
}

window.ecoTrackRequireLogin = function () {
  const user = etGetCurrentUser();
  if (user) return true;

  if (!etLoginRedirectPending) {
    etLoginRedirectPending = true;
    etShowLoginToast();
    setTimeout(function () {
      window.location.href = "login.html?auth=required";
    }, 1500);
  }
  return false;
};

async function refreshSupabaseSession() {
  if (!window.ecoTrackSupabase) {
    currentSupabaseUser = null;
    applyAuthState();
    return null;
  }
  try {
    const { data: { session } } = await window.ecoTrackSupabase.auth.getSession();
    currentSupabaseUser = session ? session.user : null;
  } catch (e) {
    console.warn("EcoTrack auth: failed to refresh session.", e);
    currentSupabaseUser = null;
  }
  applyAuthState();
  return currentSupabaseUser;
}

// Keep navbar synced if another tab logs in/out via Supabase storage keys.
window.addEventListener("storage", function (e) {
  if (!e.key || e.key.includes("auth-token") || e.key.startsWith("sb-")) {
    refreshSupabaseSession();
  }
});

// ---- Init ----
async function initAuthUI() {
  etClearLegacyAuthKeys();
  bindLogoutButtons();

  try {
    if (window.ecoTrackSupabase) {
      await refreshSupabaseSession();
      window.ecoTrackSupabase.auth.onAuthStateChange(function (_event, session) {
        currentSupabaseUser = session ? session.user : null;
        applyAuthState();
      });
    } else {
      applyAuthState();
    }
  } finally {
    if (authReadyResolve) authReadyResolve(currentSupabaseUser);
  }
}

initAuthUI();
