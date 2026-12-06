import { createClient } from "npm:@supabase/supabase-js@2";
const URL = Deno.env.get("SUPABASE_URL") ?? "";
const BUCKET = "telegram-uploads";
const MAX_BYTES = 20 * 1024 * 1024;
function safeName(name:string){return name.replace(/[^a-zA-Z0-9._-]/g,"_").slice(0,120)||"episode.mp4";}
const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"GET, POST, OPTIONS","Content-Type":"application/json"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:cors});
const ADMIN_UI = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Apex AI Drama • Admin Studio</title>
<style>
:root{color-scheme:dark;--bg:#080d18;--panel:#121d30;--line:#263753;--gold:#e8c47b;--text:#f5f7fb;--muted:#9aa9bf}
*{box-sizing:border-box}body{margin:0;background:radial-gradient(ellipse at top,#1b2d49,#080d18 58%);color:var(--text);font:15px system-ui,sans-serif;min-height:100vh}
main{max-width:980px;margin:auto;padding:28px 18px 60px}.brand{color:var(--gold);font-size:12px;letter-spacing:3px;font-weight:800}.head{display:flex;justify-content:space-between;align-items:center;margin:8px 0 24px}h1{font-size:30px;margin:4px 0}h2{font-size:18px;margin:0 0 14px}.muted{color:var(--muted);font-size:13px}.panel,.item{background:rgba(18,29,48,.94);border:1px solid var(--line);border-radius:18px;padding:20px;margin:14px 0}
input,textarea,button{font:inherit;border-radius:10px}input,textarea{width:100%;padding:12px;background:#0a1322;border:1px solid var(--line);color:white;margin:5px 0 13px}textarea{min-height:90px;resize:vertical}label{font-size:12px;color:var(--gold);font-weight:700;letter-spacing:.7px}
button{border:0;background:linear-gradient(110deg,#d7ad5f,#f0d69c);color:#101827;padding:12px 17px;font-weight:800;cursor:pointer}button:disabled{opacity:.5;cursor:wait}.secondary{background:#263753;color:white}.row{display:flex;gap:12px;align-items:center;flex-wrap:wrap}.row>*{flex:1}.item{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(250px,.8fr);gap:18px}.item video{width:100%;max-height:250px;background:#000;border-radius:12px}.status{font-size:12px;color:var(--gold);margin-top:12px;white-space:pre-wrap}.hidden{display:none}.small{font-size:11px;color:var(--muted)}@media(max-width:700px){.item{grid-template-columns:1fr}h1{font-size:24px}}
</style></head><body><main>
<div class="brand">APEX AI DRAMA</div><div class="head"><div><h1>Admin Publishing Studio</h1><div class="muted">Review Telegram uploads and publish verified episodes</div></div><button id="logout" class="secondary hidden">Sign out</button></div>
<section id="login" class="panel"><h2>Admin sign in</h2><label>ADMIN EMAIL</label><input id="email" type="email" autocomplete="username" placeholder="admin@example.com"><label>PASSWORD</label><input id="password" type="password" autocomplete="current-password" placeholder="Password"><button id="signin">Sign in</button><div id="loginStatus" class="status"></div><p class="small">Access requires an Auth user whose trusted app_metadata role is set to admin.</p></section>
<section id="studio" class="hidden"><div class="panel"><h2>Upload a video from this device</h2><p class="muted">Private MP4 upload • maximum 20 MB. The upload is stored privately, then published only after server validation.</p><label>VIDEO FILE (MP4)</label><input id="uploadFile" type="file" accept="video/mp4,.mp4"><label>EPISODE TITLE</label><input id="uploadTitle" maxlength="160" value="Episode 2"><label>EPISODE NUMBER</label><input id="uploadEpisode" type="number" min="1" max="10000" value="2"><label>EXISTING DRAMA ID</label><input id="uploadDramaId" value="e4fd4b74-9156-420f-a201-385e36761cec"><label>DURATION (SECONDS)</label><input id="uploadDuration" type="number" min="1" max="3600" value="77"><button id="uploadPublish">Upload &amp; publish Episode 2</button><div id="uploadStatus" class="status"></div></div><div class="panel row"><div><h2>Video review queue</h2><div class="muted">Private Telegram and device uploads • signed preview expires after 10 minutes</div></div><button id="refresh" class="secondary">Refresh queue</button></div><div id="queue"></div><div id="status" class="status"></div></section>
</main><script>
const BASE=location.origin;const API=location.pathname;const PROJECT=BASE;const KEY="sb_publishable_UcEBz_Hgbbc4MDbLxmB-NA_0-7Et4iu";let accessToken="";
const el=id=>document.getElementById(id);
function headers(){return {"apikey":KEY,"Authorization":"Bearer "+accessToken,"Content-Type":"application/json"}}
async function signIn(){el("signin").disabled=true;el("loginStatus").textContent="Authenticating...";
try{const r=await fetch(PROJECT+"/auth/v1/token?grant_type=password",{method:"POST",headers:{"apikey":KEY,"Content-Type":"application/json"},body:JSON.stringify({email:el("email").value.trim(),password:el("password").value})});const d=await r.json();if(!r.ok)throw new Error(d.msg||d.message||"Sign-in failed");accessToken=d.access_token;if(!accessToken)throw new Error("No access token returned");el("login").classList.add("hidden");el("studio").classList.remove("hidden");el("logout").classList.remove("hidden");await loadQueue()}catch(e){el("loginStatus").textContent=e.message}finally{el("signin").disabled=false}}
async function api(method,body){const r=await fetch(API,{method,headers:headers(),body:body?JSON.stringify(body):undefined});const d=await r.json();if(!r.ok)throw new Error(d.error||"Request failed ("+r.status+")");return d}
async function uploadAndPublish(){const button=el("uploadPublish"),file=el("uploadFile").files?.[0];if(!file){el("uploadStatus").textContent="Choose the MP4 file first.";return}const title=el("uploadTitle").value.trim(),episodeNumber=Number(el("uploadEpisode").value),dramaId=el("uploadDramaId").value.trim(),duration=Number(el("uploadDuration").value);if(!title||!dramaId||!Number.isInteger(episodeNumber)||episodeNumber<1||!Number.isInteger(duration)||duration<1||duration>3600){el("uploadStatus").textContent="Enter valid drama, episode and duration details.";return}if(file.size<12||file.size>20*1024*1024||(!["video/mp4","application/octet-stream"].includes(file.type)&&!file.name.toLowerCase().endsWith(".mp4"))){el("uploadStatus").textContent="Select a valid MP4 file no larger than 20 MB.";return}button.disabled=true;el("uploadStatus").textContent="Uploading video to private storage…";try{const form=new FormData();form.append("file",file);form.append("title",title);form.append("episode_number",String(episodeNumber));form.append("duration_seconds",String(duration));const upload=await fetch(API,{method:"POST",headers:{"apikey":KEY,"Authorization":"Bearer "+accessToken},body:form});const stored=await upload.json();if(!upload.ok)throw new Error(stored.error||"Video upload failed");el("uploadStatus").textContent="Upload stored. Publishing episode…";const published=await api("POST",{inbox_id:stored.inbox_id,title,episode_number:episodeNumber,duration_seconds:duration,description:"",rights_holder:"Apex Studio",drama_id:dramaId});el("uploadStatus").textContent="Episode published. Episode ID: "+published.episode_id+" · 20 coins.";el("uploadFile").value="";await loadQueue()}catch(e){el("uploadStatus").textContent=e.message||"Upload or publishing failed. The episode was not confirmed as published."}finally{button.disabled=false}}
function field(label,value){const l=document.createElement("label");l.textContent=label;const i=document.createElement("input");i.value=value||"";return [l,i]}
async function loadQueue(){el("refresh").disabled=true;el("status").textContent="Loading uploads...";
try{const d=await api("GET");const q=el("queue");q.replaceChildren();if(!d.queue||!d.queue.length){q.textContent="No stored videos are waiting for review.";return}
d.queue.forEach(item=>{const card=document.createElement("article");card.className="item";const left=document.createElement("div");const right=document.createElement("div");const title=document.createElement("h2");title.textContent=item.file_name||"Telegram video";left.append(title);const meta=document.createElement("p");meta.className="muted";meta.textContent=item.status+" • "+(item.mime_type||"video")+" • "+Math.round((item.file_size_bytes||0)/1048576*10)/10+" MB";left.append(meta);if(item.caption){const cap=document.createElement("p");cap.className="small";cap.textContent="Telegram caption: "+item.caption;left.append(cap)}
if(item.preview_url){const v=document.createElement("video");v.controls=true;v.preload="metadata";v.src=item.preview_url;left.append(v)}else{const n=document.createElement("p");n.className="small";n.textContent="File has not finished storing; publishing is disabled.";left.append(n)}
const ids={};[["SERIES / VIDEO TITLE",item.caption||""],["EPISODE NUMBER","1"],["DESCRIPTION (OPTIONAL)",""],["CREATOR / RIGHTS HOLDER","Apex Studio"],["EXISTING DRAMA ID (OPTIONAL)",""],["DURATION (SECONDS)","77"]].forEach((spec,index)=>{const pair=field(spec[0],spec[1]);right.append(pair[0],pair[1]);ids[index]=pair[1]});
const b=document.createElement("button");b.textContent="Approve and publish";b.disabled=!item.preview_url;b.onclick=async()=>{b.disabled=true;el("status").textContent="Publishing...";
try{const result=await api("POST",{inbox_id:item.id,title:ids[0].value,episode_number:Number(ids[1].value),description:ids[2].value,rights_holder:ids[3].value,drama_id:ids[4].value.trim()||null,duration_seconds:Number(ids[5].value)});el("status").textContent="Published successfully. Episode ID: "+result.episode_id;await loadQueue()}catch(e){el("status").textContent=e.message;b.disabled=false}};
right.append(b);card.append(left,right);q.append(card)});
el("status").textContent="Loaded "+d.queue.length+" upload(s)."}catch(e){el("status").textContent=e.message;if(e.message==="Forbidden"||e.message==="Unauthorized"){accessToken="";el("studio").classList.add("hidden");el("login").classList.remove("hidden");el("logout").classList.add("hidden");el("queue").replaceChildren();el("loginStatus").textContent=e.message==="Forbidden"?"This account is not authorized as an admin.":"Your session expired. Sign in again.";}}finally{el("refresh").disabled=false}}
el("signin").onclick=signIn;el("password").addEventListener("keydown",e=>{if(e.key==="Enter")signIn()});el("refresh").onclick=loadQueue;el("uploadPublish").onclick=uploadAndPublish;async function signOut(){const token=accessToken;el("logout").disabled=true;try{if(token)await fetch(PROJECT+"/auth/v1/logout",{method:"POST",headers:{"apikey":KEY,"Authorization":"Bearer "+token}})}catch(e){console.warn("Sign-out request failed")}finally{accessToken="";el("studio").classList.add("hidden");el("login").classList.remove("hidden");el("logout").classList.add("hidden");el("password").value="";el("queue").replaceChildren();el("status").textContent="";el("loginStatus").textContent="Signed out.";el("logout").disabled=false}}el("logout").onclick=signOut;
</script></body></html>`;
function secretKey():string {
  const raw=Deno.env.get("SUPABASE_SECRET_KEYS");
  if(!raw) throw new Error("Server secret is not configured");
  const key=JSON.parse(raw)?.default;
  if(typeof key!=="string"||!key) throw new Error("Server secret is unavailable");
  return key;
}
async function requireAdmin(req:Request) {
  const authorization=req.headers.get("Authorization");
  const apiKey=req.headers.get("apikey");
  if(!authorization?.startsWith("Bearer ")||!apiKey) throw new Error("Unauthorized");
  const userClient=createClient(URL,apiKey,{global:{headers:{Authorization:authorization}},auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await userClient.auth.getUser();
  if(error||!data.user) throw new Error("Unauthorized");
  if(data.user.app_metadata?.role!=="admin") throw new Error("Forbidden");
  const admin=createClient(URL,secretKey(),{auth:{persistSession:false,autoRefreshToken:false}});
  return {admin,user:data.user};
}
Deno.serve(async(req:Request)=>{
  if(req.method==="OPTIONS") return new Response("ok",{headers:cors});
  if(req.method==="GET"&&new globalThis.URL(req.url).searchParams.get("ui")==="1")
    return new Response(ADMIN_UI,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store"}});
  if(req.method!=="GET"&&req.method!=="POST") return json({error:"Method not allowed"},405);
  try {
    const {admin,user}=await requireAdmin(req);
    if(req.method==="GET"){
      const {data,error}=await admin.from("telegram_upload_inbox").select("id,file_name,mime_type,file_size_bytes,caption,status,received_at,storage_path").eq("media_kind","video").in("status",["pending","stored","reviewed"]).order("received_at",{ascending:false}).limit(50);
      if(error) throw error;
      const queue=await Promise.all((data??[]).map(async item=>{
        let preview_url:string|null=null;
        if(item.storage_path){const {data:signed,error:signError}=await admin.storage.from(BUCKET).createSignedUrl(item.storage_path,600);if(!signError)preview_url=signed?.signedUrl??null;}
        const {storage_path:_privatePath,...safeItem}=item;
        return {...safeItem,preview_url};
      }));
      return json({queue});
    }
    if(req.headers.get("content-type")?.toLowerCase().includes("multipart/form-data")){
      const form=await req.formData();
      const file=form.get("file");
      if(!(file instanceof File)||file.size<12||file.size>MAX_BYTES)return json({error:"Choose a valid MP4 file up to 20 MB."},400);
      const fileName=safeName(file.name||"episode.mp4");
      const bytes=new Uint8Array(await file.arrayBuffer());
      const signature=String.fromCharCode(...bytes.slice(4,8));
      if(signature!=="ftyp"||(!["video/mp4","application/octet-stream"].includes(file.type)&&!fileName.toLowerCase().endsWith(".mp4")))return json({error:"The uploaded file is not a valid MP4 container."},415);
      const token=crypto.randomUUID();
      const path="admin/"+user.id+"/"+token+"_"+fileName;
      const {error:uploadError}=await admin.storage.from(BUCKET).upload(path,bytes,{contentType:"video/mp4",upsert:false});
      if(uploadError)throw uploadError;
      const now=new Date().toISOString();
      const messageNumber=Number(BigInt(Date.now())*1000n+BigInt(crypto.getRandomValues(new Uint16Array(1))[0]));
      const {data:inbox,error:inboxError}=await admin.from("telegram_upload_inbox").insert({telegram_chat_id:"admin-"+user.id,telegram_message_id:messageNumber,telegram_file_id:"admin:"+token,telegram_file_unique_id:token,media_kind:"video",file_name:fileName,mime_type:"video/mp4",file_size_bytes:bytes.byteLength,caption:String(form.get("title")??"").slice(0,160),status:"stored",storage_path:path,downloaded_at:now,last_error:null}).select("id").single();
      if(inboxError){await admin.storage.from(BUCKET).remove([path]);throw inboxError;}
      return json({ok:true,inbox_id:inbox.id,stored:true});
    }
    const body=await req.json();
    const inboxId=String(body?.inbox_id??"");
    const title=String(body?.title??"").trim();
    const episodeNumber=Number(body?.episode_number);
    const description=String(body?.description??"").trim();
    const rightsHolder=String(body?.rights_holder??"").trim();
    const durationSeconds=Number(body?.duration_seconds??0);
    const dramaId=typeof body?.drama_id==="string"?body.drama_id:null;
    if(!inboxId||!title||!Number.isInteger(episodeNumber)||episodeNumber<1||episodeNumber>10000||title.length>160||description.length>4000||rightsHolder.length>160||!Number.isInteger(durationSeconds)||durationSeconds<1||durationSeconds>3600)
      return json({error:"Valid inbox_id, title, episode number, duration and bounded metadata are required"},400);
    const {data:inbox,error:inboxError}=await admin.from("telegram_upload_inbox").select("id,status,media_kind,storage_path").eq("id",inboxId).maybeSingle();
    if(inboxError) throw inboxError;
    if(!inbox)return json({error:"Upload not found"},404);
    if(inbox.media_kind!=="video"||!inbox.storage_path)return json({error:"Video has not finished storing and cannot be published yet"},409);
    if(inbox.status==="processed"){
      const {data:source,error:sourceLookupError}=await admin.from("episode_private_sources")
        .select("episode_id").eq("bucket_id",BUCKET).eq("object_path",inbox.storage_path).maybeSingle();
      if(sourceLookupError)throw sourceLookupError;
      if(source){
        const {data:published,error:publishedLookupError}=await admin.from("episodes")
          .select("id,drama_id,status").eq("id",source.episode_id).maybeSingle();
        if(publishedLookupError)throw publishedLookupError;
        if(published?.status==="published")
          return json({ok:true,already_published:true,drama_id:published.drama_id,episode_id:published.id,published_by:user.id});
      }
      return json({error:"Upload is marked processed but no published episode source was found. Admin review is required."},409);
    }
    let targetDramaId=dramaId;let createdDrama=false;
    if(targetDramaId){
      const {data:drama,error}=await admin.from("dramas").select("id").eq("id",targetDramaId).maybeSingle();
      if(error)throw error;if(!drama)return json({error:"Selected drama does not exist"},404);
    }else{
      const {data:drama,error}=await admin.from("dramas").insert({title,synopsis:description||null,rights_holder:rightsHolder||null,status:"draft"}).select("id").single();
      if(error)throw error;targetDramaId=drama.id;createdDrama=true;
    }
    const {data:existingEpisode,error:lookupError}=await admin.from("episodes")
      .select("id,status,source_storage_path").eq("drama_id",targetDramaId)
      .eq("season_number",1).eq("episode_number",episodeNumber).maybeSingle();
    if(lookupError)throw lookupError;
    let episodeId:string;
    let alreadyPublished=false;
    if(existingEpisode){
      if(existingEpisode.status==="published"){
        if(existingEpisode.source_storage_path!==inbox.storage_path)
          return json({error:"This episode number is already published from a different video. Review the existing episode before replacing it."},409);
        episodeId=existingEpisode.id;
        alreadyPublished=true;
      }else if(existingEpisode.status!=="draft"){
        return json({error:"This episode is not in a publishable draft state. Admin review is required."},409);
      }else{
        episodeId=existingEpisode.id;
      }
    }else{
      const {data:newEpisode,error:episodeError}=await admin.from("episodes").insert({
        drama_id:targetDramaId,season_number:1,episode_number:episodeNumber,
        title,synopsis:description||null,duration_seconds:durationSeconds,status:"draft"
      }).select("id").single();
      if(episodeError)throw episodeError;
      episodeId=newEpisode.id;
    }
    const {error:sourceError}=await admin.from("episode_private_sources").upsert(
      {episode_id:episodeId,bucket_id:BUCKET,object_path:inbox.storage_path},
      {onConflict:"episode_id"}
    );
    if(sourceError)throw sourceError;
    if(!alreadyPublished){
      const {error:episodeUpdateError}=await admin.from("episodes").update({
        title,synopsis:description||null,duration_seconds:durationSeconds,
        status:"published",source_storage_path:inbox.storage_path,updated_at:new Date().toISOString()
      }).eq("id",episodeId);
      if(episodeUpdateError)throw episodeUpdateError;
    }
    const {error:dramaUpdateError}=await admin.from("dramas").update({
      status:"published",...(description?{synopsis:description}:{}),
      ...(rightsHolder?{rights_holder:rightsHolder}:{}),updated_at:new Date().toISOString()
    }).eq("id",targetDramaId);
    if(dramaUpdateError)throw dramaUpdateError;
    const {error:updateInboxError}=await admin.from("telegram_upload_inbox")
      .update({status:"processed",last_error:null}).eq("id",inboxId);
    if(updateInboxError)throw updateInboxError;
    return json({ok:true,already_published:alreadyPublished,drama_id:targetDramaId,episode_id:episodeId,published_by:user.id});
  }catch(error){
    const message=error instanceof Error?error.message:"Request failed";
    const status=message==="Unauthorized"?401:message==="Forbidden"?403:500;
    if(status===500)console.error("admin-publish-video:",message);
    return json({error:status===500?"Publishing failed":message},status);
  }
});