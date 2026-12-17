"""Inventory distinct Japanese story strings. No learner database or model required."""
from collections import Counter
import json

from episodes import BOOKS, CALLBACKS, key
from syllabus import ARCS, ROOT, STORY

GOAL=4_000_000


def strings(group):
    if isinstance(group,str):
        yield group
    else:
        for item in group:
            yield from strings(item)


def audit():
    party=json.loads((ROOT/"party.json").read_text("utf8"))
    moments=json.loads((ROOT/"moments.json").read_text("utf8"))
    field=[line.split("|")[1:7:2] for line in (ROOT/"places.txt").read_text("utf8").splitlines()]
    assert len(ARCS)==len(BOOKS)==len(party)==len(field)==len(moments)
    seen=set()
    totals=Counter()
    reachable=set()
    for arc,story in enumerate(STORY):
        chapter=f"N{5-arc//3}"
        parts=[story["beats"],story["scene"],story["explain"],story["question"],story["options"],
               party[arc][1:6],field[arc],moments[arc]]
        for volume,row in sorted(BOOKS[arc].items()):
            assert 1<=volume<=len(ARCS[arc])
            event=key(arc,volume)
            if event in CALLBACKS:
                source,left,right=CALLBACKS[event]
                assert source in reachable and left!=right
                parts.extend((left,right))
            reachable.add(event)
            parts.append(row[1:6])
        for text in strings(parts):
            if text not in seen:
                totals[chapter]+=len(text)
                seen.add(text)
    assert CALLBACKS.keys()<=reachable
    return totals


if __name__=="__main__":
    counts=audit()
    for i,(tier,n) in enumerate(counts.items()):
        arcs=range(i*3,i*3+3)
        print(f"{tier}: {n:,} characters, {sum(len(BOOKS[a]) for a in arcs)} mission conversations / {sum(len(ARCS[a]) for a in arcs)} volumes")
    total=sum(counts.values())
    print(f"{total:,} unique-script characters / {GOAL:,} ({total/GOAL:.2%}). Both branches included.")
