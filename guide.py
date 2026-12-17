"""One answer per transaction. Mission completion requires independent recall."""
from contextlib import closing
from functools import lru_cache
import json
import time
from typing import Literal
import encounters
import episodes
import vocabulary
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from server import db, jp
from journey import normalize
from syllabus import ARCS, STORY, LEGACY, ROUTE, BY_WORD, COUNTS, WORDS, LEVEL, ROOT

router = APIRouter(prefix="/lesson")


PLACES=[line.split("|") for line in (ROOT/"places.txt").read_text("utf8").splitlines()]
GRAMMAR=[line.split("|") for line in (ROOT/"grammar.txt").read_text("utf8").splitlines()]
assert len(GRAMMAR)==len(ARCS) and all(len(row)==7 for row in GRAMMAR)
LISTENING=[line.split("|") for line in (ROOT/"listening.txt").read_text("utf8").splitlines()]
ORDER=[line.split("|") for line in (ROOT/"order.txt").read_text("utf8").splitlines()]
assert len(LISTENING)==len(ORDER)==len(ARCS)
assert all(len(row)==7 for row in LISTENING) and all(len(row)==5 for row in ORDER)
SCENES=json.loads((ROOT/"party.json").read_text("utf8"))
assert len(SCENES)==len(ARCS)
assert len(PLACES)==len(ARCS) and all(len(row)==9 for row in PLACES)
INTERVALS=(600,86400,604800,2592000,7776000)


class Reply(BaseModel):
    rev: int = Field(ge=0)
    text: str = Field(min_length=1,max_length=300)
    lex_id: int | None = None
    skill: Literal["strike","ward","burst","potion"]="strike"
    assisted: bool = False
    spoken: bool = False
    trial_word: str | None = Field(default=None,max_length=160)


def load(c):
    c.execute("CREATE TABLE IF NOT EXISTS tera_lesson(id INTEGER PRIMARY KEY, data TEXT NOT NULL)")
    row=c.execute("SELECT data FROM tera_lesson WHERE id=1").fetchone()
    s=json.loads(row[0]) if row else {}
    if "arc" not in s:
        # Preserve old counters and credit recognition. Old multiple choice never tested production.
        prior={LEGACY[int(i)].word:min(level,2) for i,level in s.get("levels",{}).items()}
        s.update(arc=0,mission=0,completed=0,skills=prior,queue={},reviews=[],last={},
                 rev=s.get("rev",0),learned=s.get("learned",0),missed=s.get("missed",0))
    s.setdefault("dialogue",{})
    s.setdefault("party",encounters.party())
    s.setdefault("visits",{})
    s.setdefault("field",0)
    s.setdefault("calendar",{})
    # Backfill the words in already completed volumes for saves made before timed reviews.
    if "clock_version" not in s:
        for w in s["queue"]:
            s["calendar"].setdefault(w,[0,0])
        s["clock_version"]=1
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
    if not pending:
        return cards(s)[s["party"]["turn"]%len(cards(s))]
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


def members(s):
    result=["mage"]
    if s["arc"]>0 or s["field"]>=2:
        result.append("scout")
    if s["arc"]>3 or "3" in s["dialogue"]:
        result.append("guard")
    return result


def remember(s,w,now):
    when,rank=s["calendar"].get(w,[0,-1])
    if now>=when:
        rank=min(len(INTERVALS)-1,rank+1)
        s["calendar"][w]=[int(now)+INTERVALS[rank],rank]


def remaining(s):
    tier=5-chapter(s)//3
    return [(date,w) for w,(date,rank) in s["calendar"].items() if rank<3 and LEVEL[w]==tier]


