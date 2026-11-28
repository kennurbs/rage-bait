import type { LinkColor, Palette, PhysicsConfig, Skin } from './types';

export const TILE = 30;
export const COLS = 32;
export const ROWS = 18;
export const VW = COLS * TILE;
export const VH = ROWS * TILE;
export const STEP = 1 / 120;
export const EPS = 1e-4;
export const DEFAULT_ROPE = 4.2;

export const P: PhysicsConfig = {
  grav: 62,
  jump: 20.5,
  speed: 8,
  accG: 90,
  accA: 60,
  fric: 80,
  maxFall: 28,
  coyote: 0.08,
  buffer: 0.12,
  w: 0.8,
  h: 0.9,
};

export const C: Palette = {
  bg1: '#14142b',
  bg2: '#221f45',
  grid: 'rgba(255,255,255,0.035)',
  block: '#d9d6ea',
  blockTop: '#ffffff',
  blockEdge: '#9f9ac0',
  spike: '#ffd23f',
  player: '#ff4f8b',
  playerDark: '#c2245c',
  eye: '#14142b',
  portal: '#3ee6d4',
  danger: '#ff3b5c',
  text: '#e8e6f0',
  dim: 'rgba(232,230,240,0.32)',
  pad: '#a77bff',
  flag: '#5cff8f',
  saw: '#c9c9d6',
  crate: '#c98b4a',
  crateDark: '#8a5a2b',
};

export const LINK: Record<LinkColor, string> = {
  orange: '#ff9f43',
  green: '#5cff8f',
  purple: '#a77bff',
  red: '#ff3b5c',
  blue: '#4fb6ff',
};

export const FONT = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace';

export const SKINS: readonly Skin[] = [
  { main: '#ff4f8b', dark: '#c2245c', name: 'PINK' },
  { main: '#4fb6ff', dark: '#1f6fb5', name: 'BLUE' },
];

export const DEATH_LINES = [
  'skill issue',
  'did you even look?',
  'the floor was lava. sort of.',
  'classic.',
  'that was on purpose, right?',
  'again!',
  'we saw that.',
  'so close. not really.',
  'have you tried not dying?',
  'trust no tile.',
  'muscle memory: 0',
  'press R to cope',
  'ouch.',
  'the level says hi.',
  'bold strategy.',
  'noted for the highlight reel.',
  'that one was mean, sorry. (not sorry)',
  'gravity: 1, you: 0',
  'certified rage moment',
] as const;

export function colorToRgbaU32(hex: string): number {
  if (!hex || hex[0] !== '#') return 0xffffffff;
  const n = parseInt(hex.slice(1), 16);
  return ((n << 8) | 0xff) >>> 0;
}
