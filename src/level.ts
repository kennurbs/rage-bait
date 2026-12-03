// The level runtime: what level scripts build with (src/*/levels/*.ts, bosses.ts) and the step that runs it.
// Physics (blocks, crates, crushers, saws, lasers, the knights, the chain, the basic contacts) runs in Rust
// (crates/ragebait-sim) through sim/bridge.ts; everything the boss fights add runs here around that step.
import { sfx } from './audio';
import { C, DEFAULT_ROPE, EPS, LINK, LIVES, MAX_LIVES, P, SKINS, STRIKES, TILE } from './constants';
import { clamp, GAME_MODE_MAP, LEVELS } from './helpers';
import { DEATH, KILLER, MOCK_LINES, WIN_LINES } from './lines';
import { checkMobContacts, makeMob, stepMobs } from './mobs';
import { dkey } from './save';
import { burstParticles, clearSimQueues, stepButtonsSim, stepPhysicsSim } from './sim/bridge';
import type {
  AdminState,
  Banner,
  Block,
  BlockOptions,
  Bubble,
  Button,
  ButtonOptions,
  ControlState,
  Door,
  DoorOptions,
  Flag,
  GameMessage,
  GameMode,
  Gate,
  GateOptions,
  Ladder,
  Laser,
  LaserOptions,
  LevelDef,
  LightColor,
  Mob,
  MobKind,
  MobOptions,
  ModeId,
  Pad,
  Player,
  Rect,
  SaveData,
  Saw,
  SawOptions,
  Spike,
  SpikeDir,
  SpikeOptions,
  TextItem,
  Timer,
  Trigger,
} from './types';

// bosses, their attacks, marks, pickups and cutscene scripts carry whatever their script needs
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Obj = Record<string, any>;

// what a level needs from the game around it
export interface GameRef {
  ckpt: { k: string; phase: number } | null;
  message: GameMessage | null;
  streak: { k: string; n: number } | null;
  strikes: number;
  runDeaths: [number, number];
  restart(): void;
  strikeOut(): void;
  next(fresh?: boolean): void;
}
export interface LevelEnv {
  save: SaveData;
  persist: () => void;
  ctl: [ControlState, ControlState];
  pressed: [Set<string>, Set<string>];
  admin: AdminState;
  game: GameRef;
  rumble: (strong: number, weak: number, durationMs?: number) => void;
  spawnFx: (name: string, x: number, y: number) => void;
}

export const GAME_OVER_GRACE = 0.4; // seconds the GAME OVER screen ignores retry presses
export const QTE_GRACE = 0.8; // seconds a sequence QTE waits (GET READY, keys ignored) while the camera zooms in
export const GUIDE_GRACE = 0.25; // seconds a boss guide ignores confirm presses after opening
export const QTE_SAFE = 1.2; // seconds the knight blinks after any QTE (nothing hurts it), so the boss can't hit it straight away
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
export const overlap = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.w - EPS && a.x + a.w > b.x + EPS && a.y < b.y + b.h - EPS && a.y + a.h > b.y + EPS;
const doorBox = (d: Door): Rect => ({ x: d.x + 0.2, y: d.y + 0.2, w: d.w - 0.4, h: d.h - 0.3 });
export const burst = (x: number, y: number, color: string, n = 24, speed = 9): void => burstParticles(x, y, color, n, speed);

function makePlayer(x: number, floorY: number, idx: number): Player {
  return {
    idx, x, y: floorY - P.h, w: P.w, h: P.h, vx: 0, vy: 0, face: 1,
    grounded: false, ground: null, onP: null, lastDx: 0, coy: 0, buf: 0, hang: 0, jumping: false, cut: false, lagged: false,
    dead: false, done: false, taut: false, sx: 1, sy: 1,
    hurtT: 0, djT: 0, airJump: false, laser: null, shield: false, safe: null,
  };
}

export class Level {
  idx: number;
  mode: GameMode;
  def: LevelDef;
  chained: boolean;
  blocks: Block[] = [];
  spikes: Spike[] = [];
  saws: Saw[] = [];
  lasers: Laser[] = [];
  pads: Pad[] = [];
  flags: Flag[] = [];
  ladders: Ladder[] = [];
  doors: Door[] = [];
  texts: TextItem[] = [];
  bubbles: Bubble[] = [];
  buttons: Button[] = [];
  gates: Gate[] = [];
  jumpHooks: Array<(p: Player) => void> = [];
  bosses: Obj[] = [];
  mobs: Mob[] = [];
  hz: Obj[] = []; // attack hitboxes: rects, or circles with r
  marks: Obj[] = []; // attack warnings
  pickups: Obj[] = [];
  cine: Obj | null = null;
  // a boss run lost on its last life: the GAME OVER screen, up until you retry (game.restart)
  gameOver: { t: number; line: string } | null = null;
  guide: { bossId: string; name: string; t: number; first: boolean } | null = null;
  qte: Obj | null = null;
  qteFx: Obj | null = null;
  zoom = 0; // 0..1: how far the camera is zoomed in on a quick-time event (draw.ts)
  cam: { x: number; y: number; k: number } | null = null; // the arena tour's camera: focus (tiles) and zoom 0..1
  beam: Obj | null = null;
  freezeT = 0;
  wind = 0;
  startFns: Array<(L: Level) => void> = [];
  // boss fights: lives (0 = one-hit deaths, every other level) and the timed power-ups
  lives = 0;
  boostT = 0;
  curseT = 0;
  invertT = 0;
  lightT = 0;
  darkT = 0;
  private powSpeed = false;
  private powInvert = false;
  ckKey: string;
  checkpoint: number;
  rope = DEFAULT_ROPE;
  snagT = 0;
  view = { mirror: false, flip: false };
  triggers: Trigger[] = [];
  timers: Timer[] = [];
  g = 1;
  invert = false;
  swap = false;
  jumpDelay = 0;
  speedMul = 1;
  t = 0;
  banner: Banner | null = null;
  won = false;
  over = false;
  shakeT = 0;
  shakeMag = 0;
  spawnPt = { x: 2, y: 15 };
  private spawnPt2: { x: number; y: number } | null = null;
  players: Player[] = [];
  cur!: Player;
  room = '';
  light: LightColor | null = null;
  lightEnds = 0;
  go: LightColor = 'green';
  dark = 0;
  lastDark = 0;
  lastDarkT = 0;
  victim: Player | null = null;
  cause = '';
  kind = '';
  readonly env: LevelEnv;

