# MASTER BAITER

A troll platformer for the browser, in the spirit of the "rage game" genre, dressed as a pixel-art dungeon: The Descent.
The goal is always the same: reach the glowing portal. The level does not want you to.

## Running it locally

You need Node.js 22+ (the test script uses `--experimental-strip-types`), Rust with the `wasm32-unknown-unknown` target
(`rustup target add wasm32-unknown-unknown`, or `rust-wasm` on Arch), `wasm-pack`, and `binaryen` for `wasm-opt`. The
browser needs WebGL2 and WebAssembly; without WebGL2 the page says so.

```bash
npm install
npm run build:wasm   # compiles the Rust simulation into src/sim/pkg/
npm run dev          # Vite dev server
```

For a production build in `dist/` and the full test run:

```bash
npm run build        # wasm-pack + tsc --noEmit + vite build
npm test             # plays every level with a bot, against dist/ (rebuild first)
npm run preview      # serve dist/
```

The Rust crate on its own: `cargo test --workspace` and `cargo clippy --workspace --all-targets -- -D warnings`.

With Docker (builds WASM and static assets, serves on port 8080):

```bash
docker build -t master-baiter .
docker run --rm -p 8080:80 master-baiter
```

## Modes

| Mode | Players | What happens |
|------|---------|--------------|
| Single player | 1 | You vs. the level. |
| Multiplayer | 2, one keyboard or two controllers | Both players have to reach the portal. If either dies, both restart. |
| Special | 2, one keyboard or two controllers | Shown as a mystery on the menu. When it starts, the players find out they're chained together: the chain is about 4 tiles long, a player standing on ground anchors a falling partner, and a dangling player can jump off the chain to climb back up. One player reaching the portal takes both through. |

Each mode has 40 levels and keeps its own progress.

## Controls

| Action  | Single player | Player 1 (2-player modes) | Player 2 (2-player modes) |
|---------|---------------|---------------------------|---------------------------|
| Move    | ← → or A D    | A D                       | ← →                       |
| Jump    | Space, ↑, W, Z, K (hold to jump higher) | W, Space, Z, K | ↑ |
| Fire the lazer (boss pickup) | ↓ or S | | |

R restarts, Esc opens level select, M mutes, F reduces flashing. On the mode screen, L picks a level and P opens the
knights screen: local profiles (N new, E rename, X delete), each with its own save, ranked by furthest level and by
deaths.

