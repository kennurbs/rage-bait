import type { LinkColor, Palette, PhysicsConfig, Skin } from './types';

export const TILE = 30;
export const COLS = 32;
export const ROWS = 18;
export const VW = COLS * TILE;
export const VH = ROWS * TILE;
export const STEP = 1 / 120;
export const EPS = 1e-4;
export const DEFAULT_ROPE = 4.2; // chain length in tiles (special mode)
export const STRIKES = 3; // deaths in one level (2-player modes) before you get sent back
export const LIVES = 5; // boss fights: lives per run
export const MAX_LIVES = 9; // the most hearts can top you up to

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

// the descent palette: dungeon stone, bone, fire-gold portal light
export const C: Palette = {
  bg1: '#16121c',
  bg2: '#221b2a',
  block: '#4a4352',
  blockTop: '#6d6578',
  blockEdge: '#6b6b78',
  spike: '#d8ccb0',
  player: '#c83a4a',
  playerDark: '#7a1c2e',
  eye: '#0c080c',
  portal: '#ffae35',
  danger: '#e0453a',
  text: '#e8dcc0',
  dim: 'rgba(232,220,192,0.4)',
  pad: '#9a48ec',
  flag: '#5cc83a',
  saw: '#a8754f',
  crate: '#8a5a2b',
  crateDark: '#4a2e1a',
};

export const LINK: Record<LinkColor, string> = {
  orange: '#ff9f43',
  green: '#5cff8f',
  purple: '#a77bff',
  red: '#ff3b5c',
  blue: '#4fb6ff',
};

export const SKINS: readonly Skin[] = [
  { main: '#c83a4a', dark: '#7a1c2e', hi: '#e8707a', plume: '#ffd23f', name: 'RED' },
  { main: '#3a7ac8', dark: '#1c3e7a', hi: '#70a8e8', plume: '#ff8a2a', name: 'BLUE' },
];

export function colorToRgbaU32(hex: string): number {
  if (!hex || hex[0] !== '#') return 0xffffffff;
  const n = parseInt(hex.slice(1), 16);
  return ((n << 8) | 0xff) >>> 0;
}
