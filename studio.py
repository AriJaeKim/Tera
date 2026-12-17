import io, os, sys, wave, threading, json, subprocess
from functools import lru_cache
import re
import requests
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
import journey
import quest
import companions
import guide
import memories
import colibri
colibri.install()

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.include_router(journey.router)
app.include_router(quest.router)
app.include_router(companions.router)
app.include_router(guide.router)
app.include_router(memories.router)

@app.get("/landscape/{chapter}")
def landscape(chapter: int):
    names = ["painting-valley-night-sky. 2.jpeg","moon-over-mountain.jpeg",
             "night-landscape-grass-moon.jpeg"]
    if not 0 <= chapter < len(names):
        return Response(status_code=404)
    return FileResponse(ROOT/"VT/backgrounds"/names[chapter])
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

tts.ENGINES = {"vv": ("VOICEVOX", "http://127.0.0.1:50139")}
voices = {"vv:8": "春日部つむぎ", "vv:2": "四国めたん", "vv:3": "ずんだもん",
          "vv:10": "雨晴はう", "vv:14": "冥鳴ひまり"}
lock = threading.Lock()

@lru_cache(maxsize=48)
def neural(text, voice, speed, intonation):
    return tts._vv_engine(tts.ENGINES["vv"][1], text, int(voice[3:]), speed, intonation)

def speak(text, voice="vv:8", speed=1, intonation=1):
    text = tts._clean(text)[:500] or "はい"
    speed = max(.5, min(2., speed))
    if voice in voices:
        try:
            return neural(text, voice, speed, max(0, min(2., intonation)))
        except requests.RequestException:
            pass
    with lock:
        samples, rate = pyopenjtalk.tts(text, speed=speed)
    data = io.BytesIO()
    with wave.open(data,"wb") as w:
        w.setparams((1,2,rate,0,"NONE",""))
        w.writeframes(np.clip(samples,-32768,32767).astype("<i2").tobytes())
    return data.getvalue()

tts.synthesize = speak
main.llm.PREFERRED.insert(0, "qwen2.5:1.5b")
tts.default_voice = lambda: "vv:8"
tts.list_voices = lambda: [dict(id=k, label=v, engine="VOICEVOX") for k,v in voices.items()] + [
    dict(id="local:mei", label="Mei", engine="Open JTalk")]
original_prompt = prompts.tutor_system_prompt
def tutor(profile, mode, *args):
    if mode=="roleplay" and args and isinstance(args[0],dict):
        level=re.search(r"JLPT (N[1-5])レベル",str(args[0].get("description","")))
        if level:
            profile=dict(profile,jlpt_level=level[1])
    system = original_prompt(profile, mode, *args).replace("Kaiwa (カイワ)", companions.selected()["name"])
    if mode in ("free_chat","roleplay"):
        system += "\n日本語だけで話してください。英訳やローマ字は使わず、困ったら短いやさしい例や言い換えで助けてください。"
    if mode == "free_chat":
        system += "\nYou are a cheerful Japanese tutor. Give a tiny everyday mission. Use one useful word written in kanji in a short sentence, then ask the learner to use it. Reuse their recent vocabulary. Never give the answer before they try."
    return memories.Dialogue(system) if mode in ("free_chat","roleplay") else system
prompts.tutor_system_prompt = tutor

original_stream = main.llm.chat_stream

def remembered_stream(messages, cfg, *args, **kwargs):
    return original_stream(memories.enrich(messages,cfg),cfg,*args,**kwargs)

main.llm.chat_stream = remembered_stream

@app.get("/")
def home():
    html = (ROOT/"Kaiwa/web/index.html").read_text("utf8")
    scripts = "".join(f'<script src="/studio/{name}"></script>' for name in files)
    for old, new in [("Kaiwa 会話", "Tera"), ("カイワ Kaiwa","まお先生"), ("カイワ","まお"),
                     ('content="Kaiwa"', 'content="Tera"'), ("<span>Kaiwa</span>", "<span>Tera</span>"),
                     ("with Kaiwa", "with Mao"), ("tutor, Kaiwa","tutor, Mao"),
                     ("Welcome to Kaiwa","Welcome to Tera"), ("Kaiwa needs","Tera needs"),
                     ("should Kaiwa call","should Mao call"), ("Kaiwa writes","Mao writes"),
                     ("Kaiwa picks","Mao picks"), ("helps Kaiwa","helps Mao"),
                     ("Ready to practice some Japanese?", "Tera · Japanese with Mao"),
                     ('/static/manifest.json','/tera.webmanifest')]:
        html = html.replace(old, new)
    html = html.replace("</head>", '<link rel="stylesheet" href="/studio/journey.css"><link rel="stylesheet" href="/studio/campaign.css"></head>')
    for label, ja in zip(("Home","Review","My Words","Dictionary","Progress","Settings"),
                         ("里","復習","単語帳","辞書","進み具合","設定")):
        html = html.replace(f"<em>{label}</em>",f"<em>{ja}</em>")
    actor = companions.selected()["name"]
    html = html.replace("Mao", actor).replace("まお先生", actor)
    return HTMLResponse(html.replace("</body>",scripts+"</body>").replace("/static/app.js","/teacher.js"))

