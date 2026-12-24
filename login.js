// ============================================================
// EcoTrack — Login & Registration (Supabase Authentication)
// ------------------------------------------------------------
// All account creation, password hashing, session handling, and
// authentication checks are performed by Supabase Auth.
// No passwords or user credentials are stored in localStorage.
// ============================================================

"use strict";

// ---------------------- Constants ----------------------
const MIN_PASSWORD_LENGTH = 8;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PREFILL_EMAIL_SESSION_KEY = "et_prefill_email";
const ALLOWED_ALERT_TYPES = ["success", "error", "info"];
const ALLOWED_NEXT_ROUTES = Object.freeze({
  history: "history.html",
  "admin-feedback": "admin-feedback.html",
});

// ---------------------- DOM helpers ----------------------
function fieldById(id) {
  return document.getElementById(id);
}

// Remove any legacy localStorage auth keys left behind by earlier builds.
function cleanupLegacyAuthStorage() {
  try {
    localStorage.removeItem("users");
    localStorage.removeItem("currentUser");
  } catch (e) {
    // Ignore storage access errors (e.g. strict privacy modes).
  }
}

// Resolve an optional ?next= query value through an explicit allowlist.
function resolveNextRoute(nextParam) {
  if (typeof nextParam === "string" && Object.prototype.hasOwnProperty.call(ALLOWED_NEXT_ROUTES, nextParam)) {
    return ALLOWED_NEXT_ROUTES[nextParam];
  }
  return "index.html";
}

// Show a validation message under one field and mark it invalid.
function setFieldError(inputEl, errorId, message) {
  inputEl.closest(".auth-field").classList.add("invalid");
  const errEl = fieldById(errorId);
  if (errEl) errEl.textContent = String(message || "");
}

// Clear the validation state of one field.
function clearFieldError(fieldWrap) {
  fieldWrap.classList.remove("invalid");
  const errEl = fieldWrap.querySelector(".auth-error");
  if (errEl) errEl.textContent = "";
}

// Safely render the alert banner using textContent (never raw HTML injection).
function showAlert(type, heading, message, options) {
  const box = document.getElementById("auth-alert");
  if (!box) return;

  const safeType = ALLOWED_ALERT_TYPES.includes(type) ? type : "info";
  box.className = "auth-alert " + safeType;
  box.textContent = "";

  if (heading) {
    const strong = document.createElement("b");
    strong.textContent = String(heading);
    box.appendChild(strong);
    if (message) {
      box.appendChild(document.createTextNode(options && options.breakLine ? "" : " "));
      if (options && options.breakLine) {
        box.appendChild(document.createElement("br"));
      }
    }
  }

  if (message) {
    box.appendChild(document.createTextNode(String(message)));
  }

  if (options && Array.isArray(options.actions) && options.actions.length > 0) {
    const wrap = document.createElement("span");
    wrap.className = "alert-actions";
    options.actions.forEach(function (act) {
      if (act.href) {
        const link = document.createElement("a");
        link.className = "alert-btn";
        link.href = act.href;
        link.textContent = String(act.label || "Continue");
        wrap.appendChild(link);
      } else {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "alert-btn";
        if (act.id) btn.id = act.id;
        btn.textContent = String(act.label || "Action");
        if (typeof act.onClick === "function") {
          btn.addEventListener("click", act.onClick);
        }
        wrap.appendChild(btn);
      }
    });
    box.appendChild(wrap);
  }

  box.hidden = false;
}

function isValidEmail(email) {
  return EMAIL_PATTERN.test(email);
}

// Wire input listeners to clear field error messages while typing.
function initFieldListeners() {
  const inputs = document.querySelectorAll(".auth-field input");
  for (let i = 0; i < inputs.length; i++) {
    const wrap = inputs[i].closest(".auth-field");
    inputs[i].addEventListener("input", function () {
      clearFieldError(wrap);
    });
  }
}

// Password show/hide eye buttons.
function initPasswordEyes() {
  const eyes = document.querySelectorAll(".auth-eye");
  for (let i = 0; i < eyes.length; i++) {
    eyes[i].addEventListener("click", function () {
      const target = fieldById(this.getAttribute("data-eye-for"));
      if (!target) return;
      const showing = target.type === "text";
      target.type = showing ? "password" : "text";
      this.setAttribute("aria-label", showing ? "Show password" : "Hide password");
    });
  }
}

// Store email briefly in sessionStorage (never in the URL query string).
function savePrefillEmail(email) {
  try {
    sessionStorage.setItem(PREFILL_EMAIL_SESSION_KEY, email);
  } catch (e) {
    // Ignore storage errors.
  }
}

function consumePrefillEmail() {
  try {
    const value = sessionStorage.getItem(PREFILL_EMAIL_SESSION_KEY);
    if (value) sessionStorage.removeItem(PREFILL_EMAIL_SESSION_KEY);
    return value || "";
  } catch (e) {
    return "";
  }
}

