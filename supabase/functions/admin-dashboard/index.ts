import { createClient } from "npm:@supabase/supabase-js@2";
const URL = Deno.env.get("SUPABASE_URL") ?? "";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: cors });
function secretKey(): string {
  const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (!raw) throw new Error("Server secret is not configured");
  const key = JSON.parse(raw)?.default;
  if (typeof key !== "string" || !key) throw new Error("Server secret is unavailable");
  return key;
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "GET") return json({ error: "Method not allowed" }, 405);
  const authorization = req.headers.get("Authorization");
  const apiKey = req.headers.get("apikey");
  if (!authorization?.startsWith("Bearer ") || !apiKey) return json({ error: "Unauthorized" }, 401);
  try {
    const authClient = createClient(URL, apiKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: authError } = await authClient.auth.getUser();
    if (authError || !userData.user) return json({ error: "Unauthorized" }, 401);
    if (userData.user.app_metadata?.role !== "admin") return json({ error: "Forbidden" }, 403);
    const admin = createClient(URL, secretKey(), { auth: { persistSession: false, autoRefreshToken: false } });
    const [dramas, episodes, wallets, reports, recent] = await Promise.all([
      admin.from("dramas").select("id", { count: "exact", head: true }),
      admin.from("episodes").select("id", { count: "exact", head: true }),
      admin.from("apex_coin_wallets").select("user_id", { count: "exact", head: true }),
      admin.from("reports").select("id", { count: "exact", head: true }).eq("status", "open"),
      admin.from("dramas").select("id,title,status,created_at").order("created_at", { ascending: false }).limit(5),
    ]);
    for (const result of [dramas, episodes, wallets, reports, recent]) if (result.error) throw result.error;
    return json({
      dramas: dramas.count ?? 0,
      episodes: episodes.count ?? 0,
      wallet_accounts: wallets.count ?? 0,
      open_reports: reports.count ?? 0,
      recent_dramas: recent.data ?? [],
    });
  } catch (error) {
    console.error("admin-dashboard:", error instanceof Error ? error.message : "unknown");
    return json({ error: "Dashboard request failed" }, 500);
  }
});
