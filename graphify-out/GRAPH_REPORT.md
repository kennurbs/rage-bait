# Graph Report - rage-bait  (2026-11-28)

## Corpus Check
- 169 files · ~121,337 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 1, .ttf 1)

## Summary
- 1266 nodes · 2629 edges · 57 communities (47 shown, 10 thin omitted)
- Extraction: 98% EXTRACTED · 2% INFERRED · 0% AMBIGUOUS · INFERRED: 57 edges (avg confidence: 0.85)
- Token cost: 586,932 input · 0 output

## Community Hubs (Navigation)
- Rust Bridge Slot Constants
- Multiplayer Level Builders
- Rust Physics and Chain
- Trap Helpers and Levels
- Boss Fight Logic
- README and Page Shell
- Level Drawing Kit
- Menus and Game Boot
- Shared Constants and Lines
- Rust Sim Tests
- Game Loop and Cutscenes
- Rust World Renderer
- WebGL2 Gfx Methods
- Music Sequencer
- Texture Atlas Art
- Level Boss Engine
- Console Gamepad Input
- WASM Bridge Packing
- Kill and Hurt Flow
- Knight Save Profiles
- Doors Flags and Ladders
- TypeScript Config
- NPM Dependencies
- Menu Context Types
- Menu Screen Drawing
- Gfx Shader and Font
- Mode Registration
- Player Queries and Contacts
- Screenshot and Serve Tools
- FX Sheet Builder
- Renderer Compare Tool
- Boss Level Files
- Blocks Crates and Gates
- Game State API
- Bot Test Runner
- NPM Scripts
- Ferry Helper Levels
- Red Light Levels
- Retracting Trap Levels
- Hot Portal FX Sheet
- Flaming Skull FX Sheet
- Spike Objects
- Brazier FX Sheet
- Candle FX Sheet
- Portal FX Sheet
- Blue Torch FX Sheet
- Torch FX Sheet
- Lights Out Levels
- Game Messages
- Player Deaths Tracking
- Saws and Lava Level
- Poof FX Sheet
- Bat FX Sheet
- FX Metadata
- Elevator Pitch Level
- Green Torch FX Sheet
- Rust Crate Manifest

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
- `SimWasm` --references--> `SimEngine`  [EXTRACTED]
  crates/ragebait-sim/src/lib.rs → crates/ragebait-sim/src/physics.rs
- `add_block()` --references--> `SimEngine`  [EXTRACTED]
  crates/ragebait-sim/src/lib.rs → crates/ragebait-sim/src/physics.rs
- `add_player()` --references--> `SimEngine`  [EXTRACTED]
  crates/ragebait-sim/src/lib.rs → crates/ragebait-sim/src/physics.rs
- `has_kill()` --references--> `SimEngine`  [EXTRACTED]
  crates/ragebait-sim/src/lib.rs → crates/ragebait-sim/src/physics.rs
- `startGame()` --calls--> `areaOf()`  [EXTRACTED]
  src/game.ts → src/art.ts

## Import Cycles
- 2-file cycle: `crates/ragebait-sim/src/chain.rs -> crates/ragebait-sim/src/physics.rs -> crates/ragebait-sim/src/chain.rs`

## Hyperedges (group relationships)
- **The four area bosses of single player** — readme_boss_fights, readme_the_warden, readme_the_undertaker, readme_old_gnasher, readme_the_mimic [EXTRACTED 1.00]
- **2-player punishment systems** — readme_three_strikes, readme_blame, readme_shame_scoreboard, readme_level_end_mockery [EXTRACTED 1.00]
- **Rust sim to TS bridge to WebGL2 render pipeline** — readme_rust_simulation, readme_wasm_bridge, readme_level_runtime, readme_webgl2_renderer [EXTRACTED 1.00]
- **Poof one-shot animation sequence (flash, smoke, fade)** — public_assets_fx_poof_flash_burst, public_assets_fx_poof_smoke_cloud, public_assets_fx_poof_dissipation [INFERRED 0.85]
- **Portal frame composition: vortex, sparks and ground line** — public_assets_fx_portal_swirling_vortex, public_assets_fx_portal_spark_particles, public_assets_fx_portal_ground_line [INFERRED 0.85]

