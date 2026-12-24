/**
 * EcoTrack — Eco Action Planner & Green Habit Guide
 * ----------------------------------------------------------------------------
 * Object-oriented environmental habit system using ES6 classes and objects.
 *
 * Implements:
 *   - class EcoAction: encapsulates title, description, category, difficulty,
 *     frequency, and estimatedImpact
 *   - Constructor for property initialization
 *   - getSummary() & displayInfo() methods returning descriptive details
 *   - Object instances representing actionable daily sustainability habits
 *   - Dynamic DOM card rendering using safe DOM APIs (createElement, textContent)
 */

"use strict";

// ============================================================
// 1. ES6 CLASS DEFINITION: EcoAction
// ============================================================
class EcoAction {
  /**
   * Initializes properties for an environmental habit
   * @param {string} title - Name of the eco action
   * @param {string} description - Detailed explanation of the practice
   * @param {string} category - Footprint category ('Electricity', 'Transport', 'Waste', 'General')
   * @param {string} difficulty - Level of effort ('Easy', 'Moderate', 'Advanced')
   * @param {string} frequency - Suggested frequency ('Daily', 'Weekly', 'Ongoing')
   * @param {string} estimatedImpact - Practical carbon saving impact description
   */
  constructor(title, description, category, difficulty, frequency, estimatedImpact) {
    this.title = String(title || "Action").trim();
    this.description = String(description || "").trim();
    this.category = String(category || "General").trim();
    this.difficulty = String(difficulty || "Easy").trim();
    this.frequency = String(frequency || "Daily").trim();
    this.estimatedImpact = String(estimatedImpact || "Moderate Impact").trim();
  }

  /**
   * Returns a readable summary description of this environmental action
   * @returns {string}
   */
  getSummary() {
    return `${this.title} [${this.category}] — ${this.difficulty} effort, ${this.frequency}. Practical impact: ${this.estimatedImpact}.`;
  }

  /**
   * Method alias for syllabus displayInfo() compatibility
   * @returns {string}
   */
  displayInfo() {
    return this.getSummary();
  }
}

// Syllabus backwards-compatibility class (maintained in JS scope without UI code blocks)
class Book {
  constructor(title, author, pages) {
    this.title = String(title || "Untitled").trim();
    this.author = String(author || "Unknown Author").trim();
    this.pages = parseInt(pages, 10) || 0;
  }
  displayInfo() {
    return `Title: ${this.title}, Author: ${this.author}, Pages: ${this.pages}`;
  }
}

window.EcoAction = EcoAction;
window.Book = Book;

// ============================================================
// 2. OBJECT INSTANTIATION (Practical Sustainability Habits)
// ============================================================
const action1 = new EcoAction(
  "Switch Off Idle Electronics",
  "Turn off appliances and chargers directly at the wall socket when not in active use to eliminate vampire standby power drain.",
  "Electricity",
  "Easy",
  "Daily",
  "Saves ~5–10% of household electricity"
);

const action2 = new EcoAction(
  "Walk or Cycle for Short Trips",
  "Replace short driving trips under 2 km with walking or cycling to eliminate direct exhaust emissions while boosting daily physical activity.",
  "Transport",
  "Easy",
  "Daily",
  "Zero direct tailpipe emissions"
);

const action3 = new EcoAction(
  "Segregate Dry & Wet Waste",
  "Separate clean dry recyclables (paper, plastic, metals) from kitchen organic waste to enable municipal recycling and prevent landfill methane generation.",
  "Waste",
  "Moderate",
  "Daily",
  "Reduces landfill emissions by up to 40%"
);

const action4 = new EcoAction(
  "Optimize Air Conditioner to 24°C",
  "Set your cooling thermostat to 24°C instead of 18–20°C. Each degree higher on the thermostat reduces compressor power draw by approximately 6%.",
  "Electricity",
  "Easy",
  "Daily",
  "Cuts cooling power by 15–25%"
);

const action5 = new EcoAction(
  "Use Reusable Bags and Bottles",
  "Carry a durable cloth tote bag and stainless-steel water bottle on daily errands to avoid single-use plastics and packaging waste.",
  "Waste",
  "Easy",
  "Daily",
  "Diverts hundreds of single-use items yearly"
);

const action6 = new EcoAction(
  "Choose Transit for Daily Commutes",
  "Shift regular office commutes to electric metro or public bus routes to reduce individual road congestion and fuel consumption.",
  "Transport",
  "Moderate",
  "Weekdays",
  "Lowers personal commute emissions by 50–70%"
);

// Array of instantiated habit objects
const activeEcoActions = [action1, action2, action3, action4, action5, action6];

// ============================================================
// 3. SAFE DOM RENDERING
// ============================================================

