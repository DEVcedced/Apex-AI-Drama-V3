import { createClient } from "npm:@supabase/supabase-js@2";

const URL = Deno.env.get("SUPABASE_URL") ?? "";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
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
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authorization = req.headers.get("Authorization");
  const apiKey = req.headers.get("apikey");
  if (!authorization?.startsWith("Bearer ") || !apiKey) {
    return json({ error: "Authentication required" }, 401);
  }

  try {
    const userClient = createClient(URL, apiKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user) return json({ error: "Authentication required" }, 401);
    if (userData.user.is_anonymous) return json({ error: "A registered account is required to watch videos." }, 403);

    const body = await req.json();
    const episodeId = String(body?.episode_id ?? "");
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(episodeId)) {
      return json({ error: "A valid episode_id is required" }, 400);
    }

    const admin = createClient(URL, secretKey(), {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: episode, error: episodeError } = await admin.from("episodes")
      .select("id,drama_id,status").eq("id", episodeId).eq("status", "published").maybeSingle();
    if (episodeError) throw episodeError;
    if (!episode) return json({ error: "Episode not found" }, 404);

    const { data: drama, error: dramaError } = await admin.from("dramas")
      .select("id,status").eq("id", episode.drama_id).eq("status", "published").maybeSingle();
    if (dramaError) throw dramaError;
    if (!drama) return json({ error: "Drama is not published" }, 404);

    const { data: pricing, error: pricingError } = await admin.from("apex_episode_coin_prices")
      .select("coin_price").eq("episode_id", episodeId).maybeSingle();
    if (pricingError) throw pricingError;
    if (!pricing || !Number.isInteger(pricing.coin_price) || pricing.coin_price < 0) {
      return json({ error: "Episode pricing is not configured. Playback is temporarily unavailable." }, 503);
    }
    const coinPrice = pricing.coin_price;
    if (coinPrice > 0) {
      const { data: unlock, error: unlockError } = await admin.from("apex_episode_unlocks")
        .select("episode_id").eq("user_id", userData.user.id).eq("episode_id", episodeId).maybeSingle();
      if (unlockError) throw unlockError;
      if (!unlock) return json({
        error: "This premium episode is locked. Redeem it with coins before watching.",
        locked: true,
        required_coins: coinPrice,
      }, 402);
    }

    const { data: source, error: sourceError } = await admin.from("episode_private_sources")
      .select("bucket_id,object_path").eq("episode_id", episodeId).maybeSingle();
    if (sourceError) throw sourceError;
    if (!source) return json({ error: "Video source is unavailable" }, 404);

    const { data: signed, error: signError } = await admin.storage.from(source.bucket_id)
      .createSignedUrl(source.object_path, 900);
    if (signError || !signed?.signedUrl) throw signError ?? new Error("Could not sign video URL");
    return json({ playback_url: signed.signedUrl, expires_in: 900 });
  } catch (error) {
    console.error("video-playback:", error instanceof Error ? error.message : "unknown");
    return json({ error: "Playback authorization failed" }, 500);
  }
});
