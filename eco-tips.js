/**
 * EcoTrack — Smart Eco Tips
 * ----------------------------------------------------------------------------
 * Contextual sustainability advice module.
 *
 * Implements:
 *   - getTransportTip(mode): evaluates transport modes using switch-case
 *   - getEcoRecommendation(assessmentData): evaluates category priorities using if / else-if / else
 *   - evaluateFootprintLevel(val): evaluates emissions bands using conditional logic
 *   - renderSmartEcoTipsWidget(container): renders user-friendly environmental UI
 */

"use strict";

(function (window, document) {
  const SmartEcoTips = {};

  /**
   * Evaluates contextual travel advice based on transport mode.
   * Utilizes switch-case logic internally.
   *
   * @param {string} mode - The transport mode ('car', 'bike', 'bus', 'train', 'metro', 'bicycle', 'walking')
   * @returns {{ tip: string, impact: string, mode: string }}
   */
  function getTransportTip(mode) {
    // Input validation: check for missing or non-string input
    if (!mode || typeof mode !== "string") {
      return {
        mode: "unknown",
        tip: "Choose public transit, cycling, or walking whenever possible to minimize daily transport emissions.",
        impact: "General Commute Advice"
      };
    }

    const normalizedMode = mode.trim().toLowerCase();
    let tipText = "";
    let impactLevel = "";

    // Switch-case statement for transport modes
    switch (normalizedMode) {
      case "car":
        tipText = "Carpooling with colleagues or neighbors significantly cuts individual vehicle emissions. Maintaining optimal tyre pressure and steady cruising speeds saves an additional 5-10% fuel.";
        impactLevel = "High-Impact Opportunity";
        break;

      case "bike":
      case "motorbike":
      case "scooter":
        tipText = "Keep your two-wheeler well-tuned and serviced. Combining short errands into a single trip avoids cold-engine inefficiency and saves fuel.";
        impactLevel = "Moderate-Impact Opportunity";
        break;

      case "bus":
        tipText = "Public bus transit produces far fewer emissions per passenger-kilometer than single-occupancy driving. Using monthly transit passes also reduces urban traffic congestion.";
        impactLevel = "Eco-Friendly Transit";
        break;

      case "train":
      case "rail":
        tipText = "Suburban and regional rail systems are among the most carbon-efficient mass transit options available, reducing regional highway emissions by up to 75%.";
        impactLevel = "Low-Carbon Transit";
        break;

      case "metro":
        tipText = "Electric metro networks offer rapid, zero-tailpipe-emission urban transit. Prioritizing metro routes for daily office commutes substantially lowers your monthly footprint.";
        impactLevel = "Ultra-Low Emission Transit";
        break;

      case "bicycle":
      case "cycle":
        tipText = "Zero tailpipe emissions and zero fuel consumption! Regular cycling keeps your personal commute emissions at zero while promoting daily cardiovascular health.";
        impactLevel = "Zero-Carbon Mobility";
        break;

      case "walking":
      case "walk":
        tipText = "Walking produces zero emissions and requires no infrastructure energy. For neighborhood trips under 1.5 km, walking is healthy, reliable, and completely clean.";
        impactLevel = "Zero-Carbon Mobility";
        break;

      default:
        tipText = "Whenever traveling, prioritize active mobility (walking and cycling) or public transit to maintain a cleaner, greener commute.";
        impactLevel = "General Commute Advice";
        break;
    }

    return {
      mode: normalizedMode,
      tip: tipText,
      impact: impactLevel
    };
  }

  /**
   * Analyzes footprint breakdown from the assessment and returns a tailored recommendation.
   * Utilizes if / else-if / else ladder logic internally.
   *
   * @param {object} assessmentData - Object containing { monthly: { transport, electricity, waste } }
   * @returns {{ category: string, title: string, message: string, severity: string }}
   */
  function getEcoRecommendation(assessmentData) {
    if (!assessmentData || typeof assessmentData !== "object") {
      return {
        category: "General",
        title: "Everyday Sustainability Habits",
        message: "Turn off electronics at the socket, shift short neighborhood trips to walking or cycling, and separate dry recyclables to start lowering your environmental footprint today.",
        severity: "info"
      };
    }

    const monthly = assessmentData.monthly || assessmentData;
    const transport = Number(monthly.transport) || 0;
    const electricity = Number(monthly.electricity) || 0;
    const waste = Number(monthly.waste) || 0;
    const total = transport + electricity + waste;

    if (total <= 0) {
      return {
        category: "General",
        title: "Complete Your Assessment",
        message: "Complete the 3-step footprint calculator above to view personalized, category-specific suggestions based on your lifestyle.",
        severity: "info"
      };
    }

    // Conditional evaluation of category priority
    if (transport >= electricity && transport >= waste && transport > 0) {
      return {
        category: "Transport",
        title: "Focus on Transportation Optimization",
        message: `Transportation makes up ${Math.round((transport / total) * 100)}% of your footprint (${transport.toFixed(1)} kg CO₂e). Carpooling two days a week or replacing one weekly drive with public transit will make your biggest immediate impact.`,
        severity: "warning"
      };
    } else if (electricity >= transport && electricity >= waste && electricity > 0) {
      return {
        category: "Electricity",
        title: "Target Household Energy Conservation",
        message: `Electricity makes up ${Math.round((electricity / total) * 100)}% of your footprint (${electricity.toFixed(1)} kg CO₂e). Setting air conditioner thermostats to 24°C, switching off idle appliances, and using LED fixtures will yield noticeable reductions.`,
        severity: "warning"
      };
    } else if (waste > 0) {
      return {
        category: "Waste",
        title: "Enhance Waste Segregation & Composting",
        message: `Waste generation contributes ${Math.round((waste / total) * 100)}% of your footprint (${waste.toFixed(1)} kg CO₂e). Segregating recyclables and composting organic kitchen scraps diverts waste from landfills and prevents methane formation.`,
        severity: "warning"
      };
    } else {
      return {
        category: "Balanced",
        title: "Well-Balanced Footprint",
        message: "Your emissions are distributed evenly across categories. Continue maintaining mindful consumption habits across transport, energy, and waste.",
        severity: "success"
      };
    }
  }

  /**
   * Evaluates emission levels into descriptive bands.
   *
   * @param {number} monthlyTotal - Monthly kg CO2e
   * @returns {{ level: string, description: string, badgeClass: string }}
   */
  function evaluateFootprintLevel(monthlyTotal) {
    const val = Number(monthlyTotal);

    if (isNaN(val) || val < 0) {
      return {
        level: "Unknown",
        description: "Assessment value not available.",
        badgeClass: "badge-unknown"
      };
    }

    if (val < 50) {
      return {
        level: "Low Footprint",
        description: "Excellent conservation practices. Well below typical lifestyle averages.",
        badgeClass: "badge-low"
      };
    } else if (val <= 120) {
      return {
        level: "Moderate Footprint",
        description: "Close to average consumption. High potential for quick reductions.",
        badgeClass: "badge-moderate"
      };
    } else {
      return {
        level: "High Footprint",
        description: "Above typical benchmark. High-impact lifestyle changes recommended.",
        badgeClass: "badge-high"
      };
    }
  }

  /**
   * Renders the user-friendly Personalized Eco Tips widget.
   * Displays clean environmental recommendations without exposing programming syntax.
   *
   * @param {HTMLElement|string} target - Container element or selector
   * @param {object} [assessmentData] - Optional assessment data
   */
  function renderSmartEcoTipsWidget(target, assessmentData) {
    const container = typeof target === "string" ? document.querySelector(target) : target;
    if (!container) return;

    const data = assessmentData || (window.appState && window.appState.results) || null;
    const mainRec = getEcoRecommendation(data);

    let initialMode = "car";
    if (window.appState && window.appState.assessment && window.appState.assessment.transport) {
      initialMode = window.appState.assessment.transport.mode || "car";
    }
    const initialTransportTip = getTransportTip(initialMode);

    const allowedSeverities = ["info", "warning", "success"];
    const severity = allowedSeverities.includes(mainRec.severity) ? mainRec.severity : "info";
    const widgetHtml = `
      <div class="smart-tips-card" id="smart-tips-widget">
        <div class="smart-tips-header">
          <span class="smart-tips-eyebrow">Personalized Recommendations</span>
          <h3>Your Personalized Eco Tips</h3>
          <p class="smart-tips-sub">Practical actions tailored to your assessment results and daily travel choices.</p>
        </div>

        <div class="smart-tips-grid">
          <!-- Section 1: Recommended Action based on assessment -->
          <div class="smart-tips-box smart-tips-rec">
            <div class="smart-tips-box-head">
              <span class="smart-tips-icon-wrap">🎯</span>
              <h4>Your Recommended Action</h4>
            </div>
            <div class="smart-tips-content">
              <div class="smart-rec-badge smart-rec-${severity}" id="smart-rec-badge"></div>
              <h5 class="smart-rec-title" id="smart-rec-title"></h5>
              <p class="smart-rec-message" id="smart-rec-message"></p>
            </div>
          </div>

          <!-- Section 2: Travel Smarter transport advice -->
          <div class="smart-tips-box smart-tips-switch">
            <div class="smart-tips-box-head">
              <span class="smart-tips-icon-wrap">🧭</span>
              <h4>Travel Smarter</h4>
            </div>
            <div class="smart-tips-content">
              <label for="smart-tips-mode-select" class="smart-label">Select your primary travel mode for commute tips:</label>
              <select id="smart-tips-mode-select" class="smart-select">
                <option value="car">Car (Petrol / Diesel / Electric)</option>
                <option value="bike">Two-Wheeler / Motorbike</option>
                <option value="bus">Public Bus</option>
                <option value="train">Suburban / Regional Train</option>
                <option value="metro">Electric Metro</option>
                <option value="bicycle">Bicycle</option>
                <option value="walking">Walking</option>
              </select>

              <div class="smart-tip-output" id="smart-tip-output">
                <div class="smart-impact-tag" id="smart-impact-tag"></div>
                <p id="smart-tip-text" class="smart-tip-text"></p>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    container.innerHTML = widgetHtml;

    const badgeEl = container.querySelector("#smart-rec-badge");
    const titleEl = container.querySelector("#smart-rec-title");
    const messageEl = container.querySelector("#smart-rec-message");
    if (badgeEl) badgeEl.textContent = "Focus Area: " + String(mainRec.category || "General");
    if (titleEl) titleEl.textContent = String(mainRec.title || "");
    if (messageEl) messageEl.textContent = String(mainRec.message || "");

    const selectEl = container.querySelector("#smart-tips-mode-select");
    const impactTag = container.querySelector("#smart-impact-tag");
    const tipText = container.querySelector("#smart-tip-text");

    if (selectEl) {
      const validModes = ["car", "bike", "bus", "train", "metro", "bicycle", "walking"];
      const normalizedInitial = String(initialMode || "car").toLowerCase();
      selectEl.value = validModes.includes(normalizedInitial) ? normalizedInitial : "car";
    }
    if (impactTag) impactTag.textContent = String(initialTransportTip.impact || "");
    if (tipText) tipText.textContent = String(initialTransportTip.tip || "");

    if (selectEl && impactTag && tipText) {
      selectEl.addEventListener("change", function () {
        const result = getTransportTip(this.value);
        impactTag.textContent = String(result.impact || "");
        tipText.textContent = String(result.tip || "");
      });
    }
  }

  function injectStyles() {
    if (document.getElementById("smart-eco-tips-styles")) return;
    const style = document.createElement("style");
    style.id = "smart-eco-tips-styles";
    style.textContent = `
      .smart-tips-card {
        background: var(--color-surface, #ffffff);
        border: 1px solid var(--color-border, #E2E8E3);
        border-radius: var(--radius-lg, 24px);
        padding: 2.25rem;
        margin: 2.5rem 0;
        box-shadow: var(--shadow-sm, 0 4px 12px rgba(15, 40, 28, 0.05));
      }
      .smart-tips-eyebrow {
        display: inline-block;
        font-size: 0.75rem;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.12em;
        color: var(--color-brand, #0F9D6E);
        background: var(--color-brand-tint, #EAF4EE);
        padding: 0.3rem 0.8rem;
        border-radius: 9999px;
        margin-bottom: 0.6rem;
      }
      .smart-tips-header h3 {
        font-family: var(--font-display, 'Space Grotesk', sans-serif);
        font-size: 1.5rem;
        font-weight: 700;
        margin: 0.2rem 0 0.4rem;
        color: var(--color-text, #1F2A22);
      }
      .smart-tips-sub {
        font-size: 0.96rem;
        color: var(--color-text-secondary, #5B6558);
        margin-bottom: 1.75rem;
      }
      .smart-tips-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
        gap: 1.5rem;
      }
      .smart-tips-box {
        background: var(--color-bg, #F7F9F6);
        border: 1px solid var(--color-border, #E2E8E3);
        border-radius: var(--radius, 18px);
        padding: 1.5rem;
        display: flex;
        flex-direction: column;
      }
      .smart-tips-box-head {
        display: flex;
        align-items: center;
        gap: 0.6rem;
        margin-bottom: 1rem;
      }
      .smart-tips-icon-wrap {
        font-size: 1.25rem;
      }
      .smart-tips-box-head h4 {
        font-family: var(--font-display, 'Space Grotesk', sans-serif);
        font-size: 1.15rem;
        margin: 0;
        color: var(--color-text, #1F2A22);
      }
      .smart-rec-badge {
        display: inline-block;
        font-size: 0.8rem;
        font-weight: 600;
        padding: 0.25rem 0.65rem;
        border-radius: 6px;
        margin-bottom: 0.75rem;
      }
      .smart-rec-warning {
        background: #FEF3C7;
        color: #92400E;
      }
      .smart-rec-info {
        background: #E0F2FE;
        color: #0369A1;
      }
      .smart-rec-success {
        background: #DCFCE7;
        color: #166534;
      }
      .smart-rec-title {
        font-family: var(--font-display, 'Space Grotesk', sans-serif);
        font-size: 1.15rem;
        margin-bottom: 0.5rem;
        color: var(--color-text, #1F2A22);
      }
      .smart-rec-message {
        font-size: 0.94rem;
        line-height: 1.55;
        color: var(--color-text-secondary, #5B6558);
      }
      .smart-label {
        display: block;
        font-size: 0.88rem;
        font-weight: 600;
        margin-bottom: 0.6rem;
        color: var(--color-text, #1F2A22);
      }
      .smart-select {
        width: 100%;
        padding: 0.7rem 0.9rem;
        border: 1px solid var(--color-border, #E2E8E3);
        border-radius: 12px;
        font-family: inherit;
        font-size: 0.92rem;
        background: #ffffff;
        color: var(--color-text, #1F2A22);
        margin-bottom: 1rem;
        cursor: pointer;
      }
      .smart-select:focus {
        outline: none;
        border-color: var(--color-brand, #0F9D6E);
        box-shadow: 0 0 0 3px rgba(15, 157, 110, 0.2);
      }
      .smart-tip-output {
        background: #ffffff;
        border: 1px solid var(--color-border, #E2E8E3);
        border-radius: 14px;
        padding: 1.1rem;
        margin-top: auto;
      }
      .smart-impact-tag {
        font-size: 0.78rem;
        font-weight: 700;
        color: var(--color-brand, #0F9D6E);
        margin-bottom: 0.35rem;
        text-transform: uppercase;
        letter-spacing: 0.05em;
      }
      .smart-tip-text {
        font-size: 0.92rem;
        color: var(--color-text-secondary, #5B6558);
        line-height: 1.5;
        margin: 0;
      }
    `;
    document.head.appendChild(style);
  }

  function autoMountCheck() {
    const hash = window.location.hash || "#home";
    if (hash === "#result") {
      const recSection = document.getElementById("recommendations");
      if (recSection && !document.getElementById("smart-tips-widget")) {
        const wrapper = document.createElement("div");
        wrapper.id = "smart-tips-auto-container";
        recSection.insertAdjacentElement("beforebegin", wrapper);
        renderSmartEcoTipsWidget(wrapper);
      }
    } else if (hash === "#resources") {
      const targetGrid = document.querySelector(".resource-grid");
      if (targetGrid && !document.getElementById("smart-tips-widget")) {
        const wrapper = document.createElement("div");
        wrapper.id = "smart-tips-auto-container";
        targetGrid.parentElement.appendChild(wrapper);
        renderSmartEcoTipsWidget(wrapper);
      }
    }
  }

  SmartEcoTips.getTransportTip = getTransportTip;
  SmartEcoTips.getEcoRecommendation = getEcoRecommendation;
  SmartEcoTips.evaluateFootprintLevel = evaluateFootprintLevel;
  SmartEcoTips.renderSmartEcoTipsWidget = renderSmartEcoTipsWidget;
  SmartEcoTips.autoMountCheck = autoMountCheck;

  SmartEcoTips.init = function () {
    injectStyles();
    window.addEventListener("hashchange", () => setTimeout(autoMountCheck, 80));
    setTimeout(autoMountCheck, 150);

    const appEl = document.getElementById("app");
    if (appEl && window.MutationObserver) {
      const observer = new MutationObserver(() => {
        setTimeout(autoMountCheck, 50);
      });
      observer.observe(appEl, { childList: true, subtree: false });
    }
  };

  window.SmartEcoTips = SmartEcoTips;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", SmartEcoTips.init);
  } else {
    SmartEcoTips.init();
  }
})(window, document);