  constructor(idx: number, modeId: ModeId, env: LevelEnv) {
    this.idx = idx;
    this.env = env;
    this.mode = GAME_MODE_MAP[modeId];
    this.def = LEVELS[modeId][idx];
    this.chained = !!this.mode.chained;
    // a boss fight starts at phase 1 every run (game.ckpt is only set by the preview page's &phase=)
    this.ckKey = dkey(modeId, idx);
    this.checkpoint = env.game.ckpt && env.game.ckpt.k === this.ckKey ? env.game.ckpt.phase : 1;
    clearSimQueues();
    this.def.build!(this);
    const s = this.spawnPt;
    for (let i = 0; i < this.mode.players; i++) {
      const sp = i === 1 && this.spawnPt2 ? this.spawnPt2 : { x: s.x + i * 1.3, y: s.y };
      this.players.push(makePlayer(sp.x, sp.y, i));
    }
    this.cur = this.players[0];
    for (const fn of this.startFns) fn(this);
  }

  // ---- build API
  spawn(x: number, floorY: number): void {
    this.spawnPt = { x, y: floorY };
  }
  spawn2(x: number, floorY: number): void {
    this.spawnPt2 = { x, y: floorY };
  }
  // pressure plate; down while a player or crate rests on it
  button(x: number, floorY: number, w = 1.4, o: ButtonOptions = {}): Button {
    const b: Button = { kind: 'button', x, y: floorY, w, color: LINK[o.color || 'orange'], down: false, held: 0, latched: false, latch: !!o.latch };
    this.buttons.push(b);
    return b;
  }
  // block that slides by (dx, dy) while open() is true and back when false
  gate(b: Block, dx: number, dy: number, open: () => boolean, o: GateOptions = {}): Gate {
    const g: Gate = { b, x0: b.x, y0: b.y, dx, dy, open, speed: o.speed || 8, closeSpeed: o.closeSpeed || o.speed || 8 };
    b.link = o.color ? LINK[o.color] : null;
    this.gates.push(g);
    return g;
  }
  // o.mimic: looks like a crate; touch it and it grows spikes, then crumbles away
  crate(x: number, floorY: number, size = 1, o: { mimic?: boolean } = {}): Block {
    return this.block(x, floorY - size, size, size, { crate: true, mimic: !!o.mimic, armed: 0, spiky: false });
  }
  onJump(fn: (p: Player) => void): void {
    this.jumpHooks.push(fn);
  }
  setRope(n: number): void {
    if (this.rope !== n) {
      this.rope = n;
      if (this.chained) {
        this.say(n < DEFAULT_ROPE ? 'chain shrank!' : 'chain stretched!');
        sfx.flip();
      }
    }
  }
  yank(p: Player, vx: number, vy: number): void {
    p.vx = vx;
    p.vy = vy;
    p.grounded = false;
    p.ground = null;
    p.onP = null;
  }
  swapPlaces(): void {
    const [a, b] = this.players;
    if (!a || !b || a.dead || b.dead || a.done || b.done) return;
    for (const k of ['x', 'y', 'vx', 'vy'] as const) {
      const t = a[k];
      a[k] = b[k];
      b[k] = t;
    }
    for (const q of [a, b]) {
      q.grounded = false;
      q.ground = null;
      q.onP = null;
      burst(q.x + q.w / 2, q.y + q.h / 2, C.pad, 14, 6);
    }
    this.cur = a;
    this.say('swap places!');
    sfx.flip();
  }
  mirror(on = true): void {
    this.view.mirror = on;
    if (on) this.say('mirror mode');
    sfx.flip();
  }
  flipView(on = true): void {
    this.view.flip = on;
    if (on) this.say('which way is up?');
    sfx.flip();
  }
  moveBlock(b: Block, x: number, y: number, speed = 8): void {
    b.goal = { x, y, speed };
  }
  block(x: number, y: number, w: number, h: number, o: BlockOptions = {}): Block {
    const b: Block = {
      kind: 'block', x, y, w, h, vy: 0, dx: 0, dy: 0, solid: true, hidden: false, crumble: 0,
      pending: false, falling: false, shakeT: 0, land: false, gone: false, flash: 0, sparkle: Math.random() * 3,
      goal: null, link: null, crate: false, mimic: false, armed: 0, spiky: false, fall: 1, ghost: false, ...o,
    };
    this.blocks.push(b);
    return b;
  }
  spike(x: number, y: number, w: number, dir: SpikeDir = 'up', o: SpikeOptions = {}): Spike {
    const L = this;
    const s: Spike = {
      kind: 'spike', x, y, w, dir, fake: !!o.fake, out: o.hidden ? 0 : 1, target: o.hidden ? 0 : 1,
      pop() {
        if (s.target !== 1) {
          s.target = 1;
          s.popT = L.t;
          sfx.pop();
          L.shake(0.08, 0.08);
        }
      },
      hide() {
        s.target = 0;
      },
    };
    this.spikes.push(s);
    return s;
  }
  door(x: number, floorY: number, o: DoorOptions = {}): Door {
    const d: Door = { kind: 'door', x, y: floorY - 1.6, w: 1.2, h: 1.6, fake: !!o.fake, tween: null, spin: 0 };
    this.doors.push(d);
    return d;
  }
  saw(cx: number, cy: number, r: number, o: SawOptions = {}): Saw {
    const s: Saw = { kind: 'saw', x: cx, y: cy, r, vx: 0, vy: 0, rot: 0, buried: !!o.buried };
    this.saws.push(s);
    return s;
  }
  // beam over the rect that is on for o.on seconds, then off for o.off; o.phase shifts the cycle
  laser(x: number, y: number, w: number, h: number, o: LaserOptions = {}): Laser {
    const l: Laser = { kind: 'laser', x, y, w, h, on: o.on || 1, off: o.off || 1, phase: o.phase || 0, live: false, warn: false };
    this.lasers.push(l);
    return l;
  }
  // A boss (bosses.ts): the script moves it in o.update(b, dt) and hurts it with L.hitBoss. Touching it kills,
  // unless o.onTouch(b, p) handles the touch (a stunned boss starts the STRIKE quick-time event instead).
  // hp is split into phases of perPhase hits. A single-player boss fight gives you LIVES lives: a hit costs one
  // (see hurt), the last one ends the run, and the next run starts at phase 1: it has to be won in one go.
  boss(o: Obj): Obj {
    const b: Obj = { kind: 'boss', hp: 3, perPhase: 1, inv: 0, hitT: -9, dead: false, hidden: false, face: -1, ...o };
    if (this.mode.players === 1) this.lives = LIVES;
    b.max = b.hp;
    b.phases = Math.ceil(b.max / b.perPhase);
    b.phase = Math.min(this.checkpoint, b.phases);
    b.hp = b.max - (b.phase - 1) * b.perPhase;
    this.bosses.push(b);
    return b;
  }
  hitBoss(b: Obj, by?: unknown): boolean {
    if (b.dead || b.hp <= 0 || b.inv > 0 || b.hidden) return false;
    b.hp--;
    b.inv = 1.0;
    b.hitT = this.t;
    this.freezeT = 0.16; // a beat of hit-stop
    sfx.thud();
    this.shake(0.4, 0.55);
    burst(b.x + b.w / 2, b.y + b.h / 2, C.portal, 36, 10);
    if (b.hp > 0) {
      const ph = 1 + Math.floor((b.max - b.hp) / b.perPhase);
      if (b.onHit) b.onHit(b, by);
      if (ph > b.phase) {
        b.phase = ph;
        if (b.onPhase) b.onPhase(b);
      }
    } else if (b.onDefeat) b.onDefeat(b, by);
    else this.killBoss(b);
    return true;
  }
  // an attack's hitbox: a rect, or a circle when it has r (x, y = centre). h.boss + h.atk name it in the death line
  hit(h: Obj): Obj {
    h.live = h.live !== false;
    this.hz.push(h);
    return h;
  }
  // a warning: a red zone over exactly where an attack will land, filling up until it does (dur seconds)
  mark(o: Obj): Obj {
    const m: Obj = { t: 0, dur: 0.5, ...o };
    this.marks.push(m);
    return m;
  }
  // a pickup centred on (x, y): heart (+1 life), boots (speed), shield (a barrier that blocks one hit), feather (double jump),
  // candle (more light), laser (one shot: its aim sweeps until you press DOWN). o.fake: looks the same but bites
  // ('bite'), curses your boots ('slow'), flips your controls ('invert') or snuffs the light ('dark'); only the real
  // ones sparkle. o.life: it fades after that many seconds.
  pickup(type: string, x: number, y: number, o: Obj = {}): Obj {
    const k: Obj = { kind: 'pickup', type, x: x - 0.4, y: y - 0.4, w: 0.8, h: 0.8, fake: o.fake || null, life: o.life || 0, t: 0, gone: false };
    this.pickups.push(k);
    return k;
  }
  take(p: Player, k: Obj): void {
    k.gone = true;
    this.cur = p;
    burst(k.x + 0.4, k.y + 0.4, k.fake ? C.danger : C.portal, 14, 6);
    if (k.fake === 'bite') {
      this.say(`that is not a ${k.type}`);
      return this.kill(p, 'pickup', k);
    }
    if (k.fake === 'slow') { this.curseT = 3; this.boostT = 0; this.say('cursed boots'); sfx.trap(); return; }
    if (k.fake === 'invert') { this.invertT = 3.5; this.say('wrong way!'); sfx.trap(); return; }
    if (k.fake === 'dark') { this.darkT = 3; this.lightT = 0; this.say('it went out'); sfx.trap(); return; }
    sfx.reveal();
    if (k.type === 'heart') { this.lives = Math.min(MAX_LIVES, this.lives + 1); this.say('+1 life'); }
    else if (k.type === 'boots') { this.boostT = 5; this.curseT = 0; this.say('speed!'); }
    else if (k.type === 'shield') { p.shield = true; this.say('shield up'); }
    else if (k.type === 'feather') { p.djT = 8; p.airJump = true; this.say('double jump'); }
    else if (k.type === 'candle') { this.lightT = 9; this.say('more light'); }
    else if (k.type === 'laser') { p.laser = { a: -Math.PI / 2, dir: 1 }; this.say('THE LAZER! press DOWN'); }
  }
  freeze(sec: number): void {
    this.freezeT = Math.max(this.freezeT, sec);
  }
  atStart(fn: (L: Level) => void): void {
    this.startFns.push(fn);
  }
  firstVisit(id: string): boolean {
    return !this.env.save.seen[id];
  }
  markSeen(id: string): void {
    this.env.save.seen[id] = 1;
  }
  // Quick-time event for player 1: o.keys = a sequence of 'left' | 'right' | 'jump' to press within o.time
  // (a wrong key fails it), or o.mash = how many jumps to mash within o.time. The world runs at o.slow
  // speed meanwhile; the knight can't move or be hurt.
  startQte(o: Obj): void {
    const { ctl, pressed } = this.env;
    const grace = o.grace !== undefined ? o.grace : o.mash ? 0 : QTE_GRACE;
    pressed[0].delete('jump');
    this.qte = {
      keys: o.keys || null, mash: o.mash || 0, i: 0, n: 0, t: -grace, grace, time: o.time, slow: o.slow === undefined ? 0.12 : o.slow,
      label: o.label || '', onWin: o.onWin, onFail: o.onFail, prev: { left: ctl[0].left, right: ctl[0].right },
    };
    sfx.reveal();
  }
  private updateQte(dt: number): void {
    const q = this.qte!, c = this.env.ctl[0], pr = this.env.pressed[0], keys: string[] = [];
    if (c.left && !q.prev.left) keys.push('left');
    if (c.right && !q.prev.right) keys.push('right');
    if (pr.has('jump')) {
      pr.delete('jump');
      keys.push('jump');
    }
    q.prev = { left: c.left, right: c.right };
    q.t += dt;
    if (q.t < 0) return;
    if (q.t - dt < 0 && q.grace) sfx.reveal(); // GO
    let res: string | null = null;
    for (const k of keys) {
      if (q.mash) {
        if (k === 'jump') {
          q.n++;
          sfx.click();
          if (q.n >= q.mash) res = 'win';
        }
      } else if (k === q.keys[q.i]) {
        q.i++;
        sfx.click();
        if (q.i >= q.keys.length) res = 'win';
      } else res = 'fail';
      if (res) break;
    }
    if (!res && q.t >= q.time) res = 'fail';
    if (!res) return;
    this.qte = null;
    this.qteFx = { ok: res === 'win', t: 0 };
    if (res === 'win') {
      sfx.win();
      if (q.onWin) q.onWin();
    } else {
      sfx.trap();
      if (q.onFail) q.onFail();
    }
    // after the callbacks: a failed grab's hit has to land first (hurt() then blinks 1.6 s anyway)
    const p = this.players[0];
    if (!this.over && p && !p.dead) p.hurtT = Math.max(p.hurtT || 0, QTE_SAFE);
  }
  // An in-level cutscene: s = { dur, update(t, dt), overlay(t, ui), end() }. The world holds still while the
  // script moves the boss and the knight. JUMP, ENTER, ESC or a tap skips it after half a second.
  playCine(s: Obj, then?: () => void): void {
    this.cine = { s, t: 0, then };
    this.env.pressed[0].delete('jump');
  }
  endCine(): void {
    const c = this.cine;
    if (!c) return;
    this.cine = null;
    if (c.s.end) c.s.end();
    this.env.pressed[0].delete('jump');
    if (c.then) c.then();
  }
  openGuide(first = false): boolean {
    const b = this.bosses.find((q) => !q.dead) || this.bosses[0];
    if (!b) return false;
    this.guide = { bossId: b.id, name: b.name, t: 0, first };
    this.env.pressed[0].delete('jump');
    if (!first) sfx.click();
    return true;
  }
  closeGuide(): void {
    if (!this.guide) return;
    this.guide = null;
    this.env.pressed[0].delete('jump');
    sfx.click();
  }
  fx(x: number, y: number, color: string, n?: number, speed?: number): void {
    burst(x, y, color, n, speed);
  }
  sound(name: string): void {
    const f = (sfx as unknown as Record<string, (() => void) | undefined>)[name];
    if (f) f();
  }
  killBoss(b: Obj): void {
    b.dead = true;
    this.hz = this.hz.filter((h) => h.boss !== b);
  }
  ladder(x: number, y: number, w: number, h: number): Ladder {
    const l: Ladder = { kind: 'ladder', x, y, w, h };
    this.ladders.push(l);
    return l;
  }
  pad(x: number, y: number, w: number, g: number): Pad {
    const p: Pad = { kind: 'pad', x, y, w, g };
    this.pads.push(p);
    return p;
  }
  flag(x: number, floorY: number): Flag {
    const f: Flag = { kind: 'flag', x, y: floorY - 2.2, w: 1, h: 2.2, evil: false };
    this.flags.push(f);
    return f;
  }
  mob(kind: MobKind, x: number, floorY: number, o?: MobOptions): Mob {
    const m = makeMob(kind, x, floorY, o);
    this.mobs.push(m);
    return m;
  }
  text(x: number, y: number, str: string): void {
    this.texts.push({ x, y, str });
  }

