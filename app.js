(() => {
"use strict";
const SUBJECTS = [
  {id:"国語",icon:"📚",color:"#85b8ee",initial:50,measured:true},
  {id:"数学",icon:"📐",color:"#e9ad70",initial:12,measured:true},
  {id:"英語",icon:"🌐",color:"#b49ae9",initial:50,measured:true},
  {id:"生物",icon:"🧬",color:"#82d0a6",initial:50,measured:true},
  {id:"化学",icon:"⚗️",color:"#e88f9c",initial:15,measured:true},
  {id:"情報Ⅰ",icon:"💻",color:"#78c9cf",initial:0,measured:false},
  {id:"公共・倫理",icon:"⚖️",color:"#d6c17e",initial:0,measured:false}
];
const STORAGE_KEY = "studyQuestSave_v1";
const WEEK_ANCHOR = new Date(2026,0,5);
const REWARDS = [
  {level:2,name:"羽根",icon:"🪶",desc:"最初の成長の証"},
  {level:3,name:"手帳",icon:"📔",desc:"知識を書き留める道具"},
  {level:5,name:"知識の結晶",icon:"💎",desc:"探究のきらめき"},
  {level:7,name:"勲章",icon:"🏅",desc:"積み重ねた努力の証"},
  {level:10,name:"王冠",icon:"👑",desc:"探究を導く王冠"},
  {level:15,name:"星詠みの称号",icon:"🌟",desc:"特別な称号"},
  {level:20,name:"オーブ",icon:"🔮",desc:"知識の旅の宝物"}
];
const $ = id => document.getElementById(id);
const dateKey = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const parseDate = s => {const [y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d);};
const addDays = (d,n) => {const x=new Date(d);x.setDate(x.getDate()+n);return x;};
const today = () => dateKey(new Date());
const mondayOf = d => {const x=new Date(d);x.setHours(0,0,0,0);x.setDate(x.getDate()-((x.getDay()+6)%7));return x;};
const weekId = d => Math.floor((mondayOf(d)-mondayOf(WEEK_ANCHOR))/(7*86400000));
const esc = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt = d => `${d.getMonth()+1}/${d.getDate()}`;
let deferredPrompt = null;
let state = loadState();
let calendarCursor = new Date(new Date().getFullYear(),new Date().getMonth(),1);
let selectedCalendarDate = today();
let draftSchedule = null;

function freshState(){
  const stats={};SUBJECTS.forEach(s=>stats[s.id]={base:s.initial,xp:0,measured:s.measured});
  return {stats,logs:[],createdAt:new Date().toISOString(),tasks:[],reviews:[],notificationTime:"19:00",notifiedReviewKeys:[],levelBoostUntil:null,weeklyReportSeen:"",weeklyReportDismissed:"",weeklyBoostOffset:0};
}
function loadState(){
  let saved=null;
  try{saved=JSON.parse(localStorage.getItem(STORAGE_KEY));}catch(e){}
  if(saved&&saved.stats&&Array.isArray(saved.logs)){
    const defaults=freshState();
    saved.tasks=Array.isArray(saved.tasks)?saved.tasks:[];
    saved.reviews=Array.isArray(saved.reviews)?saved.reviews:[];
    saved.notificationTime=saved.notificationTime||"19:00";
    saved.notifiedReviewKeys=Array.isArray(saved.notifiedReviewKeys)?saved.notifiedReviewKeys:[];
    saved.levelBoostUntil=saved.levelBoostUntil||null;
    saved.weeklyReportSeen=saved.weeklyReportSeen||"";
    saved.weeklyReportDismissed=saved.weeklyReportDismissed||"";
    saved.weeklyBoostOffset=Number.isInteger(saved.weeklyBoostOffset)?saved.weeklyBoostOffset:0;
    SUBJECTS.forEach(s=>{if(!saved.stats[s.id])saved.stats[s.id]=defaults.stats[s.id];});
    return saved;
  }
  return freshState();
}
function save(){localStorage.setItem(STORAGE_KEY,JSON.stringify(state));}
function totalXP(){return state.logs.reduce((a,l)=>a+(Number(l.xp)||0),0);}
function levelFromXP(xp){
  let level=1,spent=0,need=100;
  while(xp>=spent+need&&level<999){spent+=need;level++;need=100+(level-1)*25;}
  return level;
}
function xpProgress(xp){
  let level=1,spent=0,need=100;
  while(xp>=spent+need&&level<999){spent+=need;level++;need=100+(level-1)*25;}
  return {level,spent,need,within:xp-spent};
}
function rank(level){if(level>=20)return "知識の賢者";if(level>=10)return "探究の達人";if(level>=5)return "学びの探究者";if(level>=3)return "知識の冒険者";return "知識の旅人";}
function weeklySubject(){
  const index=((weekId(new Date())+state.weeklyBoostOffset)%SUBJECTS.length+SUBJECTS.length)%SUBJECTS.length;
  return SUBJECTS[index].id;
}
function multiplierFor(subject,at=new Date()){
  const weekend=[0,6].includes(at.getDay());
  const levelBoost=state.levelBoostUntil&&new Date(state.levelBoostUntil)>at;
  const weekly=subject===weeklySubject();
  return {weekend,levelBoost,weekly,mult:(weekend?1.2:1)*(levelBoost?1.2:1)*(weekly?1.3:1)};
}
function render(){
  const xp=totalXP(),p=xpProgress(xp),level=p.level;
  $("level").textContent=level;$("rankName").textContent=rank(level);
  $("xpFill").style.width=(p.within/p.need*100)+"%";
  $("xpLabel").textContent=`${p.within} / ${p.need} XP`;
  const subject=weeklySubject(),weekStart=mondayOf(new Date()),weekEnd=addDays(weekStart,6);
  $("boostSubject").textContent=`${SUBJECTS.find(s=>s.id===subject).icon} ${subject}`;
  $("boostPeriod").textContent=`${fmt(weekStart)}〜${fmt(weekEnd)} · 毎週自動で切り替わるよ`;
  const active=state.levelBoostUntil&&new Date(state.levelBoostUntil)>new Date();
  $("levelBoostStatus").textContent=active?`発動中！ あと${Math.max(1,Math.ceil((new Date(state.levelBoostUntil)-Date.now())/3600000))}時間ほど`:"次のレベルアップで発動！";
  const todayBonus=multiplierFor(subject);
  const parts=[];if(todayBonus.weekend)parts.push("土日 ×1.2");if(todayBonus.levelBoost)parts.push("レベルアップ後 ×1.2");if(todayBonus.weekly)parts.push("強化科目 ×1.3");
  $("bonusLine").textContent=`今日の適用ボーナス：${parts.length?parts.join(" · "):"通常 ×1.0"} ／ 合計 ×${todayBonus.mult.toFixed(2)}`;
  $("statsGrid").innerHTML=SUBJECTS.map(s=>{
    const st=state.stats[s.id]||{base:s.initial,xp:0,measured:s.measured};
    const growth=Math.floor((st.xp||0)/60),value=Math.min(100,(st.base??s.initial)+growth);
    const label=st.measured?`${value} <small>/ 100</small>`:`${growth} <small>成長ポイント</small>`;
    const foot=st.measured?`初期値 ${st.base} ＋ 成長 ${growth}`:"初期学力は未測定";
    return `<article class="stat-card"><div class="stat-top"><span class="stat-name">${s.id}</span><span class="stat-icon">${s.icon}</span></div><div class="stat-value">${label}</div><div class="bar"><span style="width:${st.measured?value:Math.min(100,growth*5)}%;background:${s.color}"></span></div><div class="stat-foot">${foot} · ${st.xp||0} XP</div></article>`;
  }).join("");
  const select=$("subject");if(!select.dataset.ready){select.innerHTML=SUBJECTS.map(s=>`<option value="${s.id}">${s.icon} ${s.id}</option>`).join("");select.dataset.ready="1";}
  const taskSubject=$("taskSubject");if(!taskSubject.dataset.ready){taskSubject.innerHTML=SUBJECTS.map(s=>`<option value="${s.id}">${s.icon} ${s.id}</option>`).join("");taskSubject.dataset.ready="1";}
  renderQuests();renderHistory();renderCollection();renderWeeklyReport();renderTasks();renderCalendar();renderReviews();
}
function renderQuests(){
  const todayLogs=state.logs.filter(l=>l.date===today()),minutes=todayLogs.reduce((a,l)=>a+(Number(l.minutes)||0),0);
  const learned=todayLogs.some(l=>l.understanding>=3);
  const quests=[{label:"今日の勉強を1件記録する",done:todayLogs.length>0},{label:"合計30分の学習に挑戦する",done:minutes>=30},{label:"ひとつの内容を説明できるところまで理解する",done:learned}];
  $("dailyQuest").innerHTML=quests.map(q=>`<div class="quest ${q.done?"done":""}"><span class="quest-mark">${q.done?"✓":"·"}</span><span>${q.label}</span></div>`).join("");
  $("todayMinutes").innerHTML=`${minutes}<span> 分</span>`;
}
function renderHistory(){
  const el=$("historyList");
  if(!state.logs.length){el.innerHTML='<p class="empty">まだ記録がないよ。最初の冒険に出発しよう！</p>';return;}
  el.innerHTML=[...state.logs].reverse().slice(0,15).map(l=>`<div class="history-item"><div><strong>${esc(l.subject)} · ${esc(l.task)}</strong><p>${esc(l.date)}　${Number(l.minutes)||0}分 · ${["","取り組んだ","少し分かった","説明できそう"][l.understanding]||"記録"}${l.review?" · 復習":""}</p></div><div class="history-xp">+${Number(l.xp)||0} XP</div></div>`).join("");
}
function renderCollection(){
  const level=levelFromXP(totalXP());
  $("collectionGrid").innerHTML=REWARDS.map(r=>{
    const unlocked=level>=r.level;
    return `<div class="collect-item ${unlocked?"":"locked"}"><span class="relic">${unlocked?r.icon:"🔒"}</span><strong>${unlocked?r.name:"？？？"}</strong><small>Lv.${r.level} · ${unlocked?r.desc:"到達で解放"}</small></div>`;
  }).join("");
}
function renderWeeklyReport(){
  const now=new Date();
  if(now.getDay()!==0){$("weeklyReport").innerHTML="次の週間レポートは日曜日に表示されるよ。土曜日までの冒険を集計するね。";return;}
  const thisMonday=mondayOf(now),start=addDays(thisMonday,-7),end=addDays(thisMonday,-1),key=dateKey(start);
  const logs=state.logs.filter(l=>l.date>=dateKey(start)&&l.date<=dateKey(end));
  const minutes=logs.reduce((a,l)=>a+(Number(l.minutes)||0),0);
  const days=new Set(logs.map(l=>l.date)).size,xp=logs.reduce((a,l)=>a+(Number(l.xp)||0),0);
  const bySubject={};logs.forEach(l=>bySubject[l.subject]=(bySubject[l.subject]||0)+(Number(l.minutes)||0));
  const oldLevel=levelFromXP(Math.max(0,totalXP()-xp)),newLevel=levelFromXP(totalXP()),gained=Math.max(0,newLevel-oldLevel);
  const chips=Object.entries(bySubject).sort((a,b)=>b[1]-a[1]).map(([s,m])=>`<span class="subject-chip">${esc(s)} ${m}分</span>`).join("");
  const message=minutes===0?"先週の記録はまだないみたい。今週は小さな一歩から再開しよう。":days>=5?"たくさんの日に学びを積み重ねた一週間！その継続が力になっているよ。": "一週間の冒険、おつかれさま！積み重ねた時間はちゃんと記録に残っているよ。";
  $("weeklyReport").innerHTML=`<strong>${fmt(start)}〜${fmt(end)} の冒険レポート</strong><div class="report-metrics"><div class="metric"><b>${minutes}</b><span>勉強時間（分）</span></div><div class="metric"><b>${days}</b><span>勉強した日</span></div><div class="metric"><b>${xp}</b><span>獲得XP</span></div><div class="metric"><b>${gained}</b><span>上がったレベル</span></div></div><div>${message}</div><div class="subject-breakdown">${chips||'<span class="muted">科目別記録はまだないよ。</span>'}</div>`;
  if(state.weeklyReportSeen!==key){state.weeklyReportSeen=key;save();}
}
function toast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2800);}
function notifyNewRewards(oldLevel,newLevel){
  const got=REWARDS.filter(r=>r.level>oldLevel&&r.level<=newLevel);
  if(got.length)toast(`🎁 コレクション解放！ ${got.map(r=>r.icon+r.name).join("・")}`);
}

