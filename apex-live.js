const APEX_URL="https://erexgcvbvchossehranl.supabase.co";
const APEX_KEY="sb_publishable_UcEBz_Hgbbc4MDbLxmB-NA_0-7Et4iu";
const apexDb=window.supabase.createClient(APEX_URL,APEX_KEY);
let apexUser=null,apexDramas=[],apexActiveEpisode=null,apexLastProgressSave=0,apexCompletedEpisode=null,apexProgressWrite=Promise.resolve();
const byId=id=>document.getElementById(id);
const safeText=value=>String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
function apexMessage(message){if(typeof window.notify==="function")window.notify(message);else alert(message)}
function apexShowPlayer(){if(!byId("apexPlayer")){const shell=document.createElement("div");shell.id="apexPlayer";shell.className="player-modal";shell.innerHTML='<div class="player-shell"><div class="player-head"><b id="apexPlayerTitle">APEX Player</b><button id="apexPlayerClose" class="icon-btn">×</button></div><video id="apexVideo" controls playsinline style="width:100%;max-height:72vh;background:#000;border-radius:12px"></video><p id="apexPlayerStatus" class="empty-note">Preparing secure playback…</p></div>';document.body.appendChild(shell);byId("apexPlayerClose").onclick=()=>{const video=byId("apexVideo");video.pause();video.onloadedmetadata=null;video.ontimeupdate=null;video.onended=null;video.onerror=null;apexSaveProgress(false,true);shell.remove()}}return byId("apexPlayer")}
async function apexGetRegisteredSession(){
 let result=await apexDb.auth.getSession();
 if(result.error)throw result.error;
 let session=result.data.session;
 if(!session)throw new Error("Sign in with your registered APEX account to watch.");
 let verified=await apexDb.auth.getUser(session.access_token);
 if(verified.error){
  const refreshed=await apexDb.auth.refreshSession();
  if(refreshed.error||!refreshed.data.session)throw new Error("Your sign-in session expired. Sign in again.");
  session=refreshed.data.session;
  verified=await apexDb.auth.getUser(session.access_token);
 }
 if(verified.error||!verified.data.user||verified.data.user.is_anonymous)throw new Error("A registered APEX account is required to watch.");
 apexUser=verified.data.user;
 return session;
}
async function apexInvokeAuthenticated(functionName,body){
 let session=await apexGetRegisteredSession();
 let result=await apexDb.functions.invoke(functionName,{body,headers:{Authorization:"Bearer "+session.access_token}});
 if(result.error&&(result.error.status===401||/unauthorized|invalid jwt|jwt expired/i.test(result.error.message||""))){
  const refreshed=await apexDb.auth.refreshSession();
  if(refreshed.error||!refreshed.data.session)throw new Error("Your sign-in session expired. Sign in again.");
  session=refreshed.data.session;
  result=await apexDb.functions.invoke(functionName,{body,headers:{Authorization:"Bearer "+session.access_token}});
 }
 return result;
}
async function apexPlayWithCoinGate(episodeId,title,start=0,end=null){
 try{
  await apexGetRegisteredSession();
  const {data:pricing,error:priceError}=await apexDb.from("apex_episode_coin_prices").select("coin_price").eq("episode_id",episodeId).maybeSingle();
  if(priceError)throw priceError;
  if(!pricing||!Number.isInteger(pricing.coin_price)||pricing.coin_price<0)throw new Error("Episode pricing is unavailable. Playback is disabled until pricing is configured.");
  if(pricing.coin_price>0){
   const {data:owned,error:ownedError}=await apexDb.from("apex_episode_unlocks").select("episode_id").eq("user_id",apexUser.id).eq("episode_id",episodeId).maybeSingle();
   if(ownedError)throw ownedError;
   if(!owned){
    const {data:redeemed,error:redeemError}=await apexDb.rpc("redeem_apex_episode",{p_episode_id:episodeId});
    if(redeemError)throw redeemError;
    if(redeemed?.insufficient_coins){apexMessage("You need "+Number(redeemed.required).toLocaleString()+" coins. Your balance is "+Number(redeemed.balance).toLocaleString()+".");return}
    if(!redeemed?.ok)throw new Error(redeemed?.error||"Episode could not be unlocked.");
    await apexWallet();
    if(!redeemed.already_unlocked)apexMessage("Episode permanently unlocked with coins.");
   }
  }
  await apexPlay(episodeId,title,start,end);
 }catch(error){apexMessage(error?.message||"Episode access could not be verified. No coins were deducted.")}
}

