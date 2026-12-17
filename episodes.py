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
for arc,name in enumerate(("bridge","forest","moon","bamboo","ferry","lighthouse","market","library","keeper")):
    rows=read_rows(name)
    if len(rows)!=len(ARCS[arc]):
        raise ValueError(f"Expected one scene per volume in {name}")
    BOOKS[arc]=dict(enumerate(rows,1))
for arc,row in enumerate(read_rows("echoes"),9):
    BOOKS[arc]={len(ARCS[arc])//2:row}

# Recall the player's actions, not just the companion's previous line.
CALLBACKS={
    "6:25":("6:9","いっしょにふたを開けてくれたから、ここまで来られたよ。","先に店主に聞こうって言ってくれたの、正しかったよ。"),
    "6:28":("6:13","赤い店で歌ったせいか、まだ胸のあたりが温かいんです。","赤い店で瓶を並べたので、まだ指先が冷たいんです。"),
    "6:47":("6:39","レンにお父さんの声を聞かせてあげてよかったね。","青白い瓶に券を使ったから、光に目が慣れてきたよ。"),
    "6:55":("6:45","君が毛布をかけ直した瓶、まだ静かに眠ってたよ。","君が鎖の先をたどってくれたから、ここまで来られたんだ。"),
    "6:82":("6:66","あなたにもらった一回で聞いたんだけどね、","先に店の人に聞いてくれたおかげでね、"),
    "6:93":("6:83","レンが足で止めてくれたあの瓶だけど、","あなたが最初に見せてもらったあの瓶だけど、"),
    "7:7":("7:1","さっき休憩したから、目も元気だよ。","休まずに来たけど、疲れも忘れちゃう。"),
    "7:27":("7:12","さっきの鈴の音に、答えたのかもしれません。","静かに来たので、小さな音もよく聞こえます。"),
    "7:45":("7:34","あなたの署名を、司書の方が読み返していました。","レンが書いた二つの名前を、司書の方が読み返していました。"),
    "7:56":("7:42","あの時パンを分けていただいたので、まだ力があります。","板の箱にしまったパンは、今も無事です。"),
    "7:78":("7:68","さっき指で跡を測ってくれたから、大きさは分かるよ。","さっき光に当てて、ぬれた跡を見つけてくれたよね。"),
    "7:92":("7:84","さきほど一緒に歌ってくださった歌を思い出しました。","さきほど読んでくださった歌詞を思い出しました。"),
    "8:21":("8:13","『星』で指が動いたこと、まだ考えてるんだ。","さっき集めた木がよく燃えてるよ。"),
    "8:28":("8:19","橋に置いたお菓子、朝にはなくなってたよ。","みんなで分けたお菓子、母さんにも食べさせたかったな。"),
    "8:48":("8:36","宿のことをたずねた時は動かなかったのに、","あの時お願いされた祖母の歌を、また歌いました。"),
    "8:60":("8:39","水筒を渡した時のように、今度も手を貸したいのです。","あの時は休んでもらいましたが、今度は手を貸したいのです。"),
    "8:85":("8:69","さっき手をにぎってくれたから、もうこわくないよ。","さっき鍵を出そうと言ってくれたから、ここまで来られたよ。"),
    "8:91":("8:74","あなたが手帳に写した印のおかげで、","あなたが記録と比べてくれたおかげで、"),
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


N3_READINGS={
    "瓶":"びん","番号札":"ばんごうふだ","棚":"たな","帳面":"ちょうめん","霧":"きり","商人":"しょうにん",
    "司書":"ししょ","書庫":"しょこ","表紙":"ひょうし","洪水":"こうずい","足跡":"あしあと",
    "仮面":"かめん","橋守":"はしもり","星守":"ほしもり","鍵":"かぎ","鎖":"くさり","預かる":"あずかる",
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
    if 3<=arc<=8:
        readings=N4_READINGS if arc<=5 else N3_READINGS
        text=line+a+b
        hint+="　"+"　".join(f"{word}（{kana}）" for word,kana in readings.items() if word in text)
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
