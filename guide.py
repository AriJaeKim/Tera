"""Host-shared, attempt-based practice. A word progresses from context to recall."""
from contextlib import closing
import json
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from server import db
from journey import normalize

router = APIRouter(prefix="/lesson")
# place, word, reading, meaning, utterance, kana, translation, prompt, distractors
deck = [
 ("child","橋","はし","bridge","橋を渡ろう。","はしをわたろう","Let's cross the bridge.","What are we crossing?",["river","forest"]),
 ("store","水","みず","water","水をください。","みずをください","Water, please.","What are you asking for?",["tea","medicine"]),
 ("inn","部屋","へや","room","部屋はありますか？","へやはありますか","Do you have a room?","What do you need at the inn?",["a map","breakfast"]),
 ("gate","道","みち","path","この道ですか？","このみちですか","Is this the right path?","What are you checking?",["time","price"]),
 ("chest","鍵","かぎ","key","鍵を見つけた！","かぎをみつけた","I found the key!","What did we find?",["coin","ticket"]),
 ("store","薬","くすり","medicine","薬はありますか？","くすりはありますか","Do you have medicine?","What do you want to buy?",["a sword","tea"]),
 ("inn","朝ご飯","あさごはん","breakfast","朝ご飯は何時ですか？","あさごはんはなんじですか","What time is breakfast?","Which meal are you asking about?",["lunch","dinner"]),
 ("child","手紙","てがみ","letter","手紙を届けます。","てがみをとどけます","I'll deliver the letter.","What will you deliver?",["medicine","flowers"]),
 ("gate","森","もり","forest","森に行きたいです。","もりにいきたいです","I want to go to the forest.","Where do you want to go?",["town","mountain"]),
 ("chest","宝物","たからもの","treasure","宝物を探そう。","たからものをさがそう","Let's look for treasure.","What should we look for?",["a bridge","a room"]),
 ("inn","泊まる","とまる","stay overnight","ここに泊まる？","ここにとまる","Shall we stay here overnight?","What does your companion suggest?",["buy food","set out"]),
 ("store","買う","かう","buy","何を買う？","なにをかう","What will you buy?","Which action is she asking about?",["sell","give"]),
 ("child","待つ","まつ","wait","ここで待つね。","ここでまつね","I'll wait here.","What will your companion do?",["go home","run away"]),
 ("gate","開ける","あける","open","門を開けるよ。","もんをあけるよ","I'll open the gate.","What will the guard do?",["close","repair"]),
 ("chest","見せる","みせる","show","地図を見せるね。","ちずをみせるね","I'll show you the map.","What will she do with the map?",["hide","sell"]),
]

class Reply(BaseModel):
    rev: int = Field(ge=0)
    text: str = Field(min_length=1,max_length=160)

def load(c):
    c.execute("CREATE TABLE IF NOT EXISTS tera_lesson(id INTEGER PRIMARY KEY, data TEXT NOT NULL)")
    row=c.execute("SELECT data FROM tera_lesson WHERE id=1").fetchone()
    return json.loads(row[0]) if row else dict(rev=0,levels={},due={},learned=0,missed=0)

def prompt(s):
    rev=s["rev"]
    available=[i for i in range(len(deck)) if s["due"].get(str(i),0)<=rev]
    # Prioritize recent slips, then introduce a new word or revisit the oldest one.
    i=min(available or range(len(deck)),key=lambda n:(
        0 if s["levels"].get(str(n))==0 else 1,
        s["due"].get(str(n),rev+1),n))
    level=s["levels"].get(str(i),0)
    location,word,kana,meaning,jp,reading,en,ask,wrong=deck[i]
    if level==0:
        options=[meaning,*wrong]
    elif level==1:
        options=[deck[k%len(deck)][2] for k in (i,i+4,i+7)]
        ask="How do you read "+word+"?"
    else:
        options=[deck[k%len(deck)][1] for k in (i,i+3,i+8)]
        ask="Say the phrase or choose the missing word."
    return dict(rev=rev,stage=min(2,level),location=location,word=word,kana=kana,meaning=meaning,
                jp=jp,en=en,ask=ask,options=options,learned=s["learned"],missed=s["missed"],index=i)

@router.get("")
def lesson():
    with closing(db._conn()) as c, c:
        return prompt(load(c))

@router.post("")
def reply(answer: Reply):
    with closing(db._conn()) as c, c:
        c.execute("BEGIN IMMEDIATE")
        s=load(c)
        if s["rev"]!=answer.rev:
            raise HTTPException(409,"Continue from the latest lesson")
        p=prompt(s)
        i=p["index"]
        location,word,kana,meaning,jp,reading,en,*_=deck[i]
        correct=normalize(answer.text) in {word,kana,normalize(jp),reading}
        if p["stage"]==0 and answer.text==meaning:
            correct=True
        key=str(i)
        level=min(4,s["levels"].get(key,0)+1) if correct else 0
        s["levels"][key]=level
        s["rev"]+=1
        s["due"][key]=s["rev"]+[2,4,8,16,32][level]
        s["learned" if correct else "missed"]+=1
        c.execute("INSERT OR REPLACE INTO tera_lesson VALUES(1,?)",(json.dumps(s),))
        return dict(correct=correct,next=prompt(s))
