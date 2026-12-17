"""Exercise the live assets and routes with a separate campaign save."""
import tempfile, os, gc, requests
from pathlib import Path
from playwright.sync_api import sync_playwright
import studio, quest, guide
from server import db

url=requests.get("http://127.0.0.1:8765/api/setup/phone").json()["url"] or "http://127.0.0.1:8765"
with tempfile.TemporaryDirectory() as d, sync_playwright() as pw:
    db.DB_PATH=os.path.join(d,"isolated.db")
    db.init()
    browser=pw.chromium.launch(channel="chrome",args=["--enable-unsafe-swiftshader"])
    page=browser.new_page(viewport={"width":390,"height":844})
    page.set_default_timeout(22000)
    errors=[]
    page.on("pageerror", lambda e:errors.append(str(e)))
    page.on("console",lambda m:print(m.text[:250]) if m.type=="error" else None)
    def profile(route):
        res=route.fetch()
        route.fulfill(response=res,json={**res.json(),"name":"Hero"})
    def save(route):
        req=route.request
        route.fulfill(json=quest.status() if req.method=="GET" else quest.move(quest.Move(**req.post_data_json)))
    page.route("**/api/profile",profile)
    page.route("**/quest",save)
    def lesson(route):
        req=route.request
        route.fulfill(json=guide.lesson() if req.method=="GET" else guide.reply(guide.Reply(**req.post_data_json)))
    page.route("**/lesson",lesson)
    page.route("**/lesson/journal",lambda route:route.fulfill(json=guide.journal()))
    page.goto(url)
    page.wait_for_selector("#lesson-options button")
    page.wait_for_selector("#town-portrait canvas[data-ready]")
    assert guide.lesson()["stage"]==6 and guide.lesson()["crew"]==["mage"]
    page.locator("#lesson-options button").first.click()
    page.locator("#lesson-options").get_by_text("次へ →").click()
    assert guide.lesson()["stage"]==5
    page.locator('[data-site="0"]').click()
    page.locator("#lesson-options").get_by_text("次へ →").click()
    assert guide.lesson()["request"] in page.locator("#chapter-banner").inner_text()
    assert page.locator("#lesson-options rt").count()==3
    assert not page.locator("#preview-controls").count()
    page.locator("#lesson-tools").get_by_text("English hint").click()
    assert "bridge" in page.locator(".english-help").inner_text()
    page.locator("#lesson-tools").get_by_text("Hide English").click()
    page.screenshot(path="runtime/guided.png")
    assert page.evaluate("document.body.scrollWidth<=innerWidth")
    def choose(label):
        page.locator("#villager").get_by_role("button",name=label,exact=True).click()
    page.evaluate("""() => {
        Object.defineProperty(navigator.mediaDevices,"getUserMedia",{configurable:true,value:async()=>{
            throw new DOMException("blocked","NotAllowedError");
        }});
    }""")
    page.get_by_role("button",name="旅の記録",exact=True).click()
    assert "N1" in page.locator("#roadbook").inner_text()
    page.locator("#roadbook button").click()
    choose("話す")
    page.get_by_text("マイクを許可してね。",exact=False).wait_for()
    choose("移動を省く")
    for i in range(17):
        p=guide.lesson()
        if i==5:assert p["word"]=="橋"
        if i==1:page.locator('[data-move="ward"]').click()
        if i==6:choose("ヒント")
        if p["stage"]>0:assert page.locator("#lesson-options rt").count()==0
        if p["stage"]==2:
            for letter in p["kana"]:choose(letter)
            choose("決定")
        else:
            choose(p["options"][int(i==0)])
        if i==16:
            page.locator("#chapter-banner .restored").wait_for()
            assert p["reward"] in page.locator("#chapter-banner").inner_text()
        choose("先へ進む →" if i==16 else "次へ →")
    assert guide.lesson()["mission"]==1
    page.reload()
    page.wait_for_selector("#lesson-options button")
    assert guide.lesson()["stage"]==5
    page.locator('[data-site="1"]').click()
    choose("次へ →")
    episode=guide.lesson()
    assert episode["stage"]==11 and episode["speaker"]=="レン"
    page.reload()
    page.wait_for_selector("#lesson-options button")
    choose(episode["options"][1])
    page.get_by_text(episode["replies"][1],exact=True).wait_for()
    choose("次へ →")
    assert guide.lesson()["stage"]==8
    while guide.lesson()["stage"]==8:
        choose(guide.lesson()["options"][0])
        choose("次へ →")
    expected_rev=guide.lesson()["rev"]
    assert expected_rev>20
    page.get_by_role("button",name="旅の記録",exact=True).click()
    page.get_by_text("旅の会話 ・ 1",exact=True).click()
    page.locator("#roadbook summary").first.click()
    page.locator("#roadbook").get_by_text(episode["replies"][1],exact=True).wait_for()
    page.locator("#roadbook").get_by_text("閉じる",exact=True).click()
    assert "第2巻" in page.locator("#chapter-banner").inner_text()
    choose("散歩")
    choose("行き先")
    choose("店")
    choose("一つください・5 G")
    choose("はなれる")
    assert quest.status()["coins"]==1
    choose("行き先")
    choose("宿")
    page.get_by_text("HPはもういっぱいだよ。",exact=False).wait_for()
    choose("はなれる")
    choose("レッスン")
    page.wait_for_selector("#lesson-options button")
    page.locator("#town-link").click()
    page.locator("#town-link").click()
    page.wait_for_selector("#lesson-options button")
    assert guide.lesson()["rev"]==expected_rev and not errors,errors
    assert guide.lesson()["crew"]==["mage","scout"]
    page.goto(url.rstrip("/")+"/?preview=1")
    page.wait_for_selector("#preview-controls")
    choose("Skip →")
    page.wait_for_function("document.querySelector('#lesson-options')?.innerText.includes('水') && document.querySelector('#villager p').textContent.includes('のど')")
    choose("水")
    page.get_by_text("Correct!",exact=False).wait_for()
    page.get_by_label("Preview chapter").select_option("14")
    page.wait_for_function("document.querySelector('#chapter-banner b')?.textContent.includes('N1')")
    page.get_by_label("Exercise").select_option("3")
    page.wait_for_function("document.querySelector('#chapter-banner b')?.textContent.includes('分かれ道')")
    choose("English hint")
    assert "rejects" in page.locator(".english-help").inner_text()
    page.get_by_text("Resume lesson",exact=True).click()
    page.wait_for_selector("#lesson-options button")
    assert guide.lesson()["rev"]==expected_rev and "第2巻" in page.locator("#chapter-banner").inner_text()
    page.set_viewport_size({"width":360,"height":800})
    import json,sqlite3
    con=sqlite3.connect(db.DB_PATH)
    s=guide.load(con)
    s.update(arc=14,vocab_due={},comprehension={"14":2},grammar={"14":2},dialogue={"14":0},field=3,mission=len(guide.ARCS[-1]),completed=sum(map(len,guide.ARCS)))
    con.execute("update tera_lesson set data=? where id=1",(json.dumps(s),))
    con.commit()
    con.close()
    page.reload()
    page.wait_for_selector("#lesson-options button")
    assert "分かれ道" in page.locator("#chapter-banner").inner_text()
    assert page.evaluate("document.body.scrollWidth<=innerWidth")
    choose("ヒント")
    choose(guide.STORY[-1]["options"][0])
    choose("先へ進む →")
    assert "旅の終わり" in page.locator("#villager").inner_text()
    page.goto(url.rstrip("/")+"/?preview=1")
    for stage in (9,10):
        page.get_by_label("Exercise",exact=True).select_option(str(stage))
        q=guide.preview(stage=stage)
        page.locator("#villager p").filter(has_text=q["cue"]).wait_for()
        assert q["jp"] not in page.locator("#villager p").inner_text()
        choose(q["word"])
        page.get_by_text("Correct!",exact=False).wait_for()
    page.get_by_label("Exercise",exact=True).select_option("7")
    choose(guide.GRAMMAR[0][2])
    page.get_by_text("Correct!",exact=False).wait_for()
    assert not errors,errors
    browser.close()
    gc.collect()
print("Japanese hints, journal, independent kana recall, unlock, shop and reload passed")
