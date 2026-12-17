"""Route progress shares Kaiwa's SQLite file and backup lifecycle."""
from contextlib import closing
from datetime import date, timedelta
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from server import db, jp
import re

router = APIRouter(prefix="/adventure")
places = [
    ("Station", "Catch the train to the market"),
    ("Market", "Pick up lunch for the climb"),
    ("Summit", "Reach the shrine before sunset"),
]
cards = [
    ("電車","でんしゃ","train","電車で行きます。","I'll go by train."),
    ("駅","えき","station","駅はどこですか。","Where is the station?"),
    ("切符","きっぷ","ticket","切符を二枚ください。","Two tickets, please."),
    ("出口","でぐち","exit","出口はあちらです。","The exit is over there."),
    ("市場","いちば","market","市場で買います。","I'll buy it at the market."),
    ("野菜","やさい","vegetables","野菜は新鮮です。","The vegetables are fresh."),
    ("弁当","べんとう","boxed lunch","弁当を一つください。","One boxed lunch, please."),
    ("水","みず","water","水もお願いします。","Water too, please."),
    ("山","やま","mountain","山に登ります。","I'm going to climb the mountain."),
    ("神社","じんじゃ","shrine","神社が見えます。","I can see the shrine."),
    ("景色","けしき","scenery","景色がきれいです。","The scenery is beautiful."),
    ("夕日","ゆうひ","setting sun","夕日を見ましょう。","Let's watch the sunset."),
]
SIZE = 4
def snapshot(c):
    c.execute("""CREATE TABLE IF NOT EXISTS mao_steps(
        day TEXT, card INTEGER, PRIMARY KEY(day,card))""")
    rows = c.execute("SELECT day, card FROM mao_steps").fetchall()
    today = date.today()
    days = {date.fromisoformat(r[0]) for r in rows}
    streak = 0
    d = today if today in days else today - timedelta(days=1)
    while d in days:
        streak += 1
        d -= timedelta(days=1)
    solved = {r[1] for r in rows}
    daily = {r[1] for r in rows if r[0] == today.isoformat()}
    unlocked = min(len(places), 1 + len(solved)//SIZE)
    xp = len(rows)*10 + len(solved)//SIZE*20
    return dict(xp=xp, streak=streak, solved=sorted(solved), daily=sorted(daily),
                unlocked=unlocked, level=1 + xp//60, day=today.isoformat())

@router.get("")
def progress():
    with closing(db._conn()) as c, c:
        return dict(**snapshot(c), places=places, cards=cards)

class Attempt(BaseModel):
    card: int = Field(ge=0, lt=len(cards))
    answer: str = Field(min_length=1, max_length=150)

def normalize(text):
    return re.sub(r"[\s、。！？!?.,]+", "", jp.kata_to_hira(text))

@router.post("")
def answer(body: Attempt):
    i = body.card
    word, reading, meaning, example, en = cards[i]
    with closing(db._conn()) as c, c:
        c.execute("BEGIN IMMEDIATE")
        before = snapshot(c)
        if i >= before["unlocked"] * SIZE:
            raise HTTPException(409, "Finish the previous stop first")
        correct = normalize(body.answer) in {reading, word, normalize(example),
                                            normalize(jp.kanji_to_kana(example))}
        if correct:
            c.execute("INSERT OR IGNORE INTO mao_steps VALUES (?,?)", (before["day"],i))
        after = snapshot(c)
        return dict(**after, correct=correct, earned=after["xp"]-before["xp"])
