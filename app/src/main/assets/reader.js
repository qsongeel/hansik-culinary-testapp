"use strict";
// A selected, publicly readable paper is parsed on the device. No third-party HTML is mounted.
const PaperReader = (() => {
  const circles = "①②③④";
  const clean = s => (s || "").replace(/[\u200b\ufeff]/g, "").replace(/\s+/g, " ").trim();
  const text = el => clean(el && el.textContent);
  function parse(html, date, expected = 60) {
    if (!EXAM_DATES.includes(date) || !html || html.length > 8_000_000) throw Error("자료 형식을 확인할 수 없어요.");
    // <template> contents stay inert: images, frames and scripts in the source cannot run or make requests.
    const template = document.createElement("template");
    template.innerHTML = html;
    const root = template.content;
    for (const el of root.querySelectorAll("script,style,noscript,iframe,link,template,svg")) el.remove();
    const title = text(root.querySelector("h1"));
    if (!title.includes("한식조리기능사") || !title.includes(date.slice(0,4))) throw Error("선택한 연도의 원문을 확인할 수 없어요.");
    const headings = [...root.querySelectorAll("h3")];
    const result = [];
    for (let index=0; index<headings.length; index++) {
      const head = headings[index];
      const range = document.createRange();
      range.setStartAfter(head);
      if (index + 1 < headings.length) range.setEndBefore(headings[index+1]);
      else range.setEnd(root, root.childNodes.length);
      const body = range.cloneContents();
      const list = [...body.querySelectorAll("ol,ul")].find(node =>
        node.children.length === 4 && [...node.children].every((li,i) => {
          const value = text(li);
          return li.tagName === "LI" && (value.startsWith(circles[i]) || node.tagName === "OL");
        }));
      if (!list) continue;
      const items = [...list.children];
      const opt = items.map(li => text(li).replace(/^[①②③④]\s*/, "").replace(/^\s*[1-4][.)]\s+/, "").replace(/\s*정답\s*$/, "").trim());
      if (opt.some(s => !s)) throw Error("보기가 비어 있는 문항이 있어요.");
      const after = document.createRange();
      after.setStartAfter(list);
      after.setEnd(body, body.childNodes.length);
      const rest = after.cloneContents();
      const flat = text(rest);
      const keyMatch = flat.match(/정답\s*[:：]?\s*([①②③④1-4])/);
      const marked = items.map((li,i) => /정답\s*$/.test(text(li)) ? i : -1).filter(i => i>=0);
      const mark = keyMatch && keyMatch[1];
      const letter = mark ? (circles.includes(mark) ? circles.indexOf(mark) : Number(mark)-1) : -1;
      const answer = letter >= 0 ? letter : marked.length === 1 ? marked[0] : -1;
      if (answer < 0 || (marked.length && !marked.includes(answer))) throw Error("정답 표기가 일치하지 않아요.");
      // On an exam card the first prose paragraph after the answer is the rationale.
      const paragraphs = [...rest.querySelectorAll("p")].map(text);
      let why = paragraphs.find(s => s.length >= 12 && !/^(정답\s*[:：]?\s*[①②③④1-4]|선지별 비교|기억하기|광고 영역|\d+번\s|2026년 현행 법령 기준으로 지문)/.test(s));
      if (!why) {
        let prose = flat.split(/선지별\s*비교|기억하기|광고\s*영역/)[0];
        const start = prose.match(/정답\s*[:：]?\s*[①②③④1-4]\s*/);
        if (start) prose = prose.slice(start.index+start[0].length);
        if (prose.startsWith(opt[answer])) prose=prose.slice(opt[answer].length);
        why=clean(prose);
      }
      if (!why || why.length < 8) throw Error("해설을 확인할 수 없는 문항이 있어요.");
      const before = document.createRange();
      if (index) before.setStartAfter(headings[index-1]); else before.setStart(root,0);
      before.setEndBefore(head);
      const meta = text(before.cloneContents()).slice(-180);
      const pos = result.length + 1;
      const metaMatch = meta.match(/(\d{1,2})\s*번\s*(?:음식조리|한식\s*재료관리)[^\d]*?(?:2026년 현행화)?$/);
      if (metaMatch && Number(metaMatch[1]) !== pos) throw Error("원문 문항 순서를 확인할 수 없어요.");
      const preChoice = document.createRange(); preChoice.setStart(body,0); preChoice.setEndBefore(list);
      const context = text(preChoice.cloneContents());
      const update = /현행화\s*$/.test(meta) || /현행 법령 기준으로 지문/.test(flat);
      const figures = [...body.querySelectorAll("img")].slice(0,3).map(el=>clean(el.getAttribute("alt"))).filter(Boolean);
      result.push({id:date+"#"+pos, group:date, no:pos, prompt:text(head), options:opt, answer,
        why, context, updated:update, figure:figures.length>0 && !/광고|프로필/.test(figures[0])});
    }
    if (result.length !== expected) throw Error("원문 "+expected+"문항을 모두 읽지 못했어요.");
    return result;
  }
  function parseText(raw,date,expected=60){
    if(!EXAM_DATES.includes(date) || !raw || raw.length>8000000)throw Error("해당 회차 페이지 전체를 붙여넣어 주세요.");
    const normalized=raw.replace(/\r/g,"").replace(/^[ \t]*(?:#{1,6}\s+|\d+\.\s+(?=[①②③④]))/gm,"").replace(/[\u200b\ufeff]/g,"");
    if(!normalized.includes("한식조리기능사")||!normalized.replace(/\s/g,"").includes(dateLabel(date).replace(/\s/g,"")))throw Error("선택한 회차의 시행일과 일치하는지 확인해 주세요.");
    const starts=[...normalized.matchAll(/^\s*(\d{1,2})\s*번\s*(?:음식조리\s*및\s*위생관리|한식\s*재료관리)/gm)];
    if(starts.length!==expected)throw Error("시작부터 마지막 문항의 해설까지 전부 복사해 주세요.");
    return starts.map((m,i)=>{
      const no=i+1;if(Number(m[1])!==no)throw Error("빠진 문항이나 순서가 바뀐 문항이 있어요.");
      const card=normalized.slice(m.index+m[0].length,starts[i+1]?.index??normalized.length);
      const lines=card.split("\n").map(s=>s.trim()).filter(Boolean);
      while(lines.length && /^(위생 관리 및 법규|식품학·영양|식품학 · 영양|공중보건학|구매·검수 관리|저장·재고 관리|원가 관리|조리이론·기초조리|한식 조리 실무|안전 관리|2026년 현행화)(?:\s*2026년 현행화)?$/.test(lines[0]))lines.shift();
      const joined=lines.join("\n");const key=joined.match(/(?:^|\n)정답\s*[:：]?\s*([①②③④])/);
      if(!key)throw Error(no+"번 정답 표시를 찾을 수 없어요.");
      const before=joined.slice(0,key.index);
      const choices=[...before.matchAll(/(?:^|\n)\s*(?:\d+[.)]\s*)?([①②③④])/g)];
      if(choices.length!==4||choices.map(x=>x[1]).join("")!==circles)throw Error(no+"번의 보기 네 개를 확인해 주세요.");
      const options=choices.map((c,j)=>clean(before.slice(c.index+c[0].length,choices[j+1]?.index??before.length)).replace(/\s*정답$/,"").trim());
      const prompt=clean(before.slice(0,choices[0].index)), answer=circles.indexOf(key[1]);
      let explanation=clean(joined.slice(key.index+key[0].length).split(/선지별\s*비교|기억하기|광고\s*영역/)[0]);
      if(explanation.startsWith(options[answer]))explanation=explanation.slice(options[answer].length).trim();
      if(!prompt||options.some(v=>!v)||explanation.length<8)throw Error(no+"번의 문제·보기·해설이 완전하지 않아요.");
      return {id:date+"#"+no,group:date,no,prompt,options,answer,why:explanation,updated:/현행화|현행 법령 기준으로 지문/.test(card)};
    });
  }
  async function importText(raw,date){
    const items=parseText(raw,date);
    await disk(date,items);return items;
  }
  function openLibrary() {
    return new Promise((resolve,reject) => {
      const request=indexedDB.open("hansik.paper.library",2);
      request.onupgradeneeded=()=>{
        for(const store of ["papers","history"])if(!request.result.objectStoreNames.contains(store))request.result.createObjectStore(store);
      };
      request.onsuccess=()=>resolve(request.result);
      request.onerror=()=>reject(request.error);
    });
  }
  async function disk(key, value, store="papers") {
    const db=await openLibrary();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(store, value === undefined ? "readonly":"readwrite");
      const req=value===undefined?tx.objectStore(store).get(key):tx.objectStore(store).put(value,key);
      let result;
      req.onsuccess=()=>{result=req.result;};
      tx.oncomplete=()=>{db.close();resolve(result);};
      tx.onerror=tx.onabort=()=>{db.close();reject(tx.error || Error("기기에 저장하지 못했어요."));};
    });
  }
  async function load(date) {
    if (!EXAM_DATES.includes(date)) throw Error("등록된 회차를 선택해 줘.");
    const cached=await disk(date);
    if (cached && cached.length === 60) return cached;
    const controller = new AbortController();
    const timeout=setTimeout(()=>controller.abort(),25000);
    try {
      const reply=await fetch("/paper/"+date,{signal:controller.signal,cache:"no-store"});
      if (!reply.ok) throw Error("원문 서버에 연결하지 못했어요.");
      const questions=parse(await reply.text(),date);
      await disk(date,questions);
      return questions;
    } finally {clearTimeout(timeout);}
  }
  let writes=Promise.resolve();
  function journal(snapshot){
    writes=writes.catch(()=>{}).then(()=>disk("study",snapshot,"history"));
    return writes;
  }
  const restore=()=>disk("study",undefined,"history");
  return {parse,parseText,importText,load,journal,restore};
})();
