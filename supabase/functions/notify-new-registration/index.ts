import { createClient } from "npm:@supabase/supabase-js@2";

const URL = Deno.env.get("SUPABASE_URL") ?? "";
const PUBLIC_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "";
const SECRET_RAW = Deno.env.get("SUPABASE_SECRET_KEYS") ?? "";
const BOT = Deno.env.get("TELEGRAM_REPORT_BOT_TOKEN") ?? "";
const CHAT = Deno.env.get("TELEGRAM_REPORT_CHAT_ID") ?? "";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });

function serviceKey(): string {
  const key = JSON.parse(SECRET_RAW)?.default;
  if (typeof key !== "string" || !key) throw new Error("Server key unavailable");
  return key;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!URL || !PUBLIC_KEY || !SECRET_RAW || !BOT || !CHAT) return json({ error: "Server configuration incomplete" }, 503);

  const authorization = req.headers.get("Authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i, "");
  if (!token || token === authorization) return json({ error: "Authentication required" }, 401);

  try {
    const userClient = createClient(URL, PUBLIC_KEY, { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
    const { data: auth, error: authError } = await userClient.auth.getUser(token);
    if (authError || !auth.user || auth.user.is_anonymous) return json({ error: "Registered account required" }, 401);

    let body: unknown;
    try { body = await req.json(); } catch { return json({ error: "Invalid JSON" }, 400); }
    const uid = typeof (body as Record<string, unknown> | null)?.user_id === "string" ? String((body as Record<string, unknown>).user_id) : "";
    if (uid !== auth.user.id) return json({ error: "You can only request a notification for your own account" }, 403);

    const admin = createClient(URL, serviceKey(), { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: event, error: eventError } = await admin.from("apex_registration_events").select("user_id").eq("user_id", auth.user.id).maybeSingle();
    if (eventError) throw eventError;
    if (!event) return json({ error: "No server-created registration event" }, 403);

    const { error: claimError } = await admin.from("apex_registration_telegram_notices").insert({ user_id: auth.user.id });
    if (claimError) {
      if (claimError.code === "23505") return json({ ok: true, duplicate: true });
      throw claimError;
    }

    const message = ["APEX STREAM — NEW REGISTRATION", "", "UID: " + auth.user.id, "Email: " + (auth.user.email ?? "(no email supplied)"), "Welcome bonus: 60 coins", "Registered: " + auth.user.created_at].join("\n");
    const tg = await fetch("https://api.telegram.org/bot" + BOT + "/sendMessage", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ chat_id: CHAT, text: message, disable_web_page_preview: true }),
    });
    const result = await tg.json();
    if (!tg.ok || !result.ok) {
      await admin.from("apex_registration_telegram_notices").delete().eq("user_id", auth.user.id);
      console.error("Registration notification delivery failed", { status: tg.status });
      return json({ error: "Telegram delivery failed" }, 502);
    }
    return json({ ok: true, delivered: true });
  } catch (error) {
    console.error("notify-new-registration:", error instanceof Error ? error.message : "unknown");
    return json({ error: "Registration notification failed" }, 500);
  }
});
