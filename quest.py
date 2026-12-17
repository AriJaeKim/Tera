"""One co-op save per Kaiwa database. A turn commits only at the revision the player saw."""
from contextlib import closing
import json
from pathlib import Path
import subprocess

def resolve(s, action):
    payload = {k:s[k] for k in ("hp","enemy","mana","bond")}
    payload.update(action=action, maxhp=view(s)["maxhp"])
    result=subprocess.run(["node",str(Path(__file__).with_name("battle.mjs")),json.dumps(payload)],
                          capture_output=True,check=True,timeout=5,creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
    effects=json.loads(result.stdout)
    hits=effects.pop("hits")
    s.update(effects)
    return sum(hits)

from typing import Literal
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from server import db, jp
from journey import normalize

router = APIRouter(prefix="/quest")
chapters = [
    ("Lantern Wood", "Ember fox", 10, [
        ("火","ひ","fire","火を消して！","Put out the fire!"),
        ("森","もり","forest","森を守ろう。","Let's protect the forest."),
        ("道","みち","path","この道を行こう。","Let's take this path."),
        ("光","ひかり","light","光が見える。","I can see a light.")]),
    ("Hollow Keep", "Iron warden", 11, [
        ("剣","けん","sword","剣を抜いて！","Draw your sword!"),
        ("盾","たて","shield","盾を使って！","Use your shield!"),
        ("鍵","かぎ","key","鍵を探そう。","Let's look for the key."),
        ("門","もん","gate","門を開けて！","Open the gate!")]),
    ("Moonfall Peak", "Eclipse wyrm", 15, [
        ("竜","りゅう","dragon","竜が来る！","The dragon is coming!"),
        ("風","かぜ","wind","風が強い。","The wind is strong."),
        ("月","つき","moon","月が赤い。","The moon is red."),
        ("空","そら","sky","空を見て！","Look at the sky!")]),
]

class Move(BaseModel):
    rev: int = Field(ge=0)
    action: Literal["pact","blade","strike","ward","burst","echo","potion","rest","charm","enter","retry","again","offer","chest","buy","inn","errand"]
    answer: str = Field(default="",max_length=120)

def new_game():
    return dict(rev=0,phase="intro",chapter=0,hp=12,mana=1,potions=1,bond="",relic="",
                enemy=chapters[0][2],turn=0,known=[],xp=0,shrines=[],last=None,
                combo=0,coins=6,chest=False,errands=[])

def load(c):
    c.execute("CREATE TABLE IF NOT EXISTS tera_save(id INTEGER PRIMARY KEY, body TEXT NOT NULL)")
    row=c.execute("SELECT body FROM tera_save WHERE id=1").fetchone()
    return {**new_game(), **json.loads(row[0])} if row else new_game()

def threat(s):
    return ((1,0,3,1),(2,0,4,2),(2,1,0,6))[s["chapter"]][s["turn"]%4]

def view(s):
    area, foe, maxhp, deck=chapters[s["chapter"]]
    return dict(**s,area=area,foe=foe,maxEnemy=maxhp,deck=deck,attack=threat(s),
                maxhp=16 if s["relic"]=="charm" else 12,
                locations=[a[0] for a in chapters])

def fight(s, move):
    action=move.action
    chapter=s["chapter"]
    slot=s["turn"]%4
    word,kana,_,example,_=chapters[chapter][3][slot]
    if action=="burst" and s["mana"]<2:
        raise HTTPException(409,"Need two mana")
    if action=="echo" and s["combo"]<2:
        raise HTTPException(409,"Read two runes in a row first")
    if not move.answer.strip():
        raise HTTPException(422,"Missing reading")
    correct=normalize(move.answer) in {kana,word,normalize(example),normalize(jp.kanji_to_kana(example))}
    incoming=threat(s)
    hit=0
    earned=0
    if correct:
        hit=resolve(s,action)
        s["combo"]=0 if action=="echo" else min(2,s["combo"]+1)
        if action=="ward":
            incoming=0
        if word not in s["known"]:
            s["known"].append(word)
            earned=10
            s["coins"]+=2
    else:
        incoming+=1
        s["combo"]=0
    if not s["enemy"]:
        incoming=0
        earned+=20
        s["phase"]=("fox","camp","victory")[chapter]
    s["hp"]=max(0,s["hp"]-incoming)
    if not s["hp"]:
        s["phase"]="fallen"
    s["xp"]+=earned
    s["last"]=dict(slot=slot,hit=hit,loss=incoming,correct=correct,earned=earned)
    s["turn"]+=1

def advance(s,m):
    a=m.action
    phase=s["phase"]
    if phase=="victory" and a=="again":
        return dict(new_game(),rev=s["rev"])
    if a=="chest" and not s["chest"]:
        s.update(chest=True,coins=s["coins"]+8)
        return s
    if a=="errand" and s["chapter"] not in s["errands"]:
        if normalize(m.answer)!=["もり","かぎ","つき"][s["chapter"]]:
            raise HTTPException(422,"Try the villager's request again")
        s["errands"].append(s["chapter"])
        s["coins"]+=5
        return s
    if a=="buy" and s["coins"]>=5:
        s.update(coins=s["coins"]-5,potions=s["potions"]+1)
        return s
    if a=="inn" and s["coins"]>=3 and 0<s["hp"]<view(s)["maxhp"]:
        s.update(coins=s["coins"]-3,hp=view(s)["maxhp"])
        return s
    s["last"]=None
    if a=="offer" and phase in ("intro","battle") and s["chapter"] not in s["shrines"]:
        word,kana,_,_,_=chapters[s["chapter"]][3][3]
        if normalize(m.answer) not in {word,kana}:
            raise HTTPException(422,"Read the shrine inscription again")
        s["shrines"].append(s["chapter"])
        s["potions"]+=1
    elif phase=="intro" and a=="enter":
        s["phase"]="battle"
    elif phase=="battle" and a in ("strike","ward","burst","echo"):
        fight(s,m)
    elif phase=="battle" and a=="potion" and s["potions"] and s["hp"]<view(s)["maxhp"]:
        s["potions"]-=1
        resolve(s,"potion")
    elif (phase=="fox" and a in ("pact","blade")) or (phase=="camp" and a in ("rest","charm")):
        if phase=="fox":
            s["bond"]=a
        else:
            s["relic"]=a
        s["chapter"]+=1
        s["hp"]=view(s)["maxhp"] if a=="rest" else min(view(s)["maxhp"],s["hp"]+4)
        s.update(phase="battle",enemy=chapters[s["chapter"]][2],turn=0,combo=0,mana=1,potions=s["potions"]+1)
    elif phase=="fallen" and a=="retry":
        s.update(phase="battle",hp=view(s)["maxhp"],combo=0,mana=1,potions=1,enemy=chapters[s["chapter"]][2],turn=0)
    else:
        raise HTTPException(409,"That move is unavailable")
    return s

@router.get("")
def status():
    with closing(db._conn()) as c, c:
        return view(load(c))

@router.post("")
def move(m: Move):
    with closing(db._conn()) as c, c:
        c.execute("BEGIN IMMEDIATE")
        s=load(c)
        if s["rev"]!=m.rev:
            raise HTTPException(409,"The party has moved on")
        s=advance(s,m)
        s["rev"]+=1
        c.execute("INSERT OR REPLACE INTO tera_save VALUES(1,?)",(json.dumps(s,ensure_ascii=False),))
        return view(s)
