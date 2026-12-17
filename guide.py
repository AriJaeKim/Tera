"""One answer per transaction. Mission completion requires independent recall."""
from contextlib import closing
from functools import lru_cache
import json
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from server import db, jp
from journey import normalize
from syllabus import ARCS, STORY, LEGACY, ROUTE, BY_WORD, COUNTS, WORDS

router = APIRouter(prefix="/lesson")


class Reply(BaseModel):
    rev: int = Field(ge=0)
    text: str = Field(min_length=1,max_length=160)
    assisted: bool = False
    spoken: bool = False


def load(c):
    c.execute("CREATE TABLE IF NOT EXISTS tera_lesson(id INTEGER PRIMARY KEY, data TEXT NOT NULL)")
    row=c.execute("SELECT data FROM tera_lesson WHERE id=1").fetchone()
    s=json.loads(row[0]) if row else {}
    if "arc" not in s:
        # Preserve old counters and credit recognition. Old multiple choice never tested production.
        prior={LEGACY[int(i)].word:min(level,2) for i,level in s.get("levels",{}).items()}
        s.update(arc=0,mission=0,completed=0,skills=prior,queue={},reviews=[],last={},
                 rev=s.get("rev",0),learned=s.get("learned",0),missed=s.get("missed",0))
    return s


def chapter(s):
    return min(s["arc"],len(ARCS)-1)


def gate(s):
    return s["mission"]==len(ARCS[chapter(s)])


def cards(s):
    if gate(s):
        return []
    return ARCS[chapter(s)][s["mission"]]+[BY_WORD[w] for w in s["reviews"]]


def target(s):
    # Rotate between unfinished words before retrying a miss.
    pending=[c for c in cards(s) if s["skills"].get(c.word,0)<3]
    # Weave old memories between new cards instead of a long review at the end.
    if s["rev"]%3==2:
        reviews=[c for c in pending if c.word in s["reviews"]]
        if reviews:
            pending=reviews
    else:
        pending=[c for c in pending if c.word not in s["reviews"]] or pending
    return min(pending,key=lambda c:s["last"].get(c.word,-1))


def decide(s):
    return s["arc"]<len(ARCS) and gate(s)


@lru_cache(maxsize=1024)
def reading(sentence):
    return jp.kanji_to_kana(sentence)


