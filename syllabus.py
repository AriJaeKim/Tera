"""Stable missions built from the pinned reading bank and authored story."""
from dataclasses import dataclass
from pathlib import Path
import json
from hashlib import sha256

ROOT = Path(__file__).with_name("curriculum")
STORY = json.loads((ROOT/"story.json").read_text("utf8"))
PLACES = ("child","store","inn","gate","chest")


@dataclass(frozen=True)
class Card:
    place: str
    word: str
    kana: str
    examples: tuple
    meaning: str
    translations: tuple
    credits: tuple = ()


def build():
    opening = []
    for line in (ROOT/"opening.txt").read_text("utf8").splitlines():
        place,word,kana,meaning,a,en_a,b,en_b = line.split("|")
        opening.append(Card(place,word,kana,(a,b),meaning,(en_a,en_b)))
    beginner={}
    for line in (ROOT/"n5.txt").read_text("utf8").splitlines():
        word,ja,en=line.split("|")
        beginner[word]=(ja,en)
    seen = {card.word for card in opening}
    tiers = {i:[] for i in range(5,0,-1)}
    for n,word,kana,meaning,examples in json.loads((ROOT/"readings.json").read_text("utf8")):
        if word in seen:
            continue
        seen.add(word)
        # Fixed order across processes and devices, without dictionary-order clues.
        key = sha256(word.encode()).digest()
        place=PLACES[key[0]%5]
        if n==5:
            ja,en=beginner[word]
            card=Card(place,word,"わたし" if word=="私" else kana,(ja,),meaning,(en,))
        else:
            card=Card(place,word,kana,tuple(e[0] for e in examples),meaning,
                      tuple(e[1] for e in examples),tuple(e[2] for e in examples))
        tiers[n].append((key,card))
    arcs = []
    for n,entries in tiers.items():
        ordered = [card for _,card in sorted(entries)]
        for part in range(3):
            cards = ordered[part::3]
            if n>=4:
                start = len(arcs)*5
                cards = opening[start:start+5]+cards
            missions = [cards[i:i+5] for i in range(0,len(cards),5)]
            if len(missions[-1])<3:
                tail = missions.pop()
                missions[-1].extend(tail)
            arcs.append(missions)
    return arcs,opening


ARCS, LEGACY = build()
LEVEL = {c.word:5-i//3 for i,arc in enumerate(ARCS) for m in arc for c in m}
assert len(ARCS)==len(STORY)==15
WORDS = [c for arc in ARCS for mission in arc for c in mission]
BY_WORD = {c.word:c for c in WORDS}
COUNTS = [sum(map(len,arc)) for arc in ARCS]
CHAPTERS = ["星のかぎ","消えた道の先","記憶を売る街","沈黙の証人","星を還す者"]
ROUTE = [dict(chapter=CHAPTERS[i//3],part=i%3+1,tier=f"N{5-i//3}",title=story["title"],missions=len(ARCS[i]),words=COUNTS[i])
         for i,story in enumerate(STORY)]
