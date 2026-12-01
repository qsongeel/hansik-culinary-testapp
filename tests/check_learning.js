// Run after the smoke test, with the 2016-01-24 and 2015-10-10 fixture papers cached.
(async function checkLearning() {
  const date = "2016-01-24", other = "2015-10-10";
  function assert(ok, message) { if (!ok) throw Error(message); }
  async function until(test) {
    for (let i=0; i<300; i++) {
      if (test()) return;
      await new Promise(resolve=>setTimeout(resolve,12));
    }
    throw Error("Timed out on "+location.hash+" "+document.body.innerText.slice(0,100));
  }
  function click(action, value) {
    const selector = '[data-do="'+action+'"]'+(value===undefined?'':'[data-val="'+value+'"]');
    const b=document.querySelector(selector);
    assert(b && !b.disabled,"Missing "+selector);
    b.click();
  }
  async function home() {
    location.hash="exams";
    await until(()=>document.querySelector(".year"));
  }
  async function solvePaper(group, target) {
    await home();
    click("year",group.slice(0,4));
    click("group",group);
    await until(()=>document.querySelector(".q-card, .rec-count"));
    if (document.querySelector(".rec-count")) {
      click("restart",group);
      await until(()=>document.querySelector(".q-card"));
    }
    for (let n=0;n<60;n++) {
      await until(()=>current?.g===group && current.pos===n);
      if (!document.querySelector(".feedback")) {
        const correct=n>=60-target;
        const chosen=correct?current.q.answer:(current.q.answer+1)%4;
        click("answer",chosen);
        await until(()=>document.querySelector(".feedback"));
      }
      if (n===15) {
        const before=attemptsFor(group).length;
        await home(); click("group",group);
        await until(()=>current?.g===group && current.pos===n);
        assert(attemptsFor(group).length===before,"Resume counted a new attempt");
      }
      click("next");
    }
    await until(()=>document.querySelector(".rec-count"));
    assert(attemptsFor(group).slice(-1)[0].hits===target,"Session score does not match expected "+target);
  }

  for (const total of [36,42,50]) await solvePaper(date,total);
  // The other paper's first answer was correct during the manual import test.
  await solvePaper(other,60);
  click("scores");
  await until(()=>document.querySelector(".attempt-card"));
  const card=[...document.querySelectorAll(".attempt-card")].find(el=>el.innerText.includes("2016년 1회차"));
  assert(card && card.querySelector("summary").textContent.includes("3회 완료"),"Missing three attempts");
  card.querySelector("summary").click();
  assert(Array.from(card.querySelectorAll("li b"),el=>el.textContent).join(",")==="83.3점,70점,60점","Wrong history");
  assert(attemptsFor(other).length===1 && attemptsFor(other)[0].hits===60,"Independent paper missing");
  const before=JSON.stringify(state.paperAttempts);
  await home();click("year","2016");click("group",date);
  await until(()=>document.querySelector(".rec-count"));
  assert(JSON.stringify(state.paperAttempts)===before,"Revisiting results double-counted");
  await home(); click("tab","practice");
  await until(()=>document.querySelector("details.scale"));
  assert(document.querySelectorAll(".list .row").length===27,"Wrong lesson count");
  const bank=ALL_LESSONS.flatMap(makeLesson);
  assert(bank.length===540 && new Set(bank.map(q=>q.id)).size===540 && new Set(bank.map(q=>q.prompt)).size===540,"Duplicate or missing questions");
  assert(bank.every(q=>q.options.length===4 && new Set(q.options).size===4 && q.why.length>=20),"Invalid exercise");
  assert(new Set(bank.filter(q=>q.topic).map(q=>q.topic)).size===20,"Missing topics");
  const levels=new Set();
  for(const lesson of ALL_LESSONS) {
    click("group",lesson.id);
    await until(()=>current?.g===lesson.id || document.querySelector(".rec-count"));
    if(document.querySelector(".rec-count")) {
      click("restart",lesson.id);
      await until(()=>current?.g===lesson.id);
    }
    for(let i=0;i<lesson.rows.length;i++) {
      await until(()=>current?.g===lesson.id && current.pos===i);
      const q=current.q, refs=TOPIC_EVIDENCE[q.topic]?.papers || {};
      const dates=Object.keys(refs), stars=Math.ceil(dates.length/2);
      assert(dates.every(d=>EXAM_DATES.includes(d)&&refs[d]>=1&&refs[d]<=60),"Invalid reference");
      if (q.topic) assert(document.querySelector(".frequency b").textContent==="★".repeat(stars)+"☆".repeat(5-stars),"Wrong stars");
      if (q.topic) levels.add(stars);
      click("answer",q.answer);
      await until(()=>document.querySelector(".feedback"));
      const links=[...document.querySelectorAll(".feedback .sources a")];
      assert(document.querySelector(".feedback").innerText.includes(q.why),"Explanation missing");
      assert(links.length===dates.length && links.every(a=>dates.some(d=>a.href===paperURL(d)&&a.textContent.includes(refs[d]+"번"))),"Source link missing");
      click("next");
    }
    await until(()=>document.querySelector(".rec-count"));
    const review = document.querySelector(".concept-review");
    assert(review && review.querySelectorAll("li").length===20, "Incomplete concept review for "+lesson.id);
    assert(lesson.rows.every(([prompt]) => review.textContent.includes(prompt)), "Missing question in review");
    click("back");
    await until(()=>document.querySelector("details.scale"));
  }
  assert(levels.size===5,"Unexpected star coverage");
  assert(JSON.stringify(state.paperAttempts)===before,"Practice changed exam history");
  return "PASS 3 independent scores, second paper, resume and reopen, 540 exercises with chapter reviews, 20 measured topics, 5 star levels and original references";
})()
