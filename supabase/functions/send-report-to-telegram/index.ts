import { createClient } from "npm:@supabase/supabase-js@2";

const URL = Deno.env.get("SUPABASE_URL") ?? "";
const BOT_TOKEN = Deno.env.get("TELEGRAM_REPORT_BOT_TOKEN") ?? "";
const TELEGRAM_CHAT_ID = Deno.env.get("TELEGRAM_REPORT_CHAT_ID") ?? "";
const PUBLIC_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!URL || !PUBLIC_KEY || !BOT_TOKEN || !TELEGRAM_CHAT_ID) return json({ error: "Report delivery is not configured" }, 503);

  const authorization = req.headers.get("Authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!token || token === authorization) return json({ error: "Authentication required" }, 401);

  try {
    const userClient = createClient(URL, PUBLIC_KEY, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await userClient.auth.getUser(token);
    if (error || !data.user) return json({ error: "Authentication required" }, 401);
    if (data.user.app_metadata?.role !== "admin") return json({ error: "Forbidden" }, 403);

    let body: unknown;
    try { body = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
    const message = typeof (body as Record<string, unknown> | null)?.message === "string"
      ? String((body as Record<string, unknown>).message).trim() : "";
    if (!message) return json({ error: "message is required" }, 400);
    if (message.length > 4000) return json({ error: "message must be 4,000 characters or fewer" }, 413);

    const response = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: TELEGRAM_CHAT_ID, text: ["APEX STREAM — ADMIN REPORT", "", message].join("\n"), disable_web_page_preview: true }),
    });
    const result = await response.json();
    if (!response.ok || !result.ok) {
      console.error("Telegram report delivery failed", { status: response.status });
      return json({ error: "Telegram could not accept the report" }, 502);
    }
    return json({ ok: true, delivered: true, telegram_message_id: result.result?.message_id });
  } catch (error) {
    console.error("send-report-to-telegram:", error instanceof Error ? error.message : "unknown");
    return json({ error: "Could not deliver report to Telegram" }, 502);
  }
});
