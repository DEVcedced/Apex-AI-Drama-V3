import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authorization = req.headers.get("Authorization") ?? "";
  if (!/^Bearer\s+/i.test(authorization)) {
    return json({ error: "Sign in with your registered account to claim coins." }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publishableKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
  if (!supabaseUrl || !publishableKey) return json({ error: "Server configuration is incomplete." }, 500);

  const token = authorization.replace(/^Bearer\s+/i, "");
  const supabase = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  if (userError || !userData.user) {
    return json({ error: "Your session is invalid or expired. Sign in again." }, 401);
  }
  if (userData.user.is_anonymous) {
    return json({ error: "Create an account with your own email before claiming coins." }, 403);
  }

  let body: { reward_key?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Invalid request body." }, 400);
  }

  if (body.reward_key !== "daily_checkin") {
    return json({ error: "This reward is not available for server claiming yet." }, 400);
  }

  const { data, error } = await supabase.rpc("claim_apex_daily_checkin");
  if (error) {
    const status = error.code === "28000" ? 403 : 400;
    return json({ error: error.message || "Unable to claim reward securely." }, status);
  }

  return json(data);
});