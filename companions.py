"""Import the runtime assets of a trusted, user-supplied Cubism 3/4 ZIP."""
import hashlib, json, re, struct
from pathlib import Path
from zipfile import ZipFile, BadZipFile
from fastapi import APIRouter, HTTPException, UploadFile, Form
from fastapi.responses import FileResponse
from server import db

router = APIRouter(prefix="/companions")
LIMIT = 96 * 1024 * 1024
BUILTIN = dict(id="mao", name="Mao", url="/live2d-models/mao_pro/runtime/mao_pro.model3.json")

def directory():
    return Path(db.DB_PATH).parent / "companions"

def roster():
    return [BUILTIN]+[json.loads(p.read_text("utf8")) for p in sorted(directory().glob("*/actor.json"))]

def selected():
    saved=db.get_setting("tera_actor","mao")
    return next((a for a in roster() if a["id"]==saved),BUILTIN)

@router.get("")
def listing():
    return dict(actors=roster(),active=selected()["id"])

def check(condition):
    if not condition:
        raise ValueError("Invalid Cubism package")

def unpack(z):
    entries=z.infolist()
    check(len(entries)<=700 and sum(f.file_size for f in entries)<=LIMIT)
    manifests=[f for f in entries if f.filename.endswith(".model3.json") and "__MACOSX/" not in f.filename]
    check(len(manifests)==1 and manifests[0].file_size<1024*1024)
    root=manifests[0].filename.rpartition("/")[0]
    obj=json.loads(z.read(manifests[0]))
    check(obj["Version"]==3)
    refs=obj["FileReferences"]
    assets={}
    paths={}
    pixel_count=0
    def asset(path,ext):
        nonlocal pixel_count
        check(isinstance(path,str) and path.endswith(ext) and not re.search(r"[:\\?#]|(^|/)\.\.(/|$)",path))
        key=(root+"/" if root else "")+path.removeprefix("./")
        if key in paths:
            return paths[key]
        data=z.read(key)
        if ext==".moc3":
            check(data.startswith(b"MOC3"))
        elif ext==".png":
            check(data.startswith(b"\x89PNG\r\n\x1a\n"))
            width,height=struct.unpack(">II",data[16:24])
            pixel_count+=width*height
            check(0<width<=8192 and 0<height<=8192 and pixel_count<=67108864)
        else:
            check(len(data)<8*1024*1024 and isinstance(json.loads(data),dict))
        filename=str(len(assets))+ext
        assets[filename]=data
        paths[key]=filename
        return filename
    check(0<len(refs["Textures"])<=8)
    clean={"Moc":asset(refs["Moc"],".moc3"),"Textures":[asset(f,".png") for f in refs["Textures"]]}
    for key,suffix in [("Physics",".physics3.json"),("Pose",".pose3.json")]:
        if refs.get(key):
            clean[key]=asset(refs[key],suffix)
    if refs.get("Expressions"):
        clean["Expressions"]=[dict(Name=str(i),File=asset(e["File"],".exp3.json"))
                              for i,e in enumerate(refs["Expressions"][:24])]
    motions=refs.get("Motions",{})
    if motions:
        clean["Motions"]={}
        for key in ("Idle","TapBody","Tap","Flick","Flic",""):
            if key in motions:
                clean["Motions"][key]=[dict(File=asset(m["File"],".motion3.json")) for m in motions[key][:8]]
    groups=[g for g in obj.get("Groups",[]) if g.get("Name") in ("LipSync","EyeBlink")
            and isinstance(g.get("Ids"),list) and all(isinstance(v,str) for v in g["Ids"])]
    assets["model.model3.json"]=json.dumps(dict(Version=3,FileReferences=clean,Groups=groups)).encode()
    return assets

@router.post("")
def upload(model: UploadFile, name: str=Form(...)):
    if not re.fullmatch(r"[A-Za-zぁ-んァ-ヶ一-龯ー]{1,20}",name) or name=="Mao":
        raise HTTPException(422,"Choose a unique name of 1–20 letters, without spaces.")
    if model.size and model.size>LIMIT:
        raise HTTPException(413,"Use a ZIP smaller than 96 MiB.")
    try:
        with ZipFile(model.file) as z:
            assets=unpack(z)
    except (BadZipFile,ValueError,KeyError,IndexError,TypeError,AttributeError,RuntimeError,struct.error,RecursionError):
        raise HTTPException(422,"Use one complete .model3.json runtime folder, including the .moc3 and PNG textures.")
    digest=hashlib.sha256(name.encode())
    for data in assets.values():
        digest.update(data)
    key=digest.hexdigest()[:24]
    actor=dict(id=key,name=name,url=f"/companions/{key}/model.model3.json")
    if any(a["name"]==name and a["id"]!=key for a in roster()):
        raise HTTPException(409,"That name is already in the party.")
    folder=directory()/key
    folder.mkdir(parents=True,exist_ok=True)
    for filename,data in assets.items():
        (folder/filename).write_bytes(data)
    (folder/"actor.json").write_text(json.dumps(actor),encoding="utf8")
    return actor

@router.get("/{key}/{filename}")
def resource(key:str,filename:str):
    if not re.fullmatch("[0-9a-f]{24}",key) or not re.fullmatch(r"(model\.model3\.json|\d+\.(moc3|png|[a-z0-9]+\.json))",filename):
        raise HTTPException(404)
    path=directory()/key/filename
    if not path.is_file():
        raise HTTPException(404)
    return FileResponse(path,headers={"X-Content-Type-Options":"nosniff"})
