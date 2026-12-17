"""Meaning practice. Row numbers in the pinned bank are stable save identifiers."""
import heapq
import json
from functools import lru_cache
from random import Random

from syllabus import ARCS, BY_WORD, ROOT

BANK=json.loads((ROOT/"vocabulary.json").read_text("utf8"))
POOLS={tier:[i for i,row in enumerate(BANK) if row[0]==tier] for tier in range(1,6)}
for tier,pool in POOLS.items():
    # Mix kana, loanwords and kanji without renumbering any existing story mission.
    Random(tier).shuffle(pool)
    if tier==5:
        pool.sort(key=lambda i:BANK[i][1] not in ("どこ","ちょっと","いいえ","いくら"))

SITUATIONS={
    "いいえ":"「ここは宿ですか。」「＿＿、店です。」",
    "いくら":"「このパンは＿＿ですか。」「百円です。」",
    "ちょっと":"「もう行くよ。」「＿＿待って！」",
    "どこ":"「宿は＿＿ですか。」「橋の右です。」",
    "さ来年":"今年、来年、その次は＿＿です。",
    "狭い":"この道は＿＿です。二人で歩けません。",
    "眼鏡":"字が小さいですね。＿＿をかけて読みます。",
    "磨く":"朝ごはんのあとで、歯を＿＿。",
}


@lru_cache(maxsize=20000)
def options(i,column):
    tier,word,kana,meaning=BANK[i]
    result=[BANK[i][column]]
    rng=Random(i)
    for j in rng.sample(POOLS[tier],40):
        _,other,sound,gloss=BANK[j]
        if other==word or sound==kana or gloss==meaning or BANK[j][column] in result:
            continue
        result.append(BANK[j][column])
        if len(result)==3:
            return result
    raise ValueError(i)


def question(p,i,rank=-1):
    tier,word,kana,meaning=BANK[i]
    c=BY_WORD.get(word)
    context=c and c.kana==kana and rank==-1 and p["tier"]==f"N{tier}"
    reverse=rank in (0,2,4)
    cue=c.examples[0].replace(word,"＿＿") if context else word if reverse else meaning
    if rank==-1 and tier==5 and word in SITUATIONS:
        cue=SITUATIONS[word]
        context=True
        c=None
    return dict(**p,stage=8,location="gate",word=word,lex_id=i,jp=word,cue=cue,
                ask="文に合う言葉は？" if context else "どんな意味？" if reverse else "日本語で何と言う？",
                options=options(i,3 if reverse else 1),hint=word+"（"+kana+"）",
                english=meaning,credit=c.credits[0] if context and c and c.credits else "")


def schedule(s):
    # Before the first deployment, existing saves may have passed many batches.
    # Catch those up within their current chapter without resetting story progress.
    a=s["arc"]
    tier=5-a//3
    start=(a//3)*3
    seen=s.setdefault("vocab_seen",{})
    cursor=seen.get(str(tier),0)
    target=sum(len(ARCS[k]) for k in range(start,a))+s["mission"]
    count=sum(len(ARCS[k]) for k in range(start,start+3))
    pool=POOLS[tier]
    s["vocab_batch"]=pool[cursor*len(pool)//count:target*len(pool)//count]
    seen[str(tier)]=target


def pending(s,now,gate=False):
    # The client echoes the stable entry ID in case another review becomes due.
    if s.get("vocab_batch"):
        return s["vocab_batch"][0],-1,0
    heaps=s.get("vocab_due",{})
    heap=min((h for h in heaps.values() if h),key=lambda h:h[0],default=[])
    if heap and (gate or heap[0][0]<=now):
        when,i,rank=heap[0]
        if when>now:
            # Early drills rotate through pending words without reordering the heap.
            _,i,rank=heap[s.get("vocab_practice",0)%len(heap)]
        return i,rank,when
    later=s.get("vocab_later",[])
    if later and later[0][0]<=now and not gate:
        when,i,rank=later[0]
        return i,rank,when


def grade(s,p,answer,now,intervals):
    i=p["lex_id"]
    tier=str(BANK[i][0])
    correct=answer.text==p["options"][0]
    passed=correct and not answer.assisted
    feedback=p["hint"]+" · "+p["english"]
    if p.get("due",0)>now:
        s["vocab_practice"]=s.get("vocab_practice",0)+1
        return correct,feedback+"　練習"
    early=s.setdefault("vocab_due",{}).setdefault(tier,[])
    later=s.setdefault("vocab_later",[])
    rank=p["lex_rank"]
    if rank<0:
        batch=s["vocab_batch"]
        batch.pop(0)
        if not passed:
            batch.append(i)
            return correct,feedback
    else:
        heapq.heappop(early if rank<3 else later)
    if passed:
        rank=min(rank+1,len(intervals)-1)
        delay=intervals[rank]
    else:
        rank=rank if correct else 0
        delay=intervals[0]
    heapq.heappush(early if rank<3 else later,[int(now)+delay,i,rank])
    return correct,feedback
