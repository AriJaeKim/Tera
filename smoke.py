from playwright.sync_api import sync_playwright
import gc, os, requests, tempfile
import studio
from server import db
from journey import progress, answer, Attempt

# Exercise the deployed UI, voice engine and media player. Keep XP out of the learner's database.
with tempfile.TemporaryDirectory() as d, sync_playwright() as p:
    db.DB_PATH=os.path.join(d,"test.db")
    db.init()
    browser = p.chromium.launch(channel="chrome",args=["--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width":390,"height":844})
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    def profile(route):
        res=route.fetch()
        route.fulfill(response=res,json={**res.json(),"name":"Test"})
    def adventure(route):
        req=route.request
        route.fulfill(json=progress() if req.method=="GET" else answer(Attempt(**req.post_data_json)))
    page.route("**/api/profile",profile)
    page.route("**/adventure",adventure)
    local = "http://127.0.0.1:8765"
    url = requests.get(local + "/api/setup/phone").json()["url"] or local
    assert requests.get(url+"/adventure").ok
    page.goto(url)
    page.wait_for_selector("#town-portrait canvas[data-ready]")
    page.locator("#town-link").click()
    assert "Tera" in page.title()
    assert requests.get(url+"/tera.webmanifest").json()["short_name"]=="Tera"
    page.wait_for_selector('#mao canvas[data-ready]', timeout=18000)
    page.locator("#training").click()
    page.wait_for_selector("#answers button")
    page.screenshot(path="runtime/mobile.png",full_page=True)
    page.get_by_role("button",name="えき",exact=True).click()
    page.get_by_text("Try again.",exact=False).wait_for()
    # Use actual neural audio through a synthetic microphone, the browser WAV
    # encoder and deployed Whisper. No physical microphone access is needed.
    page.evaluate("""() => {
        Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {configurable:true,value:async()=>{
          const ctx = new AudioContext();
          const sink = ctx.createMediaStreamDestination();
          const source = ctx.createBufferSource();
          const res = await fetch('/api/tts?text='+encodeURIComponent('電車で行きます。')+'&voice=vv:8');
          source.buffer = await ctx.decodeAudioData(await res.arrayBuffer());
          source.connect(sink);
          source.start(ctx.currentTime + .4);
          return sink.stream;
        }});
    }""")
    page.locator("#say").click()
    page.get_by_text("Heard",exact=False).wait_for(timeout=45000)
    print(page.locator("#response").inner_text())
    assert "+10 XP" in page.locator("#response").inner_text()
    page.wait_for_function("state.audio && state.audio.currentTime>0 && +document.querySelector('#mao canvas').dataset.mouth>.05",timeout=12000)
    print(page.locator("#mao").inner_text())
    page.get_by_role("button",name="Next →",exact=True).click()
    assert page.get_by_text("How do you read 駅?").is_visible()
    page.reload()
    page.wait_for_selector("#town-portrait canvas[data-ready]")
    page.locator("#town-link").click()
    page.locator("#training").click()
    page.get_by_text("How do you read 駅?").wait_for()
    assert page.evaluate("document.body.scrollWidth<=innerWidth")
    page.evaluate("Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{throw new DOMException('blocked','NotAllowedError')}})")
    page.locator("#say").click()
    page.get_by_text("Microphone blocked.",exact=False).wait_for(timeout=4000)
    assert page.locator("#answers button").first.is_enabled()
    page.set_viewport_size({"width":1366,"height":850})
    page.screenshot(path="runtime/desktop.png")
    page.evaluate("show('chat')")
    assert page.locator("#view-chat #mao").is_visible()
    assert not errors,errors
    browser.close()
    gc.collect()
print("Phone layout, audio-driven mouth, review progress and blocked microphone passed")
