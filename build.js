// Zero-dependency static build script for EcoTrack.
// Copies ONLY allowlisted public frontend files into ./dist so that
// internal files (supabase/, netlify/, logs, scripts, dotfiles) are
// never published by Netlify.

"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = __dirname;
const DIST = path.join(ROOT, "dist");

const PUBLIC_FILES = [
  // HTML pages
  "index.html",
  "login.html",
  "register.html",
  "history.html",
  "feedback.html",
  "admin-feedback.html",
  "location.html",
  "resources.html",
  "privacy.html",
  "terms.html",
  // Stylesheets
  "styles.css",
  "login.css",
  "history.css",
  "feedback.css",
  "admin-feedback.css",
  "location.css",
  "resources.css",
  "navigation-history.css",
  "legal.css",
  // Client-side JavaScript
  "supabase-client.js",
  "eco-data.js",
  "script.js",
  "auth-ui.js",
  "login.js",
  "history.js",
  "feedback.js",
  "admin-feedback.js",
  "location.js",
  "resources.js",
  "eco-tips.js",
  "navigation-history.js",
];

// Clean and recreate dist/
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

for (const file of PUBLIC_FILES) {
  const src = path.join(ROOT, file);
  const dest = path.join(DIST, file);
  if (!fs.existsSync(src)) {
    throw new Error(`Missing required public asset: ${file}`);
  }
  fs.copyFileSync(src, dest);
}

// Sanity check: ensure no internal directories or files leaked into dist/
const FORBIDDEN_PATTERNS = [/\.sql$/i, /\.toml$/i, /v5out\.txt$/i, /^build\.js$/i, /^supabase$/i, /^netlify$/i, /^\.env/i, /node_modules/i];
const published = fs.readdirSync(DIST);
for (const entry of published) {
  if (FORBIDDEN_PATTERNS.some((rx) => rx.test(entry))) {
    throw new Error(`Forbidden internal file found in dist/: ${entry}`);
  }
}

console.log(`EcoTrack build complete: copied ${published.length} allowlisted files to dist/.`);