  // ---- scripting API
  // Trigger conditions are checked once per active player; L.player / L.px / L.near / L.touch
  // refer to whichever player is being checked, so level scripts work in every mode.
  on(cond: () => boolean, fn: () => void, o: { repeat?: boolean } = {}): void {
    this.triggers.push({ cond, fn, repeat: !!o.repeat, done: false });
  }
  wait(sec: number, fn: () => void): void {
    this.timers.push({ at: this.t + sec, fn });
  }
  drop(b: Block, delay = 0, o: { land?: boolean } = {}): void {
    if (b.pending || b.falling) return;
    b.pending = true;
    b.shakeT = delay;
    b.land = !!o.land;
  }
  moveDoor(d: Door, x: number, floorY: number, speed = 30): void {
    d.tween = { x, y: floorY - d.h, speed };
    sfx.move();
  }
  say(str: string): void {
    this.bubbles.push({ str, t: 0, p: this.cur });
  }
  shake(t = 0.2, mag = 0.25): void {
    this.shakeT = Math.max(this.shakeT, t);
    this.shakeMag = Math.max(this.shakeMag, mag);
  }
  fakeWin(): void {
    this.banner = { text: 'LEVEL COMPLETE', sub: 'well done!', t: 0 };
    sfx.win();
  }
  rumble(strong: number, weak: number, ms?: number): void {
    this.env.rumble(strong, weak, ms);
  }
  get deaths(): number {
    return this.env.save.levelDeaths[dkey(this.mode.id, this.idx)] || 0;
  }
  get player(): Player {
    return this.cur;
  }
  get other(): Player | undefined {
    return this.players.find((p) => p !== this.cur);
  }
  all(fn: (p: Player) => boolean): boolean {
    const was = this.cur, ps = this.active();
    let ok = ps.length > 0;
    for (const p of ps) {
      this.cur = p;
      if (!fn(p)) { ok = false; break; }
    }
    this.cur = was;
    return ok;
  }
  count(fn: (p: Player) => boolean): number {
    const was = this.cur;
    let n = 0;
    for (const p of this.active()) {
      this.cur = p;
      if (fn(p)) n++;
    }
    this.cur = was;
    return n;
  }
  any(fn: (p: Player) => boolean): boolean {
    const was = this.cur;
    let ok = false;
    for (const p of this.active()) {
      this.cur = p;
      if (fn(p)) { ok = true; break; }
    }
    this.cur = was;
    return ok;
  }
  get px(): number {
    return this.cur.x + this.cur.w / 2;
  }
  get py(): number {
    return this.cur.y + this.cur.h / 2;
  }
  near(o: Rect, d: number): boolean {
    return Math.hypot(o.x + o.w / 2 - this.px, o.y + o.h / 2 - this.py) < d;
  }
  touch(o: Rect | Door): boolean {
    return overlap(this.cur, 'kind' in o && o.kind === 'door' ? doorBox(o) : o);
  }
  firstActive(): Player | null {
    return this.players.find((p) => !p.dead && !p.done) || null;
  }
  active(): Player[] {
    return this.players.filter((p) => !p.dead && !p.done);
  }

