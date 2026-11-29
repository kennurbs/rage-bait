import init, { SimWasm } from './pkg/ragebait_sim';
import { art, FX_DATA, sawFrames } from '../art';
import { sfx } from '../audio';
import { LINK, TILE } from '../constants';
import { type AtlasEntry, PX, rgba } from '../gfx';
import type { ControlState, LevelRuntime } from '../types';

const PLAYER_STRIDE = 18;
const BLOCK_STRIDE = 20;
const SPIKE_STRIDE = 6;
const SAW_STRIDE = 7;
const LASER_STRIDE = 8;
const PAD_STRIDE = 4;
const DOOR_STRIDE = 9;
const BUTTON_STRIDE = 6;
const LADDER_STRIDE = 4;
const FLAG_STRIDE = 5;
const EVT_STRIDE = 5;

const PTR_PLAYERS = 0;
const PTR_BLOCKS = 1;
const PTR_SPIKES = 2;
const PTR_SAWS = 3;
const PTR_LASERS = 4;
const PTR_PADS = 5;
const PTR_DOORS = 6;
const PTR_BUTTONS = 7;
const PTR_LADDERS = 8;
const PTR_FLAGS = 9;
const PTR_EVENTS = 10;
const PTR_VERTS = 11;

const PF_GROUNDED = 1 << 0;
const PF_JUMPING = 1 << 1;
const PF_CUT = 1 << 2;
const PF_LAGGED = 1 << 3;
const PF_DEAD = 1 << 4;
const PF_DONE = 1 << 5;
const PF_TAUT = 1 << 6;
const PF_AIR_JUMP = 1 << 7;
const PF_SHIELD = 1 << 8;

const BF_SOLID = 1 << 0;
const BF_HIDDEN = 1 << 1;
const BF_PENDING = 1 << 2;
const BF_FALLING = 1 << 3;
const BF_LAND = 1 << 4;
const BF_GONE = 1 << 5;
const BF_CRATE = 1 << 6;
const BF_MIMIC = 1 << 7;
const BF_SPIKY = 1 << 8;
const BF_GHOST = 1 << 9;
const BF_HAS_GOAL = 1 << 10;

const SF_DOWN = 1 << 0;
const SF_FAKE = 1 << 1;

const LF_LIVE = 1 << 0;
const LF_WARN = 1 << 1;

const DF_FAKE = 1 << 0;
const DF_HAS_TWEEN = 1 << 1;

const BTF_DOWN = 1 << 0;
const BTF_LATCHED = 1 << 1;
const BTF_LATCH = 1 << 2;

const EVT_SFX = 1;
const EVT_KILL = 2;
const EVT_DOOR = 3;
const EVT_JUMP_HOOK = 5;
const EVT_PAD_FLIP = 6;
const EVT_SHAKE = 7;
const EVT_MIMIC_SAY = 8;
const EVT_SNAG = 9;
const EVT_RUMBLE = 10;

const CAUSES: Record<number, string> = {
  0: 'restart',
  1: 'crushed',
  2: 'mimic',
  3: 'spikes',
  4: 'saw',
  5: 'laser',
  6: 'fell',
};

const linkColorCache = new Map<string, number>();
function packColor(col: string | null): number {
  if (!col) return 0;
  let v = linkColorCache.get(col);
  if (v === undefined) {
    const [r, g, b, a] = rgba(col);
    v = ((Math.round(r * 255) << 24) | (Math.round(g * 255) << 16) | (Math.round(b * 255) << 8) | Math.round(a * 255)) >>> 0;
    linkColorCache.set(col, v);
  }
  return v;
}
for (const hex of Object.values(LINK)) packColor(hex);

let wasmMem: WebAssembly.Memory | null = null;
let sim: SimWasm | null = null;
let memBuf: ArrayBuffer | null = null;
let ptrsIdx = 0;
let f64View = new Float64Array(0);
let f32View = new Float32Array(0);
let u32View = new Uint32Array(0);

function refreshViews(): void {
  if (!wasmMem) return;
  if (memBuf !== wasmMem.buffer) {
    memBuf = wasmMem.buffer;
    f64View = new Float64Array(memBuf);
    f32View = new Float32Array(memBuf);
    u32View = new Uint32Array(memBuf);
  }
}

