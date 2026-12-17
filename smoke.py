from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome",args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width":390,"height":844})
    page.on("pageerror",lambda e:print("ERROR",e))
    page.on("console",lambda m:print(m.text[:180]) if m.type=="error" else None)
    def profile(route):
        res=route.fetch()
        route.fulfill(response=res,json={**res.json(),"name":"Test"})
    page.route("**/api/profile",profile)
    import requests
    local = "http://127.0.0.1:8765"
    url = requests.get(local + "/api/setup/phone").json()["url"] or local
    page.goto(url)
    page.wait_for_selector('#mao canvas[data-ready]', timeout=18000)
    page.wait_for_timeout(1400)
    print(page.locator("#mao").inner_text())
    page.locator("#mao").screenshot(path="runtime/mao.png")
    page.get_by_role("button",name="えき",exact=True).click()
    assert page.get_by_text("Try again.",exact=False).is_visible()
    page.get_by_role("button",name="でんしゃ",exact=True).click()
    page.wait_for_function("state.audio.currentTime>0",timeout=12000)
    print(page.locator("#mao").inner_text())
    page.get_by_role("button",name="Next →",exact=True).click()
    assert page.get_by_text("How do you read 駅?").is_visible()
    page.evaluate("show('chat')")
    assert page.locator("#view-chat #mao").is_visible()
    assert page.evaluate("document.body.scrollWidth<=innerWidth")
    browser.close()
