type ModeId = 'single' | 'multi' | 'special';
type GameState = 'title' | 'mode' | 'select' | 'play' | 'end' | 'admin';
type LinkColor = 'orange' | 'green' | 'purple' | 'red' | 'blue';
type SpikeDir = 'up' | 'down';
type LightColor = 'red' | 'green';
type ConsoleFamily = 'xbox' | 'ps' | 'nintendo';

interface ControlState {
  left: boolean;
  right: boolean;
  jump: boolean;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Skin {
  main: string;
  dark: string;
  name: string;
}

interface Player extends Rect {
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
  jq: number[];
  dead: boolean;
  done: boolean;
  taut: boolean;
  sx: number;
  sy: number;
}

interface BlockGoal {
  x: number;
  y: number;
  speed: number;
}

interface BlockOptions {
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

interface Block extends Rect {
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

interface SpikeOptions {
  hidden?: boolean;
  fake?: boolean;
}

interface Spike {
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

interface DoorOptions {
  fake?: boolean;
}

interface DoorTween {
  x: number;
  y: number;
  speed: number;
}

interface Door extends Rect {
  kind: 'door';
  fake: boolean;
  tween: DoorTween | null;
  spin: number;
}

interface SawOptions {
  buried?: boolean;
}

interface Saw {
  kind: 'saw';
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  rot: number;
  buried: boolean;
}

interface LaserOptions {
  on?: number;
  off?: number;
  phase?: number;
}

interface Laser extends Rect {
  kind: 'laser';
  on: number;
  off: number;
  phase: number;
  live: boolean;
  warn: boolean;
}

interface Ladder extends Rect {
  kind: 'ladder';
}

interface Pad {
  kind: 'pad';
  x: number;
  y: number;
  w: number;
  g: number;
}

interface Flag extends Rect {
  kind: 'flag';
  evil: boolean;
}

interface ButtonOptions {
  color?: LinkColor;
  latch?: boolean;
}

interface Button {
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

interface GateOptions {
  speed?: number;
  closeSpeed?: number;
  color?: LinkColor;
}

interface Gate {
  b: Block;
  x0: number;
  y0: number;
  dx: number;
  dy: number;
  open: () => boolean;
  speed: number;
  closeSpeed: number;
}

interface Banner {
  text: string;
  sub: string;
  t: number;
  life?: number;
  color?: string;
}

interface Bubble {
  str: string;
  t: number;
  p: Player;
}

interface TextItem {
  x: number;
  y: number;
  str: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  t: number;
  color: string;
  size: number;
}

interface Trigger {
  cond: () => boolean;
  fn: () => void;
  repeat: boolean;
  done: boolean;
}

interface Timer {
  at: number;
  fn: () => void;
}

interface SaveData {
  unlocked: number;
  deaths: number;
  levelDeaths: Record<string, number>;
  muted: boolean;
  progress: Record<ModeId, number>;
  shame: Record<string, [number, number]>;
}

interface AdminState {
  unlock: boolean;
  god: boolean;
  speed: number;
  mode: number;
  sel: number;
  confirmReset: boolean;
  back: GameState;
}

interface GameMessage {
  text: string;
  t: number;
}

interface GameController {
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

type LevelBuild = (L: LevelRuntime) => void;

interface LevelDef {
  name: string;
  file: string;
  build: LevelBuild | null;
}

interface LevelRuntime {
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
  reveal(b: Block): void;
  step(dt: number): void;
  kill(p?: Player | null, cause?: string): void;
  win(): void;
}

interface SfxApi {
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

interface ConsolePollContext {
  multi: boolean;
  state: GameState;
  pressed: Set<string>[];
  onKey: (code: string) => void;
  audioOn: () => void;
}

interface ConsoleInputApi {
  readonly pads: [ControlState, ControlState];
  readonly count: number;
  readonly family: ConsoleFamily;
  poll(ctx: ConsolePollContext): boolean;
  clear(): void;
  rumble(strong: number, weak: number, durationMs?: number): void;
  hintPlay(): string;
  hintMode(): string;
}

interface PhysicsConfig {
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

interface Palette {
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

interface PlayerRenderInput {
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

interface LevelRenderState {
  g: number;
  invert: boolean;
}

interface ModeApi {
  TILE: number;
  COLS: number;
  ROWS: number;
  VW: number;
  P: PhysicsConfig;
  C: Palette;
  SKINS: readonly Skin[];
  DEATH_LINES: readonly string[];
  clamp: (v: number, a: number, b: number) => number;
  overlap: (a: Rect, b: Rect) => boolean;
  solid: (b: Block) => boolean;
  pick: <T>(arr: readonly T[]) => T;
  spikeBox: (s: Spike) => Rect;
  sfx: SfxApi;
  burst: (x: number, y: number, color: string, n?: number, speed?: number) => void;
  rumble: (strong: number, weak: number, durationMs?: number) => void;
  text: (str: string, x: number, y: number, size: number, color?: string, align?: CanvasTextAlign, weight?: string) => void;
  drawPlayer: (p: PlayerRenderInput, L: LevelRenderState) => void;
  save: SaveData;
  persist: () => void;
  game: GameController;
}

interface GameMode {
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
  dir: string;
  levels: ReadonlyArray<readonly [string, string]>;
  onStart?: (L: LevelRuntime, api: ModeApi) => void;
  onStep?: (L: LevelRuntime, dt: number, api: ModeApi) => void;
  onDoor: (L: LevelRuntime, p: Player, api: ModeApi) => void;
  onKill: (L: LevelRuntime, p: Player, api: ModeApi, extraLines?: readonly string[]) => void;
  onWin: (L: LevelRuntime, api: ModeApi) => void;
  drawHud?: (L: LevelRuntime, ctx: CanvasRenderingContext2D, api: ModeApi) => void;
  drawOverlay?: (L: LevelRuntime, ctx: CanvasRenderingContext2D, api: ModeApi) => void;
  drawPreview?: (ctx: CanvasRenderingContext2D, cx: number, rY: number, t: number, api: ModeApi) => void;
}

interface RagebaitTestHook {
  game: GameController;
  save: SaveData;
  keys: ControlState;
  pressed: Set<string>;
  ctl: [ControlState, ControlState];
  pressedAll: [Set<string>, Set<string>];
  pollPads: () => void;
  consoleInput: ConsoleInputApi;
  preload: (onlyMode?: ModeId | null, level1Based?: number | null) => Promise<void>;
  load: (i: number, mode?: ModeId) => void;
  step: (n?: number) => void;
  STEP: number;
}

interface Window {
  GAME_MODES: GameMode[];
  GAME_MODE_MAP: Record<ModeId, GameMode>;
  LEVELS: Record<ModeId, LevelDef[]>;
  ConsoleInput: new () => ConsoleInputApi;
  __ragebait: RagebaitTestHook;
  webkitAudioContext?: typeof AudioContext;
}
