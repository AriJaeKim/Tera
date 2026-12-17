"""Exercise the entire route and legacy save migration, never the learner's DB."""
import sqlite3, json, gc
from pathlib import Path
from tempfile import TemporaryDirectory
import studio, guide
from server import db
from fastapi import HTTPException
from syllabus import ARCS, WORDS, STORY, LEGACY

for arc in range(15):
    scenes=[guide.preview(arc=arc,scene=i) for i in range(11)]
    assert [q["stage"] for q in scenes]==[6,5,4,5,4,4,4,4,5,3,4]
    assert [q["jp"] for q in scenes if q["stage"]==4]==STORY[arc]["beats"]+[STORY[arc]["explain"]]
    assert [q["field"] for q in scenes if q["stage"]==5]==[0,1,2]
    order=scenes[0]["order"]
    assert len(set(order))==len(order)==(11+len(ARCS[arc]) if arc<9 else 12)
    if arc<9:
        assert [scene-10 for scene in order if scene>10]==list(range(1,len(ARCS[arc])+1))
    for scene in order:
        if scene>10:
            event=guide.preview(arc=arc,scene=scene)
            assert event["stage"]==11 and len(set(event["options"]))==2
    for stage in (8,9,10):
        q=guide.preview(arc=arc,stage=stage)
        assert q["stage"]==stage and q["cue"]!=q["jp"]
assert len(WORDS)==len({c.word for c in WORDS})
assert all(c.word in ex for c in WORDS for ex in c.examples)
assert all(s["request"].count("〇")==s["reward"].count("〇")==1 for s in STORY)
assert all(len(s["beats"])==5 and len(set(s["options"]))==3 for s in STORY)
with TemporaryDirectory() as d:
    db.DB_PATH=str(Path(d)/"test.db")
    db.init()
    legacy=dict(rev=24,levels={"0":4,"7":1},learned=20,missed=4,due={})
    con=sqlite3.connect(":memory:")
    s=guide.load(con)
    con.execute("insert into tera_lesson values (1,?)",(json.dumps(legacy),))
    old=guide.load(con)
    assert old["rev"]==24 and old["skills"]=={"橋":2,"手紙":1}
    con.close()
    p=guide.lesson()
    def submit(text):
        return guide.reply(guide.Reply(rev=0,text=text))
    assert p["stage"]==6 and submit(p["options"][0])["correct"]
    try:
        submit(p["word"])
        raise AssertionError("stale revision accepted")
    except HTTPException as exc:
        assert exc.status_code==409
    assert guide.lesson()["rev"]==1
    def rest(rev,support="mage"):
        return guide.camp(guide.Camp(rev=rev,region=3,support=support))
    assert rest(1)["first"]
    for rev,support in ((1,"mage"),(2,"guard")):
        try:
            rest(rev,support)
            raise AssertionError("invalid camp accepted")
        except HTTPException as exc:
            assert exc.status_code==409
    assert not rest(2)["first"]
    assert guide.lesson()["fight"]["xp"]==5 and guide.lesson()["fight"]["potions"]==3
    gc.collect()

def answer(text,**kw):
    return guide.apply(s,guide.Reply(rev=s["rev"],text=text,**kw))

from types import SimpleNamespace
now=1000000000
guide.time=SimpleNamespace(time=lambda:now)
p=guide.prompt(s)
assert answer(p["options"][1])["correct"]
p=guide.prompt(s)
assert not answer("違う")["correct"]
assert s["field"]==0
assert guide.prompt(s)["word"]==p["word"]
assert answer(p["word"])["correct"]
p=guide.prompt(s)
assert not answer("違う")["correct"]
assert guide.target(s).word!=p["word"]
assert not answer(guide.target(s).kana,assisted=True)["advanced"]
assert not any(s["skills"].values())
# Start an independent fight on turn three to check each support ability.
for role,damage,hp,mp in [("mage",2,12,3),("scout",4,12,2),("guard",2,16,2)]:
    actor=guide.encounters.party()
    actor.update(turn=2,support=role)
    battle={"party":actor,"mission":0}
    def move(skill):
        fight=guide.encounters.view(battle,3,10,5)
        guide.encounters.turn(battle,dict(fight=fight,arc=3),skill,True,False)
    move("strike")
    assert (actor["damage"],actor["hp"],actor["mana"])==(damage,hp,mp)
    move("burst")
    assert actor["damage"]==damage+5 and actor["mana"]==mp-2
    move("potion")
    assert actor["hp"]==16 and actor["potions"]==1