@app.get("/tera.webmanifest")
def manifest():
    data = json.loads((ROOT/"Kaiwa/web/manifest.json").read_text("utf8"))
    data.update(name="Tera — Japanese adventure", short_name="Tera")
    return Response(json.dumps(data), media_type="application/manifest+json")

@app.get("/teacher.js")
def teacher():
    js = (ROOT/"Kaiwa/web/app.js").read_text("utf8")
    a = js.index('    $("#health").innerHTML =')
    b = js.index("  } catch",a)
    js = js[:a] + """    $("#health").innerHTML = dot(h.llm_ready) + " " + llmLabel + "<br>" +
      dot(h.whisper) + " Whisper<br>" + dot(h.voicevox) + (h.voicevox ? " VOICEVOX" : " Open JTalk fallback");
""" + js[b:]
    name = companions.selected()["name"]
    js = js.replace("Kaiwa is ", name+" is ").replace("カイワです", ("まお" if name=="Mao" else name)+"です")
    js = js.replace("カイワ Kaiwa","まお先生").replace("Kaiwa 会話","Tera").replace("Kaiwa (run.sh)","Tera (Start.cmd)").replace("Kaiwa runs", "Tera runs")
    js = js.replace("v.silence >= 1200", "v.silence >= 850")
    js = js.replace('state.audio.play().catch(() => {});','trackSpeech(state.audio); state.audio.play().catch(() => {});')
    js = js.replace("call.audio.src = SILENT_WAV", "trackSpeech(call.audio); call.audio.src = SILENT_WAV")
    js = js.replace('v.voices.some(x => x.engine === "AivisSpeech")', 'true')
    js = js.replace("まお先生",name)
    return Response(js,media_type="application/javascript")

files = {"core.js":"VT/frontend/libs/live2dcubismcore.min.js",
         "pixi.js":"node_modules/pixi.js/dist/browser/pixi.min.js",
         "live.js":"node_modules/pixi-live2d-display/dist/cubism4.min.js",
         "sound.js":"sound.js", "journey.js":"journey.js", "spirits.js":"spirits.js",
         "roam.js":"roam.js","guide.js":"guide.js","village.js":"village.js","campaign.js":"campaign.js","memory.js":"memory.js","party.js":"party.js", "stage.js":"stage.js"}

@app.get("/studio/{name}")
def studio(name:str):
    if name in ("traveler.vrm","traveler.vrma"):
        return FileResponse(ROOT/"assets"/"elnath"/name,media_type="model/gltf-binary")
    if name in ("GLTFLoader.js","BufferGeometryUtils.js"):
        folder="loaders" if name=="GLTFLoader.js" else "utils"
        source=(ROOT/"node_modules/three/examples/jsm"/folder/name).read_text("utf8")
        source=source.replace("from 'three'","from './three.module.min.js'").replace("../utils/BufferGeometryUtils.js","./BufferGeometryUtils.js")
        return Response(source,media_type="application/javascript")
    if name in ("leaves.png","stone.png","roof.png","timber.png","water.png","meadow.png","plaster.png"):
        return FileResponse(ROOT/"assets"/"elnath"/name,media_type="image/png")
    if name=="town.png":
        return FileResponse(ROOT/"assets"/name,media_type="image/png")
    if name in ("valley.js","town.js","lands.js","worldclock.js","traveler.js"):
        return FileResponse(ROOT/name,media_type="application/javascript")
    if name in ("three.module.min.js","three.core.min.js"):
        return FileResponse(ROOT/"node_modules/three/build"/name,media_type="application/javascript")
    if name in ("journey.css", "campaign.css"):
        return FileResponse(ROOT/name)
    return FileResponse(ROOT/files[name]) if name in files else Response(status_code=404)

@app.get("/cast")
def cast():
    return json.loads((ROOT/"VT/model_dict.json").read_text("utf8"))

app.mount("/live2d-models",StaticFiles(directory=ROOT/"VT/live2d-models"))
app.mount("/",main.app)
