/**
 * EcoTrack — Admin Feedback Portal Logic
 * ----------------------------------------------------------------------------
 * Enforces server-side authorization check (feedback_admins table & RLS),
 * fetches all feedback items, handles filtering, sorting, searching,
 * and status updates via PostgreSQL RPC functions.
 */

"use strict";

(function (window, document) {
  let allFeedbackItems = [];
  let currentAuthUser = null;

  function client() {
    return window.ecoTrackSupabase || null;
  }

  /**
   * Shows a temporary floating toast message
   */
  function showToast(message, type = "info") {
    const container = document.getElementById("af-toast-container");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = `af-toast ${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transition = "opacity 0.3s ease";
      setTimeout(() => toast.remove(), 300);
    }, 3500);
  }

  /**
   * Formats ISO timestamp to human readable date/time
   */
  function formatTimestamp(isoStr) {
    if (!isoStr) return "Unknown date";
    try {
      const d = new Date(isoStr);
      return new Intl.DateTimeFormat("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit"
      }).format(d);
    } catch (e) {
      return isoStr;
    }
  }

  /**
   * Generates star glyphs for rating
   */
  function renderStars(rating) {
    const r = Math.max(1, Math.min(5, Number(rating) || 1));
    return "★".repeat(r) + "☆".repeat(5 - r);
  }

  const ALLOWED_STATUSES = ["new", "reviewed", "resolved"];

  /**
   * Normalizes a feedback status to an allowlisted value
   */
  function safeStatus(status) {
    const val = String(status || "new").toLowerCase();
    return ALLOWED_STATUSES.includes(val) ? val : "new";
  }

  /**
   * Escapes HTML string (including quotes) to prevent XSS in text and attributes
   */
  function escapeHtml(str) {
    return String(str === null || str === undefined ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /**
   * Verify whether the authenticated user has feedback admin rights
   */
  async function checkAdminAccess() {
    const supabase = client();
    const gateLoading = document.getElementById("af-gate-loading");
    const gateUnauth = document.getElementById("af-gate-unauthenticated");
    const gateForbidden = document.getElementById("af-gate-forbidden");
    const dashboard = document.getElementById("af-dashboard");
    const userChip = document.getElementById("af-user-chip");
    const userEmailEl = document.getElementById("af-user-email");
    const avatarEl = document.getElementById("af-avatar");
    const logoutBtn = document.getElementById("af-logout-btn");

    gateLoading.hidden = false;
    gateUnauth.hidden = true;
    gateForbidden.hidden = true;
    dashboard.hidden = true;

    if (!supabase) {
      gateLoading.hidden = true;
      gateUnauth.hidden = false;
      return false;
    }

    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session || !session.user) {
        gateLoading.hidden = true;
        gateUnauth.hidden = false;
        return false;
      }

      currentAuthUser = session.user;
      const email = currentAuthUser.email || "User";

      // Setup topbar user identity
      if (userEmailEl) userEmailEl.textContent = email;
      if (avatarEl) avatarEl.textContent = email.charAt(0).toUpperCase();
      if (userChip) userChip.hidden = false;
      if (logoutBtn) {
        logoutBtn.hidden = false;
        logoutBtn.onclick = async () => {
          await supabase.auth.signOut();
          window.location.reload();
        };
      }

      // Check if user is an authorized feedback admin via RPC
      let isAdmin = false;
      try {
        const { data: rpcAdmin, error: rpcErr } = await supabase.rpc("check_is_feedback_admin");
        if (!rpcErr && rpcAdmin === true) {
          isAdmin = true;
        } else {
          // Fallback direct check against feedback_admins table
          const { data: adminRows, error: tableErr } = await supabase
            .from("feedback_admins")
            .select("user_id")
            .eq("user_id", currentAuthUser.id);
          if (!tableErr && adminRows && adminRows.length > 0) {
            isAdmin = true;
          }
        }
      } catch (err) {
        console.warn("EcoTrack: error verifying admin privileges:", err);
      }

      if (!isAdmin) {
        gateLoading.hidden = true;
        gateForbidden.hidden = false;
        const forbiddenEmail = document.getElementById("af-forbidden-email");
        if (forbiddenEmail) forbiddenEmail.textContent = email;
        const codeSnippet = document.querySelector(".af-current-email-code");
        if (codeSnippet) codeSnippet.textContent = email;

        const retryBtn = document.getElementById("af-retry-auth-btn");
        if (retryBtn) retryBtn.onclick = () => checkAdminAccess();

        const switchBtn = document.getElementById("af-switch-account-btn");
        if (switchBtn) {
          switchBtn.onclick = async () => {
            await supabase.auth.signOut();
            window.location.href = "login.html?next=admin-feedback";
          };
        }
        return false;
      }

      // User is verified administrator
      gateLoading.hidden = true;
      dashboard.hidden = false;
      return true;
    } catch (e) {
      console.error("EcoTrack: checkAdminAccess unexpected exception:", e);
      gateLoading.hidden = true;
      gateUnauth.hidden = false;
      return false;
    }
  }

  /**
   * Fetches summary counts for metrics bar
   */
  async function loadSummaryStats(items) {
    const supabase = client();
    let stats = null;

    try {
      const { data, error } = await supabase.rpc("get_feedback_admin_summary");
      if (!error && data) {
        stats = data;
      }
    } catch (e) {
      // Fallback to client-side compute below
    }

    if (!stats) {
      const total = items.length;
      const countNew = items.filter((i) => i.status === "new").length;
      const countReviewed = items.filter((i) => i.status === "reviewed").length;
      const countResolved = items.filter((i) => i.status === "resolved").length;
      const avg = total > 0 ? (items.reduce((acc, i) => acc + (Number(i.rating) || 0), 0) / total).toFixed(1) : "—";

      stats = {
        total,
        new: countNew,
        reviewed: countReviewed,
        resolved: countResolved,
        avg_rating: avg
      };
    }

    document.getElementById("stat-total").textContent = stats.total ?? 0;
    document.getElementById("stat-new").textContent = stats.new ?? 0;
    document.getElementById("stat-reviewed").textContent = stats.reviewed ?? 0;
    document.getElementById("stat-resolved").textContent = stats.resolved ?? 0;
    document.getElementById("stat-rating").textContent = stats.avg_rating ? `${stats.avg_rating} ★` : "—";
  }

  /**
   * Fetches all feedback rows from Supabase
   */
  async function fetchFeedbackData() {
    const supabase = client();
    if (!supabase) return;

    try {
      const { data, error } = await supabase
        .from("user_feedback")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        console.error("EcoTrack: Failed to load feedback items:", error);
        showToast(`Failed to load feedback: ${error.message}`, "error");
        return;
      }

      allFeedbackItems = Array.isArray(data) ? data : [];
      await loadSummaryStats(allFeedbackItems);
      applyFiltersAndRender();
    } catch (err) {
      console.error("EcoTrack: Unexpected error fetching feedback:", err);
      showToast("Network error while loading feedback.", "error");
    }
  }

  /**
   * Filters and sorts allFeedbackItems based on current toolbar inputs
   */
  function applyFiltersAndRender() {
    const searchVal = (document.getElementById("af-search-input")?.value || "").toLowerCase().trim();
    const statusVal = document.getElementById("af-filter-status")?.value || "";
    const categoryVal = document.getElementById("af-filter-category")?.value || "";
    const ratingVal = document.getElementById("af-filter-rating")?.value || "";
    const sortVal = document.getElementById("af-sort")?.value || "created_desc";

    let filtered = allFeedbackItems.slice();

    // 1. Search text
    if (searchVal) {
      filtered = filtered.filter((item) => {
        const name = (item.name || "").toLowerCase();
        const email = (item.email || "").toLowerCase();
        const msg = (item.message || "").toLowerCase();
        return name.includes(searchVal) || email.includes(searchVal) || msg.includes(searchVal);
      });
    }

    // 2. Status filter
    if (statusVal) {
      filtered = filtered.filter((item) => item.status === statusVal);
    }

    // 3. Category filter
    if (categoryVal) {
      filtered = filtered.filter((item) => item.category === categoryVal);
    }

    // 4. Rating filter
    if (ratingVal) {
      filtered = filtered.filter((item) => String(item.rating) === ratingVal);
    }

    // 5. Sorting
    filtered.sort((a, b) => {
      if (sortVal === "created_desc") {
        return new Date(b.created_at || 0) - new Date(a.created_at || 0);
      } else if (sortVal === "created_asc") {
        return new Date(a.created_at || 0) - new Date(b.created_at || 0);
      } else if (sortVal === "rating_desc") {
        return (Number(b.rating) || 0) - (Number(a.rating) || 0);
      } else if (sortVal === "rating_asc") {
        return (Number(a.rating) || 0) - (Number(b.rating) || 0);
      }
      return 0;
    });

    renderList(filtered);
  }

  /**
   * Renders the feedback cards in the DOM
   */
  function renderList(items) {
    const listEl = document.getElementById("af-list");
    const emptyEl = document.getElementById("af-list-empty");
    if (!listEl) return;

    listEl.innerHTML = "";

    if (!items || items.length === 0) {
      if (emptyEl) emptyEl.hidden = false;
      return;
    }
    if (emptyEl) emptyEl.hidden = true;

    items.forEach((item) => {
      const safeId = escapeHtml(item.id);
      const statusVal = safeStatus(item.status);
      const safeRating = Math.max(1, Math.min(5, Number(item.rating) || 1));

      const card = document.createElement("article");
      card.className = "af-card-item";
      card.id = `fb-card-${String(item.id || "")}`;

      // Category badge class
      let catClass = "af-badge-review";
      if (item.category === "Suggestion") catClass = "af-badge-suggestion";
      if (item.category === "Bug Report") catClass = "af-badge-bug";

      // Verified / Guest pill
      const isRegistered = !!item.user_id;
      const userTypeBadge = isRegistered
        ? `<span class="af-user-type-tag verified">✓ Registered User</span>`
        : `<span class="af-user-type-tag">Guest</span>`;

      const initial = (item.name || "U").charAt(0).toUpperCase();

      card.innerHTML = `
        <div class="af-card-header">
          <div class="af-user-meta">
            <div class="af-card-avatar">${escapeHtml(initial)}</div>
            <div>
              <div class="af-user-name">
                ${escapeHtml(item.name || "Anonymous")}
                ${userTypeBadge}
              </div>
              <div class="af-user-email">${escapeHtml(item.email || "")}</div>
            </div>
          </div>
          <div class="af-card-meta-right">
            <span class="af-badge-category ${catClass}">${escapeHtml(item.category)}</span>
            <span class="af-stars" title="${safeRating} out of 5 stars">${renderStars(safeRating)}</span>
            <span class="af-timestamp">${escapeHtml(formatTimestamp(item.created_at))}</span>
          </div>
        </div>

        <div class="af-card-msg">${escapeHtml(item.message)}</div>

        <div class="af-card-footer">
          <div class="af-status-display">
            <span>Current Status:</span>
            <span class="af-status-pill ${statusVal}" id="pill-${safeId}">
              ${statusVal}
            </span>
          </div>
          <div class="af-status-controls">
            <label for="status-select-${safeId}" style="font-size:0.82rem;font-weight:600;color:#5B6558;">Update:</label>
            <select class="af-status-select" id="status-select-${safeId}" data-feedback-id="${safeId}">
              <option value="new" ${statusVal === "new" ? "selected" : ""}>New</option>
              <option value="reviewed" ${statusVal === "reviewed" ? "selected" : ""}>Reviewed</option>
              <option value="resolved" ${statusVal === "resolved" ? "selected" : ""}>Resolved</option>
            </select>
          </div>
        </div>
      `;

      listEl.appendChild(card);
    });

    // Bind change listeners to status selectors
    const statusSelects = listEl.querySelectorAll(".af-status-select");
    statusSelects.forEach((selectEl) => {
      selectEl.addEventListener("change", async function () {
        const feedbackId = this.dataset.feedbackId;
        const newStatus = this.value;
        await handleStatusUpdate(feedbackId, newStatus, this);
      });
    });
  }

  /**
   * Calls Supabase RPC to update feedback review status
   */
  async function handleStatusUpdate(feedbackId, newStatus, selectElement) {
    const supabase = client();
    if (!supabase) return;

    selectElement.disabled = true;

    try {
      // 1. Attempt RPC call
      const { data, error } = await supabase.rpc("update_feedback_status", {
        p_feedback_id: feedbackId,
        p_status: newStatus
      });

      if (error) {
        // Fallback to direct update if policy permits
        const { error: directErr } = await supabase
          .from("user_feedback")
          .update({ status: newStatus })
          .eq("id", feedbackId);

        if (directErr) {
          throw new Error(directErr.message || error.message);
        }
      }

      // Update local item
      const normalizedStatus = safeStatus(newStatus);
      const item = allFeedbackItems.find((i) => i.id === feedbackId);
      if (item) item.status = normalizedStatus;

      // Update pill in DOM
      const pill = document.getElementById(`pill-${feedbackId}`);
      if (pill) {
        pill.textContent = normalizedStatus;
        pill.className = `af-status-pill ${normalizedStatus}`;
      }

      showToast(`Status updated to "${newStatus}"`, "success");
      await loadSummaryStats(allFeedbackItems);
    } catch (err) {
      console.error("EcoTrack: status update error:", err);
      showToast(`Could not update status: ${err.message}`, "error");

      // Revert select dropdown to match stored status
      const item = allFeedbackItems.find((i) => i.id === feedbackId);
      if (item && selectElement) {
        selectElement.value = item.status;
      }
    } finally {
      selectElement.disabled = false;
    }
  }

  /**
   * Initializes listeners and starts authentication verification
   */
  async function init() {
    const isAuthorized = await checkAdminAccess();
    if (!isAuthorized) return;

    // Attach search and filter event handlers
    const searchInput = document.getElementById("af-search-input");
    const statusFilter = document.getElementById("af-filter-status");
    const categoryFilter = document.getElementById("af-filter-category");
    const ratingFilter = document.getElementById("af-filter-rating");
    const sortSelect = document.getElementById("af-sort");
    const refreshBtn = document.getElementById("af-refresh-btn");

    if (searchInput) searchInput.addEventListener("input", applyFiltersAndRender);
    if (statusFilter) statusFilter.addEventListener("change", applyFiltersAndRender);
    if (categoryFilter) categoryFilter.addEventListener("change", applyFiltersAndRender);
    if (ratingFilter) ratingFilter.addEventListener("change", applyFiltersAndRender);
    if (sortSelect) sortSelect.addEventListener("change", applyFiltersAndRender);

    if (refreshBtn) {
      refreshBtn.addEventListener("click", async () => {
        refreshBtn.disabled = true;
        refreshBtn.textContent = "↻ Refreshing...";
        await fetchFeedbackData();
        refreshBtn.disabled = false;
        refreshBtn.textContent = "↻ Refresh Data";
        showToast("Feedback list refreshed", "info");
      });
    }

    // Load initial feedback items
    await fetchFeedbackData();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window, document);
