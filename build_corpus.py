"""Build the offline reading bank from the pinned sources in SOURCES.md."""
import csv, hashlib, json, re, zipfile
from pathlib import Path
from collections import defaultdict
import fugashi

archive = Path("runtime/jpn-eng.zip")
assert hashlib.sha256(archive.read_bytes()).hexdigest()=="af9e98121df9ce9c8a258bf81033905cb38f31bbc26432f3354d8ace316f20ee"
bank = {}
for n in range(5,0,-1):
    with open(f"runtime/decks/src/n{n}.csv", encoding="utf8") as f:
        for row in csv.DictReader(f):
            word, kana = row["expression"], row["reading"]
            if re.fullmatch("[一-龯々ぁ-んァ-ヶー]+",word) and re.fullmatch("[ぁ-んー]+",kana):
                bank.setdefault((word,kana),(n,row["meaning"]))

tagger=fugashi.Tagger()
hira=str.maketrans({k:k-96 for k in range(0x30a1,0x30f7)})
pairs=defaultdict(dict)
for line in zipfile.ZipFile(archive).read("jpn.txt").decode().splitlines():
    en,ja,credit=line.split("\t")
    if not 6<=len(ja)<=48 or re.search("[a-zA-Z0-9]|トム|メアリー|自殺|殺す|死ね|セックス",ja):
        continue
    for token in tagger(ja):
        key=token.surface,(token.feature.kana or "").translate(hira)
        if key not in bank or ja.count(key[0])!=1 or key[0]==key[1]:
            continue
        if token.feature.pos1 in ("助詞","助動詞","接尾辞","接頭辞","記号"):
            continue
        pairs[key].setdefault(ja,(ja,en,credit))
out=[]
for (word,kana),(n,meaning) in bank.items():
    examples=pairs.get((word,kana))
    if not examples:continue
    best=sorted(examples.values(),key=lambda ex:abs(len(ex[0])-(10+(5-n)*3)))[:2]
    out.append([n,word,kana,meaning,best])
Path("curriculum/readings.json").write_text(json.dumps(out,ensure_ascii=False,indent=None).replace("]], [","]],\n["),"utf8")
print([sum(row[0]==n for row in out) for n in range(5,0,-1)])