  // ---- simulation
  step(dt: number): void {
    const { ctl, pressed, admin } = this.env;
    this.zoom = clamp(this.zoom + (this.qte ? dt / 0.3 : -dt / 0.25), 0, 1);
    if (this.cine) {
      const c = this.cine;
      c.t += dt;
      this.t += dt;
      for (const b of this.bubbles) b.t += dt;
      this.bubbles = this.bubbles.filter((b) => b.t < 1.4);
      if (this.shakeT > 0) { this.shakeT -= dt; if (this.shakeT <= 0) this.shakeMag = 0; }
      c.s.update(c.t, dt);
      if (c.t >= c.s.dur || (c.t > 0.5 && pressed[0].has('jump'))) this.endCine();
      else pressed[0].delete('jump');
      return;
    }
    if (this.guide) {
      this.guide.t += dt;
      if (this.guide.t > GUIDE_GRACE && pressed[0].has('jump')) this.closeGuide();
      else pressed[0].delete('jump');
      return;
    }
    if (this.gameOver) {
      // RETRY: jump (keys, touch, a pad's A). A grace first, so a jump mashed during the death doesn't skip it
      const g = this.gameOver;
      g.t += dt;
      if (g.t > GAME_OVER_GRACE && pressed[0].has('jump')) return this.env.game.restart();
      pressed[0].delete('jump');
    }
    if (this.freezeT > 0) { this.freezeT -= dt; return; }
    if (this.qteFx) { this.qteFx.t += dt; if (this.qteFx.t > 0.7) this.qteFx = null; }
    if (this.qte) { this.updateQte(dt); if (this.qte) dt *= this.qte.slow; }
    this.t += dt;
    if (this.shakeT > 0) { this.shakeT -= dt; if (this.shakeT <= 0) this.shakeMag = 0; }
    if (this.banner) {
      this.banner.t += dt;
      if (this.banner.life && this.banner.t > this.banner.life) this.banner = null;
    }
    for (const b of this.bubbles) b.t += dt;
    this.bubbles = this.bubbles.filter((b) => b.t < 1.4);
    this.stepPowers(dt);

    for (let i = this.timers.length - 1; i >= 0; i--) {
      const tm = this.timers[i];
      if (this.t >= tm.at) { this.timers.splice(i, 1); tm.fn(); }
    }
    const live = (): boolean => !this.over && !this.won;
    if (this.buttons.length) stepButtonsSim(this, dt);
    if (live()) {
      for (const tr of this.triggers) {
        if (tr.done) continue;
        for (const p of this.active()) {
          this.cur = p;
          if (tr.cond()) { tr.fn(); if (!tr.repeat) tr.done = true; break; }
        }
      }
    }
    this.cur = this.active()[0] || this.players[0];

    for (const g of this.gates) {
      const op = !!g.open();
      const tx = g.x0 + (op ? g.dx : 0), ty = g.y0 + (op ? g.dy : 0);
      if (!g.b.goal || g.b.goal.x !== tx || g.b.goal.y !== ty) g.b.goal = { x: tx, y: ty, speed: op ? g.speed : g.closeSpeed };
    }
    for (const b of this.bosses) {
      if (b.dead) continue;
      b.inv -= dt;
      if (b.update) b.update(b, dt);
    }
    if (this.mobs.length || this.hz.some((h) => h.mobArrow)) stepMobs(this, dt);
    // the knights' own timers, and the lazer: its aim sweeps the upper half back and forth, and DOWN fires it
    if (live() && !this.qte) {
      for (const p of this.active()) {
        if (p.hurtT > 0) p.hurtT -= dt;
        if (p.djT > 0) p.djT -= dt;
        if (p.laser) {
          p.laser.a += p.laser.dir * 1.7 * dt;
          if (p.laser.a > -0.15) { p.laser.a = -0.15; p.laser.dir = -1; }
          else if (p.laser.a < -Math.PI + 0.15) { p.laser.a = -Math.PI + 0.15; p.laser.dir = 1; }
        }
        const pr = pressed[this.swap ? 1 - p.idx : p.idx];
        if (pr.has('fire')) { pr.delete('fire'); if (p.laser) this.fireLaser(p); }
      }
    }
    stepPhysicsSim(this, dt, ctl, pressed, admin.god, this.wind, !!this.qte);
    this.hz = this.hz.filter((h) => !h.gone);
    if (this.qte || !live()) return; // the knight is frozen (and safe) during a quick-time event
    for (const p of this.active()) {
      // fell through a block that looked solid
      for (const b of this.blocks) if (!b.solid && !b.gone && !b.hidden && !b.ghost && overlap(p, b)) p.fakeT = this.t;
      if (p.ground) { p.lastGround = p.ground; p.groundT = this.t; p.airJump = true; }
    }
    for (const p of this.active()) {
      this.checkContacts(p);
      if (!live() || this.qte) break;
    }
  }

