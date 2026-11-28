export type ModeId = 'single' | 'multi' | 'special';
export type GameState = 'title' | 'mode' | 'select' | 'play' | 'end' | 'admin';
export type LinkColor = 'orange' | 'green' | 'purple' | 'red' | 'blue';
export type SpikeDir = 'up' | 'down';
export type LightColor = 'red' | 'green';
export type ConsoleFamily = 'xbox' | 'ps' | 'nintendo';

export interface ControlState {
  left: boolean;
  right: boolean;
  jump: boolean;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Skin {
  main: string;
  dark: string;
  name: string;
}

export interface Player extends Rect {
  idx: number;
  vx: number;
  vy: number;
  face: number;
  grounded: boolean;
  ground: Block | null;
  onP: Player | null;
  lastDx: number;
  coy: number;
  buf: number;
  hang: number;
  jumping: boolean;
  cut: boolean;
  lagged: boolean;
  dead: boolean;
  done: boolean;
  taut: boolean;
  sx: number;
  sy: number;
}

export interface BlockGoal {
  x: number;
  y: number;
  speed: number;
}

export interface BlockOptions {
  solid?: boolean;
  hidden?: boolean;
  crumble?: number;
  fall?: number;
  ghost?: boolean;
  crate?: boolean;
  mimic?: boolean;
  armed?: number;
  spiky?: boolean;
  link?: string | null;
}

export interface Block extends Rect {
  kind: 'block';
  vy: number;
  dx: number;
  dy: number;
  solid: boolean;
  hidden: boolean;
  crumble: number;
  pending: boolean;
  falling: boolean;
  shakeT: number;
  land: boolean;
  gone: boolean;
  flash: number;
  sparkle: number;
  goal: BlockGoal | null;
  link: string | null;
  crate: boolean;
  mimic: boolean;
  armed: number;
  spiky: boolean;
  fall: number;
  ghost: boolean;
}

export interface SpikeOptions {
  hidden?: boolean;
  fake?: boolean;
}

export interface Spike {
  kind: 'spike';
  x: number;
  y: number;
  w: number;
  dir: SpikeDir;
  fake: boolean;
  out: number;
  target: number;
  pop(): void;
  hide(): void;
}

export interface DoorOptions {
  fake?: boolean;
}

export interface DoorTween {
  x: number;
  y: number;
  speed: number;
}

export interface Door extends Rect {
  kind: 'door';
  fake: boolean;
  tween: DoorTween | null;
  spin: number;
}

export interface SawOptions {
  buried?: boolean;
}

export interface Saw {
  kind: 'saw';
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  rot: number;
  buried: boolean;
}

export interface LaserOptions {
  on?: number;
  off?: number;
  phase?: number;
}

export interface Laser extends Rect {
  kind: 'laser';
  on: number;
  off: number;
  phase: number;
  live: boolean;
  warn: boolean;
}

export interface Ladder extends Rect {
  kind: 'ladder';
}

export interface Pad {
  kind: 'pad';
  x: number;
  y: number;
  w: number;
  g: number;
}

export interface Flag extends Rect {
  kind: 'flag';
  evil: boolean;
}

export interface ButtonOptions {
  color?: LinkColor;
  latch?: boolean;
}

export interface Button {
  kind: 'button';
  x: number;
  y: number;
  w: number;
  color: string;
  down: boolean;
  held: number;
  latched: boolean;
  latch: boolean;
}

export interface GateOptions {
  speed?: number;
  closeSpeed?: number;
  color?: LinkColor;
}

export interface Gate {
  b: Block;
  x0: number;
  y0: number;
  dx: number;
  dy: number;
  open: () => boolean;
  speed: number;
  closeSpeed: number;
}

export interface Banner {
  text: string;
  sub: string;
  t: number;
  life?: number;
  color?: string;
}

export interface Bubble {
  str: string;
  t: number;
  p: Player;
  w?: number;
}

export interface TextItem {
  x: number;
  y: number;
  str: string;
}

export interface Trigger {
  cond: () => boolean;
  fn: () => void;
  repeat: boolean;
  done: boolean;
}

export interface Timer {
  at: number;
  fn: () => void;
}

export interface SaveData {
  unlocked: number;
  deaths: number;
  levelDeaths: Record<string, number>;
  muted: boolean;
  progress: Record<ModeId, number>;
  shame: Record<string, [number, number]>;
}

export interface AdminState {
  unlock: boolean;
  god: boolean;
  speed: number;
  mode: number;
  sel: number;
  confirmReset: boolean;
  back: GameState;
}

export interface GameMessage {
  text: string;
  t: number;
}

export interface GameController {
  state: GameState;
  mode: ModeId;
  modeSel: number;
  level: LevelRuntime | null;
  idx: number;
  sel: number;
  scrollY: number;
  targetScrollY: number;
  message: GameMessage | null;
  time: number;
  strikes: number;
  runDeaths: [number, number];
  loadToken: number;
  reached(): number;
  unlocked(): number;
  clearInput(): void;
  setMode(id: ModeId): void;
  start(idx: number, keepMessage?: boolean, banner?: Banner | null): void;
  restart(): void;
  strikeOut(strikes?: number): void;
  next(): void;
}

export type LevelBuild = (L: LevelRuntime) => void;
export type LevelLoader = () => Promise<{ default: LevelBuild }>;

export interface LevelDef {
  name: string;
  load: LevelLoader;
  build: LevelBuild | null;
}

export interface LevelRuntime {
  idx: number;
  mode: GameMode;
  def: LevelDef;
  chained: boolean;
  blocks: Block[];
  spikes: Spike[];
  saws: Saw[];
  lasers: Laser[];
  pads: Pad[];
  flags: Flag[];
  ladders: Ladder[];
  doors: Door[];
  texts: TextItem[];
  bubbles: Bubble[];
  buttons: Button[];
  gates: Gate[];
  jumpHooks: Array<(p: Player) => void>;
  rope: number;
  snagT: number;
  view: { mirror: boolean; flip: boolean };
  triggers: Trigger[];
  timers: Timer[];
  g: number;
  invert: boolean;
  swap: boolean;
  jumpDelay: number;
  speedMul: number;
  t: number;
  banner: Banner | null;
  won: boolean;
  over: boolean;
  shakeT: number;
  shakeMag: number;
  players: Player[];
  cur: Player;
  room: string;
  light: LightColor | null;
  lightEnds: number;
  go: LightColor;
  dark: number;
  victim: Player | null;
  cause: string;