function dueReviewItems(){
  return (state.reviews||[]).filter(r=>r.status!=="done"&&(r.dueDates||[])[r.intervalIndex||0]<=today())
    .map(r=>({review:r,index:r.intervalIndex||0,due:r.dueDates[r.intervalIndex||0]}))
    .sort((a,b)=>a.due.localeCompare(b.due));
}
function renderReviews(){
  const items=dueReviewItems(),perm=("Notification" in window)?Notification.permission:"unsupported";
  $("reminderStatus").textContent=perm==="granted"?"端末通知：許可済み。アプリ起動中または再表示時に通知を確認するよ。":perm==="denied"?"端末通知はブロック中。アプリ内表示は使えるよ。":perm==="unsupported"?"このブラウザは通知非対応。アプリ内表示を使ってね。":"端末通知は未許可。ボタンから許可できるよ。";
  $("notificationTime").value=state.notificationTime||"19:00";
  $("reviewList").innerHTML=items.length?items.map(({review:r,index,due})=>`<article class="review-card ${due<today()?"review-late":""}"><div><h3>${esc(r.subject)} · ${esc(r.task)}</h3><p><span class="review-badge">${index+1}回目</span>${due} · ${due<today()?"期限を過ぎています":"今日が復習日"}</p></div><div class="review-actions"><button class="ghost-btn" data-review="done" data-id="${r.id}">復習した！</button><button class="ghost-btn" data-review="later" data-id="${r.id}">明日に延期</button></div></article>`).join(""):'<p class="empty">今日の復習はありません。知識が育つのを待っているよ！</p>';
  $("reviewList").querySelectorAll("button").forEach(btn=>btn.onclick=()=>{
    const r=state.reviews.find(x=>x.id===btn.dataset.id);if(!r)return;
    const i=r.intervalIndex||0;
    if(btn.dataset.review==="done"){r.completed.push(today());r.intervalIndex++;if(r.intervalIndex>=r.dueDates.length)r.status="done";toast(r.status==="done"?"復習サイクル完了！":"復習完了！次の復習予定をセットしたよ！");}
    else{r.dueDates[i]=dateKey(addDays(new Date(),1));toast("明日に復習を延期したよ。");}
    save();render();
  });
}
async function askNotificationPermission(){
  if(!("Notification" in window)){toast("このブラウザは端末通知に対応していないよ。アプリ内表示を使ってね。");return;}
  try{const p=await Notification.requestPermission();toast(p==="granted"?"端末通知が許可されたよ！":"通知は許可されなかったよ。アプリ内表示は使えるよ。");renderReviews();checkReviewNotification();}
  catch(e){toast("通知を設定できなかったよ。ブラウザ設定を確認してね。");}
}
function checkReviewNotification(){
  if(!("Notification" in window)||Notification.permission!=="granted")return;
  const [h,m]=(state.notificationTime||"19:00").split(":").map(Number),now=new Date(),target=new Date();
  target.setHours(h||19,m||0,0,0);if(now<target)return;
  const due=dueReviewItems(),key=`${today()}:${state.notificationTime||"19:00"}`;
  if(!due.length||(state.notifiedReviewKeys||[]).includes(key))return;
  state.notifiedReviewKeys.push(key);state.notifiedReviewKeys=state.notifiedReviewKeys.slice(-30);save();
  const title="STUDY QUEST：今日の復習",body=due.length===1?`${due[0].review.subject} · ${due[0].review.task}`:`今日の復習が${due.length}件あるよ。`;
  if(navigator.serviceWorker){navigator.serviceWorker.ready.then(reg=>reg.showNotification(title,{body,icon:"./icon.svg",tag:"study-quest-reviews"})).catch(()=>new Notification(title,{body}));}
  else new Notification(title,{body});
}
$("enableNotifications").addEventListener("click",askNotificationPermission);
$("saveNotificationTime").addEventListener("click",()=>{state.notificationTime=$("notificationTime").value||"19:00";state.notifiedReviewKeys=[];save();checkReviewNotification();toast(`通知時刻を${state.notificationTime}に設定したよ。`);});

$("studyForm").addEventListener("submit",e=>{
  e.preventDefault();
  const subject=$("subject").value,task=$("task").value.trim(),minutes=Math.max(1,Math.min(1440,Number($("minutes").value)||1));
  const understanding=Number($("understanding").value),review=$("review").checked;
  const oldXP=totalXP(),oldLevel=levelFromXP(oldXP),bonus=multiplierFor(subject);
  const baseXP=Math.round(minutes*1.25)+(understanding===2?5:understanding===3?12:0)+(review?15:0);
  const xp=Math.round(baseXP*bonus.mult);
  const logId=crypto.randomUUID?crypto.randomUUID():String(Date.now());
  state.logs.push({id:logId,date:today(),subject,task,minutes,understanding,review,xp,baseXP,multiplier:bonus.mult});
  state.reviews.push({id:logId,subject,task,sourceDate:today(),intervalIndex:0,dueDates:[1,3,7,14,30].map(n=>dateKey(addDays(new Date(),n))),completed:[],status:"active"});
  if(!state.stats[subject])state.stats[subject]={base:0,xp:0,measured:false};
  state.stats[subject].xp=(state.stats[subject].xp||0)+xp;
  const newLevel=levelFromXP(oldXP+xp);
  if(newLevel>oldLevel)state.levelBoostUntil=new Date(Date.now()+24*60*60*1000).toISOString();
  save();render();notifyNewRewards(oldLevel,newLevel);
  if(newLevel>oldLevel)toast(`LEVEL UP! Lv.${newLevel} 到達！ 24時間XPボーナス発動！`);
  else toast(`${subject}に経験値 +${xp} XP！${bonus.mult>1?`（ボーナス ×${bonus.mult.toFixed(2)}）`:""}`);
  $("task").value="";$("review").checked=false;
});
$("exportBtn").addEventListener("click",()=>{
  const blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=`study-quest-backup-${today()}.json`;a.click();URL.revokeObjectURL(url);
  toast("バックアップを書き出したよ！");
});
function planSchedule({due,amount,daily,start,days}){
  const dueDate=parseDate(due),minStart=start?parseDate(start):new Date();
  minStart.setHours(0,0,0,0);
  const lastWork=addDays(dueDate,-1),workDays=[];
  for(let d=new Date(lastWork);d>=minStart;d=addDays(d,-1)){if(days.includes(d.getDay()))workDays.push(new Date(d));}
  workDays.reverse();
  if(!workDays.length)return {error:"期限までに予定できる日がないよ。開始可能日・期限・曜日を見直してね。"};
  const qty=Math.max(0,Number(amount)||0);
  const perDay=Math.max(1,Number(daily)||Math.ceil(qty/workDays.length)||1);
  let remaining=qty;
  const rows=workDays.map((d,i)=>{
    let value=qty?Math.min(perDay,remaining):0;
    if(qty)remaining-=value;
    return {date:dateKey(d),amount:value};
  }).filter((r,i)=>!qty||r.amount>0);
  if(qty&&remaining>0){
    const extra=Math.ceil(remaining/rows.length);
    rows.forEach(r=>{r.amount+=extra;});
  }
  return {rows,perDay,qty,due,unit:$("taskUnit").value};
}
function renderScheduleEditor(){
  const box=$("scheduleEditor");
  if(!draftSchedule){box.hidden=true;return;}
  box.hidden=false;
  box.innerHTML=`<h3>提案スケジュールを調整</h3><p class="muted">日付や1日の量を自由に変更できるよ。期限当日は予備・提出日にしてあるよ。</p>
  <div id="scheduleRows">${draftSchedule.rows.map((r,i)=>`<div class="schedule-row" data-index="${i}"><input type="date" class="plan-date" value="${r.date}"><input type="number" min="0" class="plan-amount" value="${r.amount}" aria-label="予定量"><button type="button" class="ghost-btn remove-plan">削除</button></div>`).join("")}</div>
  <div class="schedule-actions"><button id="addPlanRow" type="button" class="ghost-btn">＋ 予定日を追加</button><button id="confirmSchedule" type="button" class="primary-btn">この予定で確定</button><button id="cancelSchedule" type="button" class="ghost-btn">閉じる</button></div>`;
  $("addPlanRow").onclick=()=>{draftSchedule.rows.push({date:today(),amount:1});renderScheduleEditor();};
  box.querySelectorAll(".remove-plan").forEach(btn=>btn.onclick=()=>{const i=Number(btn.closest(".schedule-row").dataset.index);draftSchedule.rows.splice(i,1);renderScheduleEditor();});
  $("confirmSchedule").onclick=()=>{
    const rows=[...box.querySelectorAll(".schedule-row")].map(row=>({date:row.querySelector(".plan-date").value,amount:Math.max(0,Number(row.querySelector(".plan-amount").value)||0)})).filter(r=>r.date).sort((a,b)=>a.date.localeCompare(b.date));
    if(rows.some((r,i)=>i&&r.date===rows[i-1].date)){toast("同じ日付が重複しているよ。予定日を調整してね。");return;}
    const t={id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),name:draftSchedule.name,subject:draftSchedule.subject,due:draftSchedule.due,amount:draftSchedule.amount,unit:draftSchedule.unit,dailyTarget:draftSchedule.perDay,status:"未着手",progress:0,notes:"",schedule:rows,completedAt:null,createdAt:today()};
    state.tasks.push(t);save();draftSchedule=null;render();toast("課題をカレンダーに登録したよ！");
  };
  $("cancelSchedule").onclick=()=>{draftSchedule=null;renderScheduleEditor();};
}
$("taskForm").addEventListener("submit",e=>{
  e.preventDefault();
  const name=$("taskName").value.trim(),due=$("taskDue").value;
  if(!due){toast("提出期限を入力してね。");return;}
  const days=[...document.querySelectorAll('input[name="workday"]:checked')].map(x=>Number(x.value));
  const start=$("taskStart").value||today();
  const plan=planSchedule({due,amount:$("taskAmount").value,daily:$("dailyAmount").value,start,days});
  if(plan.error){toast(plan.error);return;}
  draftSchedule={...plan,name,subject:$("taskSubject").value};
  renderScheduleEditor();
});
function taskStatus(t){
  if(t.status==="完了")return `<span class="status done">完了</span>`;
  if(t.due<today())return `<span class="status late">期限超過</span>`;
  return `<span class="status">${esc(t.status||"未着手")}</span>`;
}
function renderTasks(){
  const start=dateKey(mondayOf(new Date())),end=dateKey(addDays(mondayOf(new Date()),6));
  const tasks=state.tasks.filter(t=>(t.due>=start&&t.due<=end)||t.status!=="完了").sort((a,b)=>a.due.localeCompare(b.due));
  $("taskList").innerHTML=tasks.length?tasks.map(t=>{
    const left=Math.ceil((parseDate(t.due)-parseDate(today()))/86400000);
    const leftText=t.status==="完了"?"完了":left<0?`${Math.abs(left)}日超過`:left===0?"今日が期限":`残り${left}日`;
    const pct=t.amount?Math.min(100,Math.round((t.progress||0)/t.amount*100)):0;
    return `<article class="task-card"><h4>${esc(t.name)}</h4><div class="task-meta">${esc(t.subject)} · 期限 ${esc(t.due)} · ${leftText}<br>${t.amount?`${t.progress||0}/${t.amount} ${esc(t.unit)}`:"進捗未設定"}</div><div class="progress-line"><span style="width:${pct}%"></span></div><div class="task-actions"><button class="ghost-btn" data-action="progress" data-id="${t.id}">進捗を更新</button><button class="ghost-btn" data-action="status" data-id="${t.id}">${t.status==="完了"?"未完了に戻す":"完了にする"}</button><button class="ghost-btn" data-action="reschedule" data-id="${t.id}">予定を再調整</button></div></article>`;
  }).join(""):'<p class="empty">今週の課題はまだないよ。新しい課題を登録してみよう！</p>';
  $("taskList").querySelectorAll("button").forEach(btn=>btn.onclick=()=>{
    const t=state.tasks.find(x=>x.id===btn.dataset.id);if(!t)return;
    if(btn.dataset.action==="progress"){
      const value=prompt(`進捗を入力（${t.unit||"量"}）`,String(t.progress||0));
      if(value!==null){t.progress=Math.max(0,Number(value)||0);if(t.amount&&t.progress>=t.amount){t.status="完了";t.completedAt=today();}else if(t.progress>0&&t.status==="未着手")t.status="進行中";}
    }else if(btn.dataset.action==="status"){
      t.status=t.status==="完了"?"進行中":"完了";t.completedAt=t.status==="完了"?today():null;
      if(t.status==="完了"&&t.amount)t.progress=t.amount;
    }else if(btn.dataset.action==="reschedule"){
      const newDue=prompt("新しい提出期限（YYYY-MM-DD）",t.due);
      if(newDue&&/^\d{4}-\d{2}-\d{2}$/.test(newDue)){t.due=newDue;const days=[1,2,3,4,5,6];const plan=planSchedule({due:newDue,amount:Math.max(0,t.amount-(t.progress||0)),daily:t.dailyTarget,start:today(),days});if(!plan.error)t.schedule=plan.rows;}
    }
    save();render();
  });
}
function renderCalendar(){
  const y=calendarCursor.getFullYear(),m=calendarCursor.getMonth();
  $("calendarMonth").textContent=`${y}年${m+1}月`;
  const first=new Date(y,m,1),offset=(first.getDay()+6)%7,start=addDays(first,-offset);
  const names=["月","火","水","木","金","土","日"];
  let html=names.map(n=>`<div class="cal-head">${n}</div>`).join("");
  for(let i=0;i<42;i++){
    const d=addDays(start,i),key=dateKey(d),events=[];
    state.tasks.forEach(t=>{
      (t.schedule||[]).forEach(s=>{if(s.date===key)events.push({type:"plan",name:t.name});});
      if(t.due===key)events.push({type:"due",name:t.name});
      if(t.completedAt===key)events.push({type:"done",name:t.name});
    });
    html+=`<button type="button" class="cal-day ${d.getMonth()!==m?"other":""} ${key===today()?"today":""} ${key===selectedCalendarDate?"selected":""}" data-date="${key}"><b>${d.getDate()}</b><span class="cal-dots">${events.slice(0,4).map(ev=>`<i class="${ev.type==="due"?"due":""}"></i>`).join("")}</span></button>`;
  }
  $("calendar").innerHTML=html;
  $("calendar").querySelectorAll(".cal-day").forEach(btn=>btn.onclick=()=>{selectedCalendarDate=btn.dataset.date;renderCalendar();});
  const selected=state.tasks.flatMap(t=>[
    ...(t.schedule||[]).filter(s=>s.date===selectedCalendarDate).map(s=>`${esc(t.name)}：${s.amount?`${s.amount} ${esc(t.unit)}`:"予定日"}`),
    ...(t.due===selectedCalendarDate?[`📌 提出期限：${esc(t.name)}`]:[]),
    ...(t.completedAt===selectedCalendarDate?[`✓ 完了：${esc(t.name)}`]:[])
  ]);
  $("calendarDetails").innerHTML=`<strong>${selectedCalendarDate}</strong><br>${selected.length?selected.join("<br>"):"この日の登録予定はないよ。"}`;
}
$("prevMonth").onclick=()=>{calendarCursor=new Date(calendarCursor.getFullYear(),calendarCursor.getMonth()-1,1);renderCalendar();};
$("nextMonth").onclick=()=>{calendarCursor=new Date(calendarCursor.getFullYear(),calendarCursor.getMonth()+1,1);renderCalendar();};
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;$("installBtn").hidden=false;});
$("installBtn").addEventListener("click",async()=>{
  if(!deferredPrompt){toast("ブラウザのメニューから「ホーム画面に追加」を選んでね");return;}
  deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;$("installBtn").hidden=true;
});
if("serviceWorker" in navigator&&(location.protocol==="https:"||location.hostname==="localhost")){
  window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
}
render();
checkReviewNotification();
document.addEventListener("visibilitychange",()=>{if(!document.hidden){renderReviews();checkReviewNotification();}});
window.addEventListener("focus",()=>{renderReviews();checkReviewNotification();});
})();