/*
 * Level definitions & shared registry.
 *
 * The world is a 32 x 18 tile grid. Coordinates are in tiles, origin top-left.
 * Each level's build(L) receives the level runtime and uses its helpers:
 *
 *   L.spawn(x, floorY)            player start (standing on floorY)
 *   L.block(x, y, w, h, opts)     solid rectangle. opts: { hidden, crumble, solid: false (looks solid, isn't), fall (fall speed x) }
 *   L.spike(x, y, w, dir, opts)   row of spikes on surface y. dir 'up' | 'down'. opts: { hidden, fake (harmless) }
 *   L.door(x, floorY, opts)       exit portal. opts: { fake }
 *   L.saw(cx, cy, r, opts)        spinning saw blade (inactive until given vx). opts: { buried (drawn behind blocks) }
 *   L.laser(x, y, w, h, opts)     timed beam, kills while on. opts: { on, off, phase } (seconds)
 *   L.pad(x, y, w, gravity)       gravity pad: sets gravity to +1 (down) or -1 (up)
 *   L.ladder(x, y, w, h)          climbable zone: hold jump to climb, slide down otherwise
 *   L.flag(x, floorY)             decorative checkpoint flag (100% trustworthy)
 *   L.text(x, y, str)             faint background text
 *
 *   L.on(cond, fn, {repeat})      run fn when cond() becomes true (once by default)
 *   L.wait(sec, fn)               run fn after a delay
 *   L.drop(block, delay, {land})  make a block fall (land: stop on the first solid below)
 *   L.moveDoor(door, x, floorY, speed)
 *   L.say(str)                    speech bubble above the player
 *   L.px / L.py                   player centre; L.near(obj, d); L.touch(obj); L.player
 *                                 (in 2-player modes, conditions are checked for each player
 *                                 and these refer to the player being checked)
 *   L.g, L.invert, L.jumpDelay    gravity sign, inverted controls, jump input lag (s)
 *   L.speedMul                    run speed multiplier (1 = normal)
 *   block.ghost = true            draw a block see-through (pair with block.solid = false)
 *   L.player.w / .h               resizable at runtime (sprite scales with width)
 *   L.deaths                      saved death count for this level (vary the trap per attempt)
 *   L.dark = r                    darkness: only a circle of radius r (tiles) around the player is lit
 *                                 (lightsOut(L, r) adds the lights flickering on every 3-5 s)
 *
 * Co-op helpers (used by the multiplayer and special courses):
 *   L.spawn2(x, floorY)           player 2 start (default: next to player 1)
 *   L.button(x, floorY, w, opts)  pressure plate; .down while a player or crate is on it,
 *                                 .held = seconds held. opts: { color, latch }
 *   L.gate(block, dx, dy, openFn, opts)  slide block by (dx, dy) while openFn() is true.
 *                                 opts: { speed, closeSpeed, color } (color matches a button)
 *   L.crate(x, floorY)            pushable crate; presses buttons, falls, crushes
 *   L.moveBlock(b, x, y, speed)   slide a block to a position
 *   L.swap                        true: each player's keys control the other player
 *   L.all(fn) / L.any(fn) / L.count(fn)  test active players; L.other = the partner
 *   L.crate(x, floorY, 1, { mimic: true })  touch it and it grows spikes, then crumbles away
 *   L.onJump(fn(p))               run fn whenever a player jumps (partner sabotage)
 *   L.setRope(n)                  change the chain length (special course)
 *   L.yank(p, vx, vy)             throw a player
 *   L.swapPlaces()                teleport the two players into each other's spots
 *   L.mirror() / L.flipView()     mirror the screen left-right / flip it upside down
 *   spike.hide()                  retract a popped spike
 *   Players can stand on each other's heads.
 */

window.GAME_MODES = [];
window.GAME_MODE_MAP = {} as Record<ModeId, GameMode>;
window.LEVELS = {} as Record<ModeId, LevelDef[]>;

function registerMode(mode: GameMode): void {
  window.GAME_MODES.push(mode);
  window.GAME_MODE_MAP[mode.id] = mode;
  window.LEVELS[mode.id] = mode.levels.map(([file, name]) => ({
    name,
    file: `${mode.dir}/${file}`,
    build: null,
  }));
}

function defineLevel(modeId: ModeId, num: number, def: LevelBuild | Partial<LevelDef>): void {
  const slot = window.LEVELS[modeId][num - 1];
  if (!slot) throw new Error(`Unknown level slot: ${modeId} #${num}`);
  if (typeof def === 'function') slot.build = def;
  else Object.assign(slot, def);
}

// darkness that the lights break through for a split second every 7-10 s (a quick double flicker)
function lightsOut(L: LevelRuntime, r: number): void {
  L.dark = r;
  const flicker = (): void => {
    L.dark = 0;
    L.wait(0.08, () => { L.dark = r; });
    L.wait(0.14, () => { L.dark = 0; });
    L.wait(0.26, () => { L.dark = r; L.wait(3 + Math.random() * 2, flicker); });
  };
  L.wait(3 + Math.random() * 2, flicker);
}

// hidden spike row that pops once cond() holds
function trap(L: LevelRuntime, x: number, y: number, w: number, cond: () => boolean, dir: SpikeDir = 'up'): Spike {
  const s = L.spike(x, y, w, dir, { hidden: true });
  L.on(cond, () => s.pop());
  return s;
}

// slide block b to (x2, y2) and back forever, resting `pause` s at each end
function ferry(L: LevelRuntime, b: Block, x2: number, y2: number, speed: number, pause = 0): void {
  const a: [number, number] = [b.x, b.y];
  const z: [number, number] = [x2, y2];
  let to = z;
  let waiting = false;
  const go = (): void => { waiting = false; L.moveBlock(b, to[0], to[1], speed); };
  go();
  L.on(() => !waiting && b.x === to[0] && b.y === to[1], () => { waiting = true; to = to === z ? a : z; L.wait(pause, go); }, { repeat: true });
}

// after a dropped landing crusher lands, lift it back to y0 so baiting never softlocks
function retract(L: LevelRuntime, b: Block, y0 = 0): void {
  L.on(() => !b.falling && !b.pending && b.y > y0 + 0.1, () => L.wait(0.6, () => L.moveBlock(b, b.x, y0, 6)));
}

// red light / green light: L.go is the colour you may move on, anyone moving on the other one dies.
// returns flip(colour) to change the rule (with a fresh grace period)
function redGreen(
  L: LevelRuntime,
  greens: number[] = [2.0, 1.6, 2.2, 1.8],
  reds: number[] = [1.5, 1.8, 1.4, 1.7]
): (go: LightColor) => void {
  L.go = 'green';
  let since = 0;
  let n = 0;
  const cycle = (c: LightColor): void => {
    const d = c === 'green' ? greens[n % greens.length] : reds[n++ % reds.length];
    L.light = c;
    since = L.t;
    L.lightEnds = L.t + d;
    L.banner = { text: c === 'green' ? 'GREEN LIGHT' : 'RED LIGHT', sub: '', t: 0, life: 0.8, color: c === 'green' ? '#5cff8f' : '#ff3b5c' };
    L.wait(d, () => cycle(c === 'green' ? 'red' : 'green'));
  };
  cycle('red');
  L.on(() => L.light !== L.go && L.t - since > 0.4 && Math.abs(L.player.vx) > 0.5, () => { L.say('I SAW THAT'); L.kill(L.player, 'red light'); }, { repeat: true });
  return (go: LightColor): void => { L.go = go; since = L.t; };
}