  // power-up timers (they only touch speedMul / invert while one is running), pickups fading, warnings filling
  private stepPowers(dt: number): void {
    if (this.boostT > 0) this.boostT -= dt;
    if (this.curseT > 0) this.curseT -= dt;
    if (this.invertT > 0) this.invertT -= dt;
    if (this.lightT > 0) this.lightT -= dt;
    if (this.darkT > 0) this.darkT -= dt;
    if (this.boostT > 0 || this.curseT > 0) { this.speedMul = this.curseT > 0 ? 0.55 : 1.5; this.powSpeed = true; }
    else if (this.powSpeed) { this.speedMul = 1; this.powSpeed = false; }
    if (this.invertT > 0) { this.invert = true; this.powInvert = true; }
    else if (this.powInvert) { this.invert = false; this.powInvert = false; }
    for (const k of this.pickups) { k.t += dt; if (k.life && k.t > k.life) k.gone = true; }
    this.pickups = this.pickups.filter((k) => !k.gone);
    if (this.beam && (this.beam.t += dt) > 0.35) this.beam = null;
    for (const m of this.marks) m.t += dt;
    this.marks = this.marks.filter((m) => m.t < m.dur && !m.gone);
  }

  // what the boss fights add to the Rust contacts: pickups, the bosses and their attacks, and safe ground
  checkContacts(p: Player): void {
    for (const k of this.pickups) if (!k.gone && overlap(p, k as Rect)) { this.take(p, k); if (this.over) return; }
    // blinking after a hit you pass through the boss and its attacks, but you can still strike it while it's
    // stunned, and still stomp what's meant to be stomped
    for (const b of this.bosses) {
      if (b.dead || b.hidden || !overlap(p, b as Rect)) continue;
      if (p.hurtT > 0 && !(b.stun > 0)) continue;
      if (b.onTouch && b.onTouch(b, p)) return;
      return this.kill(p, 'boss', b);
    }
    if (this.mobs.length && checkMobContacts(this, p)) return;
    for (const h of this.hz) {
      if (!h.live) continue;
      if (h.r ? Math.hypot(h.x - clamp(h.x, p.x, p.x + p.w), h.y - clamp(h.y, p.y, p.y + p.h)) < h.r * 0.85 : overlap(p, h as Rect)) {
        if (p.hurtT > 0 && !h.stompable) continue;
        if (h.onTouch && h.onTouch(h, p)) return;
        return this.kill(p, h.cause || 'boss', h);
      }
    }
    // where a fall puts you back: the last plain ground you stood on unhurt (a pit's spiky floor never counts)
    const g = p.ground;
    if (p.grounded && g && !(p.hurtT > 0) && !g.crumble && !g.pending && !g.falling && !g.goal && !g.trap) p.safe = { x: p.x, y: p.y };
  }

