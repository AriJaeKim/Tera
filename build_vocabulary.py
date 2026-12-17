"""Export all five pinned community decks, including kana, affixes and alternate senses."""
import csv
import json
from pathlib import Path

rows = []
for tier in range(5, 0, -1):
    with Path(f"runtime/decks/src/n{tier}.csv").open(encoding="utf8") as source:
        for row in csv.DictReader(source):
            word = row["expression"].strip()
            rows.append([tier, word, row["reading"].strip() or word, row["meaning"].strip()])
assert len(rows)==8131 and all(all(row) for row in rows)
Path("curriculum/vocabulary.json").write_text(
    "[\n"+",\n".join(json.dumps(row,ensure_ascii=False) for row in rows)+"\n]\n",encoding="utf8")