` (backtick) on the title or mode screen opens the **admin panel**: play any level, unlock all, god mode, slow motion
(1x / 0.5x / 0.25x), and reset save data. Its settings last for the session only; levels played with unlock-all on
don't save progress, and N skips the current level.

On touch devices, on-screen buttons appear for single player (a ▼ FIRE button shows while you hold the lazer).
Progress and death counts are saved in `localStorage`; a corrupt save resets to defaults instead of breaking the game.

### Gamepads

Standard browser Gamepad API ([src/console.ts](src/console.ts)). Move with the left stick or D-pad, jump with A / X /
D-pad up, fire the lazer with D-pad down, restart with Y or Select, level select with Start. In menus, A or Start
confirms, B goes back, Y opens level select on the mode screen. Single player reads any controller; in 2-player modes
controller 1 is P1 and controller 2 is P2. Button prompts follow Xbox, PlayStation or Nintendo hardware, and deaths,
wins and chain snags rumble where the browser supports it.

## The descent

Each block of 10 levels is a deeper area of the dungeon, in every mode: The Upper Halls (1-10), The Crypt (11-20),
The Flooded Depths (21-30) and The Molten Core (31-40). A treasure waits at the bottom. A new run opens with the knights
walking into the castle, every tenth level ends with them coming out of a portal into the next area and a flyover of the
hazards waiting there, and the last level ends at the treasure. The cutscenes are voxel scenes rendered with three.js
and posterized to match the pixel art; any key or the SKIP button skips them.

**Single player**: classic trolls, then a boss at the end of every area.

Every tenth single-player level is a boss, and they are meant to be extremely hard: The Warden (10), The Undertaker
(20), Old Gnasher (30) and The Mimic (40). Each has its own intro and defeat cutscene, its own music, and moves
differently on every attempt. The first time you enter its level after starting the game, the intro, a tour of its arena
and an animated guide (how to stun it, how to strike, its attacks, its pickups) play; H reopens the guide. You can't attack: dodge one of its attacks so it hurts itself, then touch the stunned
boss and hit the STRIKE keys in time. Grabs mean mashing jump to break free. Six hits in three phases, and it has to be
done in one run: you get 5 lives (a hit costs one), and losing the last one starts the fight over from phase 1.

The arenas have platforms full of traps (one crumbles, one isn't really there except in the Mimic's arena, one pops spikes if you stand on it too
long) and pickups that pop up and fade: hearts (+1 life), speed boots, a shield whose barrier blocks one hit, a
feather for a double jump, and in the crypt a candle for more light. Some pickups are
fakes; only the real ones sparkle. A red zone marks where each attack will land, and the bosses fake you out: a
stunned-looking boss with its eyes still lit is only playing dead.

The Mimic is the final exam. In phase 1 it's a chest on legs that hides among crates and hexes your controls (WRONG
WAY). In phase 2 it grows wings and fills the room with coin barrages, and the only way to hurt it in the air is THE
LAZER: a pickup whose aim sweeps back and forth until you press DOWN to fire. Phase 3 is all of that in the dark, with
the floor turning to lava every few seconds.

**Multiplayer**: co-op puzzles with stacked trolls. Both players must enter the portal.

**Special (chained)**: built around the chain. One player reaching the portal takes both through.

## Punishment (2-player modes)

- **3 strikes:** three deaths in one level send you back a level and delete that level's unlock.
- **Blame:** every death names the player who died, and says what got them.
- **Shame scoreboard:** a running RED vs. BLUE death count for each mode, shown on the HUD.
- **Level-end mockery:** whoever died more in a level gets roasted on the "level complete" screen.

## Co-op mechanics

- **Plates and gates**: colored plates open blocks with matching colored gems.
- **Crates**: push them, stand on them, drop them on plates, or drop them on your partner.
- **Stacking**: players can stand on each other's heads.
- **Chain (Special)**: levels shrink and stretch it. Walking away hauls your partner up a wall. If the chain touches
  popped spikes or a saw, it snags and yanks you both.
- **Mimic crates**: touch one and it grows spikes, then crumbles away.
- **Rule changes**: the screen can mirror or flip upside down, players can swap places, controls can swap.

## How it works

Rust (`crates/ragebait-sim/`) runs the 120 Hz simulation and builds the level's triangles; TypeScript runs the level
scripts, input, audio, menus, the bosses and the WebGL2 draw calls.

- `physics.rs` and `chain.rs` step moving platforms, crates, mimics, crushers, the knights and the chain inside WASM
  memory; `particles.rs` keeps particles in a fixed pool. `render.rs` draws the level world (walls, decor, blocks,
  spikes, saws, portals, lasers, the knights, particles, the darkness) in four layers, with the art taken from a
  texture atlas the TS side uploads.
- [src/sim/bridge.ts](src/sim/bridge.ts) packs the level into WASM memory each step, reads the results back, and turns
  the simulation's events (kills, jumps, portals) into calls on the level.
- [src/gfx.ts](src/gfx.ts) is the renderer: one WebGL2 canvas at 480x270, scaled up by a whole number so every pixel
  stays square, one shader and one vertex format shared with Rust. The pixel art ([src/art.ts](src/art.ts)) is painted
  once into a texture array; text is drawn with the real font into a cached texture; the darkness is dithered in the
  shader. [src/draw.ts](src/draw.ts) draws what lives in TS (bosses, text, marks, pickups, the HUD) between Rust's
  layers, and [src/menus.ts](src/menus.ts) the menus.
- [src/level.ts](src/level.ts) is the level runtime and its scripting API; [src/bosses.ts](src/bosses.ts) the four
  bosses; [src/cutscenes.ts](src/cutscenes.ts) the 3D cutscenes (three.js, its own chunk).
- Levels are small scripts in `src/singles/levels/`, `src/multi/levels/` and `src/special/levels/`, one file each,
  loaded on demand; the next level preloads while you play the current one.

## Making levels

Levels are scripts on a 32 x 18 tile grid. Traps are just triggers:

```ts
import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.block(0, 15, 32, 3);                           // floor
  const s = L.spike(14, 15, 2, 'up', { hidden: true });
  L.on(() => L.px > 12, () => s.pop());            // spikes pop when you get close
  const d = L.door(28, 15);
  L.on(() => L.near(d, 3), () => L.moveDoor(d, 3, 15, 40)); // portal flees
}
```

Each mode's `mode.ts` lists its level files in order. After editing a level, update its bot policy in
`tests/solve.ts`, then `npm run build && npm test`. To run one course or one level:
`node --experimental-strip-types tests/solve.ts multi 3`.

## Tests

[tests/solve.ts](tests/solve.ts) serves `dist/` locally, launches headless Chromium with Playwright, and has bots play
all 120 levels through `window.__ragebait`, including the four boss fights (which play like a player: after a lost run
they go again from phase 1, with a new seed). The other checks cover spawn safety, restarts and fake doors, pickups,
knights and death lines, gamepads, lazy level chunks, the WASM and WebGL2 backends, path-traversal blocking in the test
server, 3 strikes, the admin panel, the darkness hiding the level's text, and corrupt save recovery.

`node tools/shot.mjs out.png "<query>"` screenshots the built game at a screen, level, boss phase or cutscene moment
(the options are listed at the top of the file).

## Art and effects

Torches, the portal, the bat, the braziers and the death poof are [pixelfx](https://github.com/patch-gg/pixelfx)
effects pre-rendered into sprite sheets in `public/assets/fx/`. To change or regenerate them, edit the list in
`tools/build-fx.mjs` and run it against a pixelfx checkout:

```bash
git clone https://github.com/patch-gg/pixelfx ../pixelfx
node tools/build-fx.mjs ../pixelfx
```

## Credits

- **BoldPixels** font by YukiPixels (https://yukipixels.itch.io/boldpixels), licensed
  [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). `public/assets/fonts/BoldPixels.ttf` is unmodified.
- **three.js** r159 (https://threejs.org), MIT License, installed from npm.
- **pixelfx** by Patch (https://github.com/patch-gg/pixelfx), MIT License. Some of its effects adapt Hugo Duprez's
  open-source pixel art VFX (https://www.spritefusion.com/pixel-art-vfx), MIT License.
