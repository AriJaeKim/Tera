import tempfile,asyncio,json,os
import studio
from server import db,main,stt
class Request:
    async def json(self):return self.body
async def test():
    r=Request()
    r.body={"mode":"free_chat"}
    s=await main.create_session(r)
    r.body={"session_id":s["session_id"],"text":"電車で学校に行きます。"}
    response=await main.chat(r)
    events=[json.loads(chunk[6:]) async for chunk in response.body_iterator]
    print("".join(e.get("delta","") for e in events))
    assert events[-1].get("tokens"),events[-1]
    r.body={"word":"電車","meaning":"train","reading":"でんしゃ"}
    row=await main.vocab_add(r)
    assert db.list_vocab()[0]["word"]=="電車"
    assert db.srs_due()[0]["word"] == "電車"
    db.srs_review(row["id"], 2)
    assert not db.srs_due()
    print("vocab and spaced review OK")
with tempfile.TemporaryDirectory() as d:
    db.DB_PATH=os.path.join(d,"test.db")
    db.init()
    asyncio.run(test())
    transcript = stt.transcribe(studio.speak("今日は電車で学校に行きます。"))
    print(transcript)
    import gc
    gc.collect()
    assert "電車" in transcript
