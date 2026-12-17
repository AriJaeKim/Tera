"""Exercise the entire route and legacy save migration, never the learner's DB."""
import sqlite3, json, gc
from pathlib import Path
from tempfile import TemporaryDirectory
import studio, guide
from server import db
from fastapi import HTTPException
from syllabus import ARCS, WORDS, STORY, LEGACY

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
    assert s["rev"]<50000
    p=guide.prompt(s)
    stages.add(p["stage"])
    reviewed.update(s["reviews"])
    assert all(guide.LEVEL[c["word"]]>=int(p["tier"][1]) for c in p["team"])
    if p["stage"]==6:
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
    result=answer(text,trial_word=p["word"] if p.get("trial") else None)
    assert result["correct"],p
    assert previous<=result["next"]["mastered"]<=previous+1
    previous=result["next"]["mastered"]
assert all(rank>=3 for _,rank in s["calendar"].values()) and len(s["calendar"])==len(WORDS)
assert s["grammar"]=={str(i):2 for i in range(15)}
assert s["party"]["wins"]==s["completed"]
assert len(reviewed)>len(WORDS)-30
assert len(arcs)==15 and stages=={0,1,2,3,5,6,7} and previous==len(WORDS)
assert s["completed"]==sum(map(len,ARCS)) and guide.prompt(s)["stage"]==4
now+=91*86400
assert guide.prompt(s)["overdue"]==len(WORDS)
p=guide.prompt(s,review=True)
assert answer(p["kana"],trial_word=p["word"])["next"]["trial"]==len(WORDS)-1
assert guide.prompt(s)["stage"]==4
print(len(WORDS),"words,",s["completed"],"missions,",len(reviewed),"distinct reviews,",s["rev"],"turns; all arcs passed")