  // a portal: multiplayer needs everyone in; single and chained: one touch is enough
  enterDoor(p: Player): void {
    if (this.mode.players > 1 && !this.chained) {
      p.done = true;
      sfx.reveal();
      burst(p.x + p.w / 2, p.y + p.h / 2, SKINS[p.idx].main, 20, 7);
      this.cur = p;
      this.say('in!');
      if (this.active().length === 0) this.win();
    } else this.win();
  }

  kill(p: Player | null = this.active()[0] || null, cause = 'restart', src: Obj | null = null): void {
    const { save, admin, game } = this.env;
    if (this.over || !p || this.cine || this.guide) return;
    if (admin.god && cause !== 'fell' && cause !== 'restart') return;
    let runLost = false;
    if (this.lives > 0 && cause !== 'restart') { // a boss fight: a hit costs a life (or the shield), the last one ends the run
      if (p.hurtT > 0 && cause !== 'fell') return;
      if (p.shield && cause !== 'fell') return this.blocked(p, src);
      if (this.lives > 1) return this.hurt(p, cause, src);
      this.lives = 0;
      runLost = true;
    }
    this.over = true;
    this.victim = p;
    this.cause = cause;
    const kind = this.deathKind(p, cause, src);
    this.kind = kind;
    save.deaths++;
    const dk = dkey(this.mode.id, this.idx);
    save.levelDeaths[dk] = (save.levelDeaths[dk] || 0) + 1;
    if (kind !== 'restart') save.causes[kind] = (save.causes[kind] || 0) + 1;
    this.env.persist();
    // one dies, everyone restarts
    for (const q of this.players) {
      if (q.done) continue;
      q.dead = true;
      this.env.spawnFx('poof', (q.x + q.w / 2) * TILE, (this.g > 0 ? q.y + q.h : q.y) * TILE);
      burst(q.x + q.w / 2, q.y + q.h / 2, SKINS[q.idx].main, q === p ? 34 : 18, q === p ? 11 : 7);
    }
    this.shake(0.3, 0.4);
    sfx.die();
    this.rumble(0.6, 0.3, 180);
    // the same killer 3+ times running on this level gets a streak line instead
    const sk = `${dk}|${kind}`;
    game.streak = game.streak && game.streak.k === sk ? { k: sk, n: game.streak.n + 1 } : { k: sk, n: 1 };
    const o = this.mode.players > 1 ? SKINS[1 - p.idx].name : '';
    const line = game.streak.n >= 3 && KILLER[kind]
      ? pick([`the ${KILLER[kind]} again. that is ${game.streak.n} in a row.`, `${game.streak.n} times. same ${KILLER[kind]}.`])
      : pick(DEATH[kind]).replace(/\{o\}/g, o);
    if (this.mode.players === 1) {
      game.message = { text: line, t: 0 };
      // the last life of a boss run: GAME OVER once the poof has played, until you retry; anything else restarts
      if (runLost) this.wait(0.8, () => { this.gameOver = { t: 0, line }; game.message = null; });
      else this.wait(0.75, () => game.restart());
      return;
    }
    // 2-player modes: name the victim, shame stats, strikes
    save.shame[this.mode.id][p.idx]++;
    this.env.persist();
    game.runDeaths[p.idx]++;
    game.strikes++;
    game.message = { text: `${SKINS[p.idx].name}: ${line}`, t: 0 };
    if (game.strikes >= STRIKES) this.wait(0.9, () => game.strikeOut());
    else this.wait(0.75, () => game.restart());
  }

