import fs from "node:fs";
import assert from "node:assert/strict";

const required = [
  "supabase/config.toml",
  "supabase/functions/claim-apex-coins/index.ts",
  "supabase/functions/video-playback/index.ts",
  "supabase/functions/admin-publish-video/index.ts",
  "supabase/migrations/20261206170000_harden_watch_progress_completion.sql",
  "supabase/migrations/20261206201000_ledger_daily_coin_claims.sql",
];

for (const file of required) {
  assert.ok(fs.existsSync(file), `Missing Supabase source file: ${file}`);
}

const auth = fs.readFileSync("auth.html", "utf8");
assert.match(auth, /supportedOtpTypes\s*=\s*new Set\(\["signup",\s*"invite",\s*"magiclink",\s*"recovery",\s*"email_change"\]\)/);
assert.match(auth, /verifyOtp\(\{\s*token_hash:\s*tokenHash,\s*type:\s*otpType\s*\}\)/);

const bridge = fs.readFileSync("auth-bridge.js", "utf8");
assert.match(bridge, /dispatchEvent\(new CustomEvent\("apex:auth-url"/);
assert.doesNotMatch(bridge, /if \(typeof window\.handleNativeAuthUrl/);

const home = fs.readFileSync("index.html", "utf8");
assert.match(home, /addEventListener\(["']apex:auth-url["'],\s*event\s*=>\s*\{\s*location\.href=["']auth\.html\?native_auth=/);

assert.match(auth, /addEventListener\(["']apex:auth-url["'],\s*event\s*=>\s*handleNativeAuthUrl\(event\.detail\)/);
assert.match(auth, /processingAuthUrls\.has\(rawUrl\)/);
assert.match(auth, /processingAuthUrls\.delete\(rawUrl\)/);

const homeListenerIndex = home.indexOf('addEventListener("apex:auth-url"');
const homeBridgeIndex = home.indexOf('src="auth-bridge.bundle.js"');
assert.ok(homeListenerIndex >= 0 && homeBridgeIndex > homeListenerIndex, "Home deep-link listener must load before the native bridge.");

const authListenerIndex = auth.indexOf('addEventListener("apex:auth-url"');
const authBridgeIndex = auth.indexOf('nativeBridgeScript.src="auth-bridge.bundle.js"');
assert.ok(authListenerIndex >= 0 && authBridgeIndex > authListenerIndex, "Auth deep-link handler must initialize before the native bridge.");

const config = fs.readFileSync("supabase/config.toml", "utf8");
assert.match(config, /\[functions\.admin-publish-video\][\s\S]*?verify_jwt\s*=\s*false/);
assert.match(config, /\[functions\.claim-apex-coins\][\s\S]*?verify_jwt\s*=\s*true/);
assert.match(config, /\[functions\.video-playback\][\s\S]*?verify_jwt\s*=\s*true/);

const rewards = fs.readFileSync("supabase/functions/claim-apex-coins/index.ts", "utf8");
assert.match(rewards, /auth\.getUser\(token\)/);
assert.match(rewards, /user\.is_anonymous/);
assert.match(rewards, /reward_key !== "daily_checkin"/);

const playback = fs.readFileSync("supabase/functions/video-playback/index.ts", "utf8");
assert.match(playback, /auth\.getUser\(\)/);
assert.match(playback, /user\.is_anonymous/);
assert.match(playback, /apex_episode_unlocks/);
assert.match(playback, /createSignedUrl\([^,]+,\s*900\)/);

const admin = fs.readFileSync("supabase/functions/admin-publish-video/index.ts", "utf8");
assert.match(admin, /app_metadata\?\.role\s*!==\s*"admin"/);
assert.match(admin, /createSignedUrl\([^,]+,\s*600\)/);

const migration = fs.readFileSync(required.at(-1), "utf8");
assert.match(migration, /security definer/i);
assert.match(migration, /set search_path = ''/i);
assert.match(migration, /grant execute[\s\S]*to authenticated/i);
assert.doesNotMatch(migration, /coalesce\(p_completed/i);

assert.match(migration, /drop policy if exists "Users update own watch history"/i);
assert.match(migration, /drop policy if exists "Users write own watch history"/i);
assert.match(migration, /revoke insert, update, delete on public\.apex_watch_history/i);


const redemption = fs.readFileSync("supabase/migrations/20261206183000_harden_episode_coin_redemption.sql", "utf8");
assert.match(redemption, /v_price is null or v_price < 0/i);
assert.match(redemption, /for update/i);
assert.match(redemption, /revoke all on function public\.redeem_apex_episode\(uuid\) from anon/i);
assert.match(redemption, /grant execute on function public\.redeem_apex_episode\(uuid\) to authenticated/i);
const priceConstraint = fs.readFileSync("supabase/migrations/20261206184500_constrain_episode_coin_prices_nonnegative.sql", "utf8");
assert.match(priceConstraint, /check \(coin_price >= 0\)/i);


const player = fs.readFileSync("apex-live.js", "utf8");
assert.match(player, /async function apexPlayWithCoinGate/);
assert.match(player, /apexPlayWithCoinGate\(short\.episode_id/);
assert.match(player, /apexPlayWithCoinGate\(episode\.id/);
assert.match(player, /apexPlayWithCoinGate\(item\.episode_id/);
assert.match(player, /apexPlayWithCoinGate\(data\.episode_id/);

console.log("Supabase source files and security invariants verified.");

const privilegeHardening = fs.readFileSync("supabase/migrations/20261206190000_harden_public_table_privileges.sql", "utf8");
assert.match(privilegeHardening, /revoke truncate, references, trigger/i);
assert.match(privilegeHardening, /from anon, authenticated/i);
assert.match(privilegeHardening, /alter default privileges for role postgres in schema public/i);
assert.match(privilegeHardening, /revoke truncate, references, trigger on tables from anon, authenticated/i);

const anonWriteHardening = fs.readFileSync("supabase/migrations/20261206191000_revoke_anon_public_table_writes.sql", "utf8");
assert.match(anonWriteHardening, /revoke insert, update, delete on all tables in schema public from anon/i);
assert.match(anonWriteHardening, /alter default privileges for role postgres in schema public/i);
assert.match(anonWriteHardening, /revoke insert, update, delete on tables from anon/i);

const watchEntitlement = fs.readFileSync("supabase/migrations/20261206193000_secure_watch_history_entitlement_and_private_reads.sql", "utf8");
assert.ok(watchEntitlement.includes("revoke select on table"));
assert.ok(watchEntitlement.includes("public.apex_watch_history"));
assert.ok(watchEntitlement.includes("from anon;"));
assert.ok(watchEntitlement.includes("Unlock this episode with coins before recording playback."));
assert.ok(watchEntitlement.includes("grant execute on function public.record_apex_episode_view(uuid, integer, boolean) to authenticated;"));

const registrationEvents = fs.readFileSync("supabase/migrations/20261206194000_record_server_created_registration_events.sql", "utf8");
assert.ok(registrationEvents.includes("insert into public.apex_registration_events(user_id)"));
assert.ok(registrationEvents.includes("on conflict (user_id) do nothing"));
const authPage = fs.readFileSync("auth.html", "utf8");
assert.ok(authPage.includes("notifyRegistration(data.session,data.user)"));
assert.ok(authPage.includes('db.functions.invoke("notify-new-registration"'));
const notifyFunction = fs.readFileSync("supabase/functions/notify-new-registration/index.ts", "utf8");
assert.ok(notifyFunction.includes("uid !== auth.user.id"));
assert.ok(notifyFunction.includes("Registered account required"));
const reportFunction = fs.readFileSync("supabase/functions/send-report-to-telegram/index.ts", "utf8");
assert.ok(reportFunction.includes('data.user.app_metadata?.role !== "admin"'));

const dailyLedger = fs.readFileSync("supabase/migrations/20261206201000_ledger_daily_coin_claims.sql", "utf8");
assert.match(dailyLedger, /insert into public\.apex_coin_transactions/i);
assert.match(dailyLedger, /'daily_reward'/i);
assert.match(dailyLedger, /on conflict \(user_id, transaction_type, reference_id\) do nothing/i);
assert.match(dailyLedger, /returning id into v_claim_id/i);
assert.match(dailyLedger, /grant execute on function public\.claim_apex_daily_checkin\(\) to authenticated/i);
assert.match(dailyLedger, /revoke all on function public\.claim_apex_daily_checkin\(\) from public, anon/i);