function isSupabaseAuthReady() {
  return Boolean(
    window.ecoTrackSupabase &&
    window.ecoTrackSupabase.auth &&
    typeof window.ecoTrackSupabase.auth.signInWithPassword === "function" &&
    typeof window.ecoTrackSupabase.auth.signUp === "function"
  );
}

function setSubmitAvailability(btn, ready) {
  if (!btn) return;
  btn.disabled = !ready;
  if (!ready) {
    btn.setAttribute("aria-disabled", "true");
  } else {
    btn.removeAttribute("aria-disabled");
  }
}

// ============================================================
// REGISTRATION
// ============================================================
const registerForm = document.getElementById("register-form");

if (registerForm) {
  const registerSubmitBtn = document.getElementById("register-submit");
  const authReady = isSupabaseAuthReady();
  setSubmitAvailability(registerSubmitBtn, authReady);

  if (!authReady) {
    showAlert(
      "error",
      "Authentication service unavailable.",
      "Unable to connect to the authentication service. Please refresh the page and try again."
    );
  }

  registerForm.addEventListener("submit", async function (e) {
    e.preventDefault();

    if (!isSupabaseAuthReady()) {
      setSubmitAvailability(registerSubmitBtn, false);
      showAlert(
        "error",
        "Authentication service unavailable.",
        "Unable to connect to the authentication service. Please refresh the page and try again."
      );
      return;
    }

    const name = document.getElementById("reg-name").value.trim();
    const email = document.getElementById("reg-email").value.trim().toLowerCase();
    const password = document.getElementById("reg-password").value;
    const confirm = document.getElementById("reg-confirm").value;

    const fields = [
      {
        id: "reg-name",
        errorId: "reg-name-error",
        validate: function () {
          if (!name) return "Please enter your full name.";
          return null;
        },
      },
      {
        id: "reg-email",
        errorId: "reg-email-error",
        validate: function () {
          if (!email) return "Please enter your email.";
          if (!isValidEmail(email)) return "Please enter a valid email address.";
          return null;
        },
      },
      {
        id: "reg-password",
        errorId: "reg-password-error",
        validate: function () {
          if (!password) return "Please enter a password.";
          if (password.length < MIN_PASSWORD_LENGTH) {
            return "Password must be at least " + MIN_PASSWORD_LENGTH + " characters.";
          }
          return null;
        },
      },
      {
        id: "reg-confirm",
        errorId: "reg-confirm-error",
        validate: function () {
          if (!confirm) return "Please confirm your password.";
          if (confirm !== password) return "Passwords do not match.";
          return null;
        },
      },
    ];

    let firstInvalid = null;
    for (let fIndex = 0; fIndex < fields.length; fIndex++) {
      const field = fields[fIndex];
      const inputEl = document.getElementById(field.id);
      const message = field.validate();
      if (message) {
        setFieldError(inputEl, field.errorId, message);
        if (!firstInvalid) firstInvalid = inputEl;
      } else {
        clearFieldError(inputEl.closest(".auth-field"));
      }
    }

    if (firstInvalid) {
      firstInvalid.focus();
      showAlert("error", "Please fix the highlighted fields and try again.");
      return;
    }

    if (!window.ecoTrackSupabase) {
      showAlert("error", "Authentication service unavailable.", "Please refresh the page and try again.");
      return;
    }

    const btn = registerSubmitBtn;
    btn.disabled = true;
    btn.textContent = "Creating account...";

    const emailRedirectTo = window.location.origin + "/login.html?confirmed=1";
    const { data, error } = await window.ecoTrackSupabase.auth.signUp({
      email: email,
      password: password,
      options: {
        emailRedirectTo: emailRedirectTo,
        data: { full_name: name },
      },
    });

    if (error) {
      showAlert("error", "Registration failed.", error.message || "Unable to create account.");
      btn.disabled = false;
      btn.textContent = "Create account";
      return;
    }

    savePrefillEmail(email);

    // Handle email confirmation enabled vs auto-signed-in sessions.
    const needsEmailConfirmation = !data || !data.session;
    if (needsEmailConfirmation) {
      btn.textContent = "Check your email ✓";
      showAlert(
        "success",
        "Account created — please verify your email.",
        "We sent a confirmation link to your email address. Verify your account before logging in.",
        {
          breakLine: true,
          actions: [{ label: "Go to Login", href: "login.html?registered=pending" }],
        }
      );
      registerForm.reset();
      return;
    }

    btn.textContent = "Account created ✓";
    showAlert("success", "Registration successful!", "Redirecting you to login…");
    setTimeout(function () {
      window.location.href = "login.html?registered=1";
    }, 900);
  });
}