def scenario(s):
    a=chapter(s)
    story=STORY[a]
    section=min(4,5*s["mission"]//len(ARCS[a]))
    team=cards(s)
    fragment=ARCS[a][s["mission"]][-1].word if team else ""
    return dict(request=story["request"].replace("〇",fragment) if team else "",
                reward=story["reward"].replace("〇",fragment) if team else "",
                opening=bool(team) and not s["last"],
                rev=s["rev"],arc=a,mission=s["mission"],route=ROUTE,
                tier=ROUTE[a]["tier"],title=story["title"],beat=story["beats"][section],
                archive=[dict(title=item["title"],beats=item["beats"] if i<s["arc"] else item["beats"][:section+1],
                              ending=item["explain"] if i<s["arc"] else "")
                         for i,item in enumerate(STORY[:a+1])],
                section=section,completed=s["completed"],total=len(WORDS),
                learned=s["learned"],missed=s["missed"],
                mastered=sum(COUNTS[:a])+sum(len(m) for m in ARCS[a][:s["mission"]])+
                    sum(s["skills"].get(c.word)==3 for c in team if c.word not in s["reviews"]),
                team=[dict(word=c.word,level=s["skills"].get(c.word,0),review=c.word in s["reviews"]) for c in team])


def prompt(s):
    p=scenario(s)
    story=STORY[p["arc"]]
    if s["arc"]==len(ARCS):
        return dict(**p,stage=4,location="gate",word="旅",jp=story["explain"],options=[])
    if decide(s):
        return dict(**p,stage=3,location="gate",word=story["title"],jp=story["scene"],
                    ask=story["question"],hint=story["hint"],english=story["english"],options=story["options"])
    c=target(s)
    level=s["skills"].get(c.word,0)
    ex=1 if level>0 and len(c.examples)>1 else 0
    sentence=c.examples[ex]
    options=[]
    if level<2:
        for card in [c,*cards(s)]:
            option=card.kana if level else card.word
            if option not in options and (card==c or card.kana!=c.kana):
                options.append(option)
            if len(options)==3:
                break
    furigana={w:BY_WORD[w].kana for w in options} if p["tier"]=="N5" and level==0 else {}
    return dict(**p,stage=level,location=c.place,word=c.word,kana=c.kana,jp=sentence,furigana=furigana,
                english=c.meaning+" · "+c.translations[ex],
                credit=c.credits[ex] if c.credits else "",options=options,
                hint=c.examples[-1-ex],reading=reading(sentence),
                kana_context=reading(sentence.replace(c.word,"（　）")) if p["tier"]=="N5" and level==0 else "",
                ask=["聞いて、言葉を選ぼう。","どう読む？","読み方をひらがなで書こう。"][level])


def next_mission(s):
    m=s["completed"]
    # Reserve space for first reviews, then revisit older memories when room remains.
    due=sorted((interval>3,when,w) for w,(when,interval) in s["queue"].items() if when<=m)
    s["reviews"]=[w for _,_,w in due[:6]] if not gate(s) else []
    s["last"]={}
    for w in s["reviews"]:
        s["skills"][w]=2


def apply(s,answer):
    if answer.rev!=s["rev"] or s["arc"]>=len(ARCS):
        raise HTTPException(409,"旅の記録が変わりました。")
    p=prompt(s)
    before=(s["arc"],s["mission"])
    stage=p["stage"]
    if stage==3:
        story=STORY[s["arc"]]
        correct=answer.text==story["options"][0]
        feedback=story["explain"] if correct else story["hint"]
        if correct:
            s["arc"]+=1
            if s["arc"]<len(ARCS):
                s["mission"]=0
                next_mission(s)
    else:
        w=p["word"]
        text=normalize(answer.text)
        valid={p["kana"]}
        if stage<2 or answer.spoken:
            valid.update([w,normalize(p["jp"]),normalize(p["reading"])])
        correct=text in valid
        feedback=w+"（"+p["kana"]+"）"
        s["last"][w]=s["rev"]
        if correct and not answer.assisted:
            s["skills"][w]=stage+1
        elif not correct:
            s["skills"][w]=max(0,stage-1)
            s["queue"].pop(w,None)
        if all(s["skills"].get(c.word)==3 for c in cards(s)):
            s["completed"]+=1
            for c in cards(s):
                interval=min(64,s["queue"].get(c.word,(0,1))[1]*3)
                s["queue"][c.word]=[s["completed"]+interval,interval]
                del s["skills"][c.word]
            s["mission"]+=1
            next_mission(s)
    s["rev"]+=1
    s["learned" if correct else "missed"]+=1
    return dict(correct=correct,feedback=feedback,advanced=before!=(s["arc"],s["mission"]),next=prompt(s))


@router.get("")
def lesson():
    with closing(db._conn()) as c, c:
        return prompt(load(c))


@router.get("/preview")
def preview(arc: int=0, mission: int=0, index: int=0, stage: int=0):
    """Create a disposable prompt from the curriculum without opening a learner DB."""
    if not 0<=arc<len(ARCS) or not 0<=mission<len(ARCS[arc]) or not 0<=stage<=3:
        raise HTTPException(422,"Unknown scene")
    team=ARCS[arc][mission]
    if not 0<=index<len(team):
        raise HTTPException(422,"Unknown word")
    if stage==3:
        mission=len(ARCS[arc])
    s=dict(arc=arc,mission=mission,rev=0,learned=0,missed=0,reviews=[],last={},
           skills={c.word:3 if i<index else stage if i==index else 0 for i,c in enumerate(team)},
           completed=sum(map(len,ARCS[:arc]))+mission)
    return dict(**prompt(s),preview=True,index=index)


@router.post("")
def reply(answer: Reply):
    with closing(db._conn()) as c, c:
        c.execute("BEGIN IMMEDIATE")
        s=load(c)
        result=apply(s,answer)
        c.execute("INSERT OR REPLACE INTO tera_lesson VALUES(1,?)",(json.dumps(s,ensure_ascii=False),))
        return result