arcs=set()
stages=set()
reviewed=set()
previous=0
tried_hint=False
while s["arc"]<15:
    assert s["rev"]<110000
    p=guide.prompt(s)
    stages.add(p["stage"])
    reviewed.update(s["reviews"])
    assert all(guide.LEVEL[c["word"]]>=int(p["tier"][1]) for c in p["team"])
    if p["stage"]==6:
        text=p["options"][0]
    elif p["stage"]==11:
        assert p["event"] not in s.get("episodes",{})
        assert p["speaker"]!="レン" or "scout" in p["crew"]
        text=p["options"][s["mission"]%2]
    elif p["stage"] in (9,10):
        assert not answer(p["options"][1])["correct"]
        assert answer(p["word"],assisted=True)["next"]["stage"]==p["stage"]
        text=p["word"]
    elif p["stage"]==8:
        assert len(set(p["options"]))==3
        if p["due"]>now:
            before=guide.prompt(s)["vocab_retained"]
            practice=answer(p["options"][0],lex_id=p["lex_id"])
            assert practice["next"]["vocab_retained"]==before
            now=p["due"]
            continue
        if not s.get("vocab_tested"):
            assert not answer(p["options"][1],lex_id=p["lex_id"])["correct"]
            assert guide.prompt(s)["vocab_seen"]==0
            s["vocab_tested"]=True
            continue
        text=p["options"][0]
    elif p["stage"]==7:
        assert not answer(p["options"][1])["correct"]
        assert guide.prompt(s)["jp"]==p["jp"]
        text=p["options"][0]
    elif p.get("trial"):
        if now<p["due"]:
            before=s["calendar"][p["word"]][:]
            assert not answer(p["kana"],trial_word=p["word"])["advanced"]
            assert before==s["calendar"][p["word"]]
            practice=guide.prompt(s)
            now=p["due"]
            if practice["word"]!=guide.prompt(s)["word"]:
                try:
                    answer(practice["kana"],trial_word=practice["word"])
                    raise AssertionError("stale practice accepted")
                except HTTPException as exc:
                    assert exc.status_code==409
            continue
        text=p["kana"]
    elif p["stage"]==5:
        text=p["word"]
    elif p["stage"]==3:
        arcs.add(s["arc"])
        assert not answer(p["options"][1])["advanced"]
        assert guide.prompt(s)["stage"]==3
        text=p["options"][0]
    else:
        assert all(card["level"]<=3 for card in p["team"])
        assert bool(p["furigana"])==(p["stage"]==0 and p["tier"]=="N5")
        if p["stage"]<2:
            assert len(set(p["options"]))==3,(p["word"],p["options"])
            text=p["options"][0]
        else:
            text=p["kana"]
            if not tried_hint and s["completed"]==0 and p["word"]=="鍵":
                assert not answer(text,assisted=True)["advanced"]
                assert s["completed"]==0
                tried_hint=True
                continue
    result=answer(text,lex_id=p.get("lex_id"),trial_word=p["word"] if p.get("trial") else None)
    assert result["correct"],p
    assert previous<=result["next"]["mastered"]<=previous+1
    previous=result["next"]["mastered"]
assert all(rank>=3 for _,rank in s["calendar"].values()) and len(s["calendar"])==len(WORDS)
assert s["grammar"]=={str(i):2 for i in range(15)}
assert s["party"]["wins"]==s["completed"]
assert len(reviewed)>len(WORDS)-30,len(reviewed)
assert s["comprehension"]==s["grammar"]
assert len(s["episodes"])==471
assert "霧（きり）" in guide.preview(arc=3,scene=17)["hint"]
assert "瓶（びん）" in guide.preview(arc=6,scene=60)["hint"]
for arc in range(3,9):
    length=len(ARCS[arc])
    assert all(f"{arc}:{volume}" in s["episodes"] for volume in range(1,length+1))
    midpoint=guide.episodes.episode(arc,length//2,{})
    assert midpoint["speaker"]==("シオン","レン","ミアラ","レン","シオン","ミアラ")[arc-3]
    # Older saves lack the new choices. Both original midpoint replies still replay.
    for choice in (0,1):
        old_log={midpoint["event"]:choice}
        assert next(guide.episodes.history(old_log))["reply"]==midpoint["replies"][choice]
for target,(source,left,right) in guide.episodes.CALLBACKS.items():
    assert target in s["episodes"] and source in s["episodes"]
    arc,volume=map(int,target.split(":"))
    for idx,prefix in enumerate((left,right)):
        assert guide.episodes.episode(arc,volume,{source:idx})["jp"].startswith(prefix)
assert len(arcs)==15 and stages==set(range(12))-{4} and previous==len(WORDS)
assert s["completed"]==sum(map(len,ARCS)) and guide.prompt(s)["stage"]==4
now+=91*86400
assert sorted(i for _,i,_ in s["vocab_later"])==list(range(8131))
assert guide.prompt(s)["overdue"]==len(WORDS)+8131
p=guide.prompt(s,review=True)
assert p["stage"]==8
assert answer(p["options"][0],lex_id=p["lex_id"])["next"]["stage"]==8
assert guide.prompt(s)["overdue"]==len(WORDS)+8130
assert guide.prompt(s)["stage"]==4
print(len(WORDS),"words,",s["completed"],"missions,",len(reviewed),"distinct reviews,",s["rev"],"turns; all arcs passed")
