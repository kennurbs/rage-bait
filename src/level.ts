import { sfx } from './audio';
import { C, DEFAULT_ROPE, EPS, LINK, P, SKINS } from './constants';
import { GAME_MODE_MAP, LEVELS } from './helpers';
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
  GameMode,
  Gate,
  GateOptions,
  Ladder,
  Laser,
  LaserOptions,
  LevelDef,
  LevelRuntime,
  LightColor,
  ModeApi,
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

export interface LevelEnv {
  save: SaveData;
  persist: () => void;
  ctl: [ControlState, ControlState];
  pressed: [Set<string>, Set<string>];
  admin: AdminState;
  modeApi: ModeApi;
  rumble: (strong: number, weak: number, durationMs?: number) => void;
}

const doorRect: Rect = { x: 0, y: 0, w: 0, h: 0 };
function overlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w - EPS && a.x + a.w > b.x + EPS && a.y < b.y + b.h - EPS && a.y + a.h > b.y + EPS;
}
function doorBox(d: Door): Rect {
  doorRect.x = d.x + 0.2;
  doorRect.y = d.y + 0.2;
  doorRect.w = d.w - 0.4;
  doorRect.h = d.h - 0.3;
  return doorRect;
}

function makePlayer(x: number, floorY: number, idx: number): Player {
  return {
    idx,
    x,
    y: floorY - P.h,
    w: P.w,
    h: P.h,
    vx: 0,
    vy: 0,
    face: 1,
    grounded: false,
    ground: null,
    onP: null,
    lastDx: 0,
    coy: 0,
    buf: 0,
    hang: 0,
    jumping: false,
    cut: false,
    lagged: false,
    dead: false,
    done: false,
    taut: false,
    sx: 1,
    sy: 1,
  };
}

const WIN_LINES = ['NICE', 'OKAY FINE', 'LUCKY', 'HMPH'] as const;

export class Level implements LevelRuntime {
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
  rope: number;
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
  private spawnPt = { x: 2, y: 15 };
  private spawnPt2: { x: number; y: number } | null = null;
  players: Player[] = [];
  cur!: Player;
  room = '';
  light: LightColor | null = null;
  lightEnds = 0;
  go: LightColor = 'green';
  dark = 0;
  victim: Player | null = null;
  cause = '';
  private env: LevelEnv;

  constructor(idx: number, modeId: ModeId, env: LevelEnv) {
    this.idx = idx;
    this.env = env;
    this.mode = GAME_MODE_MAP[modeId];
    this.def = LEVELS[modeId][idx];
    this.chained = !!this.mode.chained;
    this.rope = this.mode.rope || DEFAULT_ROPE;
    clearSimQueues();
    this.def.build!(this);
    const s = this.spawnPt;
    for (let i = 0; i < this.mode.players; i++) {
      const sp = i === 1 && this.spawnPt2 ? this.spawnPt2 : { x: s.x + i * 1.3, y: s.y };
      this.players.push(makePlayer(sp.x, sp.y, i));
    }
    this.cur = this.players[0];
  }

