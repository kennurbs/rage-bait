# MASTER BAITER

A minimalist troll platformer for the browser, in the spirit of the "rage game" genre.
The goal is always the same: reach the glowing portal. The level does not want you to.

## Play

No build step. Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
```

then visit http://localhost:8000.

## Modes

| Mode | Players | What happens |
|------|---------|--------------|
| Single player | 1 | You vs. the level. |
| Multiplayer | 2, one keyboard or 2 controllers | Both players have to reach the portal. If either dies, both restart. |
| Special | 2, one keyboard or 2 controllers | Shown as a mystery on the menu. When it starts, the players find out they're chained together: the chain is about 4 tiles long, a player standing on ground anchors a falling partner, and a dangling player can jump off the chain to climb back up. One player reaching the portal takes both through. |

Each mode keeps its own level progress.

## Controls

| Action  | Single player | Player 1 (2-player modes) | Player 2 (2-player modes) |
|---------|---------------|---------------------------|---------------------------|
| Move    | ← → or A D    | A D                       | ← →                       |
| Jump    | Space, ↑, W, Z (hold to jump higher) | W, Space | ↑ |

R restarts, Esc opens level select, M mutes. On the mode screen, L picks a level.

` (backtick) on the title or mode screen opens the **admin panel**: play any level, unlock all, god mode, slow motion (1x / 0.5x / 0.25x), and reset save data. Its settings last for the session only; levels played with unlock-all on don't save progress, and N skips the current level.
On touch devices, on-screen buttons appear for single player. Progress and death counts are saved in `localStorage`.

### Controllers

Standard gamepads work out of the box (`src/console.ts` -> `js/console.js`):

- **Move**: Left stick or D-pad
- **Jump / Confirm**: A / X / D-pad Up (Start also confirms in menus)
- **Restart / Level select on mode screen**: Y / Select (Start opens level select during play; B goes back in menus)
- **2-player**: Controller 1 controls Player 1, Controller 2 controls Player 2 (single player uses any connected controller)
- **Prompts & haptics**: Detects Xbox, PlayStation (`DualShock` / `DualSense`), and Nintendo (`Switch` / `Joy-Con` / `Pro Controller`) controllers for matching HUD button prompts and triggers `dual-rumble` on deaths, wins, and chain snags when supported.

## Courses

Each mode has its own **40-level course** (120 levels total) and keeps its own progress. Levels are lazy-loaded on demand as you play, with the next level preloaded in the background.

**Single player**: classic trolls into endurance and mind-game gauntlets.

| Levels | Tier | Highlights |
|--------|------|------------|
| 1–10 | Classics | Just Walk Right, Mind Your Step, Low Ceiling, Up Is Down, Commitment Issues, Wrong Way, Safe Spot, Behind You, Input Lag, The End |
| 11–20 | Harder | Groundwork, Gravity Well, Saw Alley, Flip Flop, Mirror Maze, Thin Ice, The Betrayal, Crusher Gauntlet, Chaos Engine, The Reckoning |
| 21–30 | Mind Games | Leap of Faith, Gotta Go Fast, Floor Is Lava, Short Hop, Nothing Here, Red Light, Elevator Pitch, Deja Vu, Lights Out, The Undoing |
| 31–40 | Finals | Laser Tag, Ladder Lie, Glass Floor, Gravity Pinball, Shrink Ray, Strobe Light, Double Cross, Sawtooth, Crumble Tower, Final Exam |

**Multiplayer**: co-op puzzles with stacked trolls. Both players must enter the portal.

| Levels | Tier | Highlights |
|--------|------|------------|
| 1–10 | Co-op Basics | Hold The Door, Boost, Angry Plate, Two Keys, Going Up, Two Lanes, Weight Limit, Swap Meet, Crate Expectations, Trust Issues |
| 11–20 | Harder Co-op | Hot Potato, Switcheroo, Chain Reaction, Gravity Split, Detonator, The See-Saw, Mimic City, Rope-a-Dope, The Big Push, No Way Out |
| 21–40 | Co-op Gauntlet | Laser Gate, Ladder Boost, Crate Relay, Double Lift, Speed Trap, Mirror Twins, Ceiling Walk, False Floor, Crusher Tag, Red Light Duo, Swap Elevator, Mimic Gauntlet, Headstack Hotel, Lag Swap, Split Lanes II, Bridge Collapse, Trapdoor Relay, Fakeout Plaza, Twin Saws, Co-op Finale |

**Special (chained)**: built around the tether. One player reaching the portal takes both through.

