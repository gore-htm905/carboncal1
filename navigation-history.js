/**
 * EcoTrack — Recently Visited Pages Navigation
 * ----------------------------------------------------------------------------
 * Tracks navigation within the EcoTrack application to allow users to easily
 * revisit sections during their session.
 *
 * Implements:
 *   - Internal section visit recording in sessionStorage
 *   - History navigation via history.back() and history.forward()
 *   - Route search and filtering
 *   - Clean, friendly user presentation
 */

"use strict";

(function (window, document) {
  const NavHistory = {};
  const SESSION_KEY = "ecotrack_nav_history_v1";

  const ROUTE_META = {
    "#home": { title: "Home", icon: "🏠" },
    "#about": { title: "About EcoTrack", icon: "ℹ️" },
    "#how": { title: "How It Works", icon: "⚙️" },
    "#calculator": { title: "Footprint Calculator", icon: "🧮" },
    "#result": { title: "Assessment Results", icon: "📊" },
    "#dashboard": { title: "Daily Streak & Challenges", icon: "🔥" },
    "#resources": { title: "Conservation Guides", icon: "📚" },
    "#methodology": { title: "Calculation Methodology", icon: "📐" },
    "#contact": { title: "Contact Us", icon: "✉️" },
  };

  function getVisitedHistory() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveVisitedHistory(historyList) {
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(historyList.slice(-25)));
    } catch (e) {}
  }

  function recordVisit(hash) {
    const rawHash = typeof hash === "string" ? hash.trim() : "";
    const cleanHash = rawHash.startsWith("#") ? rawHash : "#home";
    const safeLabel = cleanHash.slice(1).replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    const meta = Object.prototype.hasOwnProperty.call(ROUTE_META, cleanHash)
      ? ROUTE_META[cleanHash]
      : {
          title: safeLabel || "Page",
          icon: "📄"
        };

    const history = getVisitedHistory();
    const lastEntry = history[history.length - 1];

    if (lastEntry && lastEntry.hash === cleanHash) {
      return;
    }

    const now = new Date();
    const timeFormatted = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    history.push({
      hash: cleanHash,
      title: meta.title,
      icon: meta.icon,
      timestamp: timeFormatted,
      dateIso: now.toISOString()
    });

    saveVisitedHistory(history);
    updateTriggerBadge();
    renderHistoryList();
  }

  function clearHistory() {
    sessionStorage.removeItem(SESSION_KEY);
    renderHistoryList();
    updateTriggerBadge();
  }

  function updateTriggerBadge() {
    const badge = document.getElementById("hist-trigger-badge");
    if (!badge) return;
    const history = getVisitedHistory();
    badge.textContent = String(history.length);
  }

  function navigateToRoute(hash) {
    if (window.location.hash !== hash) {
      window.location.hash = hash;
    }
    closePanel();
  }

  function renderHistoryList(filterQuery = "") {
    const container = document.getElementById("hist-list-entries");
    if (!container) return;

    const history = getVisitedHistory().slice().reverse();
    const query = String(filterQuery || "").toLowerCase().trim();

    const filtered = query
      ? history.filter(item => item.title.toLowerCase().includes(query) || item.hash.toLowerCase().includes(query))
      : history;

    container.innerHTML = "";

    if (filtered.length === 0) {
      const empty = document.createElement("div");
      empty.className = "hist-empty-state";
      empty.textContent = query
        ? `No visited sections match "${filterQuery}".`
        : "No sections visited yet in this session. Explore the site to see your recent pages here.";
      container.appendChild(empty);
      return;
    }

    filtered.forEach((entry) => {
      const safeHash = typeof entry.hash === "string" && entry.hash.startsWith("#") ? entry.hash : "#home";
      const item = document.createElement("div");
      item.className = "hist-entry-item";
      item.setAttribute("role", "button");
      item.tabIndex = 0;

      const left = document.createElement("div");
      left.className = "hist-entry-left";

      const iconSpan = document.createElement("span");
      iconSpan.className = "hist-entry-icon";
      iconSpan.textContent = String(entry.icon || "📄");

      const info = document.createElement("div");
      info.className = "hist-entry-info";

      const titleSpan = document.createElement("span");
      titleSpan.className = "hist-entry-title";
      titleSpan.textContent = String(entry.title || "Page");

      const routeSpan = document.createElement("span");
      routeSpan.className = "hist-entry-route";
      routeSpan.textContent = safeHash;

      info.appendChild(titleSpan);
      info.appendChild(routeSpan);
      left.appendChild(iconSpan);
      left.appendChild(info);

      const timeSpan = document.createElement("span");
      timeSpan.className = "hist-entry-time";
      timeSpan.textContent = String(entry.timestamp || "");

      item.appendChild(left);
      item.appendChild(timeSpan);

      item.addEventListener("click", () => navigateToRoute(safeHash));
      item.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          navigateToRoute(safeHash);
        }
      });

      container.appendChild(item);
    });
  }

  function openPanel() {
    const backdrop = document.getElementById("hist-api-backdrop");
    const panel = document.getElementById("hist-api-panel");
    if (backdrop && panel) {
      backdrop.classList.add("active");
      panel.classList.add("active");
      updateTriggerBadge();
      renderHistoryList();

      const searchInput = document.getElementById("hist-search-input");
      if (searchInput) {
        searchInput.value = "";
        setTimeout(() => searchInput.focus(), 150);
      }
    }
  }

  function closePanel() {
    const backdrop = document.getElementById("hist-api-backdrop");
    const panel = document.getElementById("hist-api-panel");
    if (backdrop && panel) {
      backdrop.classList.remove("active");
      panel.classList.remove("active");
    }
  }

  function createWidgetElements() {
    if (document.getElementById("hist-api-widget-root")) return;

    const root = document.createElement("div");
    root.id = "hist-api-widget-root";

    root.innerHTML = `
      <!-- Floating Trigger Button -->
      <button type="button" class="hist-api-trigger" id="hist-api-trigger" aria-label="Open Recent Pages">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"></circle>
          <polyline points="12 6 12 12 16 14"></polyline>
        </svg>
        <span>Recent Pages</span>
        <span class="hist-api-trigger-badge" id="hist-trigger-badge">0</span>
      </button>

      <!-- Backdrop -->
      <div class="hist-api-backdrop" id="hist-api-backdrop"></div>

      <!-- History Modal Panel -->
      <div class="hist-api-panel" id="hist-api-panel" role="dialog" aria-labelledby="hist-api-title">
        <div class="hist-api-header">
          <div class="hist-api-title-area">
            <span class="hist-api-tag">Session Navigation</span>
            <h3 class="hist-api-title" id="hist-api-title">Recently Visited Pages</h3>
          </div>
          <button type="button" class="hist-api-close" id="hist-api-close" aria-label="Close dialog">&times;</button>
        </div>

        <!-- Browser Navigation Controls -->
        <div class="hist-api-controls">
          <div class="hist-btn-group">
            <button type="button" class="hist-btn" id="hist-btn-back" title="Go to previous page">
              ← Back
            </button>
            <button type="button" class="hist-btn" id="hist-btn-forward" title="Go to forward page">
              Forward →
            </button>
          </div>
        </div>

        <!-- Search / Filter Input -->
        <div class="hist-search-box">
          <input type="text" id="hist-search-input" class="hist-search-input" placeholder="Search visited sections (e.g. calculator, streak)..." />
        </div>

        <!-- List of Visited Pages -->
        <div class="hist-list-container" id="hist-list-entries"></div>

        <!-- Panel Footer -->
        <div class="hist-panel-footer">
          <span style="font-size:0.8rem;color:var(--color-text-muted);">Click any item to navigate</span>
          <button type="button" class="hist-clear-btn" id="hist-clear-btn">Clear History</button>
        </div>
      </div>
    `;

    document.body.appendChild(root);

    document.getElementById("hist-api-trigger").addEventListener("click", openPanel);
    document.getElementById("hist-api-close").addEventListener("click", closePanel);
    document.getElementById("hist-api-backdrop").addEventListener("click", closePanel);

    document.getElementById("hist-btn-back").addEventListener("click", () => {
      window.history.back();
    });
    document.getElementById("hist-btn-forward").addEventListener("click", () => {
      window.history.forward();
    });

    document.getElementById("hist-clear-btn").addEventListener("click", () => {
      clearHistory();
    });

    const searchInput = document.getElementById("hist-search-input");
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        renderHistoryList(e.target.value);
      });
    }

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closePanel();
    });

    updateTriggerBadge();
  }

  NavHistory.init = function () {
    createWidgetElements();
    recordVisit(window.location.hash || "#home");
    window.addEventListener("hashchange", () => {
      recordVisit(window.location.hash || "#home");
    });
  };

  window.NavHistory = NavHistory;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", NavHistory.init);
  } else {
    NavHistory.init();
  }
})(window, document);