async function apexPlay(episodeId,title,start=0,end=null){
 try{await apexGetRegisteredSession();}
 catch(error){apexMessage(error.message||"Sign in to watch.");location.href="auth.html";return}
 const existingVideo=byId("apexVideo");
 if(apexActiveEpisode&&existingVideo?.getAttribute("src")){existingVideo.pause();await apexSaveProgress(false,true)}
 apexActiveEpisode=episodeId;apexLastProgressSave=0;apexCompletedEpisode=null;
 const shell=apexShowPlayer(),video=byId("apexVideo");byId("apexPlayerTitle").textContent=title||"Now playing";byId("apexPlayerStatus").textContent="Requesting a secure video link…";
 video.pause();video.onloadedmetadata=null;video.ontimeupdate=null;video.onended=null;video.onerror=null;video.removeAttribute("src");video.load();
 let data=null,error=null;
 try{
  const result=await apexInvokeAuthenticated("video-playback",{episode_id:episodeId});
  data=result.data;error=result.error;
 }catch(authError){
  byId("apexPlayerStatus").textContent=authError.message||"Authentication failed. Sign in again.";
  return;
 }
 if(error||!data?.playback_url){byId("apexPlayerStatus").textContent=error?.message||data?.error||"Playback is unavailable.";return}
 video.src=data.playback_url;
 video.onloadedmetadata=()=>{const duration=Number(video.duration)||0,requested=Math.max(0,Number(start)||0);video.currentTime=duration?Math.min(requested,Math.max(0,duration-0.25)):requested;byId("apexPlayerStatus").textContent="Secure stream · temporary playback link";video.play().catch(()=>{})};
 video.ontimeupdate=()=>{if(end!==null&&Number.isFinite(Number(end))&&Number(end)>0&&video.currentTime>=Number(end)){video.pause();apexSaveProgress(false,true)}else if(Math.floor(video.currentTime)%15===0)apexSaveProgress(false)};
 video.onended=()=>apexSaveProgress(end===null||end===undefined,true);
 video.onerror=()=>{byId("apexPlayerStatus").textContent="The video stream could not be loaded. Close the player and try again."};
}
async function apexSaveProgress(completed,force=false){
 const video=byId("apexVideo"),episodeId=apexActiveEpisode;
 if(!apexUser||!episodeId||!video)return;
 const position=Math.max(0,Math.floor(video.currentTime||0));
 if(!completed&&!force&&position-apexLastProgressSave<15)return;
 if(completed&&apexCompletedEpisode===episodeId)return;
 apexLastProgressSave=position;if(completed)apexCompletedEpisode=episodeId;
 const write=()=>apexDb.rpc("record_apex_episode_view",{p_episode_id:episodeId,p_position_seconds:position,p_completed:Boolean(completed)});
 apexProgressWrite=apexProgressWrite.catch(()=>{}).then(write);
 const {error}=await apexProgressWrite;
 if(error){if(completed&&apexCompletedEpisode===episodeId)apexCompletedEpisode=null;apexMessage("Watch progress could not be saved. Check your connection.");}
}
function apexEpisode(drama){return (drama.episodes||[]).filter(ep=>ep.status==="published").sort((a,b)=>a.episode_number-b.episode_number)[0]||null}
async function apexOpenDramaDetails(drama){
 if(!drama)return;
 const episodes=(drama.episodes||[]).filter(ep=>ep.status==="published").sort((a,b)=>a.episode_number-b.episode_number);
 let modal=byId("apexDramaModal");
 if(!modal){modal=document.createElement("div");modal.id="apexDramaModal";modal.className="player-modal";document.body.appendChild(modal)}
 const poster=drama.poster_url&&/^https:\/\//i.test(drama.poster_url)?'background-image:linear-gradient(0deg,#090a0df2,transparent 85%),url("'+drama.poster_url.replace(/["\\\\]/g,"")+'");background-size:cover;background-position:center;':"background:linear-gradient(145deg,#72504a,#171522)";
 modal.innerHTML='<div class="player-shell" style="max-width:760px;max-height:88vh;overflow:auto"><div class="player-head"><b>Drama details</b><button class="icon-btn" id="apexDramaClose" aria-label="Close">×</button></div><div style="min-height:155px;border-radius:13px;padding:18px;display:flex;align-items:end;'+poster+'"><div><div class="eyebrow">APEX SERIES</div><h2 style="margin:7px 0;font:700 27px/1.1 Georgia,serif">'+safeText(drama.title)+'</h2><div class="empty-note">'+safeText((drama.genres||[]).join(" · "))+' · '+episodes.length+' published episode(s)</div></div></div><p style="color:#c8cbd4;white-space:pre-wrap;margin:14px 2px">'+safeText(drama.synopsis||"No synopsis has been added yet.")+'</p><div class="section-head" style="margin:18px 0 10px"><b>Episodes</b><span class="empty-note">Unlock premium episodes with coins</span></div><div id="apexDramaEpisodeList" style="display:grid;gap:8px"><p class="empty-note">Loading episode access…</p></div></div>';
 byId("apexDramaClose").onclick=()=>modal.remove();
 const list=byId("apexDramaEpisodeList");
 if(!episodes.length){list.innerHTML='<p class="empty-note">No episodes have been published for this drama yet.</p>';return}
 let prices=new Map(),unlocked=new Set();
 const priceResult=await apexDb.from("apex_episode_coin_prices").select("episode_id,coin_price").in("episode_id",episodes.map(ep=>ep.id));
 if(priceResult.error){list.innerHTML='<p class="empty-note">Episode prices could not be loaded. Try again.</p>';return}
 for(const row of priceResult.data||[]){
  const price=Number(row.coin_price);
  if(!Number.isInteger(price)||price<0){list.innerHTML='<p class="empty-note">Episode pricing is invalid. Playback is disabled for safety.</p>';return}
  prices.set(row.episode_id,price);
 }
 if(episodes.some(ep=>!prices.has(ep.id))){
  list.innerHTML='<p class="empty-note">Episode pricing is not configured. Playback is disabled until the studio fixes it.</p>';return;
 }
 if(apexUser){
  const unlockResult=await apexDb.from("apex_episode_unlocks").select("episode_id").eq("user_id",apexUser.id).in("episode_id",episodes.map(ep=>ep.id));
  if(unlockResult.error){list.innerHTML='<p class="empty-note">Your episode ownership could not be checked. Try again.</p>';return}
  for(const row of unlockResult.data||[])unlocked.add(row.episode_id);
 }
 list.innerHTML=episodes.map(ep=>{
  const price=prices.get(ep.id)||0,owned=unlocked.has(ep.id),free=price===0;
  const action=owned?"Unlocked":free?"Watch free":price.toLocaleString()+" coins · Unlock";
  return '<button data-drama-episode="'+safeText(ep.id)+'" style="display:flex;align-items:center;gap:12px;text-align:left;padding:13px;border:1px solid #303440;border-radius:12px;background:#191c24;color:#fff"><span style="width:38px;height:38px;border-radius:10px;background:#302514;color:#ffdc8d;display:grid;place-items:center;font-weight:800">▶</span><span style="flex:1;min-width:0"><b>Episode '+Number(ep.episode_number)+' · '+safeText(ep.title||("Episode "+ep.episode_number))+'</b><small style="display:block;color:#aeb3bf;margin-top:4px">'+(Number(ep.duration_seconds)>0?Math.floor(Number(ep.duration_seconds)/60)+"m "+(Number(ep.duration_seconds)%60)+"s":"Duration unavailable")+'</small></span><span style="color:#ffdc8d">'+action+'</span></button>';
 }).join("");
 list.querySelectorAll("[data-drama-episode]").forEach(button=>button.onclick=async()=>{
  const ep=episodes.find(item=>item.id===button.dataset.dramaEpisode);if(!ep)return;
  if(!apexUser){apexMessage("Sign in to watch and redeem episodes.");location.href="auth.html";return}
  const price=prices.get(ep.id)||0;
  if(!unlocked.has(ep.id)){
   button.disabled=true;button.style.opacity=".6";
   try{
    const {data,error}=await apexDb.rpc("redeem_apex_episode",{p_episode_id:ep.id});
    if(error)throw error;
    if(data?.insufficient_coins){apexMessage("You need "+Number(data.required).toLocaleString()+" coins. Your balance is "+Number(data.balance).toLocaleString()+".");return}
    if(!data?.ok)throw new Error(data?.error||"Episode redemption failed.");
    unlocked.add(ep.id);await apexWallet();
    apexMessage(data.already_unlocked?"Episode already unlocked.":price>0?"Episode permanently unlocked.":"Free episode ready.");
   }catch(error){apexMessage(error?.message||"Episode could not be unlocked. No coins were deducted.");return}
   finally{button.disabled=false;button.style.opacity="1"}
  }
  modal.remove();apexPlay(ep.id,drama.title+" · Episode "+ep.episode_number);
 });
}
function apexPoster(url){return url&&/^https:\/\//i.test(url)?'background-image:linear-gradient(0deg,#050609e8,transparent 78%),url("'+url.replace(/["\\]/g,"")+'");background-size:cover;background-position:center;':""}
async function apexLoadDramas(){
 const {data,error}=await apexDb.from("dramas").select("id,title,synopsis,poster_url,genres,view_count,episodes(id,episode_number,title,duration_seconds,status)").eq("status","published").order("view_count",{ascending:false});
 const host=byId("dramaCards");if(error){host.innerHTML='<p class="empty-note">Catalogue error: '+safeText(error.message)+'</p>';return}
 apexDramas=data||[];if(!apexDramas.length){host.innerHTML='<p class="empty-note">No published dramas yet.</p>';return}
 host.innerHTML=apexDramas.map((drama,index)=>'<button class="poster" data-apex-drama="'+safeText(drama.id)+'" data-title="'+safeText(drama.title.toLowerCase())+'" style="text-align:left;width:100%;--c1:#81504d;--c2:#171522;'+apexPoster(drama.poster_url)+'"><span class="rank">'+(index===0?"APEX":index+1)+'</span><div><div class="ptext">'+safeText(drama.title)+'</div><div class="views">'+safeText((drama.genres||[]).join(" · "))+' · '+Number(drama.view_count||0).toLocaleString()+' views</div></div></button>').join("");
 const featured=apexDramas.find(d=>d.title.toLowerCase().includes("prices dropped"))||apexDramas[0],episode=apexEpisode(featured);
 const hero=document.querySelector(".hero");hero.dataset.dramaId=featured.id;document.querySelector(".hero h1").textContent=featured.title;document.querySelector(".hero p").textContent=featured.synopsis||"Watch this published Apex Studio drama.";
 document.querySelector(".hero .meta").innerHTML="<span>"+(episode?"Episode "+episode.episode_number:"No published episode")+"</span><i class='dot'></i><span>"+safeText((featured.genres||[]).join(" · "))+"</span>";
 if(featured.poster_url&&/^https:\/\//i.test(featured.poster_url))hero.style.backgroundImage='linear-gradient(90deg,#08090df2 0%,#08090da8 47%,#08090d15 100%),url("'+featured.poster_url.replace(/["\\]/g,"")+'")';
 const buttons=hero.querySelectorAll("button");if(buttons[0])buttons[0].onclick=()=>episode?apexOpenDramaDetails(featured):apexMessage("No published episode available.");if(buttons[1])buttons[1].onclick=()=>apexSaveDrama(featured.id);
 host.querySelectorAll("[data-apex-drama]").forEach(button=>button.onclick=()=>{const drama=apexDramas.find(d=>d.id===button.dataset.apexDrama);apexOpenDramaDetails(drama)});
}
async function apexLoadShorts(){
 const host=document.querySelector(".shorts-grid");if(!host)return;
 const {data,error}=await apexDb.from("apex_shorts").select("id,title,caption,cover_url,clip_start_seconds,clip_end_seconds,episode_id,episodes(id,drama_id,dramas(title,genres))").eq("status","published").order("created_at",{ascending:false});
 const preview=byId("homeShortsPreview");
 if(error){host.innerHTML='<p class="empty-note">Shorts error: '+safeText(error.message)+'</p>';if(preview)preview.innerHTML='<p class="empty-note">Shorts are temporarily unavailable.</p>';return}
 if(!data?.length){host.innerHTML='<p class="empty-note">No Shorts published yet. Add clips in APEX Studio to fill this feed.</p>';if(preview)preview.innerHTML='<p class="empty-note">No published Shorts yet.</p>';return}
 const metrics=await Promise.all(data.map(async s=>{
  const [likes,comments,mine]=await Promise.all([
   apexDb.from("apex_short_likes").select("short_id",{count:"exact",head:true}).eq("short_id",s.id),
   apexDb.from("apex_short_comments").select("id",{count:"exact",head:true}).eq("short_id",s.id),
   apexUser?apexDb.from("apex_short_likes").select("short_id").eq("short_id",s.id).eq("user_id",apexUser.id).maybeSingle():Promise.resolve({data:null})
  ]);
  return {id:s.id,likes:likes.count||0,comments:comments.count||0,liked:!!mine.data};
 }));
 host.innerHTML=data.map(s=>{
  const m=metrics.find(x=>x.id===s.id)||{likes:0,comments:0,liked:false};
  return '<article class="short-card" style="--c1:#6c505b;'+apexPoster(s.cover_url)+'"><button class="play" data-apex-short="'+safeText(s.id)+'">▶</button><div class="short-actions"><button class="apex-like" data-liked="'+m.liked+'">'+(m.liked?"♥":"♡")+" "+m.likes+'</button><button class="apex-comments">▤ '+m.comments+'</button><button class="apex-share">↗</button></div><div class="short-copy"><b>'+safeText(s.title)+'</b><small>'+safeText(s.caption||s.episodes?.dramas?.title||"APEX Short")+'</small></div></article>';
 }).join("");
 if(preview){
  preview.innerHTML=data.slice(0,3).map((s,index)=>'<button class="poster" data-home-short="'+safeText(s.id)+'" style="text-align:left;width:100%;--c1:#6c505b;--c2:#171522;'+apexPoster(s.cover_url)+'"><span class="rank">'+(index+1)+'</span><div><div class="ptext">'+safeText(s.title)+'</div><div class="views">'+safeText(s.caption||"APEX Short")+'</div></div></button>').join("");
  preview.querySelectorAll("[data-home-short]").forEach(button=>button.onclick=()=>{const short=data.find(item=>item.id===button.dataset.homeShort);if(short)apexPlayWithCoinGate(short.episode_id,short.title,short.clip_start_seconds||0,short.clip_end_seconds??null)});
 }
 data.forEach(s=>{
  const card=host.querySelector('[data-apex-short="'+s.id+'"]').closest(".short-card");
  card.querySelector("[data-apex-short]").onclick=()=>apexPlayWithCoinGate(s.episode_id,s.title,s.clip_start_seconds||0,s.clip_end_seconds||null);
  card.querySelector(".apex-like").onclick=async e=>{
   if(!apexUser){location.href="auth.html";return}
   const button=e.currentTarget,liked=button.dataset.liked==="true";
   button.disabled=true;
   const result=liked?await apexDb.from("apex_short_likes").delete().eq("short_id",s.id).eq("user_id",apexUser.id):await apexDb.from("apex_short_likes").insert({short_id:s.id,user_id:apexUser.id});
   button.disabled=false;
   if(result.error){apexMessage(result.error.message);return}
   const next=!liked;button.dataset.liked=String(next);const count=Number((button.textContent.match(/\d+/)||["0"])[0])+(next?1:-1);button.textContent=(next?"♥ ":"♡ ")+Math.max(0,count);
  };
  card.querySelector(".apex-comments").onclick=()=>apexOpenComments(s.id,s.title);
  card.querySelector(".apex-share").onclick=()=>{if(navigator.share)navigator.share({title:s.title,url:location.href}).catch(()=>{});else apexMessage("Share is not available in this browser.")};
 });
}
async function apexOpenComments(shortId,title){
 if(!apexUser){location.href="auth.html";return}
 let modal=byId("apexCommentsModal");
 if(!modal){modal=document.createElement("div");modal.id="apexCommentsModal";modal.className="player-modal";document.body.appendChild(modal)}
 modal.innerHTML='<div class="player-shell" style="max-width:620px;max-height:85vh;overflow:auto"><div class="player-head"><b>'+safeText(title)+' · Comments</b><button class="icon-btn" id="apexCommentsClose">×</button></div><div id="apexCommentsList" style="display:grid;gap:10px;margin:12px 0"></div><textarea id="apexCommentText" maxlength="1000" placeholder="Add a comment…" style="width:100%;min-height:90px;background:#0c0e13;color:#fff;border:1px solid #343741;border-radius:12px;padding:12px"></textarea><button id="apexCommentSend" class="primary">Post comment</button></div>';
 modal.hidden=false;byId("apexCommentsClose").onclick=()=>modal.remove();
 const list=byId("apexCommentsList");list.innerHTML='<p class="empty-note">Loading comments…</p>';
 const {data,error}=await apexDb.from("apex_short_comments").select("id,body,created_at").eq("short_id",shortId).order("created_at",{ascending:false}).limit(50);
 if(error)list.innerHTML='<p class="empty-note">'+safeText(error.message)+'</p>';
 else if(!data?.length)list.innerHTML='<p class="empty-note">No comments yet. Start the conversation.</p>';
 else list.innerHTML=data.map(c=>'<div style="padding:11px;border:1px solid #303440;border-radius:12px;background:#191c24"><b style="font-size:12px">APEX viewer</b><p style="margin:5px 0 0;color:#d5d7df;white-space:pre-wrap">'+safeText(c.body)+'</p></div>').join("");
 byId("apexCommentSend").onclick=async()=>{const body=byId("apexCommentText").value.trim();if(!body)return;const button=byId("apexCommentSend");button.disabled=true;const result=await apexDb.from("apex_short_comments").insert({short_id:shortId,user_id:apexUser.id,body});button.disabled=false;if(result.error){apexMessage(result.error.message);return}byId("apexCommentText").value="";await apexOpenComments(shortId,title)};
}

async function apexOpenWatchlist(){
 if(!apexUser){location.href="auth.html";return}
 let modal=byId("apexLibraryModal");
 if(!modal){modal=document.createElement("div");modal.id="apexLibraryModal";modal.className="player-modal";document.body.appendChild(modal)}
 modal.innerHTML='<div class="player-shell" style="max-width:720px;max-height:86vh;overflow:auto"><div class="player-head"><b>My watchlist</b><button class="icon-btn" id="apexLibraryClose">×</button></div><div id="apexLibraryItems" style="display:grid;gap:10px"></div></div>';
 byId("apexLibraryClose").onclick=()=>modal.remove();
 const host=byId("apexLibraryItems");host.innerHTML='<p class="empty-note">Loading your saved dramas…</p>';
 const {data,error}=await apexDb.from("watchlist").select("drama_id,created_at,dramas(id,title,genres,poster_url,episodes(id,episode_number,status,duration_seconds))").eq("user_id",apexUser.id).order("created_at",{ascending:false});
 if(error){host.innerHTML='<p class="empty-note">'+safeText(error.message)+'</p>';return}
 if(!data?.length){host.innerHTML='<p class="empty-note">Your watchlist is empty. Save a drama from Home to see it here.</p>';return}
 host.innerHTML=data.map(item=>'<div style="display:flex;align-items:center;gap:12px;padding:12px;border:1px solid #303440;border-radius:12px;background:#191c24"><div style="flex:1;min-width:0"><b>'+safeText(item.dramas?.title||"Drama")+'</b><div class="empty-note">'+safeText((item.dramas?.genres||[]).join(" · "))+'</div></div><button class="primary" style="margin:0" data-watch-drama="'+safeText(item.drama_id)+'">Watch</button><button class="secondary" style="margin:0" data-remove-drama="'+safeText(item.drama_id)+'">Remove</button></div>').join("");
 host.querySelectorAll("[data-watch-drama]").forEach(button=>button.onclick=()=>{const item=data.find(x=>x.drama_id===button.dataset.watchDrama),episode=(item?.dramas?.episodes||[]).filter(ep=>ep.status==="published").sort((a,b)=>a.episode_number-b.episode_number)[0];if(!episode){apexMessage("No published episode is available.");return}modal.remove();apexPlayWithCoinGate(episode.id,item.dramas.title+" · Episode "+episode.episode_number)});
 host.querySelectorAll("[data-remove-drama]").forEach(button=>button.onclick=async()=>{button.disabled=true;const {error}=await apexDb.from("watchlist").delete().eq("user_id",apexUser.id).eq("drama_id",button.dataset.removeDrama);if(error){button.disabled=false;apexMessage(error.message);return}await apexOpenWatchlist()});
}
async function apexOpenHistory(){
 if(!apexUser){location.href="auth.html";return}
 let modal=byId("apexLibraryModal");
 if(!modal){modal=document.createElement("div");modal.id="apexLibraryModal";modal.className="player-modal";document.body.appendChild(modal)}
 modal.innerHTML='<div class="player-shell" style="max-width:720px;max-height:86vh;overflow:auto"><div class="player-head"><b>Watch history</b><button class="icon-btn" id="apexLibraryClose">×</button></div><div id="apexLibraryItems" style="display:grid;gap:10px"></div></div>';
 byId("apexLibraryClose").onclick=()=>modal.remove();
 const host=byId("apexLibraryItems");host.innerHTML='<p class="empty-note">Loading your watch history…</p>';
 const {data,error}=await apexDb.from("apex_watch_history").select("episode_id,last_position_seconds,completed,updated_at,episodes(episode_number,status,dramas(title))").eq("user_id",apexUser.id).order("updated_at",{ascending:false}).limit(40);
 if(error){host.innerHTML='<p class="empty-note">'+safeText(error.message)+'</p>';return}
 if(!data?.length){host.innerHTML='<p class="empty-note">Your watched episodes will appear here.</p>';return}
 host.innerHTML=data.map(item=>'<button data-resume-episode="'+safeText(item.episode_id)+'" style="text-align:left;padding:13px;border:1px solid #303440;border-radius:12px;background:#191c24;color:#fff"><b>'+safeText(item.episodes?.dramas?.title||"Drama")+'</b><div class="empty-note">Episode '+Number(item.episodes?.episode_number||1)+' · '+(item.completed?"Completed":"Resume at "+Math.floor(item.last_position_seconds||0)+"s")+'</div></button>').join("");
 host.querySelectorAll("[data-resume-episode]").forEach(button=>button.onclick=()=>{const item=data.find(x=>x.episode_id===button.dataset.resumeEpisode);if(item?.episodes?.status!=="published"){apexMessage("This episode is no longer available.");return}modal.remove();apexPlayWithCoinGate(item.episode_id,item.episodes?.dramas?.title||"Continue watching",item.completed?0:item.last_position_seconds||0)});
}
window.apexOpenWatchlist=apexOpenWatchlist;
window.apexOpenHistory=apexOpenHistory;

async function apexSaveDrama(dramaId){if(!apexUser){location.href="auth.html";return}const {error}=await apexDb.from("watchlist").insert({user_id:apexUser.id,drama_id:dramaId});if(error?.code==="23505")apexMessage("Already in your watchlist.");else if(error)apexMessage(error.message);else apexMessage("Saved to your watchlist.")}
async function apexWallet(){
 const top=byId("coinTop"),balance=byId("balance"),note=byId("walletStatus");
 if(!apexUser){if(top)top.textContent="—";if(balance)balance.textContent="—";if(note)note.textContent="Sign in with a registered account to view your secure wallet.";return}
 const {data,error}=await apexDb.from("apex_coin_wallets").select("balance").eq("user_id",apexUser.id).maybeSingle();
 if(error){if(note)note.textContent="Wallet could not load: "+error.message;return}
 const amount=Number(data?.balance||0);if(top)top.textContent=amount.toLocaleString();if(balance)balance.textContent=amount.toLocaleString();if(note)note.textContent="Wallet balance synced securely from your APEX account.";
}
async function claimDaily(){
 if(!apexUser){apexMessage("Sign in with a registered account to claim coins.");location.href="auth.html";return}
 const buttons=[...document.querySelectorAll("#rewards button.primary")];buttons.forEach(b=>b.disabled=true);
 try{
  const {data,error}=await apexDb.functions.invoke("claim-apex-coins",{body:{reward_key:"daily_checkin"}});
  if(error){apexMessage(error.message||"Reward claim failed.");return}
  if(data?.error){apexMessage(data.error);return}
  if(data?.already_claimed){apexMessage("Today's daily reward has already been claimed.");}
  else if(data?.ok){apexMessage("Daily reward claimed: +"+Number(data.amount||10)+" coins.");}
  else{apexMessage("Reward request processed. Check your wallet balance.");}
  await apexWallet();
 }catch(error){apexMessage(error?.message||"Reward request failed. Check your connection and try again.");}
 finally{buttons.forEach(b=>b.disabled=false)}
}
window.claimDaily=claimDaily;
window.redeem=async(episodeId)=>{if(!episodeId){apexMessage("Open a drama and choose a premium episode to redeem.");return}const drama=apexDramas.find(d=>(d.episodes||[]).some(ep=>ep.id===episodeId));if(drama)await apexOpenDramaDetails(drama);};
async function apexProfile(){
 const profileName=byId("profileName"),email=byId("profileEmail");
 if(!apexUser){if(profileName)profileName.textContent="Guest viewer";if(email)email.textContent="Sign in to sync watchlist, history and coins.";const cont=byId("continueCard");if(cont){cont.querySelector("b").textContent="Sign in to sync your watch history";cont.querySelector("small").textContent="Your recent episodes will appear here.";cont.querySelector("button").onclick=()=>location.href="auth.html"}return}
 if(profileName)profileName.textContent=apexUser.user_metadata?.display_name||"APEX viewer";if(email)email.textContent=apexUser.email||"Signed in";
 const authButton=document.querySelector("#profile .profile-panel .primary");if(authButton){authButton.textContent="Account active";authButton.onclick=()=>apexMessage("Your APEX account is signed in.")}let signOut=byId("apexSignOut");if(!signOut){signOut=document.createElement("button");signOut.id="apexSignOut";signOut.className="secondary";signOut.textContent="Sign out";document.querySelector("#profile .profile-panel > div").appendChild(signOut)}signOut.onclick=async()=>{await apexDb.auth.signOut();location.reload()}
 const {data}=await apexDb.from("apex_watch_history").select("episode_id,last_position_seconds,completed,episodes(episode_number,dramas(title))").eq("user_id",apexUser.id).order("updated_at",{ascending:false}).limit(1).maybeSingle();
 const cont=byId("continueCard");if(data&&cont){cont.querySelector("b").textContent=data.episodes?.dramas?.title||"Continue watching";cont.querySelector("small").textContent="Episode "+(data.episodes?.episode_number||1)+(data.completed?" · Completed":" · Resume");cont.querySelector("button").onclick=()=>apexPlayWithCoinGate(data.episode_id,cont.querySelector("b").textContent,data.completed?0:data.last_position_seconds||0)}
}

async function apexOpenSettings(){
 if(!apexUser){location.href="auth.html";return}
 let modal=byId("apexSettingsModal");
 if(!modal){modal=document.createElement("div");modal.id="apexSettingsModal";modal.className="player-modal";document.body.appendChild(modal)}
 modal.innerHTML='<div class="player-shell" style="max-width:560px;max-height:88vh;overflow:auto"><div class="player-head"><b>Account settings</b><button class="icon-btn" id="apexSettingsClose" aria-label="Close settings">×</button></div><p class="empty-note">Manage your APEX STREAM account securely.</p><label style="display:block;margin:16px 0 6px;color:#c7cbd4;font-size:12px">Signed-in email</label><input id="apexSettingsEmail" type="email" readonly style="width:100%;padding:12px;border:1px solid #343844;border-radius:10px;background:#191c24;color:#aeb3bf"><h3 style="margin:22px 0 6px">Change password</h3><p class="empty-note">Confirm your current password before choosing a new one.</p><form id="apexPasswordForm" style="display:grid;gap:10px;margin-top:12px"><input id="apexCurrentPassword" type="password" autocomplete="current-password" minlength="8" required placeholder="Current password" style="width:100%;padding:12px;border:1px solid #343844;border-radius:10px;background:#0c0e13;color:#fff"><input id="apexNewPassword" type="password" autocomplete="new-password" minlength="8" required placeholder="New password (at least 8 characters)" style="width:100%;padding:12px;border:1px solid #343844;border-radius:10px;background:#0c0e13;color:#fff"><input id="apexConfirmPassword" type="password" autocomplete="new-password" minlength="8" required placeholder="Confirm new password" style="width:100%;padding:12px;border:1px solid #343844;border-radius:10px;background:#0c0e13;color:#fff"><button id="apexPasswordSave" class="primary" type="submit" style="margin:0">Update password</button><p id="apexSettingsStatus" class="empty-note" role="status"></p></form></div>';
 byId("apexSettingsClose").onclick=()=>modal.remove();
 byId("apexSettingsEmail").value=apexUser.email||"";
 byId("apexPasswordForm").onsubmit=async event=>{
  event.preventDefault();
  const current=byId("apexCurrentPassword").value,newPassword=byId("apexNewPassword").value,confirm=byId("apexConfirmPassword").value,status=byId("apexSettingsStatus"),button=byId("apexPasswordSave");
  if(newPassword.length<8){status.textContent="Use at least 8 characters for the new password.";return}
  if(newPassword!==confirm){status.textContent="The new passwords do not match.";return}
  if(newPassword===current){status.textContent="Choose a new password different from the current password.";return}
  button.disabled=true;status.textContent="Verifying your account…";
  try{
   const verified=await apexDb.auth.signInWithPassword({email:apexUser.email,password:current});
   if(verified.error)throw new Error("Current password could not be verified. Check it and try again.");
   const updated=await apexDb.auth.updateUser({password:newPassword});
   if(updated.error)throw updated.error;
   byId("apexPasswordForm").reset();status.textContent="Password updated. Your account remains signed in.";
  }catch(error){status.textContent=error?.message||"Password update failed. Try again."}
  finally{button.disabled=false}
 };
}
window.apexOpenSettings=apexOpenSettings;

async function apexBoot(){
 apexDb.auth.onAuthStateChange((_event,session)=>{apexUser=session?.user||null;Promise.allSettled([apexProfile(),apexWallet()]);});
 try{
  const {data,error}=await apexDb.auth.getSession();
  if(error)throw error;
  apexUser=data.session?.user||null;
  if(data.session){
   const verified=await apexDb.auth.getUser(data.session.access_token);
   if(!verified.error&&verified.data.user)apexUser=verified.data.user;
  }
 }catch(error){apexUser=null;apexMessage(error?.message||"Could not restore your APEX session. Sign in again if needed.");}
 await Promise.allSettled([apexLoadDramas(),apexLoadShorts(),apexProfile(),apexWallet()]);
 const profileSignIn=document.querySelector("#profile .profile-panel .primary");if(profileSignIn&&!apexUser)profileSignIn.onclick=()=>location.href="auth.html";
}
apexBoot();