  spawn(x: number, floorY: number): void;
  spawn2(x: number, floorY: number): void;
  button(x: number, floorY: number, w?: number, o?: ButtonOptions): Button;
  gate(b: Block, dx: number, dy: number, open: () => boolean, o?: GateOptions): Gate;
  crate(x: number, floorY: number, size?: number, o?: { mimic?: boolean }): Block;
  onJump(fn: (p: Player) => void): void;
  setRope(n: number): void;
  yank(p: Player, vx: number, vy: number): void;
  swapPlaces(): void;
  mirror(on?: boolean): void;
  flipView(on?: boolean): void;
  moveBlock(b: Block, x: number, y: number, speed?: number): void;
  block(x: number, y: number, w: number, h: number, o?: BlockOptions): Block;
  spike(x: number, y: number, w: number, dir?: SpikeDir, o?: SpikeOptions): Spike;
  door(x: number, floorY: number, o?: DoorOptions): Door;
  saw(cx: number, cy: number, r: number, o?: SawOptions): Saw;
  laser(x: number, y: number, w: number, h: number, o?: LaserOptions): Laser;
  ladder(x: number, y: number, w: number, h: number): Ladder;
  pad(x: number, y: number, w: number, g: number): Pad;
  flag(x: number, floorY: number): Flag;
  text(x: number, y: number, str: string): void;
  on(cond: () => boolean, fn: () => void, o?: { repeat?: boolean }): void;
  wait(sec: number, fn: () => void): void;
  drop(b: Block, delay?: number, o?: { land?: boolean }): void;
  moveDoor(d: Door, x: number, floorY: number, speed?: number): void;
  say(str: string): void;
  shake(t?: number, mag?: number): void;
  fakeWin(): void;
  readonly deaths: number;
  readonly player: Player;
  readonly other: Player | undefined;
  all(fn: (p: Player) => boolean): boolean;
  count(fn: (p: Player) => boolean): number;
  any(fn: (p: Player) => boolean): boolean;
  readonly px: number;
  readonly py: number;
  near(o: Rect, d: number): boolean;
  touch(o: Rect | Door): boolean;
  firstActive(): Player | null;
  active(): Player[];
  step(dt: number): void;
  kill(p?: Player | null, cause?: string): void;
  win(): void;
}

export interface SfxApi {
  jump(): void;
  die(): void;
  trap(): void;
  thud(): void;
  pop(): void;
  flip(): void;
  move(): void;
  win(): void;
  reveal(): void;
  click(): void;
}

export interface ConsolePollContext {
  multi: boolean;
  state: GameState;
  pressed: Set<string>[];
  onKey: (code: string) => void;
  audioOn: () => void;
}

export interface ConsoleInputApi {
  readonly pads: [ControlState, ControlState];
  readonly count: number;
  readonly family: ConsoleFamily;
  poll(ctx: ConsolePollContext): boolean;
  clear(): void;
  rumble(strong: number, weak: number, durationMs?: number): void;
  hintPlay(): string;
  hintMode(): string;
}

export interface PhysicsConfig {
  grav: number;
  jump: number;
  speed: number;
  accG: number;
  accA: number;
  fric: number;
  maxFall: number;
  coyote: number;
  buffer: number;
  w: number;
  h: number;
}

export interface Palette {
  bg1: string;
  bg2: string;
  grid: string;
  block: string;
  blockTop: string;
  blockEdge: string;
  spike: string;
  player: string;
  playerDark: string;
  eye: string;
  portal: string;
  danger: string;
  text: string;
  dim: string;
  pad: string;
  flag: string;
  saw: string;
  crate: string;
  crateDark: string;
}

export interface PlayerRenderInput {
  idx?: number;
  x: number;
  y: number;
  w: number;
  h: number;
  sx: number;
  sy: number;
  face: number;
  dead?: boolean;
  done?: boolean;
}

export interface LevelRenderState {
  g: number;
  invert: boolean;
}

export interface ModeApi {
  TILE: number;
  VW: number;
  P: PhysicsConfig;
  C: Palette;
  SKINS: readonly Skin[];
  DEATH_LINES: readonly string[];
  pick: <T>(arr: readonly T[]) => T;
  sfx: SfxApi;
  burst: (x: number, y: number, color: string, n?: number, speed?: number) => void;
  rumble: (strong: number, weak: number, durationMs?: number) => void;
  text: (str: string, x: number, y: number, size: number, color?: string, align?: CanvasTextAlign, weight?: string) => void;
  drawPlayer: (ctx: CanvasRenderingContext2D, p: PlayerRenderInput, L: LevelRenderState) => void;
  save: SaveData;
  persist: () => void;
  game: GameController;
}

export interface GameMode {
  id: ModeId;
  name: string;
  label?: string;
  sub: string;
  players: number;
  chained?: boolean;
  rope?: number;
  strikes?: number;
  hint: string;
  endSub: string;
  levels: ReadonlyArray<readonly [string, string]>;
  loaders: Record<string, LevelLoader>;
  onStart?: (L: LevelRuntime, api: ModeApi) => void;
  onDoor: (L: LevelRuntime, p: Player, api: ModeApi) => void;
  onKill: (L: LevelRuntime, p: Player, api: ModeApi, extraLines?: readonly string[]) => void;
  onWin: (L: LevelRuntime, api: ModeApi) => void;
  drawHud?: (L: LevelRuntime, ctx: CanvasRenderingContext2D, api: ModeApi) => void;
  drawPreview?: (ctx: CanvasRenderingContext2D, cx: number, rY: number, t: number, api: ModeApi) => void;
}

export interface RagebaitTestHook {
  game: GameController;
  save: SaveData;
  keys: ControlState;
  pressed: Set<string>;
  ctl: [ControlState, ControlState];
  pressedAll: [Set<string>, Set<string>];
  pollPads: () => void;
  consoleInput: ConsoleInputApi;
  levels: Record<ModeId, LevelDef[]>;
  modes: GameMode[];
  preload: (onlyMode?: ModeId | null, level1Based?: number | null) => Promise<void>;
  load: (i: number, mode?: ModeId) => Promise<void>;
  step: (n?: number) => void;
  STEP: number;
  sim: 'wasm';
  renderer: 'webgl2' | 'unavailable';
}

declare global {
  interface Window {
    __ragebait: RagebaitTestHook;
    webkitAudioContext?: typeof AudioContext;
  }
}