def scenario(s):
    a=chapter(s)
    story=STORY[a]
    section=min(4,5*s["mission"]//len(ARCS[a]))
    team=cards(s)
    fragment=ARCS[a][s["mission"]][-1].word if team else ""
    place=PLACES[a]
    fight=encounters.view(s,a,len(ARCS[a]),len(ARCS[a][s["mission"]])) if team else None
    history=[dict(speaker=SCENES[int(k)][0],line=SCENES[int(k)][1],
                  answer=SCENES[int(k)][2+v*2],reply=SCENES[int(k)][3+v*2]) for k,v in s["dialogue"].items()]
    retained=sum(rank>=3 for _,rank in s["calendar"].values())
    log=s.get("episodes",{})
    history.extend(episodes.history(log,limit=3))
    vocab_retained=len(s.get("vocab_later",[]))
    vocab_seen=vocab_retained+sum(map(len,s.get("vocab_due",{}).values()))
    return dict(conversations=len(log),vocab_seen=vocab_seen,vocab_retained=vocab_retained,vocab_total=len(vocabulary.BANK),retained=retained,finished=s["arc"]==len(ARCS),crew=members(s),history=history,visits=s.get("visits",{}),atlas=[row[0] for row in PLACES],
                support=s["party"].get("support","mage"),fight=fight,place=place[0],objects=place[2:7:2],field=s["field"],
                treasures=[row[7] for row in PLACES[:s["arc"]]],request=story["request"].replace("〇",fragment) if team else "",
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


def trial_prompt(p,pending,cursor):
    date,w=pending[0] if pending[0][0]<=time.time() else pending[cursor%len(pending)]
    c=BY_WORD[w]
    return dict(**p,stage=2,location=c.place,word=w,kana=c.kana,jp=c.examples[-1],options=[],
                english=c.meaning+" · "+c.translations[-1],hint=c.examples[0],reading=reading(c.examples[-1]),
                ask="もう一度、読めるかな？",trial=len(pending),due=date,credit=c.credits[-1] if c.credits else "")


def skill_prompt(p,stage):
    if stage==9:
        speaker,text,ask,a,b,c,en=LISTENING[p["arc"]]
        return dict(**p,stage=9,location="gate",word=a,jp=text,speaker=speaker,cue="▶ 聞く",ask=ask,
                    hint=text,english=en,options=[a,b,c])
    a,b,c,d,en=ORDER[p["arc"]]
    return dict(**p,stage=10,location="gate",word=c,jp=a+b+c+d,cue="＿＿　＿＿　★　＿＿",
                ask="文を作ろう。★ に入るのは？",hint=a+"　"+b+"　＿＿　"+d,english=en,options=[c,a,b,d])


def prompt(s,review=False):
    p=scenario(s)
    story=STORY[p["arc"]]
    if p["finished"]:
        lex=vocabulary.pending(s,time.time())
        if review and lex:
            i,rank,date=lex
            return vocabulary.question(dict(p,lex_rank=rank,due=date),i,rank)
        due=sorted((date,w) for w,(date,_) in s["calendar"].items() if date<=time.time())
        if review and due:
            return trial_prompt(p,due,0)
        heaps=[s.get("vocab_later",[]),*s.get("vocab_due",{}).values()]
        now=time.time()
        count=len(due)+sum(when<=now for heap in heaps for when,_,_ in heap)
        return dict(**p,overdue=count,stage=4,location="gate",word="旅",jp=story["explain"],options=[])
    if str(s["arc"]) not in s["dialogue"]:
        who,line,a,_,b,_,en=SCENES[s["arc"]]
        return dict(**p,stage=6,location="gate",word=who,speaker=who,jp=line,ask="どうする？",
                    english=en,hint="どちらでもいいよ。",options=[a,b])
    step=s["field"]
    # Let Ren join at the mailbox before his first conversation.
    log=s.get("episodes",{})
    if step>=2 and not s.get('preview') and episodes.key(s["arc"],s["mission"]) not in log:
        event=episodes.episode(s["arc"],s["mission"],log)
        if event:
            return dict(**p,**event)
    if step<3 and (step==0 or step==1 and s["mission"]>=1 or gate(s)):
        place=PLACES[p["arc"]]
        opts=p["objects"]
        return dict(**p,stage=5,location="gate",word=opts[step],jp=place[step*2+1],
                    ask="どこ？　上の絵をタッチしてね。",hint="「"+opts[step]+"」をさがしてね。",
                    english=place[-1],options=opts[step:]+opts[:step])
    progress=s.get("comprehension",{}).get(str(s["arc"]),0)
    if progress<2 and s["mission"]*3>=(1+progress)*len(ARCS[s["arc"]]):
        return skill_prompt(p,9+progress)
    lex=vocabulary.pending(s,time.time())
    if lex:
        i,rank,date=lex
        return vocabulary.question(dict(p,lex_rank=rank,due=date),i,rank)
    # Two different uses of one construction, separated by half an arc.
    lesson=s.get("grammar",{}).get(str(s["arc"]),0)
    if lesson<2 and s["mission"]*4>=(1+2*lesson)*len(ARCS[s["arc"]]):
        row=GRAMMAR[s["arc"]]
        return dict(**p,stage=7,location="gate",word=row[2],jp=row[lesson],options=row[2:5],
                    ask="〇に入るのは？",hint=row[5],english=row[6])
    if decide(s) and s["arc"]%3==2:
        pending=remaining(s)
        lex=vocabulary.pending(s,time.time(),gate=True)
        if lex and (not pending or lex[2]<min(pending)[0]):
            i,rank,date=lex
            return vocabulary.question(dict(p,lex_rank=rank,due=date),i,rank)
        if pending:
            return trial_prompt(p,sorted(pending),s.get("trial_cursor",0))
    if decide(s):
        return dict(**p,stage=3,location="gate",word=story["title"],jp=story["scene"],
                    ask=story["question"],hint=story["hint"],english=story["english"],options=story["options"])
    c=target(s)
    level=min(2,s["skills"].get(c.word,0))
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
    encounters.camp(s)
    m=s["completed"]
    # Reserve space for first reviews, then revisit older memories when room remains.
    now=time.time()
    due=sorted((interval>3,s["calendar"].get(w,[0])[0]>now,when,w)
               for w,(when,interval) in s["queue"].items()
               if LEVEL[w]>=5-chapter(s)//3 and (when<=m or s["calendar"].get(w,[now+1])[0]<=now))
    s["reviews"]=[item[-1] for item in due[:6]] if not gate(s) else []
    s["last"]={}
    for w in s["reviews"]:
        s["skills"][w]=2


def elapsed_review(s,now):
    # Admit one overdue word between turns, without changing a prompt already on screen.
    if gate(s) or len(s["reviews"])>=6 or not s["calendar"]:
        return
    candidate=min(((date,w) for w,(date,_) in s["calendar"].items()
                   if date<=now and w not in s["skills"] and LEVEL[w]>=5-chapter(s)//3),default=None)
    if candidate:
        w=candidate[1]
        s["reviews"].append(w)
        s["skills"][w]=2


def apply(s,answer):
    if answer.rev!=s["rev"]:
        raise HTTPException(409,"旅の記録が変わりました。")
    submitted=time.time()
    p=prompt(s,review=bool(answer.trial_word) or answer.lex_id is not None)
    if p.get("lex_id")!=answer.lex_id:
        raise HTTPException(409,"復習する言葉が変わりました。")
    if p["stage"]==4 or (p.get("trial") and answer.trial_word!=p["word"]):
        # An earlier word may have become due while a practice prompt was open.
        raise HTTPException(409,"復習する言葉が変わりました。")
    before=(s["arc"],s["mission"])
    stage=p["stage"]
    combat=""
    if stage==6:
        if answer.text not in p["options"]:
            raise HTTPException(422,"選んでください。")
        choice=p["options"].index(answer.text)
        s["dialogue"][str(s["arc"])]=choice
        feedback=SCENES[s["arc"]][3+2*choice]
        if s["arc"]==3:
            feedback+="　✦ シオンが仲間になった！"
        correct=True
    elif stage==11:
        if answer.text not in p["options"]:
            raise HTTPException(422,"選んでください。")
        choice=p["options"].index(answer.text)
        s.setdefault("episodes",{})[p["event"]]=choice
        feedback=p["replies"][choice]
        correct=True
    elif stage==8:
        correct,feedback=vocabulary.grade(s,p,answer,submitted,INTERVALS)
    elif stage in (9,10):
        correct=answer.text==p["word"]
        feedback=p["jp"] if correct else p["hint"]
        if correct and not answer.assisted:
            s.setdefault("comprehension",{})[str(s["arc"])]=stage-8
    elif stage==7:
        correct=answer.text==p["word"]
        feedback=p["jp"].replace("〇",p["word"]) if correct else p["hint"]
        if correct:
            key=str(s["arc"])
            log=s.setdefault("grammar",{})
            log[key]=log.get(key,0)+1
    elif p.get("trial"):
        correct=normalize(answer.text)==p["kana"] or (answer.spoken and normalize(answer.text) in (p["word"],normalize(p["jp"]),normalize(p["reading"])))
        feedback=p["word"]+"（"+p["kana"]+"）"
        now=time.time()
        if now<p["due"]:
            feedback+="　練習"
            s["trial_cursor"]=s.get("trial_cursor",0)+1
        elif correct and not answer.assisted:
            remember(s,p["word"],now)
        elif correct:
            s["calendar"][p["word"]][0]=int(now)+600
        elif not correct:
            s["calendar"][p["word"]]=[int(now)+600,0]
    elif stage==5:
        correct=answer.text==p["word"]
        if correct:
            s["field"]+=1
        feedback="見つけた！　"+p["word"] if correct else "ここじゃないよ。もう一度。"
        if correct and s["arc"]==0 and s["field"]==2:
            feedback="レン「父の手紙だ！　森までぼくも行くよ！」　✦ レンが仲間になった！"
    elif stage==3:
        story=STORY[s["arc"]]
        correct=answer.text==story["options"][0]
        feedback=story["explain"] if correct else story["hint"]
        if correct:
            feedback+="　✦ "+PLACES[s["arc"]][7]
            s["arc"]+=1
            s["field"]=0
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
        combat=encounters.turn(s,p,answer.skill,correct,answer.assisted)
        s["last"][w]=s["rev"]
        if correct and not answer.assisted:
            if stage==2 and s["skills"].get(w)!=3:
                remember(s,w,time.time())
            s["skills"][w]=stage+1
        elif not correct and s["skills"].get(w)!=3:
            s["skills"][w]=max(0,stage-1)
            s["queue"].pop(w,None)
            s["calendar"].pop(w,None)
        if s["party"]["damage"]>=p["fight"]["total"] and all(s["skills"].get(c.word)==3 for c in cards(s)):
            s["completed"]+=1
            for c in cards(s):
                interval=min(64,s["queue"].get(c.word,(0,1))[1]*3)
                s["queue"][c.word]=[s["completed"]+interval,interval]
                if c.word not in s["calendar"]:  # partially completed legacy save
                    remember(s,c.word,time.time())
                del s["skills"][c.word]
            s["mission"]+=1
            vocabulary.schedule(s)
            next_mission(s)
        elif s["rev"]%3==0:
            elapsed_review(s,time.time())
    s["rev"]+=1
    if stage<4 or stage in (7,8,9,10):
        s["learned" if correct else "missed"]+=1
    return dict(correct=correct,feedback=feedback,combat=combat,advanced=before!=(s["arc"],s["mission"]),next=prompt(s,review=p["finished"]))


@router.get("")
def lesson(review: bool=False):
    with closing(db._conn()) as c, c:
        return prompt(load(c),review)


@router.get("/journal")
def journal():
    with closing(db._conn()) as c, c:
        return list(episodes.history(load(c).get("episodes",{})))


@router.get("/preview")
def preview(arc: int=0, mission: int=0, index: int=0, stage: int=0, scene: int | None=None):
    """Create a disposable prompt from the curriculum without opening a learner DB."""
    if not 0<=arc<len(ARCS) or not 0<=mission<len(ARCS[arc]) or stage not in (0,1,2,3,5,6,7,8,9,10):
        raise HTTPException(422,"Unknown scene")
    if scene is not None:
        # Party introduction, three landmarks, all five beats, decision and outcome.
        if scene not in episodes.walkthrough(arc):
            raise HTTPException(422,"Unknown story scene")
        stage=(6,5,0,5,0,0,0,0,5,3,3)[scene] if scene<=10 else 11
        section={2:0,4:1,5:2,6:3,7:4}.get(scene,0)
        mission=(len(ARCS[arc])*section+4)//5
        if scene==3:
            mission=1
        index=0
    if stage==7:
        mission=(len(ARCS[arc])+3)//4
        index=0
    team=ARCS[arc][mission]
    if stage!=8 and not 0<=index<len(team):
        raise HTTPException(422,"Unknown word")
    if stage==3 or scene==8:
        mission=len(ARCS[arc])
    s=dict(arc=arc,mission=mission,dialogue={} if stage==6 else {str(arc):0},calendar={},party=encounters.party(),rev=0,learned=0,missed=0,reviews=[],last={},field=0 if stage==5 else 3,
           skills={c.word:3 if i<index else min(stage,2) if i==index else 0 for i,c in enumerate(team)},
           completed=sum(map(len,ARCS[:arc]))+mission)
    if scene is not None:
        s["field"]=0 if scene in (0,1,2) else 1 if scene==3 else 2 if scene!=10 and scene!=9 else 3
    s["grammar"]={str(arc):0 if stage==7 else 2}
    s["comprehension"]={str(arc):2}
    if stage in (9,10):
        return dict(**skill_prompt(scenario(s),stage),preview=True,index=index)
    s["preview"]=True
    if stage==11:
        volume=scene-10
        s.update(mission=volume,completed=sum(map(len,ARCS[:arc]))+volume,skills={})
        event=episodes.episode(arc,volume,{})
        return dict(**scenario(s),**event,preview=True,index=0,
                    callback=episodes.CALLBACKS.get(event["event"]),scene=scene,order=episodes.walkthrough(arc))
    if stage==8:
        tier=5-arc//3
        pool=vocabulary.POOLS[tier]
        count=sum(len(a) for a in ARCS[arc//3*3:arc//3*3+3])
        start=sum(len(a) for a in ARCS[arc//3*3:arc])+mission
        batch=pool[start*len(pool)//count:(start+1)*len(pool)//count]
        if not 0<=index<len(batch):
            raise HTTPException(422,"Unknown vocabulary entry")
        s["vocab_batch"]=[batch[index]]
    p=prompt(s)
    if stage==8:
        p["batch_size"]=len(batch)
    if stage==6:
        p["replies"]=SCENES[arc][3:6:2]
    if scene in (2,4,5,6,7,10):
        outcome=scene==10
        p.update(stage=4,jp=STORY[arc]["explain"] if outcome else p["beat"],
                 ask="✦ "+PLACES[arc][7] if outcome else STORY[arc]["title"],options=[],
                 english="",credit="",kana_context="",narration=True,finished=outcome and arc==len(ARCS)-1)
    return dict(**p,preview=True,index=index,scene=scene,order=episodes.walkthrough(arc))


class Camp(BaseModel):
    rev: int = Field(ge=0)
    region: int = Field(ge=0,lt=len(ARCS))
    support: Literal["mage","scout","guard"]


def save(c,s):
    c.execute("INSERT OR REPLACE INTO tera_lesson VALUES(1,?)",(json.dumps(s,ensure_ascii=False),))


@router.post("/camp")
def camp(choice: Camp):
    with closing(db._conn()) as c, c:
        c.execute("BEGIN IMMEDIATE")
        s=load(c)
        if s["rev"]!=choice.rev:
            raise HTTPException(409,"旅の記録が変わりました。")
        if choice.support not in members(s):
            raise HTTPException(409,"まだ仲間ではありません。")
        key=str(choice.region)
        first=key not in s["visits"]
        if first:
            s["visits"][key]=choice.support
            s["party"]["xp"]+=5
            s["party"]["potions"]=min(9,s["party"]["potions"]+1)
        s["party"]["support"]=choice.support
        s["rev"]+=1
        save(c,s)
        return dict(rev=s["rev"],first=first,support=choice.support,visits=s["visits"])


@router.post("")
def reply(answer: Reply):
    with closing(db._conn()) as c, c:
        c.execute("BEGIN IMMEDIATE")
        s=load(c)
        result=apply(s,answer)
        save(c,s)
        return result