export async function initSim(): Promise<void> {
  if (sim) return;
  const out = await init();
  wasmMem = out.memory;
  sim = new SimWasm();
  ptrsIdx = sim.ptrs_ptr() >> 2;
  refreshViews();
}

export function clearSimQueues(): void {
  sim?.clear_queues();
}

export function clearParticles(): void {
  sim?.clear_particles();
}

export function burstParticles(x: number, y: number, color: string, n = 24, speed = 9): void {
  sim?.burst_particles(x, y, packColor(color), n, speed);
}

export function stepParticles(dt: number): void {
  sim?.step_particles(dt);
}

function packPlayers(L: LevelRuntime, minimal: boolean): void {
  const off = u32View[ptrsIdx + PTR_PLAYERS] >> 3;
  for (let i = 0; i < L.players.length; i++) {
    const p = L.players[i];
    const b = off + i * PLAYER_STRIDE;
    f64View[b] = p.x;
    f64View[b + 1] = p.y;
    f64View[b + 2] = p.w;
    f64View[b + 3] = p.h;
    if (minimal) {
      f64View[b + 13] = (p.dead ? PF_DEAD : 0) | (p.done ? PF_DONE : 0);
      continue;
    }
    f64View[b + 4] = p.vx;
    f64View[b + 5] = p.vy;
    f64View[b + 6] = p.face;
    f64View[b + 7] = p.lastDx;
    f64View[b + 8] = p.coy;
    f64View[b + 9] = p.buf;
    f64View[b + 10] = p.hang;
    f64View[b + 11] = p.sx;
    f64View[b + 12] = p.sy;
    let pf = 0;
    if (p.grounded) pf |= PF_GROUNDED;
    if (p.jumping) pf |= PF_JUMPING;
    if (p.cut) pf |= PF_CUT;
    if (p.lagged) pf |= PF_LAGGED;
    if (p.dead) pf |= PF_DEAD;
    if (p.done) pf |= PF_DONE;
    if (p.taut) pf |= PF_TAUT;
    if (p.airJump) pf |= PF_AIR_JUMP;
    if (p.shield) pf |= PF_SHIELD;
    f64View[b + 13] = pf;
    f64View[b + 16] = p.djT;
    f64View[b + 17] = p.hurtT;
    f64View[b + 14] = p.ground ? L.blocks.indexOf(p.ground) : -1;
    f64View[b + 15] = p.onP ? L.players.indexOf(p.onP) : -1;
  }
}

function packBlocks(L: LevelRuntime, mode: 'buttons' | 'sim' | 'render'): void {
  const off = u32View[ptrsIdx + PTR_BLOCKS] >> 3;
  for (let i = 0; i < L.blocks.length; i++) {
    const blk = L.blocks[i];
    const b = off + i * BLOCK_STRIDE;
    f64View[b] = blk.x;
    f64View[b + 1] = blk.y;
    f64View[b + 2] = blk.w;
    f64View[b + 3] = blk.h;
    if (mode === 'buttons') {
      f64View[b + 16] = (blk.crate ? BF_CRATE : 0) | (blk.gone ? BF_GONE : 0);
      continue;
    }
    f64View[b + 4] = blk.vy;
    f64View[b + 5] = blk.dx;
    f64View[b + 6] = blk.dy;
    f64View[b + 7] = blk.crumble;
    f64View[b + 8] = blk.shakeT;
    f64View[b + 9] = blk.flash;
    if (mode === 'render') {
      f64View[b + 10] = blk.sparkle;
      f64View[b + 17] = packColor(blk.link);
      // the texture rides along when a block moves: anchored where it was first drawn
      if (blk.bx0 === undefined) { blk.bx0 = blk.x; blk.by0 = blk.y; }
      f64View[b + 18] = (blk.x - blk.bx0) * TILE;
      f64View[b + 19] = (blk.y - blk.by0!) * TILE;
    }
    if (blk.goal) {
      f64View[b + 11] = blk.goal.x;
      f64View[b + 12] = blk.goal.y;
      f64View[b + 13] = blk.goal.speed;
    }
    f64View[b + 14] = blk.armed;
    f64View[b + 15] = blk.fall;
    let bf = 0;
    if (blk.solid) bf |= BF_SOLID;
    if (blk.hidden) bf |= BF_HIDDEN;
    if (blk.pending) bf |= BF_PENDING;
    if (blk.falling) bf |= BF_FALLING;
    if (blk.land) bf |= BF_LAND;
    if (blk.gone) bf |= BF_GONE;
    if (blk.crate) bf |= BF_CRATE;
    if (blk.mimic) bf |= BF_MIMIC;
    if (blk.spiky) bf |= BF_SPIKY;
    if (blk.ghost) bf |= BF_GHOST;
    if (blk.goal) bf |= BF_HAS_GOAL;
    f64View[b + 16] = bf;
  }
}

