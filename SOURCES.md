# Tera sources and companion options

## In use

- [Elnath](https://github.com/AriJaeKim/Elnath/tree/a4a351fb6e09dafc4b8acef2e1a9e134b52dcdfe) by Ariel, [MIT](assets/elnath/LICENSE). The seven original [paint sheets](assets/elnath) supply architecture, terrain, foliage and water detail. [worldclock.js](worldclock.js) adapts the seeded weather and phase calculations from `crates/elnath_sim/src/clock.rs` for browser time. Tera has its own Three.js shaders and commuter routes. [traveler.js](traveler.js) loads Elnath’s original MIT Aster VRM and Breeze VRMA through the GLTFLoader bundled with Three.js. Tera uses the matched skeleton, standard glTF textures and a Three.js toon material. Full MToon shading, spring bones and arbitrary VRM retargeting are outside this implementation.

- [RPG-JS](https://github.com/RSamaium/RPG-JS/tree/bf30a0864cc662699fb1116dfde22762c9e30435) by Samuel Ronce, MIT. The pinned subset in [vendor/rpgjs](vendor/rpgjs/LICENSE) contains turn-battle/src/core/actions.ts and commands.ts plus battle-kit/src/visual-effect.ts from packages/. Two runtime imports in actions.ts point to sibling TS files. Node strips upstream type-only imports. No npm RPG-JS server is required.
- [battle.mjs](battle.mjs) uses turnBattleAction and actionCommand to resolve targeting, multiple hits, healing and mana effects on the host. Tera sets fixed damage, checks Japanese answers, applies enemy turns, rewards and saves. The guided campaign caches fixed RPG-JS command results per skill and equipment combination in [encounters.py](encounters.py). Three.js 0.180.0 renders the original terrain in [lands.js](lands.js), the connected regions, town and shrine. PixiJS 6.5.10 and pixi-live2d-display 0.4.0 render the companion.
- [GDQuest Open RPG](https://github.com/gdquest-demos/godot-open-rpg/tree/d59f2f71bc046ac53239a4e590861269e7100a36) supplied the [Kenney Tiny Town](https://kenney.nl/assets/tiny-town) sheet in assets/town.png. Kenney publishes Tiny Town under CC0. See also [GDQuest notice](assets/GDQUEST-LICENSE.txt).

## Free model options

Free downloads can have separate use and redistribution restrictions. Only import packages you have permission to use. The alternatives below have not been tested with Tera.

- [Miara](https://www.live2d.com/en/learn/sample/miara/) can be imported from a compatible Japanese runtime ZIP. The ZIP is not included. [Rice Glassfield](https://www.live2d.com/en/learn/sample/rice-glassfield/), [Hiyori](https://www.live2d.com/en/learn/sample/momose-hiyori/) and [Tororo and Hijiki](https://www.live2d.com/en/learn/sample/tororo-hijiki/) are other official samples. Read the [sample terms](https://www.live2d.com/en/learn/sample/model-terms/) and each download page. Keep Miara and Hiyori designs unchanged.
- [Toki, the rabbit princess](https://booth.pm/en/items/3072192) by Yukinoa explicitly permits personal and commercial game use. Choose the ZIP. Credit Yukinoa when publishing, leave illustrations unchanged and do not redistribute model data.
- [SnowBear’s witch](https://booth.pm/en/items/6499774) includes five expression shortcuts for VTube Studio. [Ice Girl](https://booth.pm/en/items/5975192) is distributed as RAR. Both listings focus on streaming. Confirm game rights before use. Tera accepts ZIP only.

## Other open-source references

[Coric’s Quest](https://github.com/tung/corics-quest) illustrates a compact complete JRPG. [Trial Tower](https://github.com/WhiteMinds/trial-tower) offers another combat reference. [inkjs](https://github.com/y-lohse/inkjs) supports branching dialogue and [py-fsrs](https://github.com/open-spaced-repetition/py-fsrs) schedules reviews. These are research references only. Guided review currently measures spacing in attempts.

## Japanese curriculum

The story, chapter decisions, grammar prompts, party dialogue, N5 example bank and opening vocabulary scenes are original to Tera. The offline bank in [readings.json](curriculum/readings.json) pairs entries from [Jamie Sinclair’s community JLPT lists](https://github.com/jamsinclair/open-anki-jlpt-decks/tree/1ad66734417aca9dbcca6b2d5ee440cb13ab3ba0) with example sentences. See [MIT notice](curriculum/DECK-LICENSE.txt). The lists credit chyyran/jlpt-anki-decks and tanos.co.uk. Tier assignments are unofficial.

The third-party Japanese and English sentence pairs in the offline bank come from [ManyThings](https://www.manythings.org/anki/) and [Tatoeba](https://tatoeba.org/) under [CC BY 2.0 France](https://creativecommons.org/licenses/by/2.0/fr/). Each pair retains its sentence IDs and author credits. The journal credits the current example. The app uses the Japanese side and temporarily blanks targets for practice. Automatic token and reading matching may contain errors. No sentence-by-sentence human review has been performed.

[vocabulary.json](curriculum/vocabulary.json) contains all 8,131 rows from those same five MIT-licensed decks. Rebuild with `env/Scripts/python -X utf8 build_vocabulary.py` from the pinned checkout. Two kana-only entries use their expression where the source reading is empty. Keep the row order stable because progress refers to row numbers. The listening scripts, sentence-order prompts and introductory kana situations were written for Tera.

The committed reading bank is ready for offline use. For a reproducible rebuild, check out the pinned community lists under runtime/decks, place the [2026-02-13 sentence archive](https://www.manythings.org/anki/jpn-eng.zip) at runtime/jpn-eng.zip, and run `env/Scripts/python -X utf8 build_corpus.py`. The script checks the archive SHA-256 because the upstream URL changes. Keep the pinned ordering for existing saves. Changing the bank or mission boundaries requires a progress migration.

## Character continuity and optional mature themes

[Elnath’s flooded road](https://github.com/AriJaeKim/Elnath/blob/0a74a2e/MECHANICS_LOCK.md) records a witnessed event once per contributor and preserves it through retries. Tera applies that pattern to a voluntary choice per companion and chapter. A later greeting recalls the choice. A Japanese learner can practice a kind offer, a request for space or a shared plan without a score penalty. The world state stays in SQLite.

Additional projects reviewed for future development, with no code or assets imported here.

- [Neighborly](https://github.com/ShiJbey/neighborly) (MIT) models directed relationships, personal traits and life events. Borrow the idea of different perspectives on a shared experience.
- [Ink](https://github.com/inkle/ink) (MIT) and [inkjs](https://github.com/y-lohse/inkjs) support conditional dialogue, reconverging branches and saved story state. Useful when short paired choices grow into multi-scene conversations.
- [SillyTavern](https://github.com/SillyTavern/SillyTavern) (AGPL-3.0) and [RisuAI](https://github.com/RisuAI/RisuAI) offer character context and lorebook references. Tera keeps user-inspectable facts separate from chat history.
- [Character Studio](https://github.com/M3-org/CharacterStudio) and [three-vrm](https://github.com/pixiv/three-vrm) are MIT-licensed tools for building and displaying a separate original 3D cast. Each asset still needs its own usage rights. They do not directly import into the Live2D picker.

The official [Miara](https://www.live2d.com/en/learn/sample/miara/) and [Rice](https://www.live2d.com/en/learn/sample/rice-glassfield/) pages specifically flag even the appearance of erotic speech or expression in the sample data terms. Their interactions stay nonsexual. For a future private adult storyline use original, clearly adult characters with suitable rights, separate opt-in and revocable choices. Keep the ordinary learning path fully available.
