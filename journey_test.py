from concurrent.futures import ThreadPoolExecutor
import os, tempfile, gc
import studio
from server import db
from journey import answer, progress, Attempt, cards
from fastapi import HTTPException

def submit(i, text):
    return answer(Attempt(card=i, answer=text))

with tempfile.TemporaryDirectory() as d:
    db.DB_PATH=os.path.join(d,"isolated.db")
    db.init()
    assert not submit(0,"えき")["correct"]
    try:
        submit(4,"いちば")
        raise AssertionError("skipped a locked chapter")
    except HTTPException as e:
        assert e.status_code==409
    with ThreadPoolExecutor(4) as pool:
        assert sum(pool.map(lambda _: submit(0,"電車で行きます。")["earned"],range(4)))==10
    for i, (_,reading,*_) in enumerate(cards):
        result=submit(i,reading)
        assert result["correct"] and result["unlocked"]==min(3,1+(i+1)//4)
    assert progress()["xp"]==180
    assert progress()["level"]==4
    assert progress()["streak"]==1
    assert len(progress()["daily"])==12
    assert submit(0,"デンシャ")["earned"]==0
    gc.collect()
print("All stops, speech, duplicate and concurrent XP checks passed")
