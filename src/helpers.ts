import type { Block, GameMode, LevelDef, LevelRuntime, LightColor, ModeId, Spike, SpikeDir } from './types';

export const GAME_MODES: GameMode[] = [];
export const GAME_MODE_MAP = {} as Record<ModeId, GameMode>;
export const LEVELS = {} as Record<ModeId, LevelDef[]>;

export function registerMode(mode: GameMode): void {
  GAME_MODES.push(mode);
  GAME_MODE_MAP[mode.id] = mode;
  LEVELS[mode.id] = mode.levels.map(([file, name]) => {
    const load = mode.loaders[`./levels/${file}`];
    if (!load) throw new Error(`Missing level loader for ${mode.id}/${file}`);
    return { name, load, build: null };
  });
}

// darkness that the lights break through for a split second every 3-5 s (a quick double flicker)
export function lightsOut(L: LevelRuntime, r: number): void {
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
export function trap(L: LevelRuntime, x: number, y: number, w: number, cond: () => boolean, dir: SpikeDir = 'up'): Spike {
  const s = L.spike(x, y, w, dir, { hidden: true });
  L.on(cond, () => s.pop());
  return s;
}

// slide block b to (x2, y2) and back forever, resting `pause` s at each end
export function ferry(L: LevelRuntime, b: Block, x2: number, y2: number, speed: number, pause = 0): void {
  const a: [number, number] = [b.x, b.y];
  const z: [number, number] = [x2, y2];
  let to = z;
  let waiting = false;
  const go = (): void => { waiting = false; L.moveBlock(b, to[0], to[1], speed); };
  go();
  L.on(() => !waiting && b.x === to[0] && b.y === to[1], () => { waiting = true; to = to === z ? a : z; L.wait(pause, go); }, { repeat: true });
}

// after a dropped landing crusher lands, lift it back to y0 so baiting never softlocks
export function retract(L: LevelRuntime, b: Block, y0 = 0): void {
  L.on(() => !b.falling && !b.pending && b.y > y0 + 0.1, () => L.wait(0.6, () => L.moveBlock(b, b.x, y0, 6)));
}

// red light / green light: L.go is the colour you may move on, anyone moving on the other one dies.
// returns flip(colour) to change the rule (with a fresh grace period)
export function redGreen(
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

export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
