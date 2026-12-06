const APEX_URL="https://erexgcvbvchossehranl.supabase.co";
const APEX_KEY="sb_publishable_UcEBz_Hgbbc4MDbLxmB-NA_0-7Et4iu";
const apexDb=window.supabase.createClient(APEX_URL,APEX_KEY);
let apexUser=null,apexDramas=[],apexActiveEpisode=null,apexLastProgressSave=0;
const byId=id=>document.getElementById(id);
const safeText=value=>String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
function apexMessage(message){if(typeof window.notify==="function")window.notify(message);else alert(message)}
function apexShowPlayer(){if(!byId("apexPlayer")){const shell=document.createElement("div");shell.id="apexPlayer";shell.className="player-modal";shell.innerHTML='<div class="player-shell"><div class="player-head"><b id="apexPlayerTitle">APEX Player</b><button id="apexPlayerClose" class="icon-btn">×</button></div><video id="apexVideo" controls playsinline style="width:100%;max-height:72vh;background:#000;border-radius:12px"></video><p id="apexPlayerStatus" class="empty-note">Preparing secure playback…</p></div>';document.body.appendChild(shell);byId("apexPlayerClose").onclick=()=>{byId("apexVideo").pause();apexSaveProgress(false);shell.remove()}}return byId("apexPlayer")}
async function apexPlay(episodeId,title,start=0,end=null){
 if(!apexUser){apexMessage("Sign in to watch. Opening account page.");location.href="auth.html";return}
 apexActiveEpisode=episodeId;apexLastProgressSave=0;const shell=apexShowPlayer();byId("apexPlayerTitle").textContent=title||"Now playing";byId("apexPlayerStatus").textContent="Requesting a secure video link…";
 const video=byId("apexVideo");video.pause();video.removeAttribute("src");video.load();
 const {data,error}=await apexDb.functions.invoke("video-playback",{body:{episode_id:episodeId}});
 if(error||!data?.playback_url){byId("apexPlayerStatus").textContent=error?.message||data?.error||"Playback is unavailable.";return}
 video.src=data.playback_url;video.onloadedmetadata=()=>{video.currentTime=Number(start)||0;byId("apexPlayerStatus").textContent="Secure stream · temporary playback link";video.play().catch(()=>{})};
 video.ontimeupdate=()=>{if(end&&video.currentTime>=end){video.pause();apexSaveProgress(true)}else if(Math.floor(video.currentTime)%15===0)apexSaveProgress(false)};
 video.onended=()=>apexSaveProgress(true);
}
async function apexSaveProgress(completed){if(!apexUser||!apexActiveEpisode||!byId("apexVideo"))return;const position=Math.floor(byId("apexVideo").currentTime||0);if(!completed&&position-apexLastProgressSave<15)return;apexLastProgressSave=position;await apexDb.from("apex_watch_history").upsert({user_id:apexUser.id,episode_id:apexActiveEpisode,last_position_seconds:position,completed},{onConflict:"user_id,episode_id"})}
function apexEpisode(drama){return (drama.episodes||[]).filter(ep=>ep.status==="published").sort((a,b)=>a.episode_number-b.episode_number)[0]||null}
function apexPoster(url){return url&&/^https:\/\//i.test(url)?'background-image:linear-gradient(0deg,#050609e8,transparent 78%),url("'+url.replace(/["\\]/g,"")+'");background-size:cover;background-position:center;':""}
async function apexLoadDramas(){
 const {data,error}=await apexDb.from("dramas").select("id,title,synopsis,poster_url,genres,view_count,episodes(id,episode_number,title,duration_seconds,status)").eq("status","published").order("view_count",{ascending:false});
 const host=byId("dramaCards");if(error){host.innerHTML='<p class="empty-note">Catalogue error: '+safeText(error.message)+'</p>';return}
 apexDramas=data||[];if(!apexDramas.length){host.innerHTML='<p class="empty-note">No published dramas yet.</p>';return}
 host.innerHTML=apexDramas.map((drama,index)=>'<button class="poster" data-apex-drama="'+safeText(drama.id)+'" style="text-align:left;width:100%;--c1:#81504d;--c2:#171522;'+apexPoster(drama.poster_url)+'"><span class="rank">'+(index===0?"APEX":index+1)+'</span><div><div class="ptext">'+safeText(drama.title)+'</div><div class="views">'+safeText((drama.genres||[]).join(" · "))+' · '+Number(drama.view_count||0).toLocaleString()+' views</div></div></button>').join("");
 const featured=apexDramas.find(d=>d.title.toLowerCase().includes("prices dropped"))||apexDramas[0],episode=apexEpisode(featured);
 const hero=document.querySelector(".hero");hero.dataset.dramaId=featured.id;document.querySelector(".hero h1").textContent=featured.title;document.querySelector(".hero p").textContent=featured.synopsis||"Watch this published Apex Studio drama.";
 document.querySelector(".hero .meta").innerHTML="<span>"+(episode?"Episode "+episode.episode_number:"No published episode")+"</span><i class='dot'></i><span>"+safeText((featured.genres||[]).join(" · "))+"</span>";
 if(featured.poster_url&&/^https:\/\//i.test(featured.poster_url))hero.style.backgroundImage='linear-gradient(90deg,#08090df2 0%,#08090da8 47%,#08090d15 100%),url("'+featured.poster_url.replace(/["\\]/g,"")+'")';
 const buttons=hero.querySelectorAll("button");if(buttons[0])buttons[0].onclick=()=>episode?apexPlay(episode.id,featured.title+" · Episode "+episode.episode_number):apexMessage("No published episode available.");if(buttons[1])buttons[1].onclick=()=>apexSaveDrama(featured.id);
 host.querySelectorAll("[data-apex-drama]").forEach(button=>button.onclick=()=>{const drama=apexDramas.find(d=>d.id===button.dataset.apexDrama),ep=apexEpisode(drama);if(ep)apexPlay(ep.id,drama.title+" · Episode "+ep.episode_number);else apexMessage("No published episode available.")});
}
async function apexLoadShorts(){
 const host=document.querySelector(".shorts-grid");if(!host)return;
 const {data,error}=await apexDb.from("apex_shorts").select("id,title,caption,cover_url,clip_start_seconds,clip_end_seconds,episode_id,episodes(id,drama_id,dramas(title,genres))").eq("status","published").order("created_at",{ascending:false});
 if(error){host.innerHTML='<p class="empty-note">Shorts error: '+safeText(error.message)+'</p>';return}
 if(!data?.length){host.innerHTML='<p class="empty-note">No Shorts published yet. Add clips in APEX Studio to fill this feed.</p>';return}
 host.innerHTML=data.map(s=>'<article class="short-card" style="--c1:#6c505b;'+apexPoster(s.cover_url)+'"><button class="play" data-apex-short="'+safeText(s.id)+'">▶</button><div class="short-actions"><button class="apex-like">♡</button><button class="apex-comments">▤</button><button class="apex-share">↗</button></div><div class="short-copy"><b>'+safeText(s.title)+'</b><small>'+safeText(s.caption||s.episodes?.dramas?.title||"APEX Short")+'</small></div></article>').join("");
 data.forEach(s=>{const card=host.querySelector('[data-apex-short="'+s.id+'"]').closest(".short-card");card.querySelector("[data-apex-short]").onclick=()=>apexPlay(s.episode_id,s.title,s.clip_start_seconds||0,s.clip_end_seconds||null);card.querySelector(".apex-like").onclick=e=>{e.currentTarget.textContent=e.currentTarget.textContent==="♡"?"♥":"♡"};card.querySelector(".apex-comments").onclick=()=>apexMessage("Comments are not yet enabled.");card.querySelector(".apex-share").onclick=()=>{if(navigator.share)navigator.share({title:s.title,url:location.href}).catch(()=>{});else apexMessage("Share is not available in this browser.")}});
}
async function apexSaveDrama(dramaId){if(!apexUser){location.href="auth.html";return}const {error}=await apexDb.from("watchlist").insert({user_id:apexUser.id,drama_id:dramaId});if(error?.code==="23505")apexMessage("Already in your watchlist.");else if(error)apexMessage(error.message);else apexMessage("Saved to your watchlist.")}
async function apexWallet(){
 const top=byId("coinTop"),balance=byId("balance"),note=document.querySelector("#rewards .empty-note");
 if(!apexUser){if(top)top.textContent="—";if(balance)balance.textContent="—";if(note)note.textContent="Sign in with a registered account to view your secure wallet.";return}
 const {data,error}=await apexDb.from("apex_coin_wallets").select("balance").eq("user_id",apexUser.id).maybeSingle();
 if(error){if(note)note.textContent="Wallet could not load: "+error.message;return}
 const amount=Number(data?.balance||0);if(top)top.textContent=amount.toLocaleString();if(balance)balance.textContent=amount.toLocaleString();if(note)note.textContent="Balance synced from your APEX account.";
}
async function claimDaily(){
 if(!apexUser){apexMessage("Sign in with a registered account to claim coins.");location.href="auth.html";return}
 const buttons=[...document.querySelectorAll("#rewards button.primary")];buttons.forEach(b=>b.disabled=true);
 const {data,error}=await apexDb.functions.invoke("claim-apex-coins",{body:{reward_key:"daily_checkin"}});
 buttons.forEach(b=>b.disabled=false);
 if(error){apexMessage(error.message||"Reward claim failed.");return}
 if(data?.error){apexMessage(data.error);return}
 apexMessage(data?.message||"Daily reward request processed.");await apexWallet();
}
window.claimDaily=claimDaily;
window.redeem=()=>apexMessage("Reward redemption is not configured on the server yet. No coins were deducted.");
async function apexProfile(){
 const profileName=byId("profileName"),email=byId("profileEmail");
 if(!apexUser){if(profileName)profileName.textContent="Guest viewer";if(email)email.textContent="Sign in to sync watchlist, history and coins.";const cont=byId("continueCard");if(cont){cont.querySelector("b").textContent="Sign in to sync your watch history";cont.querySelector("small").textContent="Your recent episodes will appear here.";cont.querySelector("button").onclick=()=>location.href="auth.html"}return}
 if(profileName)profileName.textContent=apexUser.user_metadata?.display_name||"APEX viewer";if(email)email.textContent=apexUser.email||"Signed in";
 const authButton=document.querySelector("#profile .profile-panel .primary");if(authButton){authButton.textContent="Account active";authButton.onclick=()=>apexMessage("Your APEX account is signed in.")}let signOut=byId("apexSignOut");if(!signOut){signOut=document.createElement("button");signOut.id="apexSignOut";signOut.className="secondary";signOut.textContent="Sign out";document.querySelector("#profile .profile-panel > div").appendChild(signOut)}signOut.onclick=async()=>{await apexDb.auth.signOut();location.reload()}
 const {data}=await apexDb.from("apex_watch_history").select("episode_id,last_position_seconds,completed,episodes(episode_number,dramas(title))").eq("user_id",apexUser.id).order("updated_at",{ascending:false}).limit(1).maybeSingle();
 const cont=byId("continueCard");if(data&&cont){cont.querySelector("b").textContent=data.episodes?.dramas?.title||"Continue watching";cont.querySelector("small").textContent="Episode "+(data.episodes?.episode_number||1)+(data.completed?" · Completed":" · Resume");cont.querySelector("button").onclick=()=>apexPlay(data.episode_id,cont.querySelector("b").textContent)}
}
async function apexBoot(){
 const {data:{session}}=await apexDb.auth.getSession();apexUser=session?.user||null;
 await Promise.all([apexLoadDramas(),apexLoadShorts(),apexProfile(),apexWallet()]);
 apexDb.auth.onAuthStateChange((_event,session)=>{apexUser=session?.user||null;apexProfile();apexWallet()});
 const profileSignIn=document.querySelector("#profile .profile-panel .primary");if(profileSignIn&&!apexUser)profileSignIn.onclick=()=>location.href="auth.html";
}
apexBoot();