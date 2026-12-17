# Hoshikawa writing guide

Contains spoilers through N1.

## What counts

Run `python -X utf8 narrative_audit.py` from the project root. The long-term target is four million Japanese script characters. It is a production goal, not a measure of study time. The audit counts distinct strings including punctuation in narration, decisions, party scenes, field instructions, optional memory exchanges, mission conversations and conditional lines. Both alternatives count toward the written script. A single playthrough sees only the selected replies. The audit excludes translations, headings, interface copy, generated chat, repeatable reward templates and vocabulary exercises.

## Continuing the story

N5 through N3 have one two-way exchange per volume. N2 and N1 each have three midpoint conversations and the original story scenes. There are 138 open slots in N2 and 225 in N1. Filling these slots alone will still leave most of the long-term target unwritten. Substantial character quests and independent town stories belong in that budget.

| Arc | What the party learns | What to leave unresolved |
| --- | --- | --- |
| 川の向こうへ | Ren recognizes the red thread and the family knock. Miara finds a photograph of two sisters. | Who is the third place setting for? |
| 森の手紙 | The second chair bears the name Sora. A song has two parts. | Where did the older child go? |
| 月の箱 | The song ends with おかえり. Yui can answer ただいま. | Only the final reading decision opens the box. |
| 消えた道 | Shion recognizes her brother’s trail marks. | Why would a mapmaker leave a house off his map? |
| 雨の渡し場 | A ferry ticket shows that someone once protected Ren. | Keep the circumstances of the crossing for the council records. |
| 灯台の約束 | Miara connects her aunt with the white hat and the lighthouse window. | Keep the aunt’s name for the final postcard. |

Ren speaks casually, often starting with a concrete observation and then admitting what he fears. Miara notices ordinary household details. Yui listens for the words left out of a song. Shion speaks formally and grows from following orders to taking responsibility for them. Preserve these differences when simplifying vocabulary.

## N4 continuity

Each new exchange reuses a word from the associated study volume, sometimes in an inflected form. In 灯台の約束 volume 20, for example, Ren describes the narrow stairs with 通れない, the negative potential of 通る. **ヒント** gives readings for selected story terms. Difficulty labels are approximate.

- In the bamboo grove, Nao leaves rice on the path. Shion must decide how to protect a child when her orders limit how far she can go. Return to the missing stones in volumes 21 and 27.
- At the ferry, Ren starts to recall how Sora helped him out of the water. The wet ticket and his first attempt to touch the water come back in volumes 22 and 26. The flag remains the deciding signal for departure.
- At the lighthouse, Miara’s aunt is her mother’s older sister. Yui’s diary and the rusted door lead to different replies in volumes 18 and 20. The small sealed note points toward the letter beside the great lamp. Only the final decision lights it.

## N3 continuity

Each arc has 98 conversations. Keep the original scene at volume 49 and leave the final inference to the player. The six new callbacks per arc can reference either answer, so the next clue must still make sense without the callback.

- In 霧の市場, Ren recognises his father's voice before Miara hears her childhood laughter. The merchants first disagree about the white bottle. The player must then compare their accounts of who brought the stars.
- In 眠らない図書館, the librarian remembers only what is written down. Shion recognises her brother's work. The damaged record dates to the flood twenty years ago. The rain lasted seven days.
- In 影の橋守, the inn key and a third plate of bread connect Miara to the keeper. Leave his relationship to Yui for N1. The bridge stays closed until the party answers his question.

## Adding an exchange

Use the seven pipe-separated fields in [bridge.txt](bridge.txt). Speaker, opening, first player answer, first reply, second player answer, second reply, optional English help text. Supply all seven fields. Give both choices a credible consequence and keep the speaker consistent across each pair of replies. Reuse a word from that volume in a different situation where possible. Check the scene aloud on a phone-sized display.

Keys in [episodes.py](../episodes.py) combine a zero-based arc and a one-based completed volume. They are persistent save identifiers. Keep existing keys and choice order stable. In [echoes.txt](echoes.txt), each row belongs to one arc starting at N2. The original N3 midpoint scenes remain at volume 49 of [market.txt](market.txt), [library.txt](library.txt) and [keeper.txt](keeper.txt). The original N4 midpoint scenes are at volume 14 of [bamboo.txt](bamboo.txt), [ferry.txt](ferry.txt) and [lighthouse.txt](lighthouse.txt). Register additional volumes in `BOOKS` without moving those entries. A `CALLBACKS` entry points to an earlier key and gives one opening for each prior answer. The base line must also work when an older save has no prior choice.

Run the narrative audit and the full route simulation in [syllabus_test.py](../syllabus_test.py). Update the expected counts as coverage grows. Use [guide_test.py](../guide_test.py) and [world_test.py](../world_test.py) to verify real-save behavior in a temporary database and a separate no-save preview.
