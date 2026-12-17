"""Exercise the local retrieval boundary, profile changes and idempotent choices."""
from contextlib import closing
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
import asyncio, gc, json
import studio, guide, memories as m
from server import db, main
from fastapi import HTTPException


def listing():
    return m.listing("",0)


def retrieve(query,provider="ollama"):
    messages=[dict(role="system",content=m.Dialogue("日本語")),dict(role="user",content=query)]
    result=m.enrich(messages,{"provider":provider})
    assert messages[-1]["content"]==query
    return result[-1]["content"]


async def live_chat():
    class Request:
        async def json(self):
            return self.body
    r=Request()
    r.body={"mode":"free_chat"}
    session=await main.create_session(r)
    r.body={"session_id":session["session_id"],"text":"港で何色の船を待つの？"}
    seen=[]
    original=studio.original_stream
    def capture(messages,*args,**kw):
        seen.append(messages[-1]["content"])
        return original(messages,*args,**kw)
    with patch.object(studio,"original_stream",capture):
        response=await main.chat(r)
        events=[json.loads(chunk[6:]) async for chunk in response.body_iterator]
    assert "青い船" in seen[0] and events[-1].get("tokens"),events[-1]
    assert "青い船" not in db.get_messages(session["session_id"])[0]["text"]
    print("Local model replied:", "".join(e.get("delta","") for e in events))


from contextlib import ExitStack
with TemporaryDirectory() as d, ExitStack() as cleanup:
    cleanup.callback(gc.collect)
    db.DB_PATH=str(Path(d)/"test.db")
    db.init()
    key=m.create(m.Note(actor="mao",text="港で青い船を待つ。"))["id"]
    assert "青い船" in retrieve("港へ行く")
    assert "青い船" not in retrieve("昼ご飯")
    assert "青い船" not in retrieve("港","openai")
    asyncio.run(live_chat())
    with patch.object(m.companions,"selected",return_value={"id":"another"}):
        assert not listing()["items"] and "青い船" not in retrieve("港")
        try:
            m.forget(key,"another",1)
            raise AssertionError("deleted another companion's note")
        except HTTPException as exc:assert exc.status_code==409
    m.change(key,1,m.Note(actor="mao",text="桜が好き。",pinned=True))
    assert "桜" in retrieve("休もう","colibri")
    try:
        m.forget(key,"mao",1)
        raise AssertionError("stale version accepted")
    except HTTPException as exc:assert exc.status_code==409
    m.forget(key,"mao",2)
    assert not listing()["items"] and retrieve("桜")=="桜"
    with closing(db._conn()) as c:
        assert c.execute("select count(*) from tera_terms").fetchone()[0]==0
    choice=m.Choice(actor="mao",arc=0,option=1)
    with ThreadPoolExecutor(2) as pool:
        saves=list(pool.map(lambda _:m.moment(choice)["saved"],range(2)))
    assert sum(saves)==1 and not listing()["callback"] and len(listing()["items"])==1
    assert "一人でも" not in retrieve("橋")
    for i in range(3):
        p=guide.lesson()
        guide.reply(guide.Reply(rev=p["rev"],text=p["options"][0] if p["stage"]>=5 else p["kana"]))
    assert "一人でも" in listing()["callback"] and "一人でも" in retrieve("橋")
    gc.collect()
print("Companion isolation, search, pin, forget, stale edits, concurrent promise and delayed callback passed")
