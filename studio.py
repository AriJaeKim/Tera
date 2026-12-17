import io, os, sys, wave, threading, json, subprocess
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "Kaiwa"))
os.environ["KAIWA_OLLAMA_URL"] = "http://127.0.0.1:11439"
os.environ["PATH"] = str(ROOT / "runtime/Release") + os.pathsep + os.environ["PATH"]

import numpy as np
import pyopenjtalk
from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, HTMLResponse, Response
from fastapi.staticfiles import StaticFiles
from server import main, db, tts, prompts

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
owner = dns = ""
try:
    status = json.loads(subprocess.check_output(["tailscale","status","--json"], timeout=6))
    owner = status["User"][str(status["Self"]["UserID"])]["LoginName"]
    dns = status["Self"]["DNSName"].rstrip(".") + ":8445"
except (OSError, subprocess.SubprocessError, KeyError):
    pass

@app.middleware("http")
async def private(request: Request, next_handler):
    host = request.headers.get("host","")
    local = host in ("127.0.0.1:8765", "localhost:8765")
    remote = owner and host == dns and unquote(request.headers.get("tailscale-user-login","")) == owner
    origin = request.headers.get("origin")
    if not (local or remote) or (origin and urlsplit(origin).netloc != host):
        return Response(status_code=403)
    return await next_handler(request)

@app.get("/api/setup/phone")
def phone():
    return {"installed":bool(dns), "running":bool(owner), "url":"https://" + dns if owner else None}

lock = threading.Lock()
def speak(text, voice="", speed=1, intonation=1):
    with lock:
        samples, rate = pyopenjtalk.tts(tts._clean(text)[:500] or "はい",
                                        speed=max(.5,min(2.,speed)))
    data = io.BytesIO()
    with wave.open(data,"wb") as w:
        w.setparams((1,2,rate,0,"NONE",""))
        w.writeframes(np.clip(samples,-32768,32767).astype("<i2").tobytes())
    return data.getvalue()

tts.synthesize = speak
tts.engine_up = lambda prefix: False
main.llm.PREFERRED.insert(0, "qwen2.5:1.5b")
tts.default_voice = lambda: "local:mei"
tts.list_voices = lambda: [{"id":"local:mei","label":"Mei · Japanese","engine":"Open JTalk"}]
original_prompt = prompts.tutor_system_prompt
def tutor(profile, mode, *args):
    system = original_prompt(profile, mode, *args).replace("Kaiwa (カイワ)", "Mao (まお)")
    if mode == "free_chat":
        system += "\nYou are Mao, a cheerful Japanese tutor. Give a tiny everyday mission. Use one useful word written in kanji in a short sentence, then ask the learner to use it. Reuse their recent vocabulary. Never give the answer before they try."
    return system
prompts.tutor_system_prompt = tutor

@app.get("/")
def home():
    html = (ROOT/"Kaiwa/web/index.html").read_text("utf8")
    scripts = "".join(f'<script src="/studio/{name}"></script>' for name in files)
    return HTMLResponse(html.replace("</body>",scripts+"</body>").replace("/static/app.js","/teacher.js"))

@app.get("/teacher.js")
def teacher():
    js = (ROOT/"Kaiwa/web/app.js").read_text("utf8")
    a = js.index('    $("#health").innerHTML =')
    b = js.index("  } catch",a)
    js = js[:a] + """    $("#health").innerHTML = dot(h.llm_ready) + " " + llmLabel + "<br>" +
      dot(h.whisper) + " Whisper<br>" + dot(true) + " Open JTalk";
""" + js[b:]
    return Response(js,media_type="application/javascript")

files = {"core.js":"VT/frontend/libs/live2dcubismcore.min.js",
         "pixi.js":"node_modules/pixi.js/dist/browser/pixi.min.js",
         "live.js":"node_modules/pixi-live2d-display/dist/cubism4.min.js",
         "stage.js":"stage.js"}

@app.get("/studio/{name}")
def studio(name:str):
    return FileResponse(ROOT/files[name]) if name in files else Response(status_code=404)

@app.get("/cast")
def cast():
    return json.loads((ROOT/"VT/model_dict.json").read_text("utf8"))

app.mount("/live2d-models",StaticFiles(directory=ROOT/"VT/live2d-models"))
app.mount("/",main.app)
