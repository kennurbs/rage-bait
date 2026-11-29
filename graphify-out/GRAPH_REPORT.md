# Graph Report - rage-bait  (2026-11-28)

## Corpus Check
- 158 files · ~121,337 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 1, .ttf 1)

## Summary
- 1194 nodes · 2561 edges · 48 communities (39 shown, 9 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 37 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `33d6c4c5`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- types.rs
- types.ts
- trap
- SimEngine
- draw.ts
- game.ts
- Level
- level.ts
- build
- SimWasm
- startGame
- render.rs
- audio.ts
- art.ts
- Gfx
- bosses.ts
- console.ts
- bridge.ts
- save.ts
- compilerOptions
- package.json
- MASTER BAITER
- MenuCtx
- art.ts
- .kill
- Rect
- shot.mjs
- build-fx.mjs
- flyUpdate
- draw.ts
- compare.mjs
- BOSSES
- Block
- Game
- solve.ts
- scripts
- ferry
- redGreen
- retract
- singles/mode.ts
- Spike
- 36-strobe-light.ts
- GameRef
- Saw
- SfxApi
- ragebait-sim
- Player
- 27-elevator-pitch.ts

## God Nodes (most connected - your core abstractions)
1. `LevelRuntime` - 123 edges
2. `Level` - 96 edges
3. `trap()` - 91 edges
4. `startGame()` - 64 edges
5. `SimEngine` - 52 edges
6. `build()` - 51 edges
7. `Gfx` - 35 edges
8. `drawLevel()` - 23 edges
9. `Player` - 22 edges
10. `SimWasm` - 21 edges

## Surprising Connections (you probably didn't know these)
- `DrawCtx` --references--> `Gfx`  [EXTRACTED]
  src/draw.ts → src/gfx.ts
- `drawKnights()` --calls--> `text()`  [EXTRACTED]
  src/menus.ts → src/draw.ts
- `drawSelect()` --calls--> `text()`  [EXTRACTED]
  src/menus.ts → src/draw.ts
- `startGame()` --indirect_call--> `spawnFx()`  [INFERRED]
  src/game.ts → src/draw.ts
- `drawKnights()` --calls--> `panel()`  [EXTRACTED]
  src/menus.ts → src/draw.ts

## Import Cycles
- 2-file cycle: `crates/ragebait-sim/src/chain.rs -> crates/ragebait-sim/src/physics.rs -> crates/ragebait-sim/src/chain.rs`

## Communities (48 total, 9 thin omitted)

### Community 0 - "types.rs"
Cohesion: 0.01
Nodes (159): ACC_A, ACC_G, B_ARMED, B_AX, B_AY, B_CRUMBLE, B_DX, B_DY (+151 more)

### Community 1 - "types.ts"
Cohesion: 0.02
Nodes (7): BlockGoal, CutScene, DoorTween, GameState, LevelLoader, LevelRuntime, Window

### Community 2 - "trap"
Cohesion: 0.04
Nodes (45): GAME_MODE_MAP, trap(), build(), build(), build(), build(), build(), build() (+37 more)

### Community 3 - "SimEngine"
Cohesion: 0.07
Nodes (16): snag_check(), step_chain(), unstick(), MAX_PARTICLES, ParticlePool, SimEngine, jround(), rgb() (+8 more)

### Community 4 - "draw.ts"
Cohesion: 0.20
Nodes (29): clamp(), drawBg(), drawBubble(), drawFx(), drawGameOver(), drawGuide(), drawIcon(), drawLazer() (+21 more)

### Community 5 - "game.ts"
Cohesion: 0.11
Nodes (40): AREAS, VW, skullIcon(), clamp(), loadLevel(), GAME_MODES, LEVELS, ADMIN_ITEMS (+32 more)

### Community 7 - "level.ts"
Cohesion: 0.08
Nodes (32): C, COLS, DEFAULT_ROPE, EPS, LINK, LIVES, MAX_LIVES, P (+24 more)

### Community 8 - "build"
Cohesion: 0.11
Nodes (25): build(), aimLunge(), blink(), bones(), choose(), coins(), dashTell(), debris() (+17 more)

### Community 9 - "SimWasm"
Cohesion: 0.10
Nodes (10): add_block(), add_player(), chain_snag_on_popped_spike(), chained_anchor_and_particle_pool(), crate_push_and_crusher_events(), crusher_kills_pinned_player(), has_kill(), mimic_arms_spikes_and_kills() (+2 more)

### Community 10 - "startGame"
Cohesion: 0.14
Nodes (24): audioOn(), bindAudioSave(), clearFx(), initDraw(), spawnFx(), updateFx(), startGame(), addKnight() (+16 more)

### Community 11 - "render.rs"
Cohesion: 0.07
Nodes (28): CRATE, DANGER, FLAG, FX_BAT, FX_PORTAL, FX_PORTAL_HOT, FX_TORCH, FX_TORCH_BLUE (+20 more)

### Community 12 - "audio.ts"
Cohesion: 0.15
Nodes (15): Channel, drum(), music, muted(), noise(), PARSED, sfx, Song (+7 more)

### Community 13 - "art.ts"
Cohesion: 0.18
Nodes (12): buildArt(), dith(), loadImage(), paint(), paintBg(), Painter, paintSaw(), paintSpike() (+4 more)

### Community 14 - "Gfx"
Cohesion: 0.13
Nodes (4): fsz(), Gfx, rgba(), sn()

### Community 15 - "bosses.ts"
Cohesion: 0.12
Nodes (21): ANCHORS, B, camp(), draw(), drawChest(), drawCoreHz(), drawCryptHz(), drawDepthsHz() (+13 more)

### Community 16 - "console.ts"
Cohesion: 0.13
Nodes (9): BTN, clearSnap(), ConsoleInput, detectFamily(), PadSnapshot, RumbleActuator, ConsoleFamily, ConsoleInputApi (+1 more)

### Community 17 - "bridge.ts"
Cohesion: 0.16
Nodes (20): buildWorldVerts(), burstParticles(), CAUSES, f32View, f64View, FX_IDS, linkColorCache, packBlocks() (+12 more)

### Community 18 - "save.ts"
Cohesion: 0.23
Nodes (16): counts(), Knights, KNIGHTS_KEY, loadKnights(), loadSave(), MAX_KNIGHTS, obj(), pair() (+8 more)

### Community 19 - "compilerOptions"
Cohesion: 0.12
Nodes (15): compilerOptions, isolatedModules, lib, module, moduleResolution, noEmit, noFallthroughCasesInSwitch, noImplicitAny (+7 more)

### Community 20 - "package.json"
Cohesion: 0.17
Nodes (13): dependencies, three@0.159.0, devDependencies, playwright@^1.65.1, typescript@^5.7.0, vite@^6.2.0, name, private (+5 more)

### Community 21 - "MASTER BAITER"
Cohesion: 0.15
Nodes (13): Art and effects, Co-op mechanics, Controls, Credits, Gamepads, How it works, Making levels, MASTER BAITER (+5 more)

### Community 22 - "MenuCtx"
Cohesion: 0.18
Nodes (6): DrawCtx, LevelEnv, MenuCtx, AdminState, ControlState, SaveData

### Community 23 - "art.ts"
Cohesion: 0.08
Nodes (23): art, BAYER, FX_USED, HEX, hex(), shelf, SPIKE_H, SPIKE_W (+15 more)

### Community 24 - ".kill"
Cohesion: 0.18
Nodes (3): burst(), clamp(), pick()

### Community 25 - "Rect"
Cohesion: 0.13
Nodes (9): doorBox(), overlap(), Door, DoorOptions, Flag, Ladder, Laser, LaserOptions (+1 more)

### Community 26 - "shot.mjs"
Cohesion: 0.21
Nodes (7): serve(), TYPES, log, [out, query = ''], q, root, [w, h]

### Community 27 - "build-fx.mjs"
Cohesion: 0.17
Nodes (10): BOG, data, FIRE, FX, HOT, ICE, out, PFX (+2 more)

### Community 28 - "flyUpdate"
Cohesion: 0.22
Nodes (11): bullet(), dropLazer(), flyChoose(), flyUpdate(), hex(), hover(), lavaTick(), rainTell() (+3 more)

### Community 29 - "draw.ts"
Cohesion: 0.09
Nodes (21): areaOf(), VH, BossGuide, cutUI, CutUI, D, drawBoss(), drawBossLit() (+13 more)

### Community 30 - "compare.mjs"
Cohesion: 0.25
Nodes (6): INIT(), [oldDir, outDir, ...only], open(), pages, root, SCENES

### Community 32 - "Block"
Cohesion: 0.25
Nodes (4): Block, BlockOptions, Gate, GateOptions

### Community 34 - "solve.ts"
Cohesion: 0.25
Nodes (4): errs, MIME, [onlyCourse, onlyLevel], root

### Community 35 - "scripts"
Cohesion: 0.29
Nodes (7): scripts, build, build:wasm, dev, preview, test, typecheck

### Community 36 - "ferry"
Cohesion: 0.43
Nodes (4): ferry(), build(), build(), build()

### Community 37 - "redGreen"
Cohesion: 0.43
Nodes (4): redGreen(), build(), build(), build()

### Community 38 - "retract"
Cohesion: 0.43
Nodes (4): retract(), build(), build(), build()

### Community 39 - "singles/mode.ts"
Cohesion: 0.22
Nodes (10): registerMode(), loaders, multiMode, registerMultiMode(), loaders, registerSinglesMode(), loaders, registerSpecialMode() (+2 more)

### Community 40 - "Spike"
Cohesion: 0.33
Nodes (3): Spike, SpikeDir, SpikeOptions

### Community 41 - "36-strobe-light.ts"
Cohesion: 0.60
Nodes (3): lightsOut(), build(), build()

## Knowledge Gaps
- **1 isolated node(s):** `ragebait-sim`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 481 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Level` connect `Level` to `Block`, `types.ts`, `trap`, `Game`, `game.ts`, `level.ts`, `Spike`, `singles/mode.ts`, `Saw`, `Player`, `bosses.ts`, `.kill`, `Rect`, `draw.ts`?**
  _High betweenness centrality (0.092) - this node is a cross-community bridge._
- **Are the 11 inferred relationships involving `startGame()` (e.g. with `.clear()` and `.rumble()`) actually correct?**
  _`startGame()` has 11 INFERRED edges - model-reasoned connections that need verification._
- **What connects `ragebait-sim` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `types.rs` be split into smaller, more focused modules?**
  _Cohesion score 0.0125 - nodes in this community are weakly interconnected._
- **Why does `LevelRuntime` connect `types.ts` to `trap`, `ferry`, `redGreen`, `retract`, `36-strobe-light.ts`, `Saw`, `27-elevator-pitch.ts`, `bridge.ts`, `BOSSES`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **Should `types.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.022100706311232628 - nodes in this community are weakly interconnected._
- **Why does `build()` connect `build` to `flyUpdate`, `bosses.ts`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._