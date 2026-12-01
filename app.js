const SUBJECTS = [
  {id:"国語", icon:"📚", color:"#85b8ee", initial:50, measured:true},
  {id:"数学", icon:"📐", color:"#e9ad70", initial:12, measured:true},
  {id:"英語", icon:"🌐", color:"#b49ae9", initial:50, measured:true},
  {id:"生物", icon:"🧬", color:"#82d0a6", initial:50, measured:true},
  {id:"化学", icon:"⚗️", color:"#e88f9c", initial:15, measured:true},
  {id:"情報Ⅰ", icon:"💻", color:"#78c9cf", initial:0, measured:false},
  {id:"公共・倫理", icon:"⚖️", color:"#d6c17e", initial:0, measured:false}
];
const STORAGE_KEY = "studyQuestSave_v1";
const todayKey = () => new Date().toLocaleDateString("sv-SE");
let state = loadState();
let deferredPrompt = null;

function loadState(){
  try{
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if(saved && saved.stats && Array.isArray(saved.logs)) return saved;
  }catch(e){}
  const stats = {};
  SUBJECTS.forEach(s => stats[s.id] = {base:s.initial, xp:0, measured:s.measured});
  return {stats, logs:[], createdAt:new Date().toISOString()};
}
function save(){localStorage.setItem(STORAGE_KEY,JSON.stringify(state));}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function levelFromXP(xp){return Math.floor(xp/100)+1;}
function totalXP(){return state.logs.reduce((a,l)=>a+l.xp,0);}
function rank(level){if(level>=20)return "知識の賢者";if(level>=10)return "探究の達人";if(level>=5)return "学びの探究者";if(level>=3)return "知識の冒険者";return "知識の旅人";}
function render(){
  const total=totalXP(), level=levelFromXP(total), within=total%100;
  document.getElementById("level").textContent=level;
  document.getElementById("rankName").textContent=rank(level);
  document.getElementById("xpFill").style.width=within+"%";
  document.getElementById("xpLabel").textContent=`${within} / 100 XP`;
  const grid=document.getElementById("statsGrid");
  grid.innerHTML=SUBJECTS.map(s=>{
    const st=state.stats[s.id] || {base:s.initial,xp:0,measured:s.measured};
    const growth=Math.floor(st.xp/60);
    const value=Math.min(100,st.base+growth);
    const label=st.measured?`${value} <small>/ 100</small>`:`${growth} <small>成長ポイント</small>`;
    const foot=st.measured?`初期値 ${st.base} ＋ 成長 ${growth}`:"初期学力は未測定";
    return `<article class="stat-card"><div class="stat-top"><span class="stat-name">${s.id}</span><span class="stat-icon">${s.icon}</span></div><div class="stat-value">${label}</div><div class="bar"><span style="width:${st.measured?value:Math.min(100,growth*5)}%;background:${s.color}"></span></div><div class="stat-foot">${foot} · ${st.xp} XP</div></article>`;
  }).join("");
  const select=document.getElementById("subject");
  if(!select.dataset.ready){select.innerHTML=SUBJECTS.map(s=>`<option value="${s.id}">${s.icon} ${s.id}</option>`).join("");select.dataset.ready="1";}
  renderQuests();renderHistory();
}
function renderQuests(){
  const today=state.logs.filter(l=>l.date===todayKey());
  const minutes=today.reduce((a,l)=>a+l.minutes,0);
  const subjects=new Set(today.map(l=>l.subject));
  const learned=today.some(l=>l.understanding>=3);
  const quests=[
    {label:"今日の勉強を1件記録する",done:today.length>0},
    {label:"合計30分の学習に挑戦する",done:minutes>=30},
    {label:"ひとつの内容を説明できるところまで理解する",done:learned}
  ];
  document.getElementById("dailyQuest").innerHTML=quests.map(q=>`<div class="quest ${q.done?"done":""}"><span class="quest-mark">${q.done?"✓":"·"}</span><span>${q.label}</span></div>`).join("");
  document.getElementById("todayMinutes").innerHTML=`${minutes}<span> 分</span>`;
}
function renderHistory(){
  const el=document.getElementById("historyList");
  if(!state.logs.length){el.innerHTML='<p class="empty">まだ記録がないよ。最初の冒険に出発しよう！</p>';return;}
  el.innerHTML=[...state.logs].reverse().slice(0,12).map(l=>`<div class="history-item"><div><strong>${esc(l.subject)} · ${esc(l.task)}</strong><p>${l.date}　${l.minutes}分 · ${["","取り組んだ","少し分かった","説明できそう"][l.understanding]}${l.review?" · 復習":" "}</p></div><div class="history-xp">+${l.xp} XP</div></div>`).join("");
}
function toast(msg){const el=document.getElementById("toast");el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2600);}
document.getElementById("studyForm").addEventListener("submit",e=>{
  e.preventDefault();
  const subject=document.getElementById("subject").value;
  const task=document.getElementById("task").value.trim();
  const minutes=Math.max(1,Math.min(1440,Number(document.getElementById("minutes").value)||1));
  const understanding=Number(document.getElementById("understanding").value);
  const review=document.getElementById("review").checked;
  // Time-based XP plus small bonuses for reflection and retrieval practice.
  const xp=Math.round(minutes*1.25)+(understanding===2?5:understanding===3?12:0)+(review?15:0);
  const oldLevel=levelFromXP(totalXP());
  state.logs.push({id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),date:todayKey(),subject,task,minutes,understanding,review,xp});
  state.stats[subject].xp+=xp;
  save();render();
  const newLevel=levelFromXP(totalXP());
  toast(newLevel>oldLevel?`LEVEL UP! Lv.${newLevel} に到達！ +${xp} XP`:`${subject}に経験値 +${xp} XP！`);
  document.getElementById("task").value="";
  document.getElementById("review").checked=false;
});
document.getElementById("exportBtn").addEventListener("click",()=>{
  const blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);const a=document.createElement("a");
  a.href=url;a.download=`study-quest-backup-${todayKey()}.json`;a.click();URL.revokeObjectURL(url);
  toast("バックアップを書き出したよ！");
});
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;document.getElementById("installBtn").hidden=false;});
document.getElementById("installBtn").addEventListener("click",async()=>{
  if(!deferredPrompt){toast("ブラウザのメニューから「ホーム画面に追加」を選んでね");return;}
  deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;document.getElementById("installBtn").hidden=true;
});
if("serviceWorker" in navigator && (location.protocol==="https:"||location.hostname==="localhost")){
  window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
}
render();
