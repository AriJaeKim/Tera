"""Use only the disposable preview. Check all regions in a narrow viewport."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="chrome",args=["--enable-unsafe-swiftshader"])
    page=browser.new_page(viewport={"width":390,"height":844})
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("request",lambda req:errors.append(req.url) if req.method=="POST" and req.url.endswith("/lesson") else None)
    page.goto("http://127.0.0.1:8765/?preview=1")
    names=set()
    for i in range(15):
        page.get_by_label("Preview chapter").select_option(str(i))
        page.wait_for_selector(f'#town-scene[data-area="{i}"]')
        page.get_by_label("Exercise").select_option("5")
        page.wait_for_selector("#town-scene .landmark:visible")
        page.wait_for_timeout(650)
        names.add(page.locator("#region-hud section b").inner_text())
        assert page.locator("#region-hud section small").inner_text().startswith("N"+str(5-i//3))
        assert page.locator(".landmark:visible").count()==3
        boxes=page.locator(".landmark:visible").evaluate_all("(pins)=>pins.map(b=>b.getBoundingClientRect().toJSON())")
        assert all(a["right"]<b["left"] for a,b in zip(boxes,boxes[1:])),(i,boxes)
        page.locator("#town-scene").screenshot(path=f"runtime/area{i}.png")
        page.locator(".landmark").first.click()
        page.get_by_text("Correct!",exact=False).wait_for()
    page.get_by_text("世界地図",exact=True).click()
    page.locator("#wayfinder [data-walk='13']").click()
    page.wait_for_selector('#town-scene[data-area="13"]',timeout=16000)
    page.locator("#wayfinder").get_by_text("地図",exact=True).click()
    page.locator("#atlas [data-region='0']").click()
    page.wait_for_selector('#town-scene[data-area="0"]')
    page.get_by_text("物語に戻る",exact=True).click()
    page.wait_for_selector("#preview-controls")
    assert len(names)==15 and not errors,errors
    browser.close()
print("All 15 regions rendered, interactive field targets, chapter tiers and preview isolation passed")