  // a hit that isn't the last life: the death line and the lives left, a knock back (or back onto safe ground
  // after a fall), and 1.6 s of blinking in which nothing hurts. The death count (and so the boss's seed) stays.
  private hurt(p: Player, cause: string, src: Obj | null): void {
    this.lives--;
    p.hurtT = 1.6;
    this.env.game.message = { text: `${pick(DEATH[this.deathKind(p, cause, src)])}  ${this.lives} ${this.lives === 1 ? 'life' : 'lives'} left`, t: 0 };
    sfx.die();
    this.shake(0.3, 0.4);
    burst(p.x + p.w / 2, p.y + p.h / 2, SKINS[p.idx].main, 24, 9);
    this.rumble(0.5, 0.25, 140);
    if (cause === 'fell' || cause === 'crushed' || (src && (src.pit || src.respawn))) { // a pit, a squash, rising lava: back on safe ground
      const s = (src && src.respawn) || p.safe || { x: this.spawnPt.x, y: this.spawnPt.y - p.h };
      p.x = s.x;
      p.y = s.y;
      p.vx = p.vy = 0;
    } else {
      const sx = src && src.x !== undefined ? src.x + (src.r ? 0 : (src.w || 0) / 2) : p.x + p.w / 2 + p.face;
      p.vx = (Math.sign(p.x + p.w / 2 - sx) || -p.face) * 7;
      p.vy = -12 * this.g;
    }
    p.grounded = false;
    p.ground = null;
  }
  // the beam: a straight line from the knight out of the room. It hits a boss it crosses (b.onBeam, else a plain
  // hit) and burns away the shootable projectiles on its way
  fireLaser(p: Player): void {
    const a = p.laser!.a, x0 = p.x + p.w / 2, y0 = p.y + p.h / 2, dx = Math.cos(a), dy = Math.sin(a);
    p.laser = null;
    sfx.laser();
    this.beam = { x0, y0, a, t: 0 };
    const crosses = (o: Obj): boolean => {
      let t0 = 0, t1 = 99;
      for (const [d, lo, hi, s0] of [[dx, o.x, o.x + o.w, x0], [dy, o.y, o.y + o.h, y0]] as Array<[number, number, number, number]>) {
        if (Math.abs(d) < 1e-9) { if (s0 < lo || s0 > hi) return false; continue; }
        let a1 = (lo - s0) / d, a2 = (hi - s0) / d;
        if (a1 > a2) [a1, a2] = [a2, a1];
        t0 = Math.max(t0, a1);
        t1 = Math.min(t1, a2);
        if (t0 > t1) return false;
      }
      return true;
    };
    for (const h of this.hz) {
      if (!h.shootable || h.gone || !h.r) continue;
      const ox = h.x - x0, oy = h.y - y0;
      if (ox * dx + oy * dy > 0 && Math.abs(ox * dy - oy * dx) < h.r + 0.25) { h.gone = true; burst(h.x, h.y, C.portal, 4, 3); }
    }
    for (const b of this.bosses) if (!b.dead && !b.hidden && crosses(b)) { if (b.onBeam) b.onBeam(b); else this.hitBoss(b); }
  }
  // the shield's barrier takes the hit instead: a projectile is knocked away (b.onBlock lets the boss react)
  private blocked(p: Player, src: Obj | null): void {
    p.shield = false;
    p.hurtT = 0.7;
    this.freezeT = 0.1;
    this.cur = p;
    this.say('BLOCKED!');
    sfx.thud();
    sfx.reveal();
    burst(p.x + p.w / 2, p.y + p.h / 2, '#9ad8ff', 22, 9);
    const b = src && (src.kind === 'boss' ? src : src.boss);
    if (src && src.boss && src.r) src.gone = true;
    if (b && b.onBlock) b.onBlock(b, src);
    if (src && src.x !== undefined) {
      p.vx = (Math.sign(p.x + p.w / 2 - (src.x + (src.r ? 0 : (src.w || 0) / 2))) || -p.face) * 6;
      p.vy = -8 * this.g;
      p.grounded = false;
    }
  }

