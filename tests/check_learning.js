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
  const levels=new Set();
  for (const mode of ["apply","past"]) {
    click("mode",mode);
    for (const [unit,slots] of Object.entries(RANKED_UNITS)) {
      const group=mode+"-"+unit;
      click("group",group);
      await until(()=>current?.g===group || document.querySelector(".rec-count"));
      if(document.querySelector(".rec-count")){
        click("restart",group);
        await until(()=>current?.g===group);
      }
      const prompts=[],sources=new Set();
      for(let i=0;i<20;i++){
        await until(()=>current?.g===group && current.pos===i);
        const q=current.q, [, ,topic,date,no]=slots[i], evidence=MEASURED_TOPICS[topic];
        const count=Object.keys(evidence.papers).length, stars=1+[5,12,24,36].filter(n=>count>=n).length;
        assert(i===0 || count<=Object.keys(MEASURED_TOPICS[slots[i-1][2]].papers).length,"Frequency ordering "+group);
        assert(evidence.papers[date].includes(no),"Wrong selected reference");
        assert(q.date===date && q.examNo===no && q.options.length===4,"Wrong question identity");
        if(mode==="past") {
          const original=(await readGroup(date))[no-1];
          assert(q.prompt===original.prompt && q.answer===original.answer,"Source question mismatch");
        }
        const badge=document.querySelector(".frequency-details");
        assert(badge.querySelector("b").textContent==="★".repeat(stars)+"☆".repeat(5-stars),"Wrong stars "+group+" "+i);
        assert(badge.textContent.includes(count+" / 47회차"),"Wrong denominator");
        if(i===10||i===19) badge.querySelector("summary").click();
        const links=[...badge.querySelectorAll("a")];
        assert(links.length===count && links.every(a=>Object.entries(evidence.papers).some(([d,ns])=>a.href===paperURL(d)&&a.textContent.includes(ns.join("·")+"번"))),"Evidence links");
        prompts.push(q.prompt); sources.add(date+"#"+no); levels.add(stars);
        click("answer",q.answer);
        await until(()=>document.querySelector(".feedback"));
        assert(document.querySelector(".feedback").textContent.includes(q.why),"Question explanation missing");
        click("next");
      }
      assert(sources.size===20,"Duplicate selected source within unit");
      await until(()=>document.querySelector(".concept-review"));
      const review=document.querySelector(".concept-review");
      assert(review.querySelectorAll("li").length===20&&prompts.every(q=>review.textContent.includes(q)),"Incomplete chapter review");
      click("back");
      await until(()=>document.querySelector("details.scale"));
    }
  }
  assert(levels.size===5,"Unexpected star coverage");
  assert(JSON.stringify(state.paperAttempts)===before,"Practice changed exam history");
  return "PASS 27 chapters x 20 questions x 2 modes, all five star levels, numbered evidence before submission, result concepts and independent paper scores";
})()