// ============================================================
// LOGIN
// ============================================================
const loginForm = document.getElementById("login-form");

if (loginForm) {
  const loginSubmitBtn = document.getElementById("login-submit");
  const authReady = isSupabaseAuthReady();
  setSubmitAvailability(loginSubmitBtn, authReady);

  if (!authReady) {
    showAlert(
      "error",
      "Authentication service unavailable.",
      "Unable to connect to the authentication service. Please refresh the page and try again."
    );
  }

  loginForm.addEventListener("submit", async function (e) {
    e.preventDefault();

    if (!isSupabaseAuthReady()) {
      setSubmitAvailability(loginSubmitBtn, false);
      showAlert(
        "error",
        "Authentication service unavailable.",
        "Unable to connect to the authentication service. Please refresh the page and try again."
      );
      return;
    }

    const email = document.getElementById("login-email").value.trim().toLowerCase();
    const password = document.getElementById("login-password").value;
    const emailInput = document.getElementById("login-email");
    const passwordInput = document.getElementById("login-password");

    let hasError = false;
    if (!email) {
      setFieldError(emailInput, "login-email-error", "Please enter your email.");
      hasError = true;
    } else if (!isValidEmail(email)) {
      setFieldError(emailInput, "login-email-error", "Please enter a valid email address.");
      hasError = true;
    } else {
      clearFieldError(emailInput.closest(".auth-field"));
    }
    if (!password) {
      setFieldError(passwordInput, "login-password-error", "Please enter your password.");
      hasError = true;
    } else {
      clearFieldError(passwordInput.closest(".auth-field"));
    }
    if (hasError) return;

    if (!window.ecoTrackSupabase) {
      showAlert("error", "Authentication service unavailable.", "Please refresh the page and try again.");
      return;
    }

    const btn = loginSubmitBtn;
    btn.disabled = true;
    btn.textContent = "Logging in...";

    const { error } = await window.ecoTrackSupabase.auth.signInWithPassword({
      email: email,
      password: password,
    });

    if (error) {
      const msg = error.message || "Unable to sign in.";
      const friendlyMsg = /email not confirmed/i.test(msg)
        ? "Please confirm your email address using the link we sent before logging in."
        : msg;
      showAlert("error", "Login failed.", friendlyMsg);
      btn.disabled = false;
      btn.textContent = "Login";
      return;
    }

    // Clear draft assessment state left over from another visitor of this browser.
    localStorage.removeItem("ecoTrack_v1");

    btn.textContent = "Login successful ✓";

    const params = new URLSearchParams(window.location.search);
    const destination = resolveNextRoute(params.get("next"));
    setTimeout(function () {
      window.location.href = destination;
    }, 600);
  });

  // ---- Prefill + banners driven by URL flags / sessionStorage ----
  const params = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const authErrorDesc = params.get("error_description") || hashParams.get("error_description");
  const prefillEmail = consumePrefillEmail();

  if (prefillEmail) {
    document.getElementById("login-email").value = prefillEmail;
  }

  if (authErrorDesc) {
    showAlert("error", "Authentication notice.", authErrorDesc);
  } else if (params.get("confirmed") === "1") {
    showAlert(
      "success",
      "Email confirmed!",
      "Your email address has been verified. You can log in below."
    );
  } else if (params.get("registered") === "pending") {
    showAlert(
      "info",
      "Verify your email first.",
      "Please click the confirmation link sent to your email before signing in.",
      { breakLine: true }
    );
  } else if (params.get("registered") === "1") {
    showAlert(
      "success",
      "Registration successful!",
      "Your account was created — you can log in below."
    );
  } else if (params.get("auth") === "required") {
    showAlert(
      "info",
      "Please login first to start your assessment.",
      "Your assessment history will be saved to your Supabase account.",
      { breakLine: true }
    );
  }

  // Check active Supabase session instead of legacy localStorage.
  if (window.ecoTrackSupabase) {
    window.ecoTrackSupabase.auth.getSession().then(function (result) {
      const session = result && result.data ? result.data.session : null;
      const user = session ? session.user : null;
      if (!user) return;

      const displayName = user.user_metadata?.full_name || user.email || "User";
      const destination = resolveNextRoute(params.get("next"));
      showAlert(
        "info",
        "Already logged in.",
        "Signed in as " + displayName + ".",
        {
          actions: [
            { label: "Continue", href: destination },
            {
              id: "switch-user",
              label: "Use another account",
              onClick: async function () {
                await window.ecoTrackSupabase.auth.signOut();
                location.reload();
              },
            },
          ],
        }
      );
    }).catch(function (err) {
      console.warn("EcoTrack auth: could not verify existing session.", err);
    });
  }
}

// ---- Shared init ----
cleanupLegacyAuthStorage();
initFieldListeners();
initPasswordEyes();
