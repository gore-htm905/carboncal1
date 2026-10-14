/**
 * EcoTrack — Location Utility & Geolocation API Demo
 * ----------------------------------------------------------------------------
 * This module demonstrates:
 *   1. Obtaining user's current latitude and longitude using
 *      navigator.geolocation.getCurrentPosition()
 *   2. Handling Geolocation API error cases:
 *      - PERMISSION_DENIED
 *      - POSITION_UNAVAILABLE
 *      - TIMEOUT
 *      - Unsupported navigator.geolocation API
 *   3. Asking the user for destination latitude and longitude
 *   4. Strict validation of coordinate inputs (-90 to 90 lat, -180 to 180 lon)
 *   5. Calculating great-circle distance using the Haversine formula
 *   6. Strict privacy: Coordinates are kept strictly in-memory during calculation
 *      and NEVER saved to Supabase, localStorage, or sent over network.
 */

"use strict";

(function (window, document) {
  // In-memory state for current user coordinates (never persisted)
  let userCoords = null;

  // Preset destination coordinates for quick testing
  const PRESETS = [
    { name: "PCCoE Campus, Pune", lat: 18.6517, lon: 73.7615 },
    { name: "Pune Junction Railway Station", lat: 18.5284, lon: 73.8744 },
    { name: "Gateway of India, Mumbai", lat: 18.9220, lon: 72.8347 },
    { name: "Central Park Eco Reserve, NY", lat: 40.785091, lon: -73.968285 },
    { name: "London Eye Green Corridor", lat: 51.5033, lon: -0.1195 },
  ];

  /**
   * Calculates the great-circle distance between two geographic coordinates
   * using the standard Haversine formula.
   *
   * @param {number} lat1 - Latitude of point 1 in degrees
   * @param {number} lon1 - Longitude of point 1 in degrees
   * @param {number} lat2 - Latitude of point 2 in degrees
   * @param {number} lon2 - Longitude of point 2 in degrees
   * @returns {number} Distance in kilometers
   */
  function calculateHaversineDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Earth's mean radius in kilometers

    // Convert degrees to radians
    const toRad = (angle) => (angle * Math.PI) / 180;
    const phi1 = toRad(lat1);
    const phi2 = toRad(lat2);
    const deltaPhi = toRad(lat2 - lat1);
    const deltaLambda = toRad(lon2 - lon1);

    // Haversine formula
    const a =
      Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
      Math.cos(phi1) * Math.cos(phi2) *
      Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c; // Distance in kilometers
  }

  /**
   * Validates latitude (-90 to 90) and longitude (-180 to 180)
   * @param {string|number} lat
   * @param {string|number} lon
   * @returns {{ valid: boolean, error?: string, numLat?: number, numLon?: number }}
   */
  function validateCoordinates(lat, lon) {
    if (lat === "" || lat === null || lat === undefined || lon === "" || lon === null || lon === undefined) {
      return { valid: false, error: "Both latitude and longitude are required." };
    }

    const numLat = Number(lat);
    const numLon = Number(lon);

    if (isNaN(numLat) || isNaN(numLon)) {
      return { valid: false, error: "Coordinates must be valid numerical values." };
    }

    if (numLat < -90 || numLat > 90) {
      return { valid: false, error: "Latitude must be between -90 and +90 degrees." };
    }

    if (numLon < -180 || numLon > 180) {
      return { valid: false, error: "Longitude must be between -180 and +180 degrees." };
    }

    return { valid: true, numLat, numLon };
  }

  /**
   * Requests the user's current location via navigator.geolocation.getCurrentPosition
   */
  function requestCurrentLocation() {
    const statusBanner = document.getElementById("loc-status-banner");
    const getBtn = document.getElementById("loc-get-btn");
    const latDisplay = document.getElementById("loc-curr-lat");
    const lonDisplay = document.getElementById("loc-curr-lon");
    const calcBtn = document.getElementById("loc-calc-btn");

    if (!navigator.geolocation) {
      showStatus("The Geolocation API is not supported by your browser.", "error");
      return;
    }

    showStatus("Requesting location access from browser...", "loading");
    if (getBtn) getBtn.disabled = true;

    const options = {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 0
    };

    navigator.geolocation.getCurrentPosition(
      (position) => {
        // Success callback
        userCoords = {
          lat: position.coords.latitude,
          lon: position.coords.longitude
        };

        if (latDisplay) latDisplay.textContent = userCoords.lat.toFixed(5) + "°";
        if (lonDisplay) lonDisplay.textContent = userCoords.lon.toFixed(5) + "°";

        showStatus("Current location detected successfully.", "success");
        if (getBtn) getBtn.disabled = false;
        if (calcBtn) calcBtn.disabled = false;

        // Auto-fill origin display in calculation details if present
        const origDetail = document.getElementById("loc-res-origin");
        if (origDetail) {
          origDetail.textContent = `(${userCoords.lat.toFixed(4)}°, ${userCoords.lon.toFixed(4)}°)`;
        }
      },
      (error) => {
        // Error callback
        if (getBtn) getBtn.disabled = false;
        let errorMessage = "An error occurred while retrieving your location.";

        switch (error.code) {
          case error.PERMISSION_DENIED:
            errorMessage = "Permission denied: Location access was declined. You can enter starting coordinates manually below.";
            break;
          case error.POSITION_UNAVAILABLE:
            errorMessage = "Position unavailable: Location information could not be retrieved from your device network.";
            break;
          case error.TIMEOUT:
            errorMessage = "Timeout: The request to detect your location timed out.";
            break;
          default:
            errorMessage = "Unable to retrieve location. Please enter coordinates manually.";
            break;
        }

        showStatus(errorMessage, "error");
      },
      options
    );
  }

  /**
   * Displays status or error banner in the UI
   * @param {string} message
   * @param {"loading"|"success"|"error"} type
   */
  function showStatus(message, type) {
    const banner = document.getElementById("loc-status-banner");
    if (!banner) return;

    banner.className = `loc-status-banner ${type}`;
    banner.textContent = message;
  }

  /**
   * Handles distance calculation
   */
  function handleCalculateDistance() {
    const statusBanner = document.getElementById("loc-calc-error");
    const resultBox = document.getElementById("loc-distance-result");
    const distNumber = document.getElementById("loc-distance-number");
    const destLatInput = document.getElementById("loc-dest-lat");
    const destLonInput = document.getElementById("loc-dest-lon");
    const origLatInput = document.getElementById("loc-manual-lat");
    const origLonInput = document.getElementById("loc-manual-lon");

    // Clear previous error
    if (statusBanner) {
      statusBanner.style.display = "none";
      statusBanner.textContent = "";
    }

    // Determine origin coordinates: from GPS if available, else from manual origin fields
    let originLat, originLon;
    if (userCoords) {
      originLat = userCoords.lat;
      originLon = userCoords.lon;
    } else {
      const origValidation = validateCoordinates(
        origLatInput ? origLatInput.value.trim() : "",
        origLonInput ? origLonInput.value.trim() : ""
      );

      if (!origValidation.valid) {
        if (statusBanner) {
          statusBanner.style.display = "block";
          statusBanner.textContent = "Please click 'Get My Location' above OR enter a valid starting origin latitude and longitude.";
        }
        return;
      }
      originLat = origValidation.numLat;
      originLon = origValidation.numLon;
    }

    // Validate destination coordinates
    const destValidation = validateCoordinates(
      destLatInput ? destLatInput.value.trim() : "",
      destLonInput ? destLonInput.value.trim() : ""
    );

    if (!destValidation.valid) {
      if (statusBanner) {
        statusBanner.style.display = "block";
        statusBanner.textContent = `Destination Error: ${destValidation.error}`;
      }
      return;
    }

    // Calculate great-circle distance
    const distanceKm = calculateHaversineDistance(
      originLat,
      originLon,
      destValidation.numLat,
      destValidation.numLon
    );

    // Render results
    if (distNumber) {
      distNumber.textContent = `${distanceKm.toFixed(2)} km`;
    }

    const detailP = document.getElementById("loc-res-detail-text");
    if (detailP) {
      detailP.textContent = `Great-circle distance between Origin (${originLat.toFixed(4)}°, ${originLon.toFixed(4)}°) and Destination (${destValidation.numLat.toFixed(4)}°, ${destValidation.numLon.toFixed(4)}°).`;
    }

    if (resultBox) {
      resultBox.classList.add("visible");
      resultBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  /**
   * Sets preset destination coordinates into the input fields
   * @param {number} lat
   * @param {number} lon
   */
  function setPreset(lat, lon) {
    const latInput = document.getElementById("loc-dest-lat");
    const lonInput = document.getElementById("loc-dest-lon");

    if (latInput) latInput.value = lat;
    if (lonInput) lonInput.value = lon;
  }

  /**
   * Initializes preset buttons and event listeners
   */
  function initLocationUI() {
    const getBtn = document.getElementById("loc-get-btn");
    if (getBtn) {
      getBtn.addEventListener("click", requestCurrentLocation);
    }

    const calcBtn = document.getElementById("loc-calc-btn");
    if (calcBtn) {
      calcBtn.addEventListener("click", handleCalculateDistance);
    }

    // Render preset buttons
    const presetsWrap = document.getElementById("loc-preset-buttons");
    if (presetsWrap) {
      presetsWrap.innerHTML = "";
      PRESETS.forEach((preset) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "loc-preset-pill";
        btn.textContent = preset.name;
        btn.addEventListener("click", () => setPreset(preset.lat, preset.lon));
        presetsWrap.appendChild(btn);
      });
    }
  }

  // Export functions for testing
  window.LocationUtility = {
    calculateHaversineDistance,
    validateCoordinates,
    init: initLocationUI
  };

  document.addEventListener("DOMContentLoaded", initLocationUI);
})(window, document);
