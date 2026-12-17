"""Mission conversations. Saves contain the stable arc:volume key and choice index."""
from syllabus import ARCS, ROOT

def read_rows(name):
    rows=[]
    for line in (ROOT/f"{name}.txt").read_text("utf8").splitlines():
        speaker,line,a,reply_a,b,reply_b,en=line.split("|")
        if not all((speaker,line,a,reply_a,b,reply_b,en)) or a==b:
            raise ValueError(f"Invalid choices in {name}: {line}")
        rows.append((speaker,line,a,reply_a,b,reply_b,en))
    return rows


BOOKS={}
for arc,name in enumerate(("bridge","forest","moon","bamboo","ferry","lighthouse")):
    rows=read_rows(name)
    if len(rows)!=len(ARCS[arc]):
        raise ValueError(f"Expected one scene per volume in {name}")
    BOOKS[arc]=dict(enumerate(rows,1))
for arc,row in enumerate(read_rows("echoes"),6):
    BOOKS[arc]={len(ARCS[arc])//2:row}

# Recall the player's actions, not just the companion's previous line.
CALLBACKS={
    "3:21":("3:5","あの小さい指のあと、この竹にも付いてるよ。","米にさわらなくてよかった。ここまで続いてたよ。"),
    "3:27":("3:19","あなたの百一歩目の足あとも、もう消えています。","命令書の赤い印が、霧でにじんできました。"),
    "4:22":("4:9","ハンカチのおかげで、切符の星の穴はきれいなままだよ。","ランプで乾かした切符、まだ少し温かいんだ。"),
    "4:26":("4:19","さっき一緒に水に手を入れたとき、ぼくの手、ふるえてたよね。","さっき後ろにいてくれたから、今度は一人で波を見られたよ。"),
    "5:18":("5:8","切った糸は、しおりにしています。","ほどいた糸は、まだ指に巻いています。"),
    "5:20":("5:12","壊したかぎ、まだポケットにあるんだ。","手についた油、まだ落ちないんだ。"),
    "0:6":("0:1","手紙の中の魚、ぼくが小さいときにかいたんだ。","あの糸の魚、父の手はとても早かったよ。"),
    "0:16":("0:15","あの子に紙をあげてよかったね。","いっしょに作った船、まだ二つとも見えるよ。"),
    "0:26":("0:12","さっきの電話みたいに、二回たたいてみようか。","電話でぼくの名前を言ったら、だれかが聞いてたね。"),
    "1:1":("0:5","きのう、三人目のことを聞いたね。","きのう、うちに来るって言ってくれたね。"),
    "1:7":("0:23","かさの下の、あとの二人。ここにいたのかな。","きみと五人の絵をかいたね。もう一人、顔がかけるかな。"),
    "1:20":("0:25","あの半分のたまご、おいしかったね。","持って帰ったたまご、朝にはなかったよ。"),
    "2:6":("1:28","何回でも言っていいって、言ってくれたね。そら。","おじいさんに聞いたよ。そらも手紙をはこんだんだって。"),
    "2:28":("2:24","ことばがなくてもいいって、言ってくれましたね。","ゆっくり待ってくれて、ありがとう。"),
    "3:14":("0:4","ミアラさんから、あなたも魚の作り方を習ったと聞きました。","レンさんが、しっぽが二つある魚の話をしてくれました。"),
    "5:14":("0:14","写真のお姉さんのこと、前に聞いてくれたね。","あの日、写真を持ってきてくれてよかった。"),
    "7:49":("1:9","右足の同じ場所に穴があったそうですね。","右の靴が二つ。あなたが探してくださったそうですね。"),
    "11:23":("1:19","森で三人の名前を書いてくれた紙、今も持ってる。","「三人で、森を歩きました」。あの続きが書けそうだ。"),
    "13:38":("0:12","あの日、きみが電話に返した合図を、ずっと覚えてる。","電話口で名乗ったときの、あのかすかな息づかいを覚えてるかい。"),
    "14:38":("5:14","灯台であなたが母の姉のことを尋ねた日から、ずっと名前を探していたの。","灯台から一緒に手を振ったあの日、母は一人ではなかったんだね。"),
}


def key(arc,volume):
    return f"{arc}:{volume}"


# Readings for story-specific terms in the N4 dialogue. Keep the spoken line clean.
N4_READINGS={
    "竹林":"ちくりん","鈴":"すず","霧":"きり","命令":"めいれい","剣":"けん",
    "隊長":"たいちょう","半音":"はんおん","船頭":"せんどう","灯台":"とうだい",
    "待合所":"まちあいじょ","網":"あみ","味噌":"みそ","鐘":"かね","隅":"すみ",
    "小刀":"こがたな","町長":"ちょうちょう","封":"ふう","祖母":"そぼ","切符":"きっぷ",
}


def episode(arc,volume,log):
    row=BOOKS[arc].get(volume)
    if not row:
        return None
    speaker,line,a,left,b,right,en=row
    event=key(arc,volume)
    trigger=CALLBACKS.get(event)
    if trigger and trigger[0] in log:
        line=trigger[1+log[trigger[0]]]+"　"+line
    hint="どちらでもいいよ。"
    if 3<=arc<=5:
        text=line+a+b
        hint+="　"+"　".join(f"{word}（{kana}）" for word,kana in N4_READINGS.items() if word in text)
    return dict(stage=11,location="gate",event=event,speaker=speaker,word=speaker,jp=line,
                ask="どう答える？",options=[a,b],replies=[left,right],english=en,hint=hint.rstrip())


def history(log,limit=None):
    events=log
    if limit:
        from itertools import islice
        events=reversed(list(islice(reversed(log),limit)))
    for event in events:
        choice=log[event]
        arc,volume=map(int,event.split(":"))
        p=episode(arc,volume,log)
        yield dict(speaker=p["speaker"],line=p["jp"],answer=p["options"][choice],
                   reply=p["replies"][choice],arc=arc,volume=volume)


def walkthrough(arc):
    # Keep the original eleven deep links. New IDs use volume + 10.
    order=[0,1,2,3]
    length=len(ARCS[arc])
    for volume in range(1,length+1):
        if volume in BOOKS[arc]:
            order.append(10+volume)
        if volume*5//length>(volume-1)*5//length and volume<length:
            order.append(3+volume*5//length)
    return order+[8,9,10]
