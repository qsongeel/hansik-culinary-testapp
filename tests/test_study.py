"""End-to-end UI checks against the APK assets, at mobile size, with a synthetic paper.
Usage: python3 tests/test_study.py [APK_PATH]. Set CHROMIUM_PATH if needed.
"""
import argparse
import os
import tempfile
import zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
ORIGIN="https://appassets.androidplatform.net"
DATE="2016-01-24"
def sample(count=60):
    cards=[]
    for n in range(1,count+1):
        options="".join(f"<li><span>{k}</span><span>{v}</span>{'<b>정답</b>' if i==1 else ''}</li>"
                        for i,(k,v) in enumerate(zip("①②③④",["하나","둘","셋","넷"])))
        cards.append(f"<article><div>{n}번 음식조리 및 위생관리</div><h3>연결 점검용 문항 {n}</h3><ol>{options}</ol>"
                     f"<div><strong>정답 ② 둘</strong></div><p>이 문장은 {n}번 문항의 테스트 해설입니다.</p>"
                     "<h4>선지별 비교</h4><ul><li>① 다른 보기</li></ul><p>기억하기 둘</p></article>")
    return "<html><body><h1>한식조리기능사 필기 기출문제 2016년 1회</h1>"+"".join(cards)+"</body></html>"

def run(apk, screenshots=None):
    folder=ROOT/"app/src/main/assets"
    z=zipfile.ZipFile(apk) if apk else None
    def asset(name):return z.read("assets/"+name) if z else (folder/name).read_bytes()
    filename=os.environ.get("CHROMIUM_PATH")
    with tempfile.TemporaryDirectory() as profile,sync_playwright() as pw:
        def launch():
            return pw.chromium.launch_persistent_context(profile,executable_path=filename,
                args=["--no-sandbox","--disable-dev-shm-usage"],headless=True,viewport={"width":390,"height":844},
                device_scale_factor=1,is_mobile=True,has_touch=True,locale="ko-KR")
        hits=[]
        allow_paper=True
        failures=[]
        def attach(ctx):
            def serve(route):
                p=route.request.url.removeprefix(ORIGIN)
                if p.startswith("/ui/"):
                    n=p.split("/")[-1]
                    if n not in ("index.html","style.css","reader.js","catalog.js","app.js","core.js","study-cases.js","basics.js","foundations.js","sides.js","staples.js","vegetables.js","ranked.js"):
                        return route.fulfill(status=404,body="")
                    mime={"html":"text/html","css":"text/css","js":"application/javascript"}[n.split(".")[-1]]
                    return route.fulfill(content_type=mime+"; charset=utf-8",body=asset(n))
                if p=="/paper/"+DATE:
                    hits.append(p)
                    return route.fulfill(content_type="text/plain; charset=utf-8",body=sample() if allow_paper else "")
                return route.fulfill(status=404,body="")
            ctx.route("**/*",serve)
            page=ctx.pages[0] if ctx.pages else ctx.new_page()
            page.set_default_timeout(4000)
            page.on("pageerror",lambda e:failures.append(str(e)))
            page.goto(ORIGIN+"/ui/index.html")
            return page
        ctx=launch();p=attach(ctx)
        def click(a,value=None):
            sel='[data-do="'+a+'"]'+('' if value is None else '[data-val="'+str(value)+'"]')
            p.locator(sel).first.click()
        def shot(name):
            if screenshots:
                screenshots.mkdir(parents=True,exist_ok=True);p.screenshot(path=str(screenshots/(name+".png")))
        def record(id):return p.evaluate("(id)=>JSON.parse(localStorage.getItem('hansik.study.v1')).records[id]",id)
        def home():p.goto(ORIGIN+"/ui/index.html#exams")
        expect(p.get_by_text("연도별 기출문제",exact=True)).to_be_visible()
        assert p.locator(".year").count()==13
        shot("home")
        click("year","2015");assert p.locator(".list .row").count()==3
        click("year","2004");assert p.locator(".list .row").count()==4
        click("year","2016");click("group",DATE)
        expect(p.locator(".q-card h1")).to_have_text("연결 점검용 문항 1")
        assert p.locator(".choice").count()==4 and not p.locator(".feedback").count()
        click("answer","0");expect(p.locator(".feedback")).to_contain_text("1번 문항의 테스트 해설")
        assert record(DATE+"#1")["wrong"]==1
        assert p.locator(".choice:disabled").count()==4
        click("next");expect(p.locator(".q-card h1")).to_have_text("연결 점검용 문항 2")
        # Real restart of the rendering engine using the same on-disk user profile.
        ctx.close();allow_paper=False;ctx=launch();p=attach(ctx)
        click("group",DATE);expect(p.locator(".q-card h1")).to_have_text("연결 점검용 문항 2")
        assert len(hits)==1,"The saved paper should be served from IndexedDB."
        click("prev");expect(p.locator(".feedback")).to_be_visible()
        assert record(DATE+"#1")["tries"]==1, "Reopening feedback must not submit a duplicate answer."
        click("back");click("tab","notes")
        for streak in (1,2):
            click("one",DATE+"#1")
            expect(p.locator(".q-card h1")).to_contain_text("문항 1")
            assert not p.locator(".feedback").count()
            click("answer","1");expect(p.locator(".feedback")).to_contain_text("정답이에요")
            assert record(DATE+"#1")["streak"]==streak
            click("next");expect(p.locator(".rec-count")).to_contain_text("1 / 1")
            click("tab","notes")
        click("filter","done");expect(p.locator(".note-row")).to_have_count(1)
        click("one",DATE+"#1");click("answer","2");click("next");click("tab","notes");click("filter","active")
        assert record(DATE+"#1")["streak"]==0 and record(DATE+"#1")["wrong"]==2
        # A different, unavailable paper can fail without losing any earlier record.
        home();click("year","2015");click("group","2015-10-10")
        expect(p.locator(".errorbox")).to_be_visible()
        # In the published 2016 paper, the category heading changes partway through.
        # Both categories must survive a full import; a different date must be rejected.
        manual = "한식조리기능사 2015년 10월 10일 시행\n" + "".join(
            f"{n}번 {category}\n가져오기 점검 문항 {n}\n"
            "① 하나\n② 둘\n③ 셋\n④ 넷\n정답 ② 둘\n이 문항은 가져오기 동작을 확인하는 테스트입니다.\n선지별 비교\n"
            for n in range(1, 61)
            for category in ["음식조리 및 위생관리" if n <= 15 else "한식 재료관리"]
        )
        p.locator("details.manual summary").click()
        p.locator("#paper-text").fill(manual.replace("10월 10일", "10월 11일"))
        click("paste-paper", "2015-10-10")
        expect(p.locator("#paste-error")).to_contain_text("시행일")
        p.locator("#paper-text").fill(manual)
        click("paste-paper", "2015-10-10")
        expect(p.locator(".q-card h1")).to_have_text("가져오기 점검 문항 1")
        click("answer", "1")
        expect(p.locator(".feedback")).to_contain_text("가져오기 동작을 확인하는 테스트")
        click("back")
        click("tab","practice");expect(p.locator(".list .row")).to_have_count(27)
        click("mode","apply")
        data=p.evaluate("()=>Object.keys(RANKED_UNITS).map(id=>memory.get('apply-'+id))")
        qs=[q for group in data for q in group]
        assert len(qs)==len({q["id"] for q in qs})==540
        assert all(len(set(q["options"]))==4 and len(q["why"])>20 and 0<=q["answer"]<4 for q in qs)
        click("group","apply-practice-grain");expect(p.locator(".frequency")).to_contain_text("47회차")
        assert p.evaluate("document.documentElement.scrollWidth===innerWidth")
        for i,q in enumerate(next(qs for qs in data if qs[0]["group"]=="apply-practice-grain")):
            choice=q["answer"] if i else (q["answer"]+1)%4
            click("answer",str(choice))
            expect(p.locator(".feedback")).to_contain_text(q["why"])
            if i==0:shot("feedback")
            click("next")
        expect(p.locator(".rec-count")).to_contain_text("19 / 20")
        click("tab","notes");expect(p.locator(".note-row")).to_have_count(2);shot("notes")
        click("review-all");expect(p.locator(".progress-head")).to_contain_text("1 / 2")
        click("answer","1");click("next");expect(p.locator(".progress-head")).to_contain_text("2 / 2")
        assert not failures,failures
        # Reject changed/partial source instead of grading against the wrong key.
        bad=sample(59)
        assert p.evaluate("(html)=>{try{PaperReader.parse(html,'2016-01-24');return false;}catch{return true;}}",bad)
        # Every screen must also fit a narrow Galaxy display.
        p.set_viewport_size({"width":320,"height":690});home()
        assert p.evaluate("document.documentElement.scrollWidth===innerWidth")
        # Cache a complete synthetic corpus so the ranked route can exercise all dates.
        p.evaluate("""async items=>{for(const d of EXAM_DATES) if(!memory.has(d)) {
          const qs=items.map(q=>({...q,group:d,id:d+"#"+q.no}));
          memory.set(d,qs);
        }}""",p.evaluate("()=>memory.get('2016-01-24')"))
        print(p.evaluate((ROOT/'tests/check_learning.js').read_text()))
        ctx.close()
        ctx=launch();p=attach(ctx)
        expect(p.locator(".attempt-card").first).to_contain_text("3회 완료")
        assert p.evaluate("attemptsFor('2016-01-24').map(a => a.hits)") == [36,42,50]
        ctx.close()
    if z:z.close()
    print("PASS: APK UI, 13 years/47 dates, offline 540, immediate feedback, persistent round, wrong-note lifecycle, offline reuse, failure path, narrow layout")
if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('apk',nargs='?',type=Path);parser.add_argument('--screenshots',type=Path)
    args=parser.parse_args();run(args.apk,args.screenshots)
