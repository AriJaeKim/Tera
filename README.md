# Tera

Tera is an open-source Japanese tutor that runs locally on Windows. Learn kanji through voiced fantasy adventures, talk with a companion and review words from earlier chapters.

Tera’s code is licensed under [AGPL-3.0](LICENSE). The Live2D runtime, models and third-party data have [separate terms](SOURCES.md).

## Getting started

    git clone --recurse-submodules https://github.com/AriJaeKim/Tera.git
    cd Tera

Follow [local installation](#local-installation) to install dependencies and download the models. Then run `Start.cmd` and finish the welcome screen. Keep the host awake for optional phone access.

## Hoshikawa

Start at **里**. Miara’s mother has forgotten a guest at the inn. A key on the far side of the river leads to a trade in stolen memories. The journey spans five chapters, each with three linked arcs. Ren follows his father’s letters and Shion recognizes her brother’s map. They join through the story. Their answers, the people you meet and recovered treasures appear in **旅の記録**.

| Chapter | Journey | Volumes | Reading targets | Vocabulary entries |
| --- | --- | ---: | ---: | ---: |
| N5 星のかぎ | Bridge, forest, moon hill | 87 | 433 | 718 |
| N4 消えた道の先 | Bamboo grove, harbor, lighthouse | 84 | 424 | 668 |
| N3 記憶を売る街 | Market, library, shadow bridge | 294 | 1,475 | 2,140 |
| N2 沈黙の証人 | Valley, observatory, council | 141 | 700 | 1,906 |
| N1 星を還す者 | Checkpoint, tomb, headwaters | 228 | 1,144 | 2,699 |

The route includes 75 story beats, 15 party introductions, 471 mission conversations, 45 field objectives, 30 grammar prompts, 15 sentence-order problems, 15 listening comprehension scenes and 15 reading decisions. Each grammar pattern returns in a second situation later in the arc. Most of the 834 volumes are vocabulary battles. The 4,176 reading targets and 8,131 vocabulary entries overlap. The five community decks contain 7,896 distinct expression strings, including variants, alternate senses, kana words, loanwords and affixes. Their levels are estimates.

After each battle, **語彙** asks you to match a word with a context or meaning. The first set includes いいえ, いくら, ちょっと and どこ. Later checks reverse direction. Japanese context is used when available. Other prompts use English definitions. Listen to a word or take a hint to practice without earning credit. **旅の記録** tracks vocabulary and readings separately.

In **聴解**, use **▶ 聞く** to hear a message and choose the answer. **ヒント** reveals the transcript for practice. In **文の組み立て**, arrange the four parts mentally and choose the one in the starred third position.

The [JLPT test sections](https://www.jlpt.jp/e/guideline/testsections.html) inform the skill areas. This implementation does not cover every task format, long passage, integrated reasoning question or grammar pattern. Examples and dialogue can contain unfamiliar language. This is a practice game with limited grammar coverage and no JLPT readiness assessment.

**世界地図** opens free exploration. Walk with WASD, tap to move or use **地図** for instant travel. Exploring a later region leaves the current chapter and vocabulary intact. Rest with a companion to select their support on a correct answer every third combat turn. Miara restores MP, Ren adds damage and Shion blocks incoming damage. First rest in each region grants 5 XP and a potion. The story handles travel automatically.

Open **世界地図 → 旅人** to inspect Aster, the 3D player character from Elnath. **全体** returns to the travel camera. The companion picker changes the Live2D conversation partner separately. The other party members still use sprites.

The free world uses a shared four-minute day and eight weather periods per day. Open **地図** for the forecast or **空を見る** for a spoken observation. Three local travelers follow the causeway, shortening their trips in rain and seeking shelter during storms. Their routes are visual simulations based on the device clock. There is no background game server, and simulated time never advances the study schedule.

Each volume requires both victory and three diamonds on every assigned word. Watch the enemy’s next attack. Attack to build MP, guard to block, spend two MP on a burst or drink a potion to heal. Miara rescues a fallen party without erasing study progress. Each arc closes with a boss and a story decision.

- **▶ 聞く** plays the current sentence. The music note beside the story reads the narration. **ゆっくり** slows speech. N5 adds kana to the sentence and the choices in the first exercise. Those cues disappear for independent recall.
- **ヒント** gives a Japanese example or clue. Choose the missing word, select its reading and recall it using the kana buttons, keyboard or **話す**. Confirm the transcript before submitting. Listening or taking a hint during reading or recall makes that answer practice. Try again unaided to earn the next diamond.
- **旅の記録** shows progress, each word’s diamonds and past story scenes. A wrong answer drops one step. Every word, including assigned reviews, must reach three diamonds to unlock the next volume. There is no session timer or daily limit.
- Tap the companion for **会話する** to practice the current situation with the local tutor. **仲間 → Live2Dの仲間を変える** switches rigs or imports a trusted runtime ZIP with a single model3 manifest, moc3 and textures. Imported models stay under Kaiwa/data. Fresh installs start with Mao.

### Long-term recall

The first unaided recall starts a real-time schedule. Recall the word again after 10 minutes, then a day after that success, then a week later. The third arc of each chapter waits for all assigned reading and vocabulary entries to pass those checks. Early practice cannot advance the clock. A miss restarts the sequence. The journal distinguishes immediate completion from week-later recall. When waiting for reviews, you can practice, explore or return later.

Words come back after another 30 days and then every 90 days. Overdue words from earlier levels can appear alongside current lessons. After the ending, **星の復習** opens when words are due. Time intervals are scheduling choices, not a guarantee of retention.

The shared SQLite row `tera_lesson` saves after each answer. Revision checks reject stale answers across devices. Earlier guided saves carry forward their counters and up to two steps per word. Additional reviews are scheduled by completed volumes, initially after three more volumes, then at increasing intervals capped at 64. A volume includes up to six due reviews. Audio and hint use for the current turn is remembered in that browser. Per-word mastery here means recall in these exercises, including transcript matching, without pronunciation grading.

**散歩 → 行き先** jumps to a shop, inn, courier, chest or gate. **レッスン** resumes the story. **冒険** opens a separate three-boss RPG-JS campaign. Two correct readings unlock a two-hit spell. **村** returns to town. This separate save (`tera_save`) keeps HP and battle XP independent. **冒険 → 練習場** opens the older bilingual trail.

**English hint** reveals a word meaning and example translation, or a clue for a story decision. The Japanese controls and audio stay available. For testing, open [the preview](http://127.0.0.1:8765/?preview=1) or append `?preview=1` to the phone URL. Skip through questions, jump to any chapter, or switch exercise types. Open [vocabulary preview](http://127.0.0.1:8765/?preview=1&exercise=vocab) or the [story walkthrough](http://127.0.0.1:8765/?preview=1&scene=0) directly. The walkthrough has 40 stops in each N5 arc, 39 in each N4 arc, 109 in each N3 arc and 12 in each later arc. [Start at Ren’s letter](http://127.0.0.1:8765/?preview=1&arc=0&scene=11), choose a response and jump to Conversation 6 to hear Ren refer back to it. Preview choices last until you refresh, restart the story or return to the lesson. Use **Next scene**, **Back**, or the scene selector. The URL preserves the story position on refresh. Preview answers are checked locally and leave lesson progress unchanged. **Resume lesson** returns to the saved position. Other features such as the separate battle campaign still use real saves.

## Mission conversations

Each of the 87 N5, 84 N4 and 294 N3 volumes has a conversation after battle. Try the N4 walkthrough at [the bamboo grove](http://127.0.0.1:8765/?preview=1&arc=3&scene=11), [the ferry](http://127.0.0.1:8765/?preview=1&arc=4&scene=11) or [the lighthouse](http://127.0.0.1:8765/?preview=1&arc=5&scene=11). The N3 party visits [the mist market](http://127.0.0.1:8765/?preview=1&arc=6&scene=11), [the sleepless library](http://127.0.0.1:8765/?preview=1&arc=7&scene=11) and [the bridge keeper](http://127.0.0.1:8765/?preview=1&arc=8&scene=11). N2 and N1 each have one follow-up near the midpoint of each arc. Both responses advance the conversation. They change the companion’s reply, and 38 scenes recall earlier choices. The choices do not award mastery credit or change the main ending. **旅の記録 → 旅の会話** lets you revisit the exchanges and hear the reply again. Existing saves keep their progress and can visit earlier conversations in the walkthrough.

See the [writing guide](curriculum/NARRATIVE.md) for the scope of the script, continuity notes and the character count.

## Companion memory

Open **仲間 → ふたりの記憶**. Answer an optional question or save a short fact. Try a greeting with **あいさつ** three answers later. Each chapter offers a different exchange. You can search, pin or forget entries and edit your own notes. No choice affects lesson progress or unlocks romance. Clearing an entry removes it from the live index. Existing chat history and backups are separate.

The local FastAPI service under `/memory` shares the host SQLite database and access controls. Memories are scoped to the selected companion and shared by devices on the same host profile. This is a single-user application. The server stores explicit notes and chosen exchanges only. Japanese token and kana search use Kaiwa’s tokenizer and SQLite FTS5. Local Ollama and Colibri free chat and roleplay receive at most four retrieved facts, using the latest message and current study word for ranking. No embedding service is required. Cloud model requests skip this retrieval step. Earlier replies that mention memories can still be in conversation history.

## Mountain trail

Practice twelve words across Station, Market and Summit. Listen at full or reduced speed, say the word or the example sentence, or select a reading. Only an explicit microphone action starts recording. Whisper checks the transcript locally. A match checks recognition, not pronunciation quality. Use **Save for review** to add a word to Kaiwa’s spaced repetition queue or **Roleplay with Mao** to practice it in context.

Each distinct word earns 10 XP once per host calendar day. Clear a stop for a one-time 20 XP bonus and unlock the next stop. Every 60 XP advances the tree. The daily goal is three words. Your trail streak counts days with a correct answer. Progress lives in the mao_steps table of the same SQLite database as Kaiwa. Phones and desktops refresh on return and every 20 seconds while Home is visible.

## Voice and model choices

Settings offers five VOICEVOX voices, speed, expression and a preview button. Credits are VOICEVOX:春日部つむぎ, VOICEVOX:四国めたん, VOICEVOX:ずんだもん, VOICEVOX:雨晴はう and VOICEVOX:冥鳴ひまり. Check the [VOICEVOX terms](https://voicevox.hiroshiba.jp/term/) and speaker terms before sharing audio. An in-memory cache holds up to 48 neural utterances. Open JTalk handles fallback synthesis. The avatar uses audio amplitude for mouth movement. Live calls are turn-based. Tap Mao to interrupt playback.

Ollama is the default. An optional Colibri adapter expects a separately managed loopback server exposing /v1/models and /v1/chat/completions. Set TERA_COLIBRI_PORT (default 8000) and TERA_COLIBRI_MODEL (default colibri) before launch, then choose Local (Colibri) in Settings. If unavailable, choose Local (Ollama). Tera does not install or launch Colibri. The adapter was exercised against Ollama's compatible API. Native Colibri performance is unverified.

## Local installation

This checkout uses Python 3.12, Node 26.3.0 on PATH (native TypeScript support for combat), npm, Chrome for smoke tests and Tailscale for phone access. It pins Kaiwa and Open-LLM-VTuber as submodules. Only the VTuber model, expression map and Cubism runtime are used. Kaiwa supplies the application, tutor and learning history. The optional ONNX pronunciation disambiguator is absent.

To rebuild on another Windows x64 machine, clone recursively and run the following in PowerShell from the project folder.

    git submodule update --init --recursive
    py -3.12 -m venv env
    .\env\Scripts\python -m pip install -r requirements.lock
    npm.cmd ci

For neural voices, extract [VOICEVOX Engine 0.26.2 Windows CPU](https://github.com/VOICEVOX/voicevox_engine/releases/tag/0.26.2) into runtime so that runtime/windows-cpu/run.exe exists. The launcher starts it on 127.0.0.1 port 50139 with the mutable API disabled.

Extract the [Ollama Windows amd64 archive](https://github.com/ollama/ollama/releases/tag/v0.40.23) to runtime and [whisper-bin-x64.zip](https://github.com/ggml-org/whisper.cpp/releases/tag/v1.8.2) to runtime so Release/whisper-cli.exe is present. Place [ggml-small.bin](https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin) and extracted [JMdict English JSON](https://github.com/scriptin/jmdict-simplified/releases/tag/3.6.2%2B20261215195728) in Kaiwa/models. Then run

    .\env\Scripts\python launch.py
    $env:OLLAMA_HOST = '127.0.0.1:11439'
    .\runtime\ollama.exe pull qwen2.5:1.5b
    .\runtime\ollama.exe pull qwen3:4b-instruct-2507-q4_K_M
    Push-Location Kaiwa
    ..\env\Scripts\python -X utf8 -c "from server import dictionary; dictionary.build_if_needed()"
    Pop-Location

The smaller model is the default. The first response after a cold start can take a minute. AI output may be inaccurate. Check readings in the dictionary. Study data is in Kaiwa/data, outside Git. Start.cmd starts hidden local processes and opens the site. Restart with it after reboot. Launch does not install a Windows service.

## Phone and verification

The local URL is http://127.0.0.1:8765. For optional phone access, check that port 8445 is free and run `tailscale serve --bg --https=8445 http://127.0.0.1:8765` before using the phone QR in Settings. Sign into Tailscale on both devices as the same user. Use tailscale serve --https=8445 off to disable this route. The adapter checks the Tailscale login for remote requests. Keep both local services loopback-only and do not enable Funnel. Local users of this computer can access the app.

    .\env\Scripts\python -X utf8 lesson_test.py
    .\env\Scripts\python -X utf8 journey_test.py
    .\env\Scripts\python -X utf8 smoke.py

The first checks real inference, vocabulary scheduling and speech using a temporary lesson database. The second tests quest rewards and concurrent writes. The third uses Chrome with a phone viewport and simulated microphone over the configured HTTPS route. Test progress is isolated from learner XP.

Also run these checks from the project root with the app running. They exercise RPG-JS combat, guided review, the campaign and the companion picker with isolated writes.

    .\env\Scripts\python -X utf8 quest_test.py
    .\env\Scripts\python -X utf8 narrative_audit.py
    .\env\Scripts\python -X utf8 syllabus_test.py
    .\env\Scripts\python -X utf8 guide_test.py
    .\env\Scripts\python -X utf8 world_test.py
    node worldclock_test.mjs
    .\env\Scripts\python -X utf8 campaign_test.py
    .\env\Scripts\python -X utf8 companion_test.py
    .\env\Scripts\python -X utf8 memory_test.py

## Contributing

Issue reports and pull requests are welcome. For language corrections, include the word, reading, example sentence and proposed correction. For bugs, include reproduction steps and the checks you ran. Keep learner records, credentials, private chat logs and model downloads out of reports and commits.

## Licenses

See [sources and companion options](SOURCES.md) for RPG-JS, town graphics and model terms.

This content uses sample data owned and copyrighted by Live2D Inc. The sample data are utilized in accordance with terms and conditions set by Live2D Inc. This content itself is created at the author’s sole discretion.


Integration code under AGPL-3.0 as in Kaiwa/LICENSE. VT/LICENSE covers the MIT code. Mao and Cubism have separate Live2D terms, including VT/LICENSE-Live2D.md and the notices in VT/frontend/libs. Check those terms before redistributing any models or runtime files. JMdict is provided by the Electronic Dictionary Research and Development Group under its own [terms](https://www.edrdg.org/edrdg/licence.html).