## Communities (57 total, 10 thin omitted)

### Community 0 - "Rust Bridge Slot Constants"
Cohesion: 0.01
Nodes (159): ACC_A, ACC_G, B_ARMED, B_AX, B_AY, B_CRUMBLE, B_DX, B_DY (+151 more)

### Community 1 - "Multiplayer Level Builders"
Cohesion: 0.02
Nodes (7): BlockGoal, CutScene, DoorTween, GameState, LevelLoader, LevelRuntime, Window

### Community 2 - "Rust Physics and Chain"
Cohesion: 0.07
Nodes (16): snag_check(), step_chain(), unstick(), MAX_PARTICLES, ParticlePool, SimEngine, jround(), rgb() (+8 more)

### Community 3 - "Trap Helpers and Levels"
Cohesion: 0.04
Nodes (45): GAME_MODE_MAP, trap(), build(), build(), build(), build(), build(), build() (+37 more)

### Community 4 - "Boss Fight Logic"
Cohesion: 0.06
Nodes (57): ANCHORS, B, build(), aimLunge(), blink(), bones(), bullet(), choose() (+49 more)

### Community 5 - "README and Page Shell"
Cohesion: 0.06
Nodes (38): Fire-the-lazer touch button (data-key=fire), canvas#game (game canvas), Module entry script /src/game.ts, #touch on-screen button pads, Admin panel, Arena trap platforms and pickups, Blame (death names the player and cause), BoldPixels font (CC BY-SA 4.0) (+30 more)

### Community 6 - "Level Drawing Kit"
Cohesion: 0.12
Nodes (37): areaOf(), VW, BossGuide, clamp(), cutUI, CutUI, D, drawBoss() (+29 more)

### Community 7 - "Menus and Game Boot"
Cohesion: 0.12
Nodes (35): AREAS, VH, initDraw(), loadLevel(), GAME_MODES, ADMIN_ITEMS, ADMIN_ROW, approach() (+27 more)

### Community 8 - "Shared Constants and Lines"
Cohesion: 0.09
Nodes (29): C, COLS, DEFAULT_ROPE, EPS, LINK, LIVES, MAX_LIVES, P (+21 more)

### Community 9 - "Rust Sim Tests"
Cohesion: 0.10
Nodes (10): add_block(), add_player(), chain_snag_on_popped_spike(), chained_anchor_and_particle_pool(), crate_push_and_crusher_events(), crusher_kills_pinned_player(), has_kill(), mimic_arms_spikes_and_kills() (+2 more)

### Community 10 - "Game Loop and Cutscenes"
Cohesion: 0.12
Nodes (29): audioOn(), bindAudioSave(), Cutscenes, clearFx(), spawnFx(), updateFx(), clamp(), startGame() (+21 more)

### Community 11 - "Rust World Renderer"
Cohesion: 0.07
Nodes (28): CRATE, DANGER, FLAG, FX_BAT, FX_PORTAL, FX_PORTAL_HOT, FX_TORCH, FX_TORCH_BLUE (+20 more)

### Community 12 - "WebGL2 Gfx Methods"
Cohesion: 0.11
Nodes (4): fsz(), Gfx, rgba(), sn()

### Community 13 - "Music Sequencer"
Cohesion: 0.08
Nodes (16): Channel, drum(), music, muted(), noise(), PARSED, sfx, Song (+8 more)

### Community 14 - "Texture Atlas Art"
Cohesion: 0.13
Nodes (21): art, BAYER, buildArt(), dith(), FX_USED, HEX, hex(), loadImage() (+13 more)

### Community 15 - "Level Boss Engine"
Cohesion: 0.08
Nodes (3): Level, Bubble, Pad

### Community 16 - "Console Gamepad Input"
Cohesion: 0.13
Nodes (9): BTN, clearSnap(), ConsoleInput, detectFamily(), PadSnapshot, RumbleActuator, ConsoleFamily, ConsoleInputApi (+1 more)

