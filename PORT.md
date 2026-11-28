# Porting The Descent onto the TS + Rust/WASM + WebGL2 stack (temporary; delete when done)

Branch `descent-port`, cut from `origin/sanga` (9f4b4ab). The reference is `sanga-descent` (389861b, plain JS):
every screen must look like it. Golden screenshots come from that build (tools/shot.sh in a checkout of it).

## Design
- Rust (`crates/ragebait-sim`) keeps the 120 Hz physics. Additions: wind, a QTE flag that freezes players,
  the feather's air jump (djT / airJump), and the killing object's index in kill events.
- Everything else from the boss work runs in TS around the Rust step (hurt, lives, p.safe, pickups, boss hitboxes,
  fakeT, lastGround).
- Drawing: one WebGL2 canvas at 480x270, CSS-scaled by a whole number. One shader, one vertex format
  (x, y, u, v, r, g, b, a, mode) shared by Rust and TS. Art lives in a 2048x2048 texture array
  (area walls, tiles, pixelfx sheets, saw frames); text is drawn with the real font into a cached text texture;
  darkness is dithered in the shader.
- Rust draws the level world in layers (segments); TS draws between them: bosses, level text, poofs, the lit pass,
  marks, pickups, the lazer, bubbles, HUD, menus, cutscene frames.

## Steps (commit after each, with tests green)
1. [x] Assets, index.html, style.css, constants; gfx.ts + art.ts; TS port of our game.js (menus, HUD, music,
       knights, level drawing) drawing everything through gfx. Rust only simulates. Pixel-compare against golden.
2. [x] Rust physics additions + bosses.ts + cutscenes.ts (three from npm, pinned 0.159). Boss levels 10/20/30/40,
       and our boss bots merged into tests/solve.ts (129 checks green).
3. [ ] Move world drawing into render.rs (segments). Pixel-compare against step 1.
4. [ ] Preview page + shot script for Vite (the query options of tools/preview.html).
5. [ ] Docs (CLAUDE.md, README), `git merge -s ours sanga-descent`, delete this file.