  spawn(x: number, floorY: number): void {
    this.spawnPt = { x, y: floorY };
  }
  spawn2(x: number, floorY: number): void {
    this.spawnPt2 = { x, y: floorY };
  }
  button(x: number, floorY: number, w = 1.4, o: ButtonOptions = {}): Button {
    const b: Button = {
      kind: 'button',
      x,
      y: floorY,
      w,
      color: LINK[o.color || 'orange'],
      down: false,
      held: 0,
      latched: false,
      latch: !!o.latch,
    };
    this.buttons.push(b);
    return b;
  }
  gate(b: Block, dx: number, dy: number, open: () => boolean, o: GateOptions = {}): Gate {
    const g: Gate = { b, x0: b.x, y0: b.y, dx, dy, open, speed: o.speed || 8, closeSpeed: o.closeSpeed || o.speed || 8 };
    b.link = o.color ? LINK[o.color] : null;
    this.gates.push(g);
    return g;
  }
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
        this.say(n < (this.mode.rope || DEFAULT_ROPE) ? 'chain shrank!' : 'chain stretched!');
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
    let tmp = a.x;
    a.x = b.x;
    b.x = tmp;
    tmp = a.y;
    a.y = b.y;
    b.y = tmp;
    tmp = a.vx;
    a.vx = b.vx;
    b.vx = tmp;
    tmp = a.vy;
    a.vy = b.vy;
    b.vy = tmp;
    for (const q of [a, b]) {
      q.grounded = false;
      q.ground = null;
      q.onP = null;
      burstParticles(q.x + q.w / 2, q.y + q.h / 2, C.pad, 14, 6);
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
      kind: 'block',
      x,
      y,
      w,
      h,
      vy: 0,
      dx: 0,
      dy: 0,
      solid: o.solid !== undefined ? o.solid : true,
      hidden: !!o.hidden,
      crumble: o.crumble || 0,
      pending: false,
      falling: false,
      shakeT: 0,
      land: false,
      gone: false,
      flash: 0,
      sparkle: Math.random() * 3,
      goal: null,
      link: o.link !== undefined ? o.link : null,
      crate: !!o.crate,
      mimic: !!o.mimic,
      armed: o.armed || 0,
      spiky: !!o.spiky,
      fall: o.fall !== undefined ? o.fall : 1,
      ghost: !!o.ghost,
    };
    this.blocks.push(b);
    return b;
  }
  spike(x: number, y: number, w: number, dir: SpikeDir = 'up', o: SpikeOptions = {}): Spike {
    const L = this;
    const s: Spike = {
      kind: 'spike',
      x,
      y,
      w,
      dir,
      fake: !!o.fake,
      out: o.hidden ? 0 : 1,
      target: o.hidden ? 0 : 1,
      pop() {
        if (s.target !== 1) {
          s.target = 1;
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
  laser(x: number, y: number, w: number, h: number, o: LaserOptions = {}): Laser {
    const l: Laser = { kind: 'laser', x, y, w, h, on: o.on || 1, off: o.off || 1, phase: o.phase || 0, live: false, warn: false };
    this.lasers.push(l);
    return l;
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
  text(x: number, y: number, str: string): void {
    this.texts.push({ x, y, str });
  }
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
    const was = this.cur;
    let ok = false;
    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (p.dead || p.done) continue;
      ok = true;
      this.cur = p;
      if (!fn(p)) {
        ok = false;
        break;
      }
    }
    this.cur = was;
    return ok;
  }
  count(fn: (p: Player) => boolean): number {
    const was = this.cur;
    let n = 0;
    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (p.dead || p.done) continue;
      this.cur = p;
      if (fn(p)) n++;
    }
    this.cur = was;
    return n;
  }
  any(fn: (p: Player) => boolean): boolean {
    const was = this.cur;
    let ok = false;
    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (p.dead || p.done) continue;
      this.cur = p;
      if (fn(p)) {
        ok = true;
        break;
      }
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
    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (!p.dead && !p.done) return p;
    }
    return null;
  }
  active(): Player[] {
    return this.players.filter((p) => !p.dead && !p.done);
  }

  step(dt: number): void {
    this.t += dt;
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      if (this.shakeT <= 0) this.shakeMag = 0;
    }
    if (this.banner) {
      this.banner.t += dt;
      if (this.banner.life && this.banner.t > this.banner.life) this.banner = null;
    }
    if (this.bubbles.length) {
      let bw = 0;
      for (let i = 0; i < this.bubbles.length; i++) {
        const b = this.bubbles[i];
        b.t += dt;
        if (b.t < 1.4) this.bubbles[bw++] = b;
      }
      this.bubbles.length = bw;
    }

    for (let i = this.timers.length - 1; i >= 0; i--) {
      const tm = this.timers[i];
      if (this.t >= tm.at) {
        this.timers.splice(i, 1);
        tm.fn();
      }
    }
    if (this.buttons.length) stepButtonsSim(this, dt, this.env.modeApi);

    if (!this.over && !this.won) {
      for (let i = 0; i < this.triggers.length; i++) {
        const tr = this.triggers[i];
        if (tr.done) continue;
        for (let j = 0; j < this.players.length; j++) {
          const p = this.players[j];
          if (p.dead || p.done) continue;
          this.cur = p;
          if (tr.cond()) {
            tr.fn();
            if (!tr.repeat) tr.done = true;
            break;
          }
        }
      }
    }
    this.cur = this.firstActive() || this.players[0];

    for (let i = 0; i < this.gates.length; i++) {
      const g = this.gates[i];
      const op = !!g.open();
      const tx = g.x0 + (op ? g.dx : 0);
      const ty = g.y0 + (op ? g.dy : 0);
      if (!g.b.goal || g.b.goal.x !== tx || g.b.goal.y !== ty) {
        g.b.goal = { x: tx, y: ty, speed: op ? g.speed : g.closeSpeed };
      }
    }

    stepPhysicsSim(this, dt, this.env.ctl, this.env.pressed, this.env.admin.god, this.env.modeApi);
  }

  kill(p: Player | null = this.firstActive(), cause = 'restart'): void {
    if (this.over || !p) return;
    if (this.env.admin.god && cause !== 'fell' && cause !== 'restart') return;
    this.over = true;
    this.victim = p;
    this.cause = cause;
    this.env.save.deaths++;
    const dk = dkey(this.mode.id, this.idx);
    this.env.save.levelDeaths[dk] = (this.env.save.levelDeaths[dk] || 0) + 1;
    this.env.persist();
    for (const q of this.players) {
      if (q.done) continue;
      q.dead = true;
      burstParticles(q.x + q.w / 2, q.y + q.h / 2, SKINS[q.idx].main, q === p ? 34 : 18, q === p ? 11 : 7);
    }
    this.shake(0.3, 0.4);
    sfx.die();
    this.env.rumble(0.6, 0.3, 180);
    this.mode.onKill(this, p, this.env.modeApi);
  }

  win(): void {
    this.won = true;
    this.banner = { text: WIN_LINES[Math.floor(Math.random() * WIN_LINES.length)], sub: '', t: 0 };
    sfx.win();
    this.env.rumble(0.15, 0.4, 140);
    const p = this.cur;
    burstParticles(p.x + p.w / 2, p.y + p.h / 2, C.portal, 40, 10);
    const prog = this.env.save.progress;
    if (!this.env.admin.unlock && this.idx + 2 > prog[this.mode.id]) {
      prog[this.mode.id] = Math.min(LEVELS[this.mode.id].length, this.idx + 2);
      this.env.persist();
    }
    this.mode.onWin(this, this.env.modeApi);
  }
}
