"""Exercise the live assets and routes with a separate campaign save."""
import tempfile, os, gc, requests
from pathlib import Path
from playwright.sync_api import sync_playwright
import studio, quest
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
    page.goto(url)
    page.wait_for_selector("#town-portrait canvas[data-ready]")
    page.locator("#town-link").click()
    page.wait_for_selector("#party-slot canvas[data-ready]")
    def snap(name):
        page.wait_for_timeout(700)
        page.screenshot(path="runtime/"+name+".png")
    def click(selector):
        page.locator(selector).first.click()
    def phase(name):
        page.wait_for_selector('#quest[data-phase="'+name+'"]')
    phase("intro")
    snap("intro")
    page.get_by_text("Explore shrine",exact=True).click()
    page.wait_for_selector("#vista canvas")
    page.get_by_text("Walk to the seal",exact=True).wait_for()
    snap("shrine")
    page.get_by_text("Walk to the seal",exact=True).click()
    page.locator("#shrine-action button",has_text="ひかり").click(timeout=35000)
    page.get_by_text("Seal restored!",exact=False).wait_for()
    click("#valley header button")
    click("#paths button")
    phase("battle")
    snap("fight")
    assert quest.status()["potions"]==2
    def cast(right=True):
        s=quest.status()
        idx=(s["turn"]+int(not right))%4
        if right and s["mana"]>=2:
            click('[data-skill="burst"]')
        page.locator("#runes").get_by_role("button",name=s["deck"][idx][1],exact=True).click()
        page.wait_for_function("n=>document.querySelector('#quest').dataset.phase!=='battle'||document.querySelector('.speaker span')?.textContent==='Turn '+n",arg=s["turn"]+2)
    for n in range(12):
        if quest.status()["phase"]!="battle":break
        cast(False)
    phase("fallen")
    click("#paths button")
    phase("battle")
    for dest in ["fox","camp","victory"]:
        for n in range(14):
            if quest.status()["phase"]!="battle":break
            cast()
        phase(dest)
        if dest!="victory":
            click("#paths button")
            phase("battle")
            page.reload()
            page.wait_for_selector("#town-portrait canvas[data-ready]")
            page.locator("#town-link").click()
            phase("battle")
            if dest=="fox":
                page.set_viewport_size({"width":1366,"height":850})
            snap(dest+"-next")
    assert len(quest.status()["known"])==12
    assert not errors,errors
    print("Shrine, potion, defeat, retry, pact, rest, reload and victory passed")
    browser.close()
    gc.collect()
