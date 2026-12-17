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
    assert submit(p["word"])["correct"]
    try:
        submit(p["word"])
        raise AssertionError("stale revision accepted")
    except HTTPException as exc:
        assert exc.status_code==409
    assert guide.lesson()["rev"]==1
    gc.collect()

def answer(text,**kw):
    return guide.apply(s,guide.Reply(rev=s["rev"],text=text,**kw))

p=guide.prompt(s)
assert not answer("違う")["correct"]
assert s["skills"][p["word"]]==0
assert guide.target(s).word!=p["word"]
assert not answer(guide.target(s).kana,assisted=True)["advanced"]
assert not any(s["skills"].values())
arcs=set()
stages=set()
reviewed=set()
previous=0
tried_hint=False
while s["arc"]<15:
    assert s["rev"]<25000
    p=guide.prompt(s)
    stages.add(p["stage"])
    reviewed.update(s["reviews"])
    if p["stage"]==3:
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
    result=answer(text)
    assert result["correct"],p
    assert previous<=result["next"]["mastered"]<=previous+1
    previous=result["next"]["mastered"]
assert len(reviewed)>len(WORDS)-30
assert len(arcs)==15 and stages=={0,1,2,3} and previous==len(WORDS)
assert s["completed"]==sum(map(len,ARCS)) and guide.prompt(s)["stage"]==4
print(len(WORDS),"words,",s["completed"],"missions,",len(reviewed),"distinct reviews,",s["rev"],"turns; all arcs passed")