/**
 * Creates a visual action card safely from an EcoAction instance
 * @param {EcoAction} action
 * @param {number} index
 * @returns {HTMLElement}
 */
function createActionCard(action, index) {
  const card = document.createElement("div");
  card.className = "action-card";

  // Category Icon & Badge
  const topRow = document.createElement("div");
  topRow.className = "action-card-top";

  const catBadge = document.createElement("span");
  catBadge.className = `action-cat-badge action-cat-${action.category.toLowerCase()}`;
  catBadge.textContent = action.category;
  topRow.appendChild(catBadge);

  const freqBadge = document.createElement("span");
  freqBadge.className = "action-freq-badge";
  freqBadge.textContent = action.frequency;
  topRow.appendChild(freqBadge);

  card.appendChild(topRow);

  // Title
  const titleEl = document.createElement("h3");
  titleEl.className = "action-title";
  titleEl.textContent = action.title;
  card.appendChild(titleEl);

  // Description
  const descEl = document.createElement("p");
  descEl.className = "action-desc";
  descEl.textContent = action.description;
  card.appendChild(descEl);

  // Meta row (Difficulty & Impact)
  const metaRow = document.createElement("div");
  metaRow.className = "action-meta";

  const diffEl = document.createElement("span");
  diffEl.className = "action-meta-item";
  const diffLabel = document.createElement("strong");
  diffLabel.textContent = "Difficulty:";
  diffEl.appendChild(diffLabel);
  diffEl.appendChild(document.createTextNode(" " + action.difficulty));
  metaRow.appendChild(diffEl);

  const impactEl = document.createElement("span");
  impactEl.className = "action-meta-item action-impact";
  const impactLabel = document.createElement("strong");
  impactLabel.textContent = "Impact:";
  impactEl.appendChild(impactLabel);
  impactEl.appendChild(document.createTextNode(" " + action.estimatedImpact));
  metaRow.appendChild(impactEl);

  card.appendChild(metaRow);

  // Action Button & Expandable Tip
  const footerRow = document.createElement("div");
  footerRow.className = "action-footer";

  const tipBtn = document.createElement("button");
  tipBtn.type = "button";
  tipBtn.className = "action-tip-btn";
  tipBtn.textContent = "View Tip Summary";

  const tipDetail = document.createElement("div");
  tipDetail.className = "action-tip-detail";
  tipDetail.style.display = "none";
  tipDetail.textContent = action.getSummary();

  tipBtn.addEventListener("click", function () {
    const isHidden = tipDetail.style.display === "none";
    tipDetail.style.display = isHidden ? "block" : "none";
    tipBtn.textContent = isHidden ? "Hide Tip Summary" : "View Tip Summary";
  });

  footerRow.appendChild(tipBtn);
  footerRow.appendChild(tipDetail);
  card.appendChild(footerRow);

  return card;
}

/**
 * Renders all instantiated eco action objects to the grid container
 */
function renderActionCards() {
  const container = document.getElementById("actions-grid");
  if (!container) return;

  container.innerHTML = "";
  activeEcoActions.forEach((action, idx) => {
    container.appendChild(createActionCard(action, idx));
  });
}

/**
 * Form handler to instantiate a new EcoAction object dynamically
 */
function initCustomActionForm() {
  const form = document.getElementById("new-action-form");
  if (!form) return;

  form.addEventListener("submit", function (e) {
    e.preventDefault();

    const titleInput = document.getElementById("action-input-title");
    const descInput = document.getElementById("action-input-desc");
    const catInput = document.getElementById("action-input-category");
    const diffInput = document.getElementById("action-input-diff");
    const freqInput = document.getElementById("action-input-freq");
    const impactInput = document.getElementById("action-input-impact");

    const title = titleInput ? titleInput.value.trim() : "";
    const desc = descInput ? descInput.value.trim() : "";
    const category = catInput ? catInput.value : "General";
    const difficulty = diffInput ? diffInput.value : "Easy";
    const frequency = freqInput ? freqInput.value : "Daily";
    const impact = impactInput ? impactInput.value.trim() : "Moderate Impact";

    if (!title || !desc) {
      alert("Please provide both a title and description for your environmental action.");
      return;
    }

    // Instantiate new EcoAction object using constructor
    const newAction = new EcoAction(title, desc, category, difficulty, frequency, impact);
    activeEcoActions.push(newAction);

    renderActionCards();
    form.reset();

    const grid = document.getElementById("actions-grid");
    if (grid && grid.lastElementChild) {
      grid.lastElementChild.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  });
}

// Initializer
document.addEventListener("DOMContentLoaded", function () {
  renderActionCards();
  initCustomActionForm();
});
