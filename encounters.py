"""Adventure combat. Fixed RPG-JS commands can be resolved once per loadout."""
from functools import lru_cache
from fastapi import HTTPException
from quest import new_game, resolve

NAMES = ["川のきつね","森のよろい","月のりゅう","竹のきつね","船の番人","灯の竜",
         "霧の狐","書庫の番人","影の竜","砂の狐","星の番人","沈黙の竜","忘却の狐","墓所の番人","暁の竜"]


def party():
    return dict(hp=16,mana=1,potions=2,xp=0,wins=0,falls=0,turn=0,damage=0)


@lru_cache(maxsize=12)
def command(skill,bond):
    # Tera skills have no random rolls. Resolve on a full target, then clamp
    # the resulting deltas to the party's current health, mana and foe HP.
    model=dict(new_game(),hp=5,enemy=99,mana=2,bond=bond)
    hit=resolve(model,skill)
    return hit,model["hp"]-5,model["mana"]-2


def view(s,arc,length,size):
    p=s["party"]
    boss=s["mission"]==length-1
    total=size*(5 if boss else 4)
    level=1+p["xp"]//100
    return dict(**p,level=level,maxhp=16+min(10,level-1),boss=boss,
                enemy=max(0,total-p["damage"]),total=total,name=NAMES[arc],
                incoming=(1,0,4,1,2)[p["turn"]%5]+int(boss),kind=arc%3)


def turn(s,p,skill,correct,assisted):
    f=p["fight"]
    if not f or not f["enemy"]:
        return ""
    actor=s["party"]
    if skill=="burst" and actor["mana"]<2:
        raise HTTPException(409,"魔力が足りないよ。")
    if skill=="potion" and (not actor["potions"] or actor["hp"]>=f["maxhp"]):
        raise HTTPException(409,"薬は使えないよ。")
    if assisted and correct:
        return "練習"
    hit=0
    incoming=f["incoming"]+int(not correct)
    if correct:
        # Earlier chapters grant lasting upgrades.
        bond="pact" if skill=="ward" and p["arc"]>=1 else "blade" if p["arc"]>=3 else ""
        hit,heal,mp=command(skill,bond)
        if skill=="potion":
            actor["potions"]-=1
            incoming=0
        if skill=="ward":
            incoming=0
        actor["mana"]=min(3,actor["mana"]+mp)
        actor["hp"]=min(f["maxhp"],actor["hp"]+heal)
        if (actor["turn"]+1)%3==0:
            support=actor.get("support","mage")
            if support=="mage":
                actor["mana"]=min(3,actor["mana"]+1)
            elif support=="scout":
                hit+=2
            else:
                incoming=0
        actor["damage"]+=hit
    actor["turn"]+=1
    if actor["damage"]>=f["total"]:
        prize=50 if f["boss"] else 10
        actor["xp"]+=prize
        actor["wins"]+=1
        actor["potions"]=min(9,actor["potions"]+1)
        return f"勝った！　+{prize} XP　薬 +1"
    actor["hp"]-=incoming
    if actor["hp"]<=0:
        actor.update(hp=f["maxhp"],mana=0,falls=actor["falls"]+1)
        return "ミアラが助けてくれた！　MP 0"
    boost={"mage":"MP +1","scout":"レン +2","guard":"シオン ♢"}[actor.get("support","mage")] if correct and actor["turn"]%3==0 else ""
    return f"⚔ −{hit}　♡ −{incoming}　{boost}"


def camp(s):
    p=s["party"]
    p.update(damage=0,turn=0,mana=max(1,p["mana"]),hp=min(16+min(10,p["xp"]//100),p["hp"]+4))
