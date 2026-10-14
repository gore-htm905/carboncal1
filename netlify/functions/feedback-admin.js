/**
 * Netlify Serverless Function: feedback-admin
 * ----------------------------------------------------------------------------
 * Optional server-side administrative proxy for environments where the owner
 * prefers an isolated backend API endpoint rather than direct browser-to-DB RLS.
 *
 * Required Environment Variables (configure in Netlify Site settings > Environment variables):
 *   - SUPABASE_URL: e.g. https://ldmwbxqjpunbuzxxpzkv.supabase.co
 *   - SUPABASE_SERVICE_ROLE_KEY: Secret key from Supabase Dashboard > Project Settings > API
 *   - ADMIN_EMAILS: Comma-separated list of authorized administrator emails
 */

const { createClient } = require("@supabase/supabase-js");

exports.handler = async function (event, context) {
  // CORS headers
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Allow-Methods": "GET, PATCH, OPTIONS",
    "Content-Type": "application/json"
  };

  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 204, headers, body: "" };
  }

  const supabaseUrl = process.env.SUPABASE_URL || "https://ldmwbxqjpunbuzxxpzkv.supabase.co";
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!serviceKey) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: "Missing SUPABASE_SERVICE_ROLE_KEY in Netlify environment variables."
      })
    };
  }

  // 1. Authenticate the caller from the Bearer token
  const authHeader = event.headers.authorization || event.headers.Authorization || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();

  if (!token) {
    return {
      statusCode: 401,
      headers,
      body: JSON.stringify({ error: "Missing or invalid Authorization header." })
    };
  }

  // Create admin service client
  const adminClient = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  // Verify caller JWT with Supabase Auth
  const { data: { user }, error: authError } = await adminClient.auth.getUser(token);
  if (authError || !user) {
    return {
      statusCode: 401,
      headers,
      body: JSON.stringify({ error: "Invalid or expired session token." })
    };
  }

  // 2. Check authorization: check ADMIN_EMAILS env var or feedback_admins table
  let isAuthorized = false;
  const adminEmails = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (adminEmails.includes(user.email.toLowerCase())) {
    isAuthorized = true;
  } else {
    const { data: adminRow } = await adminClient
      .from("feedback_admins")
      .select("user_id")
      .eq("user_id", user.id)
      .maybeSingle();

    if (adminRow) isAuthorized = true;
  }

  if (!isAuthorized) {
    return {
      statusCode: 403,
      headers,
      body: JSON.stringify({
        error: "Forbidden: Your account is not authorized as an EcoTrack administrator."
      })
    };
  }

  // 3. Handle GET: List all feedback entries
  if (event.httpMethod === "GET") {
    const { data, error } = await adminClient
      .from("user_feedback")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      return { statusCode: 500, headers, body: JSON.stringify({ error: error.message }) };
    }

    return { statusCode: 200, headers, body: JSON.stringify({ data }) };
  }

  // 4. Handle PATCH: Update review status
  if (event.httpMethod === "PATCH") {
    let body;
    try {
      body = JSON.parse(event.body || "{}");
    } catch (e) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: "Invalid JSON body." }) };
    }

    const { feedbackId, status } = body;
    if (!feedbackId || !["new", "reviewed", "resolved"].includes(status)) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({
          error: "Missing feedbackId or invalid status (must be 'new', 'reviewed', or 'resolved')."
        })
      };
    }

    const { data, error } = await adminClient
      .from("user_feedback")
      .update({ status })
      .eq("id", feedbackId)
      .select()
      .single();

    if (error) {
      return { statusCode: 500, headers, body: JSON.stringify({ error: error.message }) };
    }

    return { statusCode: 200, headers, body: JSON.stringify({ success: true, data }) };
  }

  return { statusCode: 405, headers, body: JSON.stringify({ error: "Method not allowed." }) };
};
