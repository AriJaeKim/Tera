from concurrent.futures import ThreadPoolExecutor
from tempfile import TemporaryDirectory
from pathlib import Path
import gc
import studio, quest
from server import db
from fastapi import HTTPException

def submit(rev, action, answer=""):
    try:
        return quest.move(quest.Move(rev=rev,action=action,answer=answer))
    except HTTPException as error:
        return error.status_code

with TemporaryDirectory() as d:
    db.DB_PATH=str(Path(d)/"test.db")
    db.init()
    assert submit(0,"burst","ひ")==409
    assert submit(0,"offer","wrong")==422
    with ThreadPoolExecutor(4) as pool:
        results=list(pool.map(lambda _:submit(0,"offer","ひかり"),range(4)))
    assert results.count(409)==3
    assert submit(1,"offer","ひかり")==409
    s=submit(1,"enter")
    assert s["potions"]==2
    assert submit(2,"burst","ひ")==409
    s=submit(2,"strike","火を消して！")
    assert s["hp"]==11 and s["mana"]==2 and s["xp"]==10
    s=submit(3,"potion")
    assert s["hp"]==12 and s["turn"]==1 and s["potions"]==1
    s=submit(4,"burst","もり")
    assert s["mana"]==0 and s["enemy"]==4
    s=submit(5,"ward","みち")
    assert s["hp"]==12 and s["enemy"]==3
    for _ in range(25):
        if s["phase"]=="victory": break
        if s["phase"]=="battle":
            action="burst" if s["mana"]>=2 else "strike"
            s=submit(s["rev"],action,s["deck"][s["turn"]%4][1])
            if action=="burst" and s["bond"]=="blade":assert s["last"]["hit"]==5
        elif s["phase"]=="fox":
            s=submit(s["rev"],"blade")
        elif s["phase"]=="camp":
            s=submit(s["rev"],"charm")
            assert s["maxhp"]==16
        else:raise AssertionError(s)
    assert s["phase"]=="victory" and s["xp"]==180
    reset=submit(s["rev"],"again")
    assert reset["phase"]=="intro" and reset["xp"]==0 and reset["rev"]>s["rev"]
    echo=quest.new_game()
    echo.update(phase="battle",bond="pact",hp=7)
    for action,kana in [("ward","ひ"),("strike","もり"),("echo","みち")]:
        quest.advance(echo,quest.Move(rev=0,action=action,answer=kana))
    assert (echo["enemy"],echo["hp"],echo["combo"],echo["mana"])==(3,5,0,2)
    gc.collect()
print("Stale turns, shrine claim, ward, potion, blade, charm, victory and restart passed")