### Community 17 - "WASM Bridge Packing"
Cohesion: 0.16
Nodes (20): buildWorldVerts(), burstParticles(), CAUSES, f32View, f64View, FX_IDS, linkColorCache, packBlocks() (+12 more)

### Community 19 - "Knight Save Profiles"
Cohesion: 0.23
Nodes (16): counts(), Knights, KNIGHTS_KEY, loadKnights(), loadSave(), MAX_KNIGHTS, obj(), pair() (+8 more)

### Community 20 - "Doors Flags and Ladders"
Cohesion: 0.13
Nodes (9): doorBox(), overlap(), Door, DoorOptions, Flag, Ladder, Laser, LaserOptions (+1 more)

### Community 21 - "TypeScript Config"
Cohesion: 0.12
Nodes (15): compilerOptions, isolatedModules, lib, module, moduleResolution, noEmit, noFallthroughCasesInSwitch, noImplicitAny (+7 more)

### Community 22 - "NPM Dependencies"
Cohesion: 0.17
Nodes (13): dependencies, three@0.159.0, devDependencies, playwright@^1.65.1, typescript@^5.7.0, vite@^6.2.0, name, private (+5 more)

### Community 23 - "Menu Context Types"
Cohesion: 0.18
Nodes (6): DrawCtx, LevelEnv, MenuCtx, AdminState, ControlState, SaveData

### Community 24 - "Menu Screen Drawing"
Cohesion: 0.31
Nodes (13): drawBg(), drawFx(), drawPlayer(), menuBg(), panel(), render(), drawAdmin(), drawEnd() (+5 more)

### Community 25 - "Gfx Shader and Font"
Cohesion: 0.15
Nodes (11): ATLAS, AtlasEntry, COLORS, compile(), FONT, LH, LW, PX (+3 more)

### Community 26 - "Mode Registration"
Cohesion: 0.22
Nodes (10): registerMode(), loaders, multiMode, registerMultiMode(), loaders, registerSinglesMode(), loaders, registerSpecialMode() (+2 more)

### Community 28 - "Screenshot and Serve Tools"
Cohesion: 0.21
Nodes (7): serve(), TYPES, log, [out, query = ''], q, root, [w, h]

### Community 29 - "FX Sheet Builder"
Cohesion: 0.17
Nodes (10): BOG, data, FIRE, FX, HOT, ICE, out, PFX (+2 more)

### Community 30 - "Renderer Compare Tool"
Cohesion: 0.25
Nodes (6): INIT(), [oldDir, outDir, ...only], open(), pages, root, SCENES

### Community 32 - "Blocks Crates and Gates"
Cohesion: 0.25
Nodes (4): Block, BlockOptions, Gate, GateOptions

### Community 34 - "Bot Test Runner"
Cohesion: 0.25
Nodes (4): errs, MIME, [onlyCourse, onlyLevel], root

### Community 35 - "NPM Scripts"
Cohesion: 0.29
Nodes (7): scripts, build, build:wasm, dev, preview, test, typecheck

### Community 36 - "Ferry Helper Levels"
Cohesion: 0.43
Nodes (4): ferry(), build(), build(), build()

### Community 37 - "Red Light Levels"
Cohesion: 0.43
Nodes (4): redGreen(), build(), build(), build()

### Community 38 - "Retracting Trap Levels"
Cohesion: 0.43
Nodes (4): retract(), build(), build(), build()

### Community 39 - "Hot Portal FX Sheet"
Cohesion: 0.33
Nodes (5): Soft Glow Halo, Glowing Floor Line, Drifting Spark Particles, Portal Hot FX Sprite Sheet, Golden Swirling Oval Vortex

### Community 40 - "Flaming Skull FX Sheet"
Cohesion: 0.33
Nodes (6): Fire, Smoke Puffs and Sparks, Flaming Skull, 72-Frame Loop (10x8 Grid), Warm Glow and Ground Shadow, Flaming Skull FX Sprite Sheet, Undertaker Thrown Skulls (possible use)

### Community 41 - "Spike Objects"
Cohesion: 0.33
Nodes (3): Spike, SpikeDir, SpikeOptions

