"use strict";
const main=document.getElementById("main"), head=document.getElementById("head"), nav=document.getElementById("nav");
const PERSIST="hansik.study.v1";
const initial=()=>({version:1, records:{}, paperAttempts:{}, sessions:{}, recent:"", review:null, year:"2016", saved:{}});
let state;
try {state=JSON.parse(localStorage.getItem(PERSIST))||initial();}
catch {state=initial();}
if(!state || state.version!==1) state=initial();
const memory=new Map(), pending=new Map();
for (const lesson of ALL_LESSONS) {
  const questions=makeLesson(lesson);
  questions.forEach((q,i)=>{q.topic=PREVIOUS_TOPICS[lesson.id][i]});
  memory.set(lesson.id,questions);
}
const byGroup=new Map(ALL_LESSONS.map(x=>[x.id,x]));
const selectedGroups = new Map();
for (const [unit, slots] of Object.entries(RANKED_UNITS)) {
  const original = byGroup.get(unit);
  for (const mode of ["past", "apply"]) {
    const group = mode+"-"+unit, concepts = new Map();
    const rows = slots.map(([bank,number,topic,date,examNo],i) => {
      const row = bank==="extra" ? EXTRA_EXERCISES[number-1] : byGroup.get(bank).rows[number-1];
      if (!concepts.has(topic)) concepts.set(topic,{title:MEASURED_TOPICS[topic].name,explanation:MEASURED_TOPICS[topic].summary,numbers:[]});
      concepts.get(topic).numbers.push(i+1);
      return row;
    });
    const lesson = {id:group, name:original.name, note:original.note, rows, concepts:[...concepts.values()], mode, unit};
    byGroup.set(group,lesson);
    selectedGroups.set(group,slots);
    if (mode==="apply") {
      const questions = rows.map(([prompt,correct,c1,c2,c3,why],i) => {
        const [, ,topic,date,examNo]=slots[i], answer=(i+Math.floor(i/4)+examNo)%4;
        const options=[c1,c2,c3]; options.splice(answer,0,correct);
        return {id:group+"#"+(i+1),group,no:i+1,prompt,options,answer,why,topic,date,examNo};
      });
      memory.set(group,questions);
    }
  }
}
const isSelectedPaper=g=>byGroup.get(g)?.mode==="past";
const isPaper=g=>EXAM_DATES.includes(g);
const examTitle = date => {
  const year = date.slice(0,4);
  const rounds = EXAM_DATES.filter(day => day.startsWith(year)).slice().reverse();
  return year+"년 "+(rounds.indexOf(date)+1)+"회차";
};
function groupName(g) {
  if (isPaper(g)) return examTitle(g);
  const l=byGroup.get(g);
  return l ? l.name+(l.mode==="past"?" · 선정 기출":l.mode==="apply"?" · 응용 연습":" · 이전판") : "복습";
}
const groupN=g=>isPaper(g)?60:byGroup.get(g)?.rows.length||0;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
let epoch=0, current=null, filter="active", noticeTimer;
const symbols={
  book:'<path d="M12 5.6C9.2 3.8 5.5 3.7 2.5 4.5v14c3.1-.8 6.8-.7 9.5 1.2 2.7-1.9 6.4-2 9.5-1.2v-14c-3-.8-6.7-.7-9.5 1.1Zm0 0v14"/>',
  stack:'<rect x="4" y="6" width="16" height="14" rx="3"/><path d="M7 3.5h10M8 11h8m-8 4h5"/>',
  note:'<path d="M6 4h12a1.5 1.5 0 0 1 1.5 1.5V21L12 17l-7.5 4V5.5A1.5 1.5 0 0 1 6 4Z"/><path d="M9 8h6m-6 3h4"/>',
  next:'<path d="m9 5 7 7-7 7"/>',back:'<path d="m15 5-7 7 7 7"/>',arr:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.3"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check:'<path d="m4.5 12 5 5 10-11"/>',out:'<path d="M10 5H5v14h14v-5M13 4h7v7m0-7-9 9"/>',
  leaf:'<path d="M19.5 4.5c-8-1.5-14 2.4-14 8.2 0 3.1 2 5.7 5.3 5.7 6.5 0 8.5-7.2 8.7-13.9ZM4 20l10-11"/>',
  bowl:'<path d="M3 12h18c-1 5-4.3 7.2-9 7.2S4 17 3 12Zm6 9h6M8 9c2-3-1-3 1-6m5 6c2-3-1-3 1-6"/>',
  list:'<path d="M9 6h11M9 12h11M9 18h11M4 6h.2M4 12h.2M4 18h.2"/>'
};
function icon(key){return `<svg class="sym" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${symbols[key]||""}</svg>`;}
const brand=' <svg class="brandmark" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="12" fill="#164f3b"/><g fill="none" stroke="#f2edd4" stroke-width="2.1" stroke-linecap="round"><path d="M7 21h26c-1.7 6.8-6.2 10-13 10s-11.3-3.1-13-10Zm8 12h10M13 16c4-3-2-4 2-8m6 8c4-3-2-4 2-8"/></g></svg>';
const art=`<svg class="art" viewBox="0 0 145 158" fill="none" stroke="currentColor" stroke-width="1.25" aria-hidden="true"><path d="M13 96c5 24 23 37 51 37 29 0 48-13 55-37M10 94c26 9 82 10 111 0-11-7-35-11-56-11s-45 4-55 11Z"/><path d="M20 93c21-6 69-6 90 1M39 126c-3 4-3 7 2 9 13 4 35 3 47-1 3-1 4-4 1-7M21 106c17 7 65 11 92-1M29 114c17 6 49 8 74-1"/><path d="M40 78c10-11-6-14 3-26m15 26c13-14-6-18 4-32m14 30c11-14-5-19 3-32" stroke-dasharray="12 3"/><path d="m92 91 27-65m-20 65 27-63"/><ellipse cx="119" cy="22" rx="4.4" ry="10" transform="rotate(21 119 22)"/><path d="m131 87 11-44"/></svg>`;
function tell(msg){const el=document.getElementById("notice");el.textContent=msg;el.hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>el.hidden=true,3500);}
function edit(change){
  const next=JSON.parse(JSON.stringify(state));change(next);
  try{next.revision=(state.revision||0)+1;localStorage.setItem(PERSIST,JSON.stringify(next));state=next;
    PaperReader.journal(next).catch(()=>tell("추가 저장에 실패했어요. 기기의 저장공간을 확인해 주세요."));return true;}
  catch{tell("기기 저장공간을 확인해 줘. 이번 기록은 저장되지 않았어.");return false;}
}
const hash=()=>location.hash.slice(1).split("/").map(s=>{try{return decodeURIComponent(s);}catch{return "";}});
function go(...parts){const target="#"+parts.map(encodeURIComponent).join("/");if(location.hash===target)render();else location.hash=target;}
function refresh(){render(false);}
function button(label,action,value="",cls="outline"){return `<button type="button" class="${cls}" data-do="${action}" data-val="${esc(value)}">${label}</button>`;}
function anchor(label,url){return `<a class="linkbtn" href="${esc(url)}">${esc(label)} ${icon("out")}</a>`;}
function header(tab,title=""){
  document.getElementById("shell").classList.toggle("quiz-screen",!!title);
  head.innerHTML=title?`${button(icon("back")+'<span class="sr">뒤로</span>',"back","","round")}<div class="head-title">${esc(title)}</div><span class="edge"></span>`:
    `<div class="identity">${brand}한식조리기능사 완전정복</div>${button(icon("info")+'<span class="sr">자료 안내</span>',"info","","round")}`;
  nav.innerHTML=title?"":[["exams","book","기출문제"],["practice","stack","개념 연습"],["notes","note","오답노트"]].map(([key,sym,label])=>
    `<button data-do="tab" data-val="${key}" ${tab===key?'aria-current="page"':""}><i>${icon(sym)}</i>${label}</button>`).join("");
}
function row(iconName,title,meta,action,value,extra=""){
  return `<button class="row" data-do="${action}" data-val="${esc(value)}"><span class="tile">${icon(iconName)}</span><span class="grow"><strong>${esc(title)}</strong><span class="meta">${esc(meta)}</span></span>${extra}<span class="chev">${icon("next")}</span></button>`;
}
function stats(){
  const rec=Object.values(state.records), seen=rec.length, tries=rec.reduce((n,r)=>n+r.tries,0),hits=rec.reduce((n,r)=>n+r.hits,0);
  return {seen,rate:tries?Math.round(hits/tries*100)+"%":"—",active:rec.filter(r=>r.wrong && r.streak<2).length};
}
function statsBox(){const s=stats();return `<div class="stat-grid"><div><strong>${s.seen}</strong><span>푼 문제</span></div><div><strong>${s.rate}</strong><span>누적 정답률</span></div><div><strong>${s.active}</strong><span>복습할 오답</span></div></div>`;}
const attemptsFor = group => state.paperAttempts?.[group] || [];
function scoreOf(hits, total) {
  return Number((100 * hits / total).toFixed(1));
}
function recordPaper(st, group, session, time) {
  if (!isPaper(group) || session.archived || session.answers.length !== 60 ||
      session.answers.some(answer => answer == null) || session.correct?.length !== 60) return;
  if (!st.paperAttempts) st.paperAttempts = {};
  if (!st.paperAttempts[group]) st.paperAttempts[group] = [];
  st.paperAttempts[group].push({hits:session.correct.filter(hit=>hit===true).length,total:60,at:time});
  session.archived = true;
}
function importOldScores() {
  const old = Object.entries(state.sessions).filter(([group, s]) =>
    isPaper(group) && !s.archived && s.correct?.length === 60 && s.answers?.length === 60 &&
    s.answers.every(a => a != null));
  if (old.length) edit(st => old.forEach(([group])=>recordPaper(st,group,st.sessions[group],null)));
}
function historyCards() {
  const groups = EXAM_DATES.filter(g => attemptsFor(g).length);
  if (!groups.length) return '<p class="history-empty">기출 한 회차의 60문항을 모두 풀면 여기에 점수와 풀이 횟수가 쌓여요.</p>';
  return '<div class="history-cards">'+groups.map(g=>{
    const list=attemptsFor(g), last=list[list.length-1];
    const history=list.map((a,i)=>{
      const when=a.at ? new Date(a.at).toLocaleString("ko-KR",{year:"numeric",month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"}) : "이전 버전 기록";
      return '<li><div><strong>'+(i+1)+'번째 풀이</strong><small>'+esc(when)+'</small></div><div><b>'+scoreOf(a.hits,a.total)+'점</b><small>'+a.hits+' / '+a.total+'문항 정답</small></div></li>';
    }).reverse().join('');
    return '<details class="attempt-card"><summary><span><strong>'+examTitle(g)+'</strong><small>'+dateLabel(g)+' 시행 · '+list.length+'회 완료</small></span><span class="last-score">최근 '+scoreOf(last.hits,last.total)+'점</span></summary><ol>'+history+'</ol></details>';
  }).join('')+'</div>';
}
function starLevel(count) {
  return 1 + [5,12,24,36].filter(min=>count>=min).length;
}
function frequencyInfo(q) {
  if (!MEASURED_TOPICS[q.topic]) return "";
  const e=MEASURED_TOPICS[q.topic], dates=Object.keys(e.papers);
  const count=dates.length, stars=starLevel(count);
  const links=dates.map(date=>anchor(date+" · "+e.papers[date].join("·")+"번",paperURL(date))).join(" ");
  return '<details class="sources frequency-details"><summary><span class="frequency"><span aria-label="빈출도 '+stars+'점, 5점 만점">빈출도 <b aria-hidden="true">'+'★'.repeat(stars)+'☆'.repeat(5-stars)+'</b></span><span>'+count+' / '+EXAM_DATES.length+'회차</span></span><span class="topic-name">'+esc(e.name)+' · 출처 보기</span></summary><p>이 개념을 확인한 '+count+'개 회차예요. 같은 회차의 여러 문항은 별점에 한 번 반영해요.</p><div>'+links+'</div></details>';
}
function sessionText(group){
  const s=state.sessions[group], attempts=attemptsFor(group);
  if (isPaper(group) && attempts.length) {
    const last=attempts[attempts.length-1];
    const progress=s && !s.finished && !s.archived ? " · "+(attempts.length+1)+"번째 "+s.answers.filter(a=>a!=null).length+"/60 풀이 중" : "";
    return attempts.length+"회 완료 · 최근 "+scoreOf(last.hits,last.total)+"점"+progress;
  }
  if(s?.finished)return "풀이 완료";
  if(s&&s.answers.some(v=>v!=null))return s.answers.filter(v=>v!=null).length+" / "+groupN(group)+" 풀이";
  if (isSelectedPaper(group)) return selectedGroups.get(group).every(slot=>state.saved[slot[3]])?"기기에 저장됨":"미저장 회차는 인터넷 필요";
  return isPaper(group)?(state.saved[group]?"기기에 저장됨":"처음엔 인터넷 필요"):"오프라인";
}
function exams(){
  header("exams");
  const g=state.recent&&state.sessions[state.recent]&&!state.sessions[state.recent].finished?state.recent:EXAM_DATES[0];
  const continuing=!!state.sessions[g]&&!state.sessions[g].finished;
  const year=state.year||"2016";const ys=[...new Set(EXAM_DATES.map(d=>d.slice(0,4)))];
  const dayPart=d=>{let [,m,day]=d.split("-").map(Number);return m+"월 "+day+"일 시행";};
  main.innerHTML=`<section class="hero"><div class="hero-content"><span class="label">${continuing?"이어서 풀기":"최근 공개 기출"}</span><h1>${isPaper(g)?examTitle(g):esc(groupName(g))}</h1><p>${isPaper(g)?dayPart(g):"개념 연습"} · ${groupN(g)}문항</p>${button((continuing?"이어서 풀기":"기출 풀기")+" "+icon("arr"),"group",g,"herobtn")}</div>${art}</section>
  <section class="section"><div class="section-title"><h2>연도별 기출문제</h2><span class="quiet">13개년 · 47회차</span></div>
  <div class="years" aria-label="시험 연도">${ys.map(y=>`<button class="year" data-do="year" data-val="${y}" aria-pressed="${y===year}">${y}년</button>`).join("")}</div>
  <div class="list">${EXAM_DATES.filter(d=>d.startsWith(year)).map(d=>row("book",examTitle(d),dayPart(d)+" · 60문항 · "+sessionText(d),"group",d)).join("")}</div>
  <p class="footnote">선택한 회차를 쿡패스에서 처음 읽을 때 인터넷이 필요해요. 저장한 회차는 오프라인에서도 풀 수 있어요.</p></section>
  <section class="section"><div class="section-title"><h2>내 학습 기록</h2></div>${historyCards()}${statsBox()}
  ${button(`<span class="tile">${icon("note")}</span><span class="grow"><strong>오답노트</strong><p>${stats().active?("지금 다시 풀 문제 "+stats().active+"개"):"틀린 문제가 여기에 모여요."}</p></span>${icon("next")}`,"tab","notes","note-strip full")}</section>`;
  const active=main.querySelector(".year[aria-pressed=true]");if(active){const strip=active.parentElement;strip.scrollLeft=Math.max(0,active.offsetLeft-strip.offsetLeft-strip.clientWidth/3);}
}
function practice(){
  header("practice");
  const sections = [
    ["위생과 안전", ["hygiene", "practice-sanitation", "practice-processing", "practice-public", "safety"]],
    ["재료와 구매", ["ingredients", "practice-grain", "practice-protein", "practice-plants", "practice-oils", "practice-nutrition", "practice-storage", "purchase", "practice-math"]],
    ["한식 기초", ["cooking", "kitchen"]],
    ["조리법별 연습", LESSONS.filter(l => l.id.startsWith("dish-")).map(l => l.id)]
  ];
  const mode=state.practiceMode==="apply"?"apply":"past";
  const old=ALL_LESSONS.filter(l=>state.sessions[l.id]);
  main.innerHTML = '<div class="section-intro"><h1>단원별 빈출 20제</h1><p class="sub">공개 기출 47회차 · 2,820문항 기준</p></div>'+
    '<div class="filters">'+[["past","선정 기출"],["apply","오프라인 응용"]].map(([k,t])=>'<button class="pill" data-do="mode" data-val="'+k+'" aria-pressed="'+(mode===k)+'">'+t+'</button>').join("")+'</div>'+
    '<p class="footnote">'+(mode==="past"?"선정된 기출 원문을 풀어요. 각 회차는 처음 열 때 기기에 저장해요.":"같은 기출 개념을 응용한 문제예요. 설치 직후부터 오프라인으로 풀 수 있어요.")+'</p>'+
    sections.map(([name,ids])=>'<section><h2>'+esc(name)+'</h2><div class="list">'+ids.map(id=>{
      const g=mode+"-"+id,l=byGroup.get(g);
      return row("book",l.name,"20문항 · "+sessionText(g),"group",g);
    }).join("")+'</div></section>').join("")+
    '<details class="sources scale"><summary>별점과 선정 기준</summary><p>별은 문제에서 다루는 개념이 47개 공개 회차 중 몇 회차에서 확인됐는지 나타내요. 1~4회는 ★1, 5~11회는 ★2, 12~23회는 ★3, 24~35회는 ★4, 36~47회는 ★5예요.</p><p>단원의 주요 개념을 먼저 확보하고 나머지 자리는 출제 회차가 많은 개념부터 채웠어요. 조리법 단원은 재료와 가열 원리도 포함해요. 같은 기출이 관련 단원에 다시 나올 수 있어요.</p>'+anchor("47회차 원문 목록",SOURCE_INDEX)+'</details>'+
    (old.length?'<details class="sources"><summary>이전판에서 풀던 단원</summary>'+old.map(l=>row("book",l.name,sessionText(l.id),"group",l.id)).join("")+'</details>':"");
}
function entries(completed){
  return Object.entries(state.records).filter(([,r])=>r.wrong>0 && (r.streak>=2)===completed)
    .sort((a,b)=>b[1].wrong-a[1].wrong || b[1].last-a[1].last || a[0].localeCompare(b[0]));
}
function notes(){
  header("notes");
  const active=entries(false),done=entries(true),show=filter==="done"?done:active;
  const resumable=state.review&&!state.review.finished;
  main.innerHTML=`<div class="section-intro"><span class="kicker">반복 학습</span><h1>오답노트</h1><p class="sub">복습에서 두 번 연속 맞히면 ‘복습 완료’로 옮겨요. 완료한 문제도 언제든 다시 풀 수 있어요.</p></div>
    <div class="filters">${[["active","복습할 문제",active.length],["done","복습 완료",done.length]].map(([k,label,n])=>`<button class="pill" data-do="filter" data-val="${k}" aria-pressed="${filter===k}">${label} ${n}</button>`).join("")}</div>
    ${resumable?button("진행 중인 복습 이어풀기 "+icon("arr"),"resume-review","","outline full"):""}
    ${show.length?`<div class="actions">${button(`${show.length}문제 ${filter==="done"?"다시 풀기":"복습 시작"} ${icon("arr")}`,"review-all","","primary full")}</div><div class="list">${show.map(([id,r])=>`<button class="row note-row" data-do="one" data-val="${esc(id)}"><span class="grow"><span class="meta">${esc(groupName(r.group))} · ${r.no}번 · 오답 ${r.wrong}회 · 복습 ${Math.min(r.streak,2)}/2</span><strong>${esc(r.prompt)}</strong></span>${icon("next")}</button>`).join("")}</div>`:
      `<div class="empty"><span class="tile">${icon(filter==="done"?"check":"note")}</span><h2>${filter==="done"?"완료한 복습이 아직 없어요":"지금 복습할 오답이 없어요"}</h2><p>${filter==="done"?"오답을 두 번 연속 맞히면 여기에 남아요.":"문제를 풀다 틀리면 자동으로 이곳에 저장돼요."}</p>${button("문제 풀러 가기","tab","exams")}</div>`}`;
}
function info(){
  header("","자료 안내");
  main.innerHTML=`<div class="section-intro"><h1>자료 안내</h1></div><div class="list"><div class="row detail"><div><strong>연도별 기출</strong><p>2004~2016년 지필 기출 47회차를 시행일로 찾을 수 있어요. 선택한 회차의 문제와 해설은 쿡패스의 공개 페이지에서 이 기기로 읽어 와요. 법령이 바뀐 일부 문항은 쿡패스의 수정판이에요.</p>${anchor("쿡패스 기출 목록",SOURCE_INDEX)} · ${anchor("전자문제집 CBT",CBT_INDEX)}</div></div><div class="row detail"><div><strong>개념 연습</strong><p>단원마다 선정 기출 20문항과 같은 주제의 오프라인 응용 연습을 제공해요. 별점을 누르면 47개 공개 회차에서 확인한 근거가 열려요. 단원을 마치면 문항별 정답과 개념을 복습할 수 있어요. 기출은 시행 당시 기준을 함께 확인하세요.</p>${anchor("큐넷 한식조리기능사",QNET)}</div></div><div class="row detail"><div><strong>휴대폰에 저장되는 기록</strong><p>기출 회차별 점수와 풀이 횟수, 진도와 오답은 이 앱 안에 저장돼요. 앱을 닫아도 유지되며 앱 데이터를 지우거나 삭제하면 기록도 지워져요.</p></div></div></div>`;
}
async function readGroup(g){
  if(memory.has(g)) return memory.get(g);
  if(!isPaper(g))throw Error("회차를 찾을 수 없어요.");
  if(!pending.has(g))pending.set(g,PaperReader.load(g).then(items=>{
    memory.set(g,items);if(!state.saved[g])edit(st=>st.saved[g]=true);return items;
  }).finally(()=>pending.delete(g)));
  return pending.get(g);
}
async function getQuestion(group,index) {
  if (!isSelectedPaper(group)) return (await readGroup(group))[index];
  const [, ,topic,date,examNo]=selectedGroups.get(group)[index];
  const original=(await readGroup(date))[examNo-1];
  return {...original,id:group+"#"+(index+1),group,no:index+1,topic,date,examNo};
}
function newSession(g){return {pos:0, answers:Array(groupN(g)).fill(null), finished:false};}
const sourceGroup=(id)=>id.slice(0,id.lastIndexOf("#"));
const session=g=>g==="review"?state.review:state.sessions[g];
function openQuiz(g){
  if(g==="review"?!state.review:!isPaper(g)&&!byGroup.has(g)){go("exams");return;}
  go(session(g)?.finished?"result":"quiz",g);
}
async function quiz(g,stamp){
  if(g==="review"?!state.review:!isPaper(g)&&!byGroup.has(g)){go("exams");return;}
  header("",g==="review"?"오답 복습":groupName(g));
  let s=session(g);
  if(s?.finished){go("result",g);return;}
  const group=g==="review"?sourceGroup(s.ids[s.pos]):g;
  const index=g==="review"?Number(s.ids[s.pos].split("#").pop())-1:(s?.pos||0);
  const paper=isSelectedPaper(group)?selectedGroups.get(group)[index][3]:group;
  if(!memory.has(paper))main.innerHTML=`<div class="empty loading" role="status"><div class="spinner"></div><h2>기출 자료를 여는 중이에요</h2><p>${esc(groupName(group))} · 쿡패스</p></div>`;
  try{
    const q=await getQuestion(group,index);if(stamp!==epoch)return;
    if(!s){if(!edit(st=>{st.sessions[g]=newSession(g);st.recent=g;}))return;s=session(g);}
    if(!q)throw Error("문항을 찾을 수 없어요.");
    current={g,q,pos:s.pos};
    const choice=s.answers[s.pos],answered=choice!=null,hit=choice===q.answer;
    const total=s.answers.length;
    main.innerHTML=`<div class="split progress-head"><span>${g==="review"?esc(groupName(group))+" · "+q.no+"번":(isPaper(group)||isSelectedPaper(group)?"기출 풀이":"개념 연습")}</span><strong>${s.pos+1} / ${total}</strong></div><progress class="bar" max="${total}" value="${s.pos+(answered?1:0)}" aria-label="풀이 진행률"></progress>
      <section class="q-card">${frequencyInfo(q)}<div class="q-meta"><span>문제 ${String(q.no).padStart(2,"0")}</span>${q.date?'<span class="badge">'+esc(q.date)+' · 기출 '+q.examNo+'번</span>':""}${q.updated?'<span class="badge">원문 제공처 현행화</span>':""}</div><h1>${esc(q.prompt)}</h1>${q.context?`<p class="q-extra">${esc(q.context)}</p>`:""}${q.figure?`<p class="smalltext">그림이 포함된 문항이에요. ${anchor("그림 원문",paperURL(paper))}</p>`:""}</section>
      <div class="choices" aria-label="보기">${q.options.map((v,i)=>{
        const correct=answered&&i===q.answer,wrong=answered&&!hit&&choice===i;
        return `<button class="choice ${correct?"correct":wrong?"wrong":""}" data-do="answer" data-val="${i}" ${answered?"disabled":""}><span class="circle">${i+1}</span><span class="choice-label">${esc(v)}</span>${correct||wrong?`<span class="flag">${correct?"정답":"내 답"}</span>`:""}</button>`;
      }).join("")}</div>
      ${answered?`<section class="feedback ${hit?"":"miss"}" role="status"><h2>${hit?"정답이에요":"오답노트에 저장했어요"}</h2><p class="answerkey">정답 ${"①②③④"[q.answer]} ${esc(q.options[q.answer])}</p><p>${esc(q.why)}</p>${g==="review"?`<p class="context">연속 정답 ${Math.min(state.records[q.id]?.streak||0,2)}/2 · ${(state.records[q.id]?.streak>=2?"복습 완료":"복습 중")}</p>`:""}</section>`:""}
      <div class="quiz-actions">${s.pos?button(icon("back")+'이전',"prev","","outline"):""}${answered?button(s.pos===total-1?"결과 보기":'다음 문제 '+icon("arr"),"next","","primary"):""}</div>
      ${q.date||isPaper(group)?`<div class="paperlink">${anchor("쿡패스 원문 · "+(q.examNo||q.no)+"번",paperURL(q.date||paper))}</div>`:""}`;
  }catch(e){
    if(stamp!==epoch)return;current=null;
    main.innerHTML=`<div class="errorbox"><span class="tile">${icon("book")}</span><h2>회차를 불러오지 못했어요</h2><p>${esc(groupName(group))}의 연결 상태나 원문 형식을 확인해 주세요. 이미 저장한 다른 회차와 개념 연습은 계속 풀 수 있어요.</p><div class="actions">${button("다시 시도","retry","","primary")}${isSelectedPaper(group)?button("이 단원 오프라인 응용 풀기","group","apply-"+byGroup.get(group).unit):button("개념 연습","tab","practice")}</div>${isPaper(paper)?anchor("쿡패스에서 원문 열기",paperURL(paper)):""}</div><details class="manual"><summary>원문을 복사해 가져오기</summary><p class="sub">위 링크에서 해당 회차 페이지 전체를 복사한 후 여기에 붙여넣으세요. 시행일, 60문항과 정답·해설을 확인한 뒤 이 기기에 저장해요.</p><textarea id="paper-text" aria-label="복사한 기출 원문" placeholder="시행일과 전체 문항을 붙여넣으세요"></textarea>${button("이 회차 가져오기","paste-paper",paper,"primary")}<p id="paste-error" role="status"></p></details>`;
  }
}
function conceptReview(g, session, questions=memory.get(g)) {
  const lesson = byGroup.get(g);
  if (!lesson) return "";
  const concepts = [...(lesson.concepts || [])];
  const original = originalSummaries[g];
  if (original) {
    concepts.unshift(...[0, 1].map(i => ({
      title: original[2*i], explanation: original[2*i+1],
      numbers: Array.from({length: 5}, (_, n) => 5*i+n+1)
    })));

  }
  return '<section class="concept-review"><h2>단원 핵심 개념</h2>'+concepts.map(c => {
    const wrong = c.numbers.filter(n => session.correct?.[n-1] === false);
    const details = c.numbers.map(n => {
      const q = questions[n-1];
      return '<li><strong>'+n+'번 · '+esc(q.prompt)+'</strong><p>정답 · '+esc(q.options[q.answer])+'</p><p>'+esc(q.why)+'</p></li>';
    }).join("");
    return '<article><h3>'+esc(c.title)+'</h3><p>'+esc(c.explanation || questions[c.numbers[0]-1].why)+'</p><details><summary>'+
      (wrong.length ? '틀린 '+wrong.join('·')+'번 포함 · ' : '')+'관련 문항 '+c.numbers.join('·')+'번</summary><ul>'+details+'</ul></details></article>';
  }).join("")+'</section>';
}
function extendPracticeSessions() {
  const pending = ALL_LESSONS.filter(l => state.sessions[l.id]?.answers.length < l.rows.length);
  if (!pending.length) return;
  edit(st => pending.forEach(l => {
    const s = st.sessions[l.id], oldSize = s.answers.length;
    s.answers.push(...Array(l.rows.length-oldSize).fill(null));
    if (s.finished) { s.pos = oldSize; s.finished = false; }
  }));
}
async function result(g,stamp){
  const s=session(g);if(!s||!s.finished){openQuiz(g);return;}
  const count=s.answers.length,hits=s.answers.reduce((n,ans,i)=>n+(ans!=null&&s.correct?.[i]===true?1:0),0);
  header("","풀이 결과");
  main.innerHTML=`<div class="sum"><span class="tile">${icon("check")}</span><span class="kicker">${g==="review"?"오답 복습":esc(groupName(g))}</span><h1 class="heading">풀이를 마쳤어요</h1><div class="rec-count">${hits}<small> / ${count}</small></div><p class="sub">${isPaper(g)?attemptsFor(g).length+"번째 풀이 · "+scoreOf(hits,count)+"점 / 100점":"이번에 맞힌 문제 · 정답률 "+Math.round(hits/count*100)+"%"}</p></div><div class="actions vertical">${button("오답노트 보기 "+icon("arr"),"tab","notes","primary full")}${g==="review"?button("복습할 문제로 돌아가기","tab","notes","outline full"):button(isPaper(g)?"이 회차 다시 풀기":"이 단원 다시 풀기","restart",g,"outline full")}${isPaper(g)?button("내 학습 기록 보기","scores","","outline full"):""}</div>`;
  if (!isSelectedPaper(g)) {
    main.insertAdjacentHTML("beforeend",conceptReview(g,s));
    return;
  }
  try {
    const items=await Promise.all(selectedGroups.get(g).map((slot,i)=>getQuestion(g,i)));
    if (epoch===stamp) main.insertAdjacentHTML("beforeend",conceptReview(g,s,items));
  } catch {
    if (epoch===stamp) main.insertAdjacentHTML("beforeend",'<p>개념 정리를 열려면 회차 자료가 필요해요.</p>'+button("다시 불러오기","retry"));
  }
}
function answer(i){
  if(!current||!Number.isInteger(i)||i<0||i>3)return;
  const {g,q,pos}=current;const s=session(g);
  if(!s||s.pos!==pos||s.answers[pos]!=null)return;
  const right=q.answer===i;
  if(!edit(st=>{
    const sess=g==="review"?st.review:st.sessions[g];sess.answers[pos]=i;
    if(!sess.correct)sess.correct=Array(sess.answers.length).fill(false);
    sess.correct[pos]=right;
    if(isPaper(g) && pos===sess.answers.length-1) recordPaper(st,g,sess,Date.now());
    if(!st.records[q.id])st.records[q.id]={group:q.group,no:q.no,tries:0,hits:0,wrong:0,streak:0,last:0};
    const r=st.records[q.id];
    r.tries++;if(right)r.hits++;r.last=Date.now();
    if(!right){r.wrong++;r.streak=0;r.prompt=q.prompt;}
    else if(g==="review"&&r.wrong) r.streak=Math.min(2,r.streak+1);
    if(g!=="review")st.recent=g;
  }))return;
  refresh();
  requestAnimationFrame(()=>main.querySelector(".feedback")?.scrollIntoView({block:"nearest"}));
}
function move(dir){
  if(!current)return;const {g}=current,s=session(g);if(!s)return;
  if(dir===1&&s.answers[s.pos]==null)return;
  const dest=s.pos+dir;if(dest<0)return;
  if(dest>=s.answers.length){
    if(edit(st=>{
      const done=g==="review"?st.review:st.sessions[g];
      done.finished=true;
      recordPaper(st,g,done,Date.now());
    }))go("result",g);
    return;
  }
  if(edit(st=>(g==="review"?st.review:st.sessions[g]).pos=dest)){refresh();window.scrollTo(0,0);}
}
function review(ids){
  if(!ids.length)return;
  if(edit(st=>st.review={ids,pos:0,answers:Array(ids.length).fill(null),finished:false}))go("quiz","review");
}
function back(){
  const [page,g]=hash();if(page==="quiz"||page==="result"){go(g==="review"?"notes":isPaper(g)?"exams":"practice");}
  else if(page==="info")go("exams");else go("exams");
}
function render(scroll=true){
  const tick=++epoch;current=null;
  const [page,g]=hash();
  if(scroll)window.scrollTo(0,0);
  if(page==="quiz")quiz(g,tick);else if(page==="practice")practice();else if(page==="notes")notes();
  else if(page==="scores"){
    header("","내 학습 기록");
    main.innerHTML='<div class="section-intro"><h1>내 학습 기록</h1><p class="sub">기출 회차를 눌러 각 풀이의 점수를 확인하세요.</p></div>'+historyCards();
  }else if(page==="info")info();else if(page==="result")result(g,tick);else exams();
}
document.addEventListener("click",event=>{
  const button=event.target.closest("button[data-do]");if(!button||button.disabled)return;
  const v=button.dataset.val, action=button.dataset.do;
  switch(action){
    case "tab":go(v);break;
    case "info":go("info");break;
    case "scores":go("scores");break;
    case "back":back();break;
    case "year":if(edit(st=>st.year=v))refresh();break;
    case "group":openQuiz(v);break;
    case "mode":if (["past","apply"].includes(v)&&edit(st=>st.practiceMode=v))refresh();break;
    case "filter":filter=v;refresh();break;
    case "one":review([v]);break;
    case "review-all":review(entries(filter==="done").map(([id])=>id));break;
    case "resume-review":openQuiz("review");break;
    case "answer":answer(Number(v));break;
    case "next":move(1);break;
    case "prev":move(-1);break;
    case "retry":refresh();break;
    case "paste-paper":{
      const el=main.querySelector("#paper-text"), msg=main.querySelector("#paste-error");
      if(!el||!msg||!isPaper(v))break;
      button.disabled=true;
      PaperReader.importText(el.value,v).then(items=>{
        memory.set(v,items);edit(st=>st.saved[v]=true);refresh();
      }).catch(e=>{msg.textContent=e.message||"원문을 확인해 주세요.";button.disabled=false;});
      break;
    }
    case "restart":if(edit(st=>{st.sessions[v]=newSession(v);st.recent=v;}))go("quiz",v);break;
  }
});
if(!location.hash)history.replaceState(null,"","#exams");
window.addEventListener("hashchange",()=>render());
PaperReader.restore().then(saved=>{
  if(saved && saved.version===1 && (saved.revision||0)>(state.revision||0)){
    state=saved;
    try{localStorage.setItem(PERSIST,JSON.stringify(saved));}catch{}
  }
}).catch(()=>{}).finally(()=>{importOldScores();extendPracticeSessions();render();});
