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
    page.set_default_timeout(14000)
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
    page.goto(url)
    page.wait_for_selector("#lesson-options button")
    page.screenshot(path="runtime/guided.png")
    assert page.evaluate("document.body.scrollWidth<=innerWidth")
    def choose(label):
        page.locator("#villager").get_by_role("button",name=label,exact=True).click()
    page.evaluate("""() => {
        Object.defineProperty(navigator.mediaDevices,"getUserMedia",{configurable:true,value:async()=>{
            throw new DOMException("blocked","NotAllowedError");
        }});
    }""")
    choose("Speak")
    page.get_by_text("Microphone blocked.",exact=False).wait_for()
    choose("Skip travel")
    for i in range(5):
        p=guide.lesson()
        if i==3:assert p["word"]=="橋"
        choose(p["options"][int(i==0)])
        choose("Recap" if i==4 else "Next →")
    page.get_by_text("4 / 5 correct").wait_for()
    choose("Keep going")
    choose("Explore")
    page.locator('[data-place="store"]').click()
    choose("一つください · 5 G")
    choose("Leave")
    assert quest.status()["coins"]==1
    choose("Destinations")
    choose("Inn")
    page.get_by_text("You look well.",exact=False).wait_for()
    choose("Leave")
    choose("Guided lesson")
    page.wait_for_selector("#lesson-options button")
    page.locator("#town-link").click()
    page.locator("#town-link").click()
    page.wait_for_selector("#lesson-options button")
    assert guide.lesson()["rev"]==5 and not errors,errors
    browser.close()
    stages=set()
    for _ in range(80):
        p=guide.lesson()
        stages.add(p["stage"])
        assert guide.reply(guide.Reply(rev=p["rev"],text=p["kana"]))["correct"]
    assert stages=={0,1,2}
    gc.collect()
print("Guided travel, missed review, recap, shop, inn, resume and three learning stages passed")