function packButtons(L: LevelRuntime, forRender: boolean): void {
  const off = u32View[ptrsIdx + PTR_BUTTONS] >> 3;
  for (let i = 0; i < L.buttons.length; i++) {
    const bt = L.buttons[i];
    const b = off + i * BUTTON_STRIDE;
    f64View[b] = bt.x;
    f64View[b + 1] = bt.y;
    f64View[b + 2] = bt.w;
    f64View[b + 3] = bt.held;
    let btf = 0;
    if (bt.down) btf |= BTF_DOWN;
    if (bt.latched) btf |= BTF_LATCHED;
    if (bt.latch) btf |= BTF_LATCH;
    f64View[b + 4] = btf;
    if (forRender) f64View[b + 5] = packColor(bt.color);
  }
}

function packCore(L: LevelRuntime, forRender: boolean): void {
  const s = sim!;
  s.set_sizes(
    L.players.length,
    L.blocks.length,
    L.spikes.length,
    L.saws.length,
    L.lasers.length,
    L.pads.length,
    L.doors.length,
    L.buttons.length,
    L.ladders.length,
    forRender ? L.flags.length : 0
  );
  s.set_snag_t(L.snagT);
  refreshViews();

  packPlayers(L, false);
  packBlocks(L, forRender ? 'render' : 'sim');
  packButtons(L, forRender);

  let off = u32View[ptrsIdx + PTR_SPIKES] >> 3;
  for (let i = 0; i < L.spikes.length; i++) {
    const sp = L.spikes[i];
    const b = off + i * SPIKE_STRIDE;
    f64View[b] = sp.x;
    f64View[b + 1] = sp.y;
    f64View[b + 2] = sp.w;
    f64View[b + 3] = sp.out;
    f64View[b + 4] = sp.target;
    f64View[b + 5] = (sp.dir === 'down' ? SF_DOWN : 0) | (sp.fake ? SF_FAKE : 0);
  }

  off = u32View[ptrsIdx + PTR_SAWS] >> 3;
  for (let i = 0; i < L.saws.length; i++) {
    const sw = L.saws[i];
    const b = off + i * SAW_STRIDE;
    f64View[b] = sw.x;
    f64View[b + 1] = sw.y;
    f64View[b + 2] = sw.r;
    f64View[b + 3] = sw.vx;
    f64View[b + 4] = sw.vy;
    f64View[b + 5] = sw.rot;
    f64View[b + 6] = sw.buried ? 1 : 0;
  }

  off = u32View[ptrsIdx + PTR_LASERS] >> 3;
  for (let i = 0; i < L.lasers.length; i++) {
    const ls = L.lasers[i];
    const b = off + i * LASER_STRIDE;
    f64View[b] = ls.x;
    f64View[b + 1] = ls.y;
    f64View[b + 2] = ls.w;
    f64View[b + 3] = ls.h;
    f64View[b + 4] = ls.on;
    f64View[b + 5] = ls.off;
    f64View[b + 6] = ls.phase;
    f64View[b + 7] = (ls.live ? LF_LIVE : 0) | (ls.warn ? LF_WARN : 0);
  }

  off = u32View[ptrsIdx + PTR_PADS] >> 3;
  for (let i = 0; i < L.pads.length; i++) {
    const pd = L.pads[i];
    const b = off + i * PAD_STRIDE;
    f64View[b] = pd.x;
    f64View[b + 1] = pd.y;
    f64View[b + 2] = pd.w;
    f64View[b + 3] = pd.g;
  }

  off = u32View[ptrsIdx + PTR_DOORS] >> 3;
  for (let i = 0; i < L.doors.length; i++) {
    const dr = L.doors[i];
    const b = off + i * DOOR_STRIDE;
    f64View[b] = dr.x;
    f64View[b + 1] = dr.y;
    f64View[b + 2] = dr.w;
    f64View[b + 3] = dr.h;
    f64View[b + 4] = dr.spin;
    if (dr.tween) {
      f64View[b + 5] = dr.tween.x;
      f64View[b + 6] = dr.tween.y;
      f64View[b + 7] = dr.tween.speed;
    }
    f64View[b + 8] = (dr.fake ? DF_FAKE : 0) | (dr.tween ? DF_HAS_TWEEN : 0);
  }

  off = u32View[ptrsIdx + PTR_LADDERS] >> 3;
  for (let i = 0; i < L.ladders.length; i++) {
    const ld = L.ladders[i];
    const b = off + i * LADDER_STRIDE;
    f64View[b] = ld.x;
    f64View[b + 1] = ld.y;
    f64View[b + 2] = ld.w;
    f64View[b + 3] = ld.h;
  }

  if (forRender) {
    off = u32View[ptrsIdx + PTR_FLAGS] >> 3;
    for (let i = 0; i < L.flags.length; i++) {
      const fl = L.flags[i];
      const b = off + i * FLAG_STRIDE;
      f64View[b] = fl.x;
      f64View[b + 1] = fl.y;
      f64View[b + 2] = fl.w;
      f64View[b + 3] = fl.h;
      f64View[b + 4] = fl.evil ? 1 : 0;
    }
  }
}