### Community 42 - "Brazier FX Sheet"
Cohesion: 0.40
Nodes (5): Rising Embers and Smoke, Brazier Flame Animation Loop, Iron Brazier Stand, Brazier FX Sprite Sheet, Baked Warm Glow Halo

### Community 43 - "Candle FX Sheet"
Cohesion: 0.50
Nodes (5): Candle Sprite (cream wax on gold dish), Ember Sparks and Smoke Wisp, Flame Flicker Animation, Soft Glow Halo, Candle FX Sprite Sheet

### Community 44 - "Portal FX Sheet"
Cohesion: 0.50
Nodes (4): Golden Ground Line Under the Portal, Ember/Spark Particles Orbiting the Portal, Portal FX Sprite Sheet (8x9 grid, 72 frames), Swirling Orange-Red Fire Vortex (oval portal core)

### Community 45 - "Blue Torch FX Sheet"
Cohesion: 0.50
Nodes (5): Blue Flame Animation, Torch Glow Halo, Iron Torch Sconce, Smoke and Spark Particles, Blue Torch FX Sprite Sheet

### Community 46 - "Torch FX Sheet"
Cohesion: 0.50
Nodes (5): Flickering Flame Loop (60 frames), Warm Light Glow Halo, Rising Smoke and Ember Particles, Torch FX Sprite Sheet, Dark Wall Sconce Bracket

### Community 47 - "Lights Out Levels"
Cohesion: 0.60
Nodes (3): lightsOut(), build(), build()

### Community 49 - "Player Deaths Tracking"
Cohesion: 0.40
Nodes (3): makePlayer(), dkey(), clearSimQueues()

### Community 51 - "Poof FX Sheet"
Cohesion: 0.83
Nodes (4): Smoke Dissipation Fade-out, Initial White Flash Burst, Lavender Smoke Cloud with Sparkles, Poof FX Sprite Sheet

### Community 52 - "Bat FX Sheet"
Cohesion: 0.67
Nodes (3): Bat Wing-Flap Animation Cycle, Grey Motion-Blur Wing Frames, Bat FX Sprite Sheet

## Ambiguous Edges - Review These
- `Flaming Skull` → `Undertaker Thrown Skulls (possible use)`  [AMBIGUOUS]
  public/assets/fx/skull.png · relation: conceptually_related_to

## Knowledge Gaps
- **37 isolated node(s):** `ragebait-sim`, `Reduce flashing (F key)`, `On-screen touch buttons`, `Gamepad support (src/console.ts)`, `The Warden (level 10 boss)` (+32 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 507 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `three` connect `NPM Dependencies` to `Game Loop and Cutscenes`?**
  _High betweenness centrality (0.067) - this node is a cross-community bridge._
- **Are the 11 inferred relationships involving `startGame()` (e.g. with `.clear()` and `.rumble()`) actually correct?**
  _`startGame()` has 11 INFERRED edges - model-reasoned connections that need verification._
- **What connects `ragebait-sim`, `Reduce flashing (F key)`, `On-screen touch buttons` to the rest of the system?**
  _37 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Rust Bridge Slot Constants` be split into smaller, more focused modules?**
  _Cohesion score 0.0125 - nodes in this community are weakly interconnected._
- **Why does `Level` connect `Level Boss Engine` to `Blocks Crates and Gates`, `Multiplayer Level Builders`, `Game State API`, `Trap Helpers and Levels`, `Boss Fight Logic`, `Level Drawing Kit`, `Menus and Game Boot`, `Shared Constants and Lines`, `Spike Objects`, `Player Deaths Tracking`, `Kill and Hurt Flow`, `Saws and Lava Level`, `Doors Flags and Ladders`, `Mode Registration`, `Player Queries and Contacts`?**
  _High betweenness centrality (0.052) - this node is a cross-community bridge._
- **Should `Multiplayer Level Builders` be split into smaller, more focused modules?**
  _Cohesion score 0.022100706311232628 - nodes in this community are weakly interconnected._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Flaming Skull` and `Undertaker Thrown Skulls (possible use)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._