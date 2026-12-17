"""Test runtime ZIP handling and the picker without altering the real party."""
import json, tempfile, gc
from io import BytesIO
from zipfile import ZipFile, ZIP_DEFLATED
from pathlib import Path
from fastapi import HTTPException, UploadFile
from playwright.sync_api import sync_playwright
import studio, companions
from server import db

def package(bad=False):
    buffer=BytesIO()
    root=Path("VT/live2d-models/mao_pro/runtime")
    with ZipFile(buffer,"w",ZIP_DEFLATED) as z:
        if bad:
            z.writestr("actor.model3.json",json.dumps(dict(Version=3,FileReferences=dict(Moc="../bad.moc3",Textures=["fake.png"]))))
        else:
            for f in root.rglob("*"):
                if f.is_file():z.write(f,f.relative_to(root.parent))
    buffer.seek(0)
    return buffer

with tempfile.TemporaryDirectory() as folder,sync_playwright() as pw:
    db.DB_PATH=str(Path(folder)/"kaiwa.db")
    db.init()
    try:
        companions.upload(UploadFile(package(True)), "Test")
        raise AssertionError("external reference accepted")
    except HTTPException as e:assert e.status_code==422
    bundle=package()
    actor=companions.upload(UploadFile(bundle), "Test")
    assert len(companions.roster())==2
    browser=pw.chromium.launch(channel="chrome",args=["--enable-unsafe-swiftshader"])
    page=browser.new_page(viewport={"width":390,"height":844})
    page.set_default_timeout(12000)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    def profile(route):
        res=route.fetch()
        route.fulfill(response=res,json={**res.json(),"name":"Hero"})
    def save(route):
        db.set_settings(route.request.post_data_json)
        route.fulfill(json=db.get_profile()["settings"])
    def model(route):
        key,name=route.request.url.split("/")[-2:]
        route.fulfill(path=str(companions.resource(key,name).path))
    page.route("**/api/profile",profile)
    page.route("**/api/settings",save)
    page.route("**/companions",lambda route:route.fulfill(json=companions.listing()))
    page.route("**/companions/*/*",model)
    page.goto("http://127.0.0.1:8765/")
    page.wait_for_selector("#lesson-options")
    page.locator("#town-portrait canvas[data-ready]").click()
    page.locator("#advice").click()
    assert page.locator("#party-line").inner_text()
    page.wait_for_function("Number(document.querySelector('#mao canvas').dataset.mouth)>.05")
    assert page.locator("#mao canvas").get_attribute("data-lips")=="ParamA"
    page.locator("#wardrobe summary").click()
    page.locator("#actors").select_option(label="Test")
    with page.expect_navigation():
        page.locator("#switch-actor").click()
    page.wait_for_selector("#town-portrait canvas[data-ready]")
    assert page.locator("#mao strong").inner_text()=="Test 先生"
    page.get_by_role("button",name="Party",exact=True).click()
    page.locator("#wardrobe summary").click()
    page.locator("#actors").select_option(label="Mao")
    with page.expect_navigation():
        page.locator("#switch-actor").click()
    page.wait_for_selector("#town-portrait canvas[data-ready]")
    assert companions.selected()["id"]=="mao"
    assert not errors,errors
    browser.close()
    gc.collect()
print("Tap, hint, lip sync, re-imported rig, switching back and unsafe ZIP rejection passed")
