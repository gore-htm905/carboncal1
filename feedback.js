/**
 * EcoTrack — Feedback & Review Management Module
 * ----------------------------------------------------------------------------
 * Handles client-side form validation, star rating interaction, and
 * permanent persistence to Supabase Postgres (public.user_feedback table).
 *
 * Implements:
 *   - Native field validation (Name, Email, Category, Rating, Message)
 *   - Asynchronous insertion via window.ecoTrackSupabase
 *   - Authenticated session detection (links user_id when logged in, null for guests)
 *   - Duplicate submission protection (disables submit button with loading state)
 *   - Clear success / error notifications preserving entered form data on failure
 *   - Graceful error handling for offline/network/database constraint issues
 */

"use strict";

(function (window, document) {
  const ALLOWED_CATEGORIES = ["Review", "Suggestion", "Bug Report"];
  const MAX_NAME_LENGTH = 120;
  const MAX_EMAIL_LENGTH = 254;
  const MAX_MESSAGE_LENGTH = 5000;
  let isSubmitting = false;

  /**
   * Helper to retrieve the existing Supabase client
   * @returns {object|null}
   */
  function getSupabaseClient() {
    return window.ecoTrackSupabase || null;
  }

  /**
   * Reads the current authenticated user if a session exists
   * @returns {Promise<object|null>}
   */
  async function getCurrentAuthUser() {
    const supabase = getSupabaseClient();
    if (!supabase || !supabase.auth) return null;
    try {
      const { data: { session }, error } = await supabase.auth.getSession();
      if (error || !session) return null;
      return session.user || null;
    } catch (e) {
      console.warn("EcoTrack Feedback: Could not read auth session:", e);
      return null;
    }
  }

  /**
   * Validates form inputs field by field
   * @param {object} values
   * @returns {{ isValid: boolean, errors: object, sanitized: object }}
   */
  function validateFeedbackForm(values) {
    const errors = {};

    // 1. Name validation
    const name = String(values.name || "").trim();
    if (!name) {
      errors.name = "Please enter your name.";
    } else if (name.length < 2) {
      errors.name = "Name must be at least 2 characters.";
    } else if (name.length > MAX_NAME_LENGTH) {
      errors.name = `Name must be ${MAX_NAME_LENGTH} characters or fewer.`;
    }

    // 2. Email validation
    const email = String(values.email || "").trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email) {
      errors.email = "Please enter your email address.";
    } else if (email.length > MAX_EMAIL_LENGTH) {
      errors.email = `Email address must be ${MAX_EMAIL_LENGTH} characters or fewer.`;
    } else if (!emailRegex.test(email)) {
      errors.email = "Please enter a valid email address (e.g. name@example.com).";
    }

    // 3. Category validation
    const category = String(values.category || "").trim();
    if (!category) {
      errors.category = "Please select a feedback category.";
    } else if (!ALLOWED_CATEGORIES.includes(category)) {
      errors.category = "Please select a valid category from the list.";
    }

    // 4. Rating validation
    const rating = parseInt(values.rating, 10);
    if (isNaN(rating) || rating < 1 || rating > 5) {
      errors.rating = "Please select a rating from 1 to 5 stars.";
    }

    // 5. Message validation
    const message = String(values.message || "").trim();
    if (!message) {
      errors.message = "Please enter your feedback message.";
    } else if (message.length < 5) {
      errors.message = "Your message should be at least 5 characters long.";
    } else if (message.length > MAX_MESSAGE_LENGTH) {
      errors.message = `Your message must be ${MAX_MESSAGE_LENGTH} characters or fewer.`;
    }

    return {
      isValid: Object.keys(errors).length === 0,
      errors,
      sanitized: {
        name,
        email,
        category,
        rating,
        message
      }
    };
  }

  /**
   * Displays or clears field error messages in the DOM
   * @param {object} errors
   */
  function displayFieldErrors(errors) {
    const fields = ["name", "email", "category", "rating", "message"];

    fields.forEach((field) => {
      const inputEl = document.getElementById(`fb-${field}`);
      const errEl = document.getElementById(`fb-err-${field}`);

      if (errors && errors[field]) {
        if (inputEl) inputEl.classList.add("invalid");
        if (errEl) {
          errEl.textContent = errors[field];
          errEl.classList.add("visible");
        }
      } else {
        if (inputEl) inputEl.classList.remove("invalid");
        if (errEl) {
          errEl.textContent = "";
          errEl.classList.remove("visible");
        }
      }
    });
  }

  /**
   * Initializes star rating buttons
   */
  function initRatingButtons() {
    const ratingButtons = document.querySelectorAll(".fb-rating-btn");
    const hiddenRatingInput = document.getElementById("fb-rating");

    ratingButtons.forEach((btn) => {
      btn.addEventListener("click", function () {
        const val = parseInt(this.dataset.val, 10);
        if (hiddenRatingInput) hiddenRatingInput.value = val;

        ratingButtons.forEach((b) => {
          const bVal = parseInt(b.dataset.val, 10);
          b.classList.toggle("active", bVal <= val);
        });

        const errEl = document.getElementById("fb-err-rating");
        if (errEl) errEl.classList.remove("visible");
      });
    });
  }

  /**
   * Auto-prefill name and email if user is currently signed in
   */
  async function prefillAuthenticatedUser() {
    const user = await getCurrentAuthUser();
    if (!user) return;

    const nameInput = document.getElementById("fb-name");
    const emailInput = document.getElementById("fb-email");

    if (nameInput && !nameInput.value) {
      const fullName = user.user_metadata?.full_name || user.user_metadata?.name || "";
      if (fullName) nameInput.value = fullName;
    }
    if (emailInput && !emailInput.value) {
      if (user.email) emailInput.value = user.email;
    }
  }

  /**
   * Asynchronously submits feedback to the Supabase database
   * @param {object} sanitizedValues
   * @returns {Promise<{success: boolean, data?: object, error?: string}>}
   */
  async function submitFeedbackToSupabase(sanitizedValues) {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return {
        success: false,
        error: "Supabase client is not loaded. Please check your network connection or reload the page."
      };
    }

    // Determine current user ID if authenticated
    const authUser = await getCurrentAuthUser();
    const userId = authUser ? authUser.id : null;

    const feedbackPayload = {
      user_id: userId,
      name: sanitizedValues.name,
      email: sanitizedValues.email,
      category: sanitizedValues.category,
      rating: sanitizedValues.rating,
      message: sanitizedValues.message,
      status: "new"
    };

    try {
      // Do not chain .select() after insert: anonymous users have INSERT-only
      // access on user_feedback and must not read back stored rows.
      const { error } = await supabase
        .from("user_feedback")
        .insert([feedbackPayload]);

      if (error) {
        console.error("EcoTrack: Supabase feedback insert error:", error);
        let userMessage = error.message || "Failed to save feedback in the database.";
        if (error.code === "PGRST205") {
          userMessage = "The feedback database table has not been initialized in Supabase yet. Please apply the migration first.";
        } else if (error.code === "42501") {
          userMessage = "Database permission error. Row-Level Security policy rejected the submission.";
        } else if (error.code === "23514") {
          userMessage = `Please check your input: name must be 2–${MAX_NAME_LENGTH} characters, email must be valid (up to ${MAX_EMAIL_LENGTH} characters), and message must be 5–${MAX_MESSAGE_LENGTH} characters.`;
        }
        return { success: false, error: userMessage };
      }

      return { success: true, data: feedbackPayload };
    } catch (networkError) {
      console.error("EcoTrack: Network or unexpected feedback error:", networkError);
      return {
        success: false,
        error: networkError.message || "Network error. Could not connect to Supabase database."
      };
    }
  }

  /**
   * Initializes form submission handling
   */
  function initForm() {
    const form = document.getElementById("feedback-form");
    const successBox = document.getElementById("fb-success-box");
    const errorBox = document.getElementById("fb-error-box");
    const submitBtn = document.getElementById("fb-submit-btn") || form?.querySelector(".fb-btn-submit");
    const submitText = document.getElementById("fb-submit-text");
    const submitArrow = document.getElementById("fb-submit-arrow");

    if (!form) return;

    form.addEventListener("submit", async function (e) {
      e.preventDefault();

      if (isSubmitting) return;

      if (successBox) successBox.classList.remove("visible");
      if (errorBox) {
        errorBox.classList.remove("visible");
        errorBox.textContent = "";
      }

      const values = {
        name: document.getElementById("fb-name")?.value,
        email: document.getElementById("fb-email")?.value,
        category: document.getElementById("fb-category")?.value,
        rating: document.getElementById("fb-rating")?.value,
        message: document.getElementById("fb-message")?.value
      };

      const validation = validateFeedbackForm(values);
      displayFieldErrors(validation.errors);

      if (!validation.isValid) {
        const firstErrKey = Object.keys(validation.errors)[0];
        const firstEl = document.getElementById(`fb-${firstErrKey}`);
        if (firstEl) firstEl.focus();
        return;
      }

      // Enter submitting state
      isSubmitting = true;
      if (submitBtn) submitBtn.disabled = true;
      if (submitText) submitText.textContent = "Submitting feedback...";
      if (submitArrow) submitArrow.textContent = "⏳";

      try {
        const result = await submitFeedbackToSupabase(validation.sanitized);

        if (!result.success) {
          // Display error and PRESERVE entered data
          if (errorBox) {
            errorBox.textContent = `Submission failed: ${result.error}`;
            errorBox.classList.add("visible");
            errorBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }
          return;
        }

        // Show friendly confirmation ONLY after confirmed success
        if (successBox) {
          successBox.classList.add("visible");
          successBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }

        // Reset the form
        form.reset();
        const ratingButtons = document.querySelectorAll(".fb-rating-btn");
        ratingButtons.forEach((b) => b.classList.remove("active"));
        const hiddenRating = document.getElementById("fb-rating");
        if (hiddenRating) hiddenRating.value = "";
        displayFieldErrors({});

        // Re-prefill user name/email if authenticated
        prefillAuthenticatedUser();
      } finally {
        isSubmitting = false;
        if (submitBtn) submitBtn.disabled = false;
        if (submitText) submitText.textContent = "Submit Feedback";
        if (submitArrow) submitArrow.textContent = "→";
      }
    });

    form.addEventListener("reset", function () {
      setTimeout(() => {
        displayFieldErrors({});
        const ratingButtons = document.querySelectorAll(".fb-rating-btn");
        ratingButtons.forEach((b) => b.classList.remove("active"));
        const hiddenRating = document.getElementById("fb-rating");
        if (hiddenRating) hiddenRating.value = "";
        if (successBox) successBox.classList.remove("visible");
        if (errorBox) {
          errorBox.classList.remove("visible");
          errorBox.textContent = "";
        }
        prefillAuthenticatedUser();
      }, 50);
    });

    // Run initial prefill
    prefillAuthenticatedUser();
  }

  // Export module for testing and programmatic usage
  window.FeedbackModule = {
    validateFeedbackForm,
    displayFieldErrors,
    submitFeedbackToSupabase,
    init: function () {
      initRatingButtons();
      initForm();
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", window.FeedbackModule.init);
  } else {
    window.FeedbackModule.init();
  }
})(window, document);