| Levels | Tier | Highlights |
|--------|------|------------|
| 1–10 | Chained Basics | Tethered, Haul, Counterweight, Lift Together, Leash, Weight Limit, Up Is Down (Together), Lift Off, Crumble Run, The End (Together) |
| 11–20 | Harder Chained | Short Leash, Tandem Vault, Inverse Tether, Guillotine Run, Slipknot, Fragile Unity, Twin Hazards, The Chasm Swing, Chaos Bond, Eternal Bond |
| 21–40 | Chained Gauntlet | Tug of War, Pendulum Pit, Chain Ladder, Anchor Drop, Bungee Bounce, Speed Chain, Snag Alley, Crate Tether, Red Light Chain, Elevator Snap, Crusher Chain, Double Invert, Head Haul, Glass Chain, Gravity Zigzag, Saw Sandwich II, Lag Tether, Flip Chase, Rising Tether, Bound Forever |

## Punishment (2-player modes)

- **3 strikes:** three deaths in one level send you back a level and delete that level's unlock.
- **Blame:** every death names the player who died ("BLUE is the weak link.").
- **Shame scoreboard:** a running PINK vs. BLUE death count for each mode, shown on the HUD.
- **Level-end mockery:** whoever died more in a level gets roasted on the "level complete" screen.

## Co-op mechanics

- **Plates and gates**: colored plates open blocks with matching colored dots.
- **Crates**: push them, stand on them, drop them on plates, or drop them on your partner.
- **Stacking**: players can stand on each other's heads.
- **Chain (Special)**: the chain is about 4 tiles long, but levels shrink and stretch it. A player standing on ground anchors a falling partner, a dangling player can jump off the chain, and walking away hauls your partner up a wall. If the chain touches popped spikes or a saw, it snags and yanks you both.
- **Mimic crates**: touch one and it grows spikes, then crumbles away.
- **Rule changes**: the screen can mirror or flip upside down, players can swap places, controls can swap.

## Project layout

- `index.html`, `style.css`: page shell and touch controls (runs directly with no build step required using the compiled `js/` files)
- `package.json`, `tsconfig.json`: TypeScript toolchain (`strict` mode, `module: "none"`, outputs `src/` -> `js/`) and npm scripts
- `src/`: TypeScript sources (`types.d.ts`, `helpers.ts`, `console.ts`, `game.ts`, and `singles/mode.ts`, `multi/mode.ts`, `multi/chained/mode.ts`)
- `js/helpers.js`: compiled level API docs, mode/level registry (`registerMode`, `defineLevel`), and shared trap helpers
- `js/console.js`: compiled gamepad/console controller input, family-aware HUD prompts (Xbox / PlayStation / Nintendo), and rumble support
- `js/game.js`: compiled core engine (physics, collision, rendering, audio, menus, lazy level loader)
- `js/singles/mode.js`, `js/singles/levels/`: single-player mode and 40 lazy-loaded level files
- `js/multi/mode.js`, `js/multi/levels/`: multiplayer mode and 40 lazy-loaded level files
- `js/multi/chained/mode.js`, `js/multi/chained/levels/`: chained ("special") mode and 40 lazy-loaded level files
- `tests/solve.js`: Playwright bot (with Node VM fallback) that verifies lazy loading, gamepad/console support, edge cases, and solvability across all 120 levels (`npm test`, or `node tests/solve.js multi 3` for one level)

### Development scripts

- `npm run typecheck`: run strict TypeScript typechecking (`tsc --noEmit`)
- `npm run build`: compile `src/**/*.ts` into `js/`
- `npm test`: run the full Playwright verification suite (`node tests/solve.js`)

## Making levels

Levels are small scripts on a 32 x 18 tile grid. Traps are just triggers:

```js
defineLevel('single', 1, (L) => {
  L.spawn(2, 15);
  L.block(0, 15, 32, 3);                           // floor
  const s = L.spike(14, 15, 2, 'up', { hidden: true });
  L.on(() => L.px > 12, () => s.pop());            // spikes pop when you get close
  const d = L.door(28, 15);
  L.on(() => L.near(d, 3), () => L.moveDoor(d, 3, 15, 40)); // portal flees
});
```

Add level files under `js/singles/levels/`, `js/multi/levels/`, or `js/multi/chained/levels/` and register them in the corresponding mode manifest (`src/singles/mode.ts`, `src/multi/mode.ts`, or `src/multi/chained/mode.ts`). Run `npm run build`, update the bot policy in `tests/solve.js`, and run `npm test`.
