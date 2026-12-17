"""Use only the disposable preview. Check all regions in a narrow viewport."""
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch(channel="chrome",args=["--enable-unsafe-swiftshader"])
    page=browser.new_page(viewport={"width":390,"height":844})
    errors=[]
    page.on("console",lambda msg:errors.append(msg.text) if msg.type=="error" and "Shader Error" in msg.text else None)
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("request",lambda req:errors.append(req.url) if req.method=="POST" and "/lesson" in req.url else None)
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
    page.wait_for_selector("#town-scene[data-forecast]")
    page.wait_for_selector('#town-scene[data-avatar="aster"]',timeout=8000)
    page.locator("#wayfinder").get_by_text("旅人",exact=True).click()
    page.wait_for_timeout(600)
    page.locator("#town-scene").screenshot(path="runtime/aster.png")
    page.locator("#wayfinder").get_by_text("全体",exact=True).click()
    page.get_by_text("空を見る",exact=True).click()
    assert page.locator("#villager p").inner_text()
    page.locator("#wayfinder [data-walk='13']").click()
    page.wait_for_selector('#town-scene[data-area="13"]',timeout=16000)
    page.locator("#wayfinder").get_by_text("地図",exact=True).click()
    page.locator("#atlas [data-region='0']").click()
    page.wait_for_selector('#town-scene[data-area="0"]')
    page.get_by_text("物語に戻る",exact=True).click()
    page.wait_for_selector("#preview-controls")
    page.get_by_text("Story walkthrough",exact=True).click()
    scenes=page.get_by_label("Story scene",exact=True)
    scenes.wait_for()
    page.locator("#lesson-options button").first.click()
    page.get_by_text("Next scene →",exact=True).click()
    page.wait_for_selector(".landmark:visible")
    scenes.select_option("10")
    page.get_by_text("Restart story",exact=True).wait_for()
    page.reload()
    page.get_by_text("Restart story",exact=True).click()
    page.wait_for_selector('#town-scene[data-area="0"]')
    page.get_by_text("Next scene →",exact=True).wait_for()
    scenes.select_option("11")
    page.wait_for_function("location.search.includes('scene=11')")
    assert scenes.locator("option").count()==40
    page.locator("#lesson-options").get_by_text("糸を見せて。",exact=True).click()
    page.get_by_text("Next scene →",exact=True).click()
    page.wait_for_function("location.search.includes('scene=12')")
    scenes.select_option("16")
    page.locator("#villager p").filter(has_text="あの糸の魚").wait_for()
    for arc in range(3,9):
        volumes=28 if arc<6 else 98
        page.goto(f"http://127.0.0.1:8765/?preview=1&arc={arc}&scene=11")
        scenes.wait_for()
        assert scenes.locator("option").count()==volumes+11 and scenes.input_value()=="11"
        options=page.locator("#lesson-options button")
        assert options.count()==2
        prompt=page.locator("#villager small[role=status]")
        options.first.click()
        first=prompt.inner_text()
        options.last.click()
        assert prompt.inner_text()!=first
        if arc>=6:
            # Exercise each writing boundary, including the original midpoint.
            for volume in (32,33,48,49,50,65,66):
                scenes.select_option(str(volume+10))
                page.wait_for_function("n=>new URL(location.href).searchParams.get('scene')===n",arg=str(volume+10))
                assert options.count()==2
        scenes.select_option(str(volumes+10))
        page.wait_for_function("n=>new URL(location.href).searchParams.get('scene')===n",arg=str(volumes+10))
        assert page.evaluate("document.body.scrollWidth<=innerWidth")
        page.get_by_text("Next scene →",exact=True).click()
        page.wait_for_selector(".landmark:visible")
        assert scenes.input_value()=="8"
    assert len(names)==15 and not errors,errors
    browser.close()
print("All 15 regions rendered, interactive field targets, chapter tiers and preview isolation passed")