  // which DEATH pool fits: looks at the thing that killed p (src) and how p got there
  deathKind(p: Player, cause: string, src: Obj | null): string {
    const t = this.t, g = p.lastGround;
    if (src && (src.kind === 'boss' || src.boss)) {
      const id = src.kind === 'boss' ? src.id : src.boss.id, atk = src.atk ? `${id}:${src.atk}` : null;
      if (atk && DEATH[atk]) return atk;
      if (DEATH[id]) return id;
    }
    // a floor that let you through is the real troll, whatever was waiting underneath
    if (cause === 'spikes' || cause === 'saw' || cause === 'laser' || (cause === 'fell' && !this.chained)) {
      if (p.fakeT !== undefined && t - p.fakeT < 1.5) return 'fakeFloor';
      if (!p.grounded && g && t - (p.groundT || 0) < 1.5 && (g.falling || g.gone)) return 'crumble';
    }
    if (cause === 'spikes') return src && src.popT !== undefined && t - src.popT < 1.5 ? 'popped' : src && src.dir === 'down' ? 'ceiling' : 'spikes';
    if (cause === 'saw') return src && src.buried ? 'sawBuried' : src && (src.vx || src.vy || src.goal || src.dir) ? 'sawMoving' : 'saw';
    if (cause === 'laser') return src && (t + src.phase) % (src.on + src.off) < 0.2 ? 'laserOn' : 'laser';
    if (cause === 'crushed') return !src ? 'crushed' : src.crate ? 'crushCrate' : src.falling ? 'crushFall' : src.link ? 'crushGate' : src.dy > 0 ? 'crusher' : 'crushed';
    if (cause === 'red light') return 'redLight';
    if (cause === 'fell') {
      if (this.chained) {
        const o = this.players.find((q) => q !== p);
        return o && o.grounded ? 'chainDropped' : 'chainFell';
      }
      return p.y < 0 ? 'fellUp' : 'fell';
    }
    return DEATH[cause] ? cause : 'other';
  }

  win(): void {
    const { save, admin, game } = this.env;
    this.won = true;
    this.banner = { text: pick(WIN_LINES), sub: '', t: 0 };
    if (this.mode.players > 1) {
      const [d0, d1] = game.runDeaths;
      if (d0 !== d1) {
        const li = d0 > d1 ? 0 : 1;
        this.banner.sub = pick(MOCK_LINES).replace(/\{l\}/g, SKINS[li].name).replace(/\{w\}/g, SKINS[1 - li].name).replace(/\{n\}/g, String(Math.max(d0, d1)));
      } else if (d0 > 0) this.banner.sub = `${d0} deaths each. equally bad.`;
      else this.banner.sub = 'first try?? suspicious.';
    }
    sfx.win();
    this.rumble(0.15, 0.4, 140);
    const p = this.cur;
    burst(p.x + p.w / 2, p.y + p.h / 2, C.portal, 40, 10);
    const prog = save.progress, n = LEVELS[this.mode.id].length;
    const fresh = !admin.unlock && this.idx + 2 > prog[this.mode.id] && this.idx + 1 < n;
    if (!admin.unlock) save.best[this.mode.id] = Math.max(save.best[this.mode.id] || 1, Math.min(n + 1, this.idx + 2));
    if (!admin.unlock && this.idx + 2 > prog[this.mode.id]) prog[this.mode.id] = Math.min(n, this.idx + 2);
    this.env.persist();
    this.wait(this.mode.players > 1 ? 1.8 : 1.0, () => game.next(fresh));
  }
}