export function stepButtonsSim(L: LevelRuntime, dt: number): void {
  const s = sim!;
  s.set_button_sizes(L.players.length, L.blocks.length, L.buttons.length);
  refreshViews();
  packPlayers(L, true);
  packBlocks(L, 'buttons');
  packButtons(L, false);

  s.step_buttons(dt);
  refreshViews();

  const off = u32View[ptrsIdx + PTR_BUTTONS] >> 3;
  for (let i = 0; i < L.buttons.length; i++) {
    const bt = L.buttons[i];
    const b = off + i * BUTTON_STRIDE;
    bt.held = f64View[b + 3];
    const btf = f64View[b + 4];
    bt.down = (btf & BTF_DOWN) !== 0;
    bt.latched = (btf & BTF_LATCHED) !== 0;
  }

  const evLen = s.events_len();
  if (evLen > 0) {
    const eOff = u32View[ptrsIdx + PTR_EVENTS] >> 3;
    for (let i = 0; i < evLen; i += EVT_STRIDE) {
      if (f64View[eOff + i] === EVT_SFX && f64View[eOff + i + 1] === 9) sfx.click();
    }
  }
}

export function stepPhysicsSim(
  L: LevelRuntime,
  dt: number,
  ctl: [ControlState, ControlState],
  pressed: [Set<string>, Set<string>],
  god: boolean,
  wind: number,
  holdPlayers: boolean
): void {
  const s = sim!;
  packCore(L, false);

  let ctlBits = 0;
  for (let i = 0; i < 2; i++) {
    if (ctl[i].left) ctlBits |= 1 << (i * 3);
    if (ctl[i].right) ctlBits |= 1 << (i * 3 + 1);
    if (ctl[i].jump) ctlBits |= 1 << (i * 3 + 2);
  }
  let jumpPressedBits = 0;
  if (!L.over && !L.won) {
    const nPlayers = L.players.length;
    for (let i = 0; i < nPlayers; i++) {
      const p = L.players[i];
      if (p.dead || p.done) continue;
      const src = L.swap ? 1 - p.idx : p.idx;
      if (pressed[src].has('jump')) {
        pressed[src].delete('jump');
        jumpPressedBits |= 1 << src;
      }
    }
  }

  s.step_sim(
    dt,
    L.t,
    ctlBits,
    jumpPressedBits,
    L.g,
    L.invert,
    L.swap,
    L.speedMul,
    L.jumpDelay,
    L.chained,
    L.rope,
    god,
    L.over,
    L.won,
    wind,
    holdPlayers
  );
  refreshViews();

  // Unpack players
  let off = u32View[ptrsIdx + PTR_PLAYERS] >> 3;
  for (let i = 0; i < L.players.length; i++) {
    const p = L.players[i];
    const b = off + i * PLAYER_STRIDE;
    p.x = f64View[b];
    p.y = f64View[b + 1];
    p.w = f64View[b + 2];
    p.h = f64View[b + 3];
    p.vx = f64View[b + 4];
    p.vy = f64View[b + 5];
    p.face = f64View[b + 6];
    p.lastDx = f64View[b + 7];
    p.coy = f64View[b + 8];
    p.buf = f64View[b + 9];
    p.hang = f64View[b + 10];
    p.sx = f64View[b + 11];
    p.sy = f64View[b + 12];
    const pf = f64View[b + 13];
    p.grounded = (pf & PF_GROUNDED) !== 0;
    p.jumping = (pf & PF_JUMPING) !== 0;
    p.cut = (pf & PF_CUT) !== 0;
    p.lagged = (pf & PF_LAGGED) !== 0;
    p.dead = (pf & PF_DEAD) !== 0;
    p.done = (pf & PF_DONE) !== 0;
    p.taut = (pf & PF_TAUT) !== 0;
    p.airJump = (pf & PF_AIR_JUMP) !== 0;
    const gi = f64View[b + 14];
    p.ground = gi >= 0 && gi < L.blocks.length ? L.blocks[gi] : null;
    const oi = f64View[b + 15];
    p.onP = oi >= 0 && oi < L.players.length ? L.players[oi] : null;
  }

  // Unpack blocks
  off = u32View[ptrsIdx + PTR_BLOCKS] >> 3;
  for (let i = 0; i < L.blocks.length; i++) {
    const blk = L.blocks[i];
    const b = off + i * BLOCK_STRIDE;
    blk.x = f64View[b];
    blk.y = f64View[b + 1];
    blk.vy = f64View[b + 4];
    blk.dx = f64View[b + 5];
    blk.dy = f64View[b + 6];
    blk.shakeT = f64View[b + 8];
    blk.flash = f64View[b + 9];
    blk.armed = f64View[b + 14];
    const bf = f64View[b + 16];
    blk.hidden = (bf & BF_HIDDEN) !== 0;
    blk.pending = (bf & BF_PENDING) !== 0;
    blk.falling = (bf & BF_FALLING) !== 0;
    blk.land = (bf & BF_LAND) !== 0;
    blk.gone = (bf & BF_GONE) !== 0;
    blk.spiky = (bf & BF_SPIKY) !== 0;
  }

  // Unpack spikes
  off = u32View[ptrsIdx + PTR_SPIKES] >> 3;
  for (let i = 0; i < L.spikes.length; i++) {
    L.spikes[i].out = f64View[off + i * SPIKE_STRIDE + 3];
  }

  // Unpack saws
  off = u32View[ptrsIdx + PTR_SAWS] >> 3;
  for (let i = 0; i < L.saws.length; i++) {
    const sw = L.saws[i];
    const b = off + i * SAW_STRIDE;
    sw.x = f64View[b];
    sw.y = f64View[b + 1];
    sw.vx = f64View[b + 3];
    sw.vy = f64View[b + 4];
    sw.rot = f64View[b + 5];
  }

  // Unpack lasers
  off = u32View[ptrsIdx + PTR_LASERS] >> 3;
  for (let i = 0; i < L.lasers.length; i++) {
    const ls = L.lasers[i];
    const lf = f64View[off + i * LASER_STRIDE + 7];
    ls.live = (lf & LF_LIVE) !== 0;
    ls.warn = (lf & LF_WARN) !== 0;
  }

  // Unpack doors
  off = u32View[ptrsIdx + PTR_DOORS] >> 3;
  for (let i = 0; i < L.doors.length; i++) {
    const dr = L.doors[i];
    const b = off + i * DOOR_STRIDE;
    dr.x = f64View[b];
    dr.y = f64View[b + 1];
    dr.spin = f64View[b + 4];
    if ((f64View[b + 8] & DF_HAS_TWEEN) === 0) dr.tween = null;
  }

  L.snagT = s.snag_t();

  // Dispatch events emitted during step
  const evLen = s.events_len();
  if (evLen > 0) {
    const endedInSim = s.is_over();
    const eOff = u32View[ptrsIdx + PTR_EVENTS] >> 3;
    for (let i = 0; i < evLen; i += EVT_STRIDE) {
      const kind = f64View[eOff + i];
      const a = f64View[eOff + i + 1];
      const bVal = f64View[eOff + i + 2];
      const evX = f64View[eOff + i + 3];
      const evY = f64View[eOff + i + 4];
      if (kind === EVT_SFX) {
        if (a === 0) sfx.jump();
        else if (a === 2) sfx.trap();
        else if (a === 3) sfx.thud();
        else if (a === 4) sfx.pop();
        else if (a === 5) sfx.flip();
        else if (a === 8) sfx.reveal();
        else if (a === 9) sfx.click();
      } else if (kind === EVT_JUMP_HOOK) {
        // shortcut: onJump runs after the 1/120s WASM step; split step_sim if a level needs mid-tick hook physics
        const p = L.players[a];
        if (p && L.jumpHooks.length && !L.over && !L.won && !endedInSim) {
          const was = L.cur;
          L.cur = p;
          for (let h = 0; h < L.jumpHooks.length; h++) L.jumpHooks[h](p);
          L.cur = was;
        }
      } else if (kind === EVT_MIMIC_SAY) {
        const p = L.players[a];
        if (p) {
          L.cur = p;
          L.say('that is not a crate');
        }
      } else if (kind === EVT_SNAG) {
        L.cur = L.players[0];
        L.say('chain snagged!');
      } else if (kind === EVT_SHAKE) {
        L.shake(evX, evY);
      } else if (kind === EVT_RUMBLE) {
        L.rumble(evX, evY, a);
      } else if (kind === EVT_PAD_FLIP) {
        L.g = bVal;
      } else if (kind === EVT_DOOR) {
        if (!L.over && !L.won) {
          const p = L.players[a];
          if (p) L.enterDoor(p);
        }
      } else if (kind === EVT_KILL) {
        const p = L.players[a];
        if (p) {
          const cause = CAUSES[bVal] || 'restart';
          // the object that killed: its index in its own list
          const list = cause === 'spikes' ? L.spikes : cause === 'saw' ? L.saws : cause === 'laser' ? L.lasers : cause === 'crushed' || cause === 'mimic' ? L.blocks : null;
          L.kill(p, cause, list && evX >= 0 ? list[evX] : null);
        }
        break;
      }
    }
  }
}

