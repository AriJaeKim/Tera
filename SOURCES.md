# Tera sources and companion options

## In use

- [RPG-JS](https://github.com/RSamaium/RPG-JS/tree/bf30a0864cc662699fb1116dfde22762c9e30435) by Samuel Ronce, MIT. The pinned subset in [vendor/rpgjs](vendor/rpgjs/LICENSE) contains turn-battle/src/core/actions.ts and commands.ts plus battle-kit/src/visual-effect.ts from packages/. Two runtime imports in actions.ts point to sibling TS files. Node strips upstream type-only imports. No npm RPG-JS server is required.
- [battle.mjs](battle.mjs) uses turnBattleAction and actionCommand to resolve targeting, multiple hits, healing and mana effects on the host. Tera sets fixed damage, checks Japanese answers, applies enemy turns, rewards and saves. Node runs once per successful spell or potion. Three.js 0.180.0 renders the town and shrine. PixiJS 6.5.10 and pixi-live2d-display 0.4.0 render the companion.
- [GDQuest Open RPG](https://github.com/gdquest-demos/godot-open-rpg/tree/d59f2f71bc046ac53239a4e590861269e7100a36) supplied the [Kenney Tiny Town](https://kenney.nl/assets/tiny-town) sheet in assets/town.png. Kenney publishes Tiny Town under CC0. See also [GDQuest notice](assets/GDQUEST-LICENSE.txt).

## Free model options

Free downloads can have separate use and redistribution restrictions. Only import packages you have permission to use. The alternatives below have not been tested with Tera.

- [Miara](https://www.live2d.com/en/learn/sample/miara/) is active here from the supplied Japanese ZIP. [Rice Glassfield](https://www.live2d.com/en/learn/sample/rice-glassfield/), [Hiyori](https://www.live2d.com/en/learn/sample/momose-hiyori/) and [Tororo and Hijiki](https://www.live2d.com/en/learn/sample/tororo-hijiki/) are other official samples. Read the [sample terms](https://www.live2d.com/en/learn/sample/model-terms/) and each download page. Keep Miara and Hiyori designs unchanged.
- [Toki, the rabbit princess](https://booth.pm/en/items/3072192) by Yukinoa explicitly permits personal and commercial game use. Choose the ZIP. Credit Yukinoa when publishing, leave illustrations unchanged and do not redistribute model data.
- [SnowBear’s witch](https://booth.pm/en/items/6499774) includes five expression shortcuts for VTube Studio. [Ice Girl](https://booth.pm/en/items/5975192) is distributed as RAR. Both listings focus on streaming. Confirm game rights before use. Tera accepts ZIP only.

## Other open-source references

[Coric’s Quest](https://github.com/tung/corics-quest) illustrates a compact complete JRPG. [Trial Tower](https://github.com/WhiteMinds/trial-tower) offers another combat reference. [inkjs](https://github.com/y-lohse/inkjs) supports branching dialogue and [py-fsrs](https://github.com/open-spaced-repetition/py-fsrs) schedules reviews. These are research references only. Guided review currently measures spacing in attempts.
