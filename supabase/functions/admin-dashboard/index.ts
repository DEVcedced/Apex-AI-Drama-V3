import { createClient } from "npm:@supabase/supabase-js@2";
const URL = Deno.env.get("SUPABASE_URL") ?? "";
const ADMIN_HTML = "<!doctype html>\n<html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><meta name=\"theme-color\" content=\"#090909\"><title>APEX Owner</title>\n<style>\n:root{color-scheme:dark;--bg:#090909;--panel:#15120d;--line:#59421f;--gold:#efc15f;--muted:#b9ad98;--white:#fff8eb}*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at 50% -20%,#38250e,#080808 60%);color:var(--white);font:14px/1.45 system-ui,Arial,sans-serif}.wrap{max-width:760px;margin:auto;padding:18px 14px 42px}.top{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #ffffff18;padding:4px 0 14px}.brand{color:var(--gold);font-weight:950;letter-spacing:2px}.sub{font-size:11px;color:var(--muted)}h1{font-size:23px;margin:20px 0 3px}.muted{color:var(--muted);font-size:12px}.panel{border:1px solid var(--line);background:#15120deF;border-radius:14px;padding:15px;margin:12px 0}.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.metric{border:1px solid #59421f;background:linear-gradient(135deg,#21190d,#100e0a);border-radius:12px;padding:13px}.metric b{display:block;font-size:25px;color:var(--gold2,var(--gold));margin-top:3px}.metric span{font-size:11px;color:var(--muted)}button{font:inherit;border-radius:22px;border:1px solid var(--line);padding:9px 13px;background:#21190d;color:var(--gold);font-weight:750;cursor:pointer}button.primary{background:linear-gradient(100deg,#ffe69c,#cb902f);color:#211606;border:0}button:disabled{opacity:.5}input{width:100%;padding:12px;border:1px solid var(--line);border-radius:9px;background:#090807;color:white;margin:6px 0 12px}label{font-size:11px;color:var(--gold);font-weight:800}.actions{display:flex;gap:8px;flex-wrap:wrap}.activity{display:flex;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid #ffffff12}.activity:last-child{border:0}.status{font-size:12px;color:var(--gold);min-height:18px;white-space:pre-wrap}.hidden{display:none!important}@media(min-width:600px){.grid{grid-template-columns:repeat(4,minmax(0,1fr))}}\n</style></head><body><main class=\"wrap\">\n<header class=\"top\"><div><div class=\"brand\">♛ APEX AI DRAMA</div><div class=\"sub\">PRIVATE OWNER CONSOLE</div></div><button id=\"logout\" class=\"hidden\">Sign out</button></header>\n<section id=\"login\" class=\"panel\"><h1>Owner access</h1><p class=\"muted\">This private page is not linked from the public app. Sign in with your owner account.</p><label>EMAIL</label><input id=\"email\" type=\"email\" autocomplete=\"username\" placeholder=\"Owner email\"><label>PASSWORD</label><input id=\"password\" type=\"password\" autocomplete=\"current-password\" placeholder=\"Password\"><button id=\"signin\" class=\"primary\">Sign in</button><div id=\"loginStatus\" class=\"status\"></div></section>\n<section id=\"dashboard\" class=\"hidden\"><h1>Dashboard</h1><p class=\"muted\">Owner-only platform overview</p><div class=\"grid\">\n<div class=\"metric\"><span>DRAMAS</span><b id=\"dramas\">—</b></div><div class=\"metric\"><span>EPISODES</span><b id=\"episodes\">—</b></div><div class=\"metric\"><span>WALLET ACCOUNTS</span><b id=\"members\">—</b></div><div class=\"metric\"><span>OPEN REPORTS</span><b id=\"reports\">—</b></div></div>\n<div class=\"panel\"><b>Management</b><p class=\"muted\">Compact controls. Publishing opens the secured video review studio.</p><div class=\"actions\"><button id=\"publishing\" class=\"primary\">Video publishing</button><button id=\"refresh\">Refresh stats</button></div></div>\n<div class=\"panel\"><b>Recent dramas</b><div id=\"recent\" class=\"muted\" style=\"margin-top:8px\">Loading…</div></div><div id=\"status\" class=\"status\"></div></section>\n</main><script>\nconst PROJECT=\"https://erexgcvbvchossehranl.supabase.co\",KEY=\"sb_publishable_UcEBz_Hgbbc4MDbLxmB-NA_0-7Et4iu\",FN=PROJECT+\"/functions/v1/admin-dashboard\";let token=\"\";\nconst $=id=>document.getElementById(id);\nasync function login(){ $(\"signin\").disabled=true;$(\"loginStatus\").textContent=\"Checking owner account…\";try{const r=await fetch(PROJECT+\"/auth/v1/token?grant_type=password\",{method:\"POST\",headers:{apikey:KEY,\"Content-Type\":\"application/json\"},body:JSON.stringify({email:$(\"email\").value.trim(),password:$(\"password\").value})});const d=await r.json();if(!r.ok)throw Error(d.msg||d.message||\"Sign in failed\");token=d.access_token;const me=await fetch(PROJECT+\"/auth/v1/user\",{headers:{apikey:KEY,Authorization:\"Bearer \"+token}});const u=await me.json();if(!me.ok||u.app_metadata?.role!==\"admin\")throw Error(\"This account is not authorized as the owner. Sign out and use the owner account.\");$(\"login\").classList.add(\"hidden\");$(\"dashboard\").classList.remove(\"hidden\");$(\"logout\").classList.remove(\"hidden\");await refresh()}catch(e){token=\"\";$(\"loginStatus\").textContent=e.message}finally{$(\"signin\").disabled=false}}\nasync function refresh(){$(\"status\").textContent=\"Loading…\";$(\"refresh\").disabled=true;try{const r=await fetch(FN,{headers:{apikey:KEY,Authorization:\"Bearer \"+token}});const d=await r.json();if(!r.ok)throw Error(d.error||\"Could not load dashboard\");for(const [id,key] of [[\"dramas\",\"dramas\"],[\"episodes\",\"episodes\"],[\"members\",\"wallet_accounts\"],[\"reports\",\"open_reports\"]])$(id).textContent=Number(d[key]||0).toLocaleString();const list=$(\"recent\");list.replaceChildren();if(!d.recent_dramas?.length){list.textContent=\"No drama records yet.\";return}d.recent_dramas.forEach(item=>{const row=document.createElement(\"div\");row.className=\"activity\";const name=document.createElement(\"span\");name.textContent=item.title;const status=document.createElement(\"span\");status.className=\"muted\";status.textContent=item.status;row.append(name,status);list.append(row)});$(\"status\").textContent=\"Updated just now.\"}catch(e){$(\"status\").textContent=e.message;if(/401|403|Unauthorized|Forbidden/i.test(e.message))logout()}finally{$(\"refresh\").disabled=false}}\nfunction logout(){$(\"dashboard\").classList.add(\"hidden\");$(\"login\").classList.remove(\"hidden\");$(\"logout\").classList.add(\"hidden\");$(\"password\").value=\"\";$(\"status\").textContent=\"\";token=\"\"}\n$(\"signin\").onclick=login;$(\"password\").addEventListener(\"keydown\",e=>{if(e.key===\"Enter\")login()});$(\"refresh\").onclick=refresh;$(\"logout\").onclick=logout;$(\"publishing\").onclick=()=>window.open(\"https://erexgcvbvchossehranl.supabase.co/functions/v1/admin-publish-video?ui=1\",\"_blank\",\"noopener\");\n</script></body></html>";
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
  if (new URL(req.url).searchParams.get("ui") === "1") {
    return new Response(ADMIN_HTML, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
  }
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
