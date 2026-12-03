import type { Level } from './level';

export type ModeId = 'single' | 'multi' | 'special';
export type GameState = 'title' | 'mode' | 'select' | 'play' | 'end' | 'credits' | 'admin' | 'settings' | 'knights' | 'name' | 'cutscene';
export type LinkColor = 'orange' | 'green' | 'purple' | 'red' | 'blue';
export type SpikeDir = 'up' | 'down';
export type LightColor = 'red' | 'green';
export type MobKind = 'slime' | 'goblin' | 'archer';
export type ConsoleFamily = 'xbox' | 'ps' | 'nintendo';
// level scripts (src/*/levels/*.ts) get the whole runtime
export type LevelRuntime = Level;

export interface ControlState {
  left: boolean;
  right: boolean;
  jump: boolean;
  fire?: boolean;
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
  hi: string;
  plume: string;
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
  // boss fights
  hurtT: number; // blinking after a hit: only a stunned boss and stompable attacks react
  djT: number; // the feather: seconds of double jump left
  airJump: boolean;
  laser: { a: number; dir: number } | null;
  shield: boolean;
  safe: { x: number; y: number } | null; // the last plain ground stood on unhurt (where a fall puts you back)
  // what got you there, for the death line
  fakeT?: number;
  lastGround?: Block | null;
  groundT?: number;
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
  trap?: boolean;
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
  trap?: boolean; // never counts as safe ground
  bx0?: number; // where its texture is anchored (it rides along when the block moves)
  by0?: number;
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
  popT?: number;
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
  goal?: unknown;
  dir?: unknown;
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
export interface MobOptions {
  dir?: number;
  speed?: number;
  minX?: number;
  maxX?: number;
  aggro?: number;
  hop?: number;
  fireRate?: number;
  drawTime?: number;
  arrowSpeed?: number;
  edge?: boolean;
}
export interface Mob extends Rect {
  kind: MobKind;
  vx: number;
  vy: number;
  face: number;
  grounded: boolean;
  dead: boolean;
  deadT: number;
  t: number;
  speed: number;
  minX: number;
  maxX: number;
  aggro: number;
  hop: number;
  hopT: number;
  fireRate: number;
  drawTime: number;
  arrowSpeed: number;
  fireT: number;
  drawT: number;
  aim: { x: number; y: number; vx: number; vy: number; rot: number } | null;
  edge: boolean;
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
  calm: boolean; // reduce flashing
  progress: Record<ModeId, number>;
  shame: Record<string, [number, number]>;
  best: Record<string, number>; // furthest level ever reached per mode (strikes never lower it); length + 1 = beaten
  causes: Record<string, number>; // deaths by cause (the leaderboard's nemesis)
  seen: Record<string, number>; // boss intros watched this session (loadSave never restores it)
}
export interface Knight {
  id: number;
  name: string;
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
export type LevelBuild = (L: LevelRuntime) => void;
export type LevelLoader = () => Promise<{ default: LevelBuild }>;
export interface LevelDef {
  name: string;
  load: LevelLoader;
  build: LevelBuild | null;
}
export interface GameMode {
  id: ModeId;
  name: string;
  label?: string;
  sub: string;
  players: number;
  chained?: boolean;
  hint: string;
  endSub: string;
  levels: ReadonlyArray<readonly [string, string]>;
  loaders: Record<string, LevelLoader>;
}
export interface FxMeta {
  w: number;
  h: number;
  px: number;
  py: number;
  cols: number;
  n: number;
  fps: number;
  loop: boolean;
}
export interface Area {
  name: string;
  mortar: string;
  brick: string;
  brickHi: string;
  stone: string[];
  top: string[];
  text: string;
  title: string;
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
  laser(): void;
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

declare global {
  interface Window {
    // deterministic hooks for automated tests (src/game.ts)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    __ragebait: any;
    webkitAudioContext?: typeof AudioContext;
  }
}

// the game controller (src/game.ts)
export interface MapAnim {
  from: number;
  to: number;
  t: number;
  fresh: boolean;
  step: number;
}
export interface Game {
  ckpt: { k: string; phase: number } | null; // { level key, phase } while a boss fight is under way (preview only)
  state: GameState;
  tSel: number; // title button
  oSel: number; // settings row
  exitT: number; // when EXIT was pressed
  kTab: number; // knights screen: board, selected knight, where ESC goes, delete confirm, a note
  kId: number;
  kBack: GameState;
  kConfirm: number | null;
  kNote: string;
  name: string; // the name being typed, whether it's untouched, and which knight (null: a new one)
  nameFresh: boolean;
  nameFor: number | null;
  mode: ModeId;
  modeSel: number;
  level: Level | null;
  idx: number;
  sel: number;
  scrollY: number;
  targetScrollY: number;
  message: GameMessage | null;
  streak: { k: string; n: number } | null;
  time: number;
  strikes: number;
  runDeaths: [number, number];
  loadToken: number;
  cut: { s: CutScene; t: number; then: () => void } | null;
  mapAnim: MapAnim | null;
  creditsT: number;
  creditsBack: GameState;
  reached(): number;
  unlocked(): number;
  clearInput(): void;
  setMode(id: ModeId): void;
  start(idx: number, keepMessage?: boolean): void;
  restart(): void;
  strikeOut(): void;
  next(fresh?: boolean): void;
}
// a 3D cutscene (src/cutscenes.ts)
export interface CutScene {
  id: string;
  dur: number;
  overlay(t: number, ui: unknown): void;
}
