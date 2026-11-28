# Master Baiter

A 2D browser platformer built to punish muscle memory. You walk toward the cyan portal and the floor drops out from under you. There are 120 levels split across three modes, running on a 120 Hz Rust simulation compiled to WebAssembly and drawn in a single WebGL2 pass.

Yes, putting Rust and WebGL2 behind a 960x540 block platformer is overkill. It also keeps tethered two-player physics and particle bursts flat at one draw call per frame, while the release `.wasm` binary sits around 85 KB raw (32 KB gzipped).

## Running it locally

You need Node.js 22+ (the test script relies on `--experimental-strip-types`), Rust via `rustup` with the `wasm32-unknown-unknown` target, and `wasm-pack`. Your browser needs WebGL2 and WebAssembly too. If WebGL2 is unavailable, the canvas prints an error notice; there is no 2D software fallback.

Install dependencies and compile the WASM package before starting the dev server, since Vite imports the generated glue from `src/sim/pkg/`:

```bash
npm install
npm run build:wasm
npm run dev
```

For a production build into `dist/` and a full verification run:

```bash
npm run build       # wasm-pack (wasm-opt -Oz) + tsc --noEmit + vite build
npm run preview     # serve dist/ locally through Vite
npm run typecheck   # strict TypeScript check without emitting files
npm test            # 130 Playwright Chromium checks against dist/
```

Two easy ways to trip yourself up here. Running `npm test` reads from `dist/`, so rebuild first whenever you change TypeScript or Rust code. And if you want to check the Rust crate on its own, run `cargo test --workspace` and `cargo clippy --workspace --all-targets -- -D warnings` from the repo root.

## Game modes

Every mode has 40 levels and keeps its own saved progress in `localStorage` under `ragebait.save.v1`.

| Mode | Players | Rules |
|------|---------|-------|
| Single player | 1 | Reach the portal. Touch buttons appear automatically on touchscreens. |
| Multiplayer | 2 | Both players have to reach the portal. If either dies, both restart. |
| Special | 2 | Hidden behind a `?` card until you start level 1. Both players are chained together by a 4.2-tile tether, and one player reaching the portal pulls both through. |

Both 2-player modes enforce a 3-strikes rule. Die three times on the same level and the game drops you back one stage, wiping your saved progress for that level. It also keeps a running shame tally for PINK and BLUE on the HUD so you always know who caused the reset.

In Special mode, the chain runs through the physics solver. A grounded player anchors a partner dangling over a pit, and the dangling player can jump off the taut chain to climb back up. Or you can yank your friend straight into a saw blade. That happens more often.

## Controls

Two players can share one keyboard or plug in two standard controllers.

| Action | Single player | Player 1 (PINK) | Player 2 (BLUE) |
|--------|---------------|-----------------|-----------------|
| Move | `←` `→` or `A` `D` | `A` `D` | `←` `→` |
| Jump (hold for height) | `Space`, `↑`, `W`, `Z`, `K` | `W`, `Space`, `Z`, `K` | `↑` |

Press `R` to restart (counts as a death in single player, resets cleanly in 2-player), `Esc` to open level select or back out of menus, `M` to mute audio, and `L` on the mode screen to jump straight to level select.

Pressing `` ` `` (backtick) on the title or mode screen opens the admin panel. You can also click the bottom-right corner of the title screen. Inside, you can jump to any stage, flip on god mode, slow the game down to `0.5x` or `0.25x`, toggle "unlock all" (`N` skips the current level while that is on), or erase your save. Admin settings vanish on reload, and clearing stages with "unlock all" on does not save progress.

### Gamepads

Controller polling lives in [src/console.ts](src/console.ts) and uses the standard browser Gamepad API. Move with the left stick or D-pad, jump with A / X / D-pad Up, restart with Y or Select, and open level select with Start. In menus, A or Start confirms, B goes back, and Y opens level select from the mode screen.

Single player reads input from any connected controller. In 2-player modes, controller 1 drives P1 and controller 2 drives P2. The HUD switches button prompts automatically when it spots Xbox, PlayStation (`DualShock` / `DualSense`), or Nintendo (`Switch` / `Joy-Con` / `Pro Controller`) hardware IDs, and sends `dual-rumble` haptics on deaths, wins, and chain snags when the browser exposes `vibrationActuator`.

## How it works

Rust owns the 120 Hz simulation and vertex generation. TypeScript owns level scripts, input, audio, menus, and the WebGL2 draw call.

`crates/ragebait-sim/` holds the simulation crate:

- `src/physics.rs` and `src/chain.rs` step moving platforms, crate pushing, mimics, crushers, player kinematics, and the 4.2-tile chain solver inside WASM linear memory.
- `src/particles.rs` stores particles in a fixed-capacity struct-of-arrays pool so bursts do not allocate on the heap.
- `src/render.rs` packs the whole frame into one interleaved triangle buffer (background grid, blocks, SDF glow portals, lasers, pads, saws, chain links, players, particles, and darkness spotlight).
- `src/lib.rs` and `src/types.rs` export the `wasm-bindgen` API and a single pointer table so TypeScript can read linear memory directly.

On the TypeScript side, `index.html` boots [src/game.ts](src/game.ts), which registers the three modes and runs the fixed-timestep accumulator. [src/sim/bridge.ts](src/sim/bridge.ts) wraps the WASM pointer table in typed-array views (`Float64Array`, `Float32Array`, `Uint32Array`) and dispatches simulation events like kills and chain snags back to level scripts.

Rendering uses two stacked canvases in [src/renderer.ts](src/renderer.ts). The bottom WebGL2 canvas draws the Rust vertex buffer in one `drawArrays` call, while the transparent 2D `<canvas id="hud">` on top draws menus, HUD counters, death taunts, and level text (clipped to the spotlight circle during darkness levels so text stays hidden in the dark).

Levels live in `src/singles/levels/`, `src/multi/levels/`, and `src/special/levels/` (40 `.ts` files each). Vite code-splits every level into its own lazy chunk via `import.meta.glob`, and [src/game.ts](src/game.ts) preloads the next level in the background once you enter the current one. Audio synthesis sits in [src/audio.ts](src/audio.ts) using Web Audio with pre-baked noise buffers, and [src/save.ts](src/save.ts) validates `localStorage` JSON on boot so corrupted saves reset to defaults on startup.

## Tests

[tests/solve.ts](tests/solve.ts) serves `dist/` on a local `127.0.0.1` HTTP server, launches headless Playwright Chromium, and runs scripted bots through all 120 levels via `window.__ragebait`. That totals 130 checks: 120 level clears, three post-death alternate-route runs, plus checks for spawn safety, idle/restart/fake-door behavior, lazy level chunks, active WASM and WebGL2 backends, HTTP path-traversal blocking, 3-strikes reset, admin toggles, darkness text clipping, and corrupt save recovery.

You can filter a run to one course or a single 1-based level when debugging a stage:

```bash
node --experimental-strip-types tests/solve.ts multi 3
```

If a level script breaks after a physics tweak, the bot catches it immediately. That proves every stage is beatable. Enjoyable at 2 a.m. is between you and level 29.