// ---- drawing (render.rs): where the art is, then the world in four layers
const FX_IDS = ['portal', 'portal-hot', 'torch', 'torch-blue', 'torch-green', 'bat']; // render.rs FX_*
const SLOT_FX = 12, SLOT_SPIKE = 32, SLOT_SAW = 1024; // render.rs SLOT_*
const sawsTold = new Set<number>();
const tell = (slot: number, e: AtlasEntry): void => sim!.set_atlas(slot, e.layer, e.x, e.y, e.w, e.h);
function tellSaw(rpx: number): void {
  if (sawsTold.has(rpx)) return;
  sawFrames(rpx).forEach((e, step) => tell(SLOT_SAW + rpx * 8 + step, e));
  sawsTold.add(rpx);
}
// after art.ts has packed the atlas
export function tellArt(): void {
  for (let n = 0; n < 4; n++) { tell(n, art.bg[n]); tell(4 + n, art.face[n]); tell(8 + n, art.top[n]); }
  FX_IDS.forEach((name, id) => {
    const m = FX_DATA[name];
    tell(SLOT_FX + id, art.fx[name]);
    sim!.set_fx(id, m.w, m.h, m.px, m.py, m.cols, m.n, m.fps, m.loop);
  });
  art.spikes.forEach((e, i) => tell(SLOT_SPIKE + i, e));
  for (const r of art.saws.keys()) tellSaw(r);
}

export function buildWorldVerts(L: LevelRuntime, area: number, calm: boolean, darkR: number, darkA: number): { v: Float32Array; ends: number[] } {
  const s = sim!;
  for (const sw of L.saws) tellSaw(Math.max(3, Math.round((sw.r * TILE) / PX)));
  packCore(L, true);
  const cur = Math.max(0, L.players.indexOf(L.cur));
  s.build_world(L.t, area, calm, L.g, L.invert, L.chained, L.rope, cur, darkR, darkA);
  refreshViews();
  const ptr = u32View[ptrsIdx + PTR_VERTS] >> 2;
  return { v: f32View.subarray(ptr, ptr + s.verts_len()), ends: [0, 1, 2, 3].map((i) => s.seg_end(i)) };
}
