// Drawing the level and the HUD (through gfx.ts). Sprites are drawn to their exact hitboxes; hazards look the same in
// every area; real and fake portals share a sprite (that's the joke); background decor never looks like a hazard.
import { AREAS, areaOf, art, FX_DATA, hash, sawFrames } from './art';
import { C, P, SKINS, STRIKES, TILE, VH, VW } from './constants';
import { type Gfx, PX } from './gfx';
import { LEVELS } from './helpers';
import type { Level, Obj } from './level';
import { dkey } from './save';
import type { AdminState, Block, Button, Door, Flag, Laser, Pad, Player, SaveData, Saw, Spike } from './types';

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const sn = (v: number): number => Math.round(v / PX) * PX; // snap to the art-pixel grid

// what drawing needs from the game (set once by game.ts)
export interface DrawCtx {
  G: Gfx;
  save: SaveData;
  admin: AdminState;
  game: { strikes: number; message: { text: string; t: number } | null };
  padCount: () => number;
  touchShown: () => boolean;
}
let ui!: DrawCtx;
let G!: Gfx;
export function initDraw(c: DrawCtx): void {
  ui = c;
  G = c.G;
}
const R = (x: number, y: number, w: number, h: number, col: string): void => G.R(x, y, w, h, col);
const r = (x: number, y: number, w: number, h: number, col: string): void => G.r(x, y, w, h, col);
export const text = (str: string, x: number, y: number, size: number, color: string = C.text, align: 'left' | 'center' | 'right' = 'center', _w?: unknown, outline?: string | null): number =>
  G.text(str, x, y, size, color, align, _w, outline);

// ---- pixelfx sprite sheets (public/assets/fx, frame data in fx-data.ts)
export function drawFx(name: string, t: number, x: number, y: number, a = 1): void {
  const m = FX_DATA[name], e = art.fx[name];
  if (!m || !e) return;
  let f = Math.floor(t * m.fps);
  f = m.loop ? ((f % m.n) + m.n) % m.n : Math.min(f, m.n - 1);
  G.alpha = a;
  G.image(e, (f % m.cols) * m.w, Math.floor(f / m.cols) * m.h, m.w, m.h, sn(x) - m.px * PX, sn(y) - m.py * PX, m.w * PX, m.h * PX);
  G.alpha = 1;
}
// one-shot effects in the level (death poofs), in VW units at their pivot
let fxs: Array<{ name: string; x: number; y: number; t: number }> = [];
export function spawnFx(name: string, x: number, y: number): void {
  fxs.push({ name, x, y, t: 0 });
}
export function updateFx(dt: number): void {
  for (const f of fxs) f.t += dt;
  fxs = fxs.filter((f) => f.t < FX_DATA[f.name].n / FX_DATA[f.name].fps);
}
export function clearFx(): void {
  fxs = [];
}

// the font has no skull, so death counts get this one
export function skullIcon(x: number, y: number, col: string): void {
  x = sn(x);
  y = sn(y);
  R(x + 2, y, 8, 6, col); R(x, y + 2, 12, 4, col); R(x + 2, y + 6, 8, 4, col);
  R(x + 2, y + 2, 2, 2, C.bg1); R(x + 8, y + 2, 2, 2, C.bg1); R(x + 4, y + 8, 2, 2, C.bg1); R(x + 6, y + 8, 2, 2, C.bg1);
}

export function drawBg(n = 0): void {
  const e = art.bg[n];
  G.image(e, 0, 0, e.w, e.h, 0, 0, VW, VH);
}

// wall lights and life behind the level; never anything that could pass for a hazard
function drawDecor(n: number, t: number): void {
  if (n === 0) for (const tx of [5, 13, 21, 29]) drawFx('torch', t + tx * 0.37, tx * TILE, 6.2 * TILE);
  if (n === 1) {
    for (const tx of [9, 25]) drawFx('torch-blue', t + tx * 0.37, tx * TILE, 6.2 * TILE);
    const bx = ((t * 40) % (VW + 600)) - 300; // a bat crosses the top every so often
    drawFx('bat', t, bx, 2.6 * TILE, 0.55);
  }
  if (n === 2) for (const tx of [7, 24]) drawFx('torch-green', t + tx * 0.37, tx * TILE, 6.2 * TILE);
  // ambient motes: dust falls in the crypt, spores drift in the depths, embers rise in the core
  if (n >= 1) {
    for (let k = 0; k < 28; k++) {
      const sx = hash(k, n) * VW, sp = 10 + hash(n, k) * 18, ph = hash(k, k + n) * VH;
      if (n === 1) R(sx + Math.sin(t + k) * 6, (ph + t * sp) % VH, PX, PX, 'rgba(200,208,224,0.35)');
      if (n === 2 && k % 2) R(sx + Math.sin(t * 0.7 + k) * 14, (ph - t * sp * 0.5 + VH * 4) % VH, PX, PX, 'rgba(155,240,224,0.7)');
      if (n === 3) R(sx + Math.sin(t * 2 + k) * 8, (ph - t * sp * 2.4 + VH * 40) % VH, PX, PX, k % 3 ? '#ff8a2a' : '#ffe27a');
    }
  }
}

function drawButton(bt: Button): void {
  const x = bt.x * TILE, y = bt.y * TILE, w = bt.w * TILE, depth = bt.down ? 2 : 6;
  R(x - 2, y - 4, w + 4, 4, '#4a4352');
  R(x + 4, y - 4 - depth, w - 8, depth, bt.color);
  R(x + 4, y - 4 - depth, w - 8, PX, 'rgba(255,255,255,0.45)');
}

export function drawCrate(b: Obj): void {
  const j = b.armed && !b.spiky ? (Math.random() - 0.5) * 4 : 0;
  const x = b.x * TILE + j, y = b.y * TILE, w = b.w * TILE, h = b.h * TILE;
  if (b.spiky) {
    const cx = x + w / 2, cy = y + h / 2;
    for (let i = 0; i < 16; i++) { // bone spikes all round
      const a = (i / 16) * Math.PI * 2, len = i % 2 ? w * 0.5 : w * 0.85;
      for (let s = 0; s < len; s += PX) R(cx + Math.cos(a) * s - 1, cy + Math.sin(a) * s - 1, PX, PX, C.spike);
    }
    R(x + 4, y + 4, w - 8, h - 8, '#5a1010'); R(x + 6, y + 6, w - 12, h - 12, C.danger);
    R(x + w * 0.3, y + h * 0.35, 4, 4, '#fff'); R(x + w * 0.62, y + h * 0.35, 4, 4, '#fff'); R(x + w * 0.32, y + h * 0.62, w * 0.36, 2, '#2a0808');
    return;
  }
  R(x, y, w, h, '#3a2010'); R(x + 2, y + 2, w - 4, h - 4, C.crate);
  for (let k = 12; k < h - 4; k += 12) R(x + 2, y + k, w - 4, 2, '#5e3a1c');
  R(x, y + 6, w, 6, '#6b6b78'); R(x, y + h - 12, w, 6, '#6b6b78'); R(x, y + 6, w, 2, '#9a9aa8'); R(x, y + h - 12, w, 2, '#9a9aa8');
}

function drawBlock(b: Block, L: Level): void {
  if (b.gone) return;
  if (b.crate) return drawCrate(b);
  let ox = 0, oy = 0;
  if (b.pending) { ox = (Math.random() - 0.5) * 3; oy = (Math.random() - 0.5) * 2; }
  const x = sn(b.x * TILE + ox), y = sn(b.y * TILE + oy), w = sn(b.w * TILE), h = sn(b.h * TILE);
  if (b.hidden) {
    // a few gold twinkles, staggered so one is always shining
    const n = Math.max(3, Math.round(b.w * 2));
    for (let i = 0; i < n; i++) {
      const ph = (L.t + b.sparkle + i * (1.6 / n) * 1.7) % 1.6;
      if (ph >= 0.7) continue;
      const k = Math.sin((ph / 0.7) * Math.PI), s = Math.round(1 + 2 * k) * PX;
      const sx = x + w * ((b.sparkle * 7 + i * 0.618) % 1), sy = y + h * (0.2 + 0.6 * ((b.sparkle * 3 + i * 0.382) % 1));
      G.alpha = 0.95 * k;
      R(sx - s, sy, s * 2 + PX, PX, C.portal); R(sx, sy - s, PX, s * 2 + PX, C.portal); R(sx, sy, PX, PX, '#fff8d6');
    }
    G.alpha = 1;
    return;
  }
  // the texture rides along when a block moves, and lines up across blocks that haven't
  if (b.bx0 === undefined) { b.bx0 = b.x; b.by0 = b.y; }
  const n = areaOf(L.idx), ax = sn((b.x - b.bx0) * TILE + ox), ay = sn((b.y - b.by0!) * TILE + oy);
  if (b.ghost) G.alpha = 0.14; // see-through: a secret room drawn behind it
  G.pattern(art.face[n], x, y, w, h, ax, ay);
  G.pattern(art.top[n], x, y, w, Math.min(h, 5 * PX), ax, y);
  R(x, y + h - PX, w, PX, 'rgba(0,0,0,0.35)');
  if (b.link) { // linked to a button of the same colour: a column of gems
    for (let k = 0; k * 12 < h - 8; k++) { R(x + w / 2 - 4, y + 6 + k * 12, 8, 6, '#0c080c'); R(x + w / 2 - 2, y + 6 + k * 12, 4, 6, b.link); R(x + w / 2 - 4, y + 8 + k * 12, 8, 2, b.link); }
  }
  G.alpha = 1;
  if (b.flash > 0) { G.alpha = (b.flash / 0.4) * (ui.save.calm ? 0.3 : 1); R(x, y, w, h, C.portal); G.alpha = 1; }
}

function drawLadder(l: Obj): void {
  const x = l.x * TILE, y = l.y * TILE, w = l.w * TILE, h = l.h * TILE;
  R(x + 4, y, 4, h, '#6e4a2a'); R(x + w - 8, y, 4, h, '#6e4a2a');
  for (let k = 6; k < h; k += 12) { R(x + 4, y + k, w - 8, 4, '#8a5a2b'); R(x + 4, y + k, w - 8, PX, '#a8754f'); }
}

function drawSpike(s: Spike): void {
  if (s.out <= 0.01) return;
  const hgt = Math.max(1, Math.round((0.62 * TILE * s.out) / PX)); // in art pixels
  // whole triangles spread over the exact width, so fractional rows don't spill into their neighbours
  const n = Math.max(1, Math.round(s.w)), tw = (s.w / n) * TILE, up = s.dir === 'up';
  for (let i = 0; i < n; i++) {
    const x0 = sn(s.x * TILE + i * tw), x1 = sn(s.x * TILE + (i + 1) * tw), mid = sn((x0 + x1) / 2), half = (x1 - x0) / 2 - PX, y0 = sn(s.y * TILE);
    for (let j = 0; j < hgt; j++) {
      const hw = sn((half * (j + 1)) / hgt), yy = up ? y0 - (hgt - j) * PX : y0 + (hgt - j - 1) * PX;
      R(mid - hw, yy, hw, PX, '#f4ecd8'); R(mid, yy, PX, PX, C.spike); R(mid + PX, yy, hw, PX, '#9a8c70');
    }
    R(x0 + PX, up ? y0 - PX : y0, x1 - x0 - 2 * PX, PX, '#5a5048');
  }
}

// real and fake portals are the same sprite: that's the joke
export function drawDoor(d: Door | Obj, t: number, L: Level | Obj): void {
  drawFx(areaOf(L.idx) === 3 ? 'portal-hot' : 'portal', t, (d.x + d.w / 2) * TILE, (d.y + d.h) * TILE + 2);
}

export function drawSaw(s: Saw | Obj): void {
  const rpx = Math.max(3, Math.round((s.r * TILE) / PX)), step = ((Math.floor((s.rot / ((Math.PI * 2) / 10)) * 8) % 8) + 8) % 8;
  const e = sawFrames(rpx)[step];
  G.image(e, 0, 0, e.w, e.h, sn(s.x * TILE) - e.w, sn(s.y * TILE) - e.h, e.w * PX, e.h * PX);
}

// the quick-time prompt: the keys as stone tiles, the next one framed in gold, a fuse burning down under them
const QTE_GLYPH: Record<string, string> = { left: '←', right: '→', jump: '↑' };
function drawQte(L: Level): void {
  const q = L.qte;
  if (q) {
    const left = Math.max(0, 1 - q.t / q.time), cy = 150;
    G.fill(0, cy - 74, VW, 156, 'rgba(10,8,12,0.72)');
    const pulse = ui.save.calm ? 0 : Math.floor(q.t * 8) % 2;
    text(q.label, VW / 2, cy - 44, 36, pulse ? '#ffe27a' : C.portal, 'center', null, '#2a0a0a');
    if (q.mash) {
      panel(VW / 2 - 34, cy - 18, 68, 60, true);
      text(QTE_GLYPH.jump, VW / 2, cy + 12, 36, C.text);
      text(`MASH ${q.n} / ${q.mash}`, VW / 2, cy + 62, 16, C.text);
    } else {
      const n = q.keys.length, w = 60, gap = 14, x0 = VW / 2 - (n * w + (n - 1) * gap) / 2;
      q.keys.forEach((k: string, i: number) => {
        const x = x0 + i * (w + gap), done = i < q.i;
        panel(x, cy - 18, w, 56, i === q.i, done);
        text(QTE_GLYPH[k], x + w / 2, cy + 10, 32, done ? C.dim : C.text);
      });
    }
    R(VW / 2 - 200, cy + 76, 400, 6, '#0c080c'); R(VW / 2 - 198, cy + 78, sn(396 * left), 2, left < 0.3 ? C.danger : C.portal);
  }
  if (L.qteFx) {
    const f = L.qteFx;
    G.alpha = clamp((0.7 - f.t) / 0.25, 0, 1);
    text(f.ok ? 'NICE!' : 'MISSED', VW / 2, 150, 54, f.ok ? C.flag : C.danger, 'center', null, '#0a080c');
    G.alpha = 1;
  }
}

function drawLaser(l: Laser, t: number): void {
  const x = l.x * TILE, y = l.y * TILE, w = l.w * TILE, h = l.h * TILE, vert = l.h >= l.w;
  if (l.live) {
    G.alpha = 0.35; R(x - (vert ? 2 : 0), y - (vert ? 0 : 2), w + (vert ? 4 : 0), h + (vert ? 0 : 4), C.danger); G.alpha = 1;
    R(x, y, w, h, C.danger);
    if (vert) R(x + w / 2 - 1, y, PX, h, '#ffd6dd'); else R(x, y + h / 2 - 1, w, PX, '#ffd6dd');
  } else {
    G.alpha = l.warn ? (ui.save.calm ? 0.75 : Math.sin(t * 60) > 0 ? 0.9 : 0.3) : 0.25;
    if (vert) for (let j = 0; j < h; j += 6) R(x + w / 2 - 1, y + j, PX, PX, C.danger);
    else for (let j = 0; j < w; j += 6) R(x + j, y + h / 2 - 1, PX, PX, C.danger);
    G.alpha = 1;
  }
  // emitters at both ends
  if (vert) { R(x - 4, y, w + 8, 6, '#4a4352'); R(x - 4, y + h - 6, w + 8, 6, '#4a4352'); R(x + w / 2 - 1, y + 2, PX, PX, C.danger); }
  else { R(x, y - 4, 6, h + 8, '#4a4352'); R(x + w - 6, y - 4, 6, h + 8, '#4a4352'); R(x + 2, y + h / 2 - 1, PX, PX, C.danger); }
}

const padBox = (p: Pad): { x: number; y: number; w: number; h: number } => (p.g < 0 ? { x: p.x, y: p.y - 0.25, w: p.w, h: 0.25 } : { x: p.x, y: p.y, w: p.w, h: 0.25 });
function drawPad(pd: Pad, t: number): void {
  const b = padBox(pd), x = b.x * TILE, y = b.y * TILE, w = b.w * TILE, h = b.h * TILE, up = pd.g < 0;
  R(x, y, w, h, '#2a2430'); R(x + 2, up ? y : y + h - 4, w - 4, 4, C.pad);
  const n = Math.round(pd.w * 2), on = Math.sin(t * 5) > 0;
  for (let i = 0; i < n; i++) { // chevrons that climb away from the pad
    const ax = x + (i + 0.5) * (w / n), k = Math.floor((t * 6) % 3), ay = up ? y - 6 - k * 6 : y + h + 6 + k * 6;
    G.alpha = on ? 0.9 : 0.6;
    R(ax - 1, ay, PX, PX, '#c684ff'); R(ax - 3, ay + (up ? 2 : -2), PX, PX, '#c684ff'); R(ax + 1, ay + (up ? 2 : -2), PX, PX, '#c684ff');
  }
  G.alpha = 1;
}

function drawFlag(f: Flag, t: number): void {
  const x = (f.x + 0.45) * TILE, top = f.y * TILE, bot = (f.y + f.h) * TILE;
  R(x, top, 4, bot - top, '#6b6b78');
  const col = f.evil ? C.danger : C.flag, wave = Math.sin(t * 6) > 0 ? 2 : 0;
  for (let j = 0; j < 9; j++) R(x + 4, top + j * PX + (j > 4 ? wave : 0), (11 - Math.abs(j - 4) * 2) * PX, PX, col);
  if (f.evil) { R(x + 8, top + 6, PX, PX, '#000'); R(x + 12, top + 6, PX, PX, '#000'); }
}

// pickup icons, centred on screen point (x, y), in art pixels: an outline pass, then the colours
const ICON: Record<string, number[][]> = {
  heart: [[-4, -3, 3, 1], [1, -3, 3, 1], [-5, -2, 10, 3], [-4, 1, 8, 1], [-3, 2, 6, 1], [-2, 3, 4, 1], [-1, 4, 2, 1]],
  boots: [[-2, -4, 4, 5], [-2, 1, 6, 3], [-6, -4, 4, 1], [-5, -3, 3, 1]],
  sword: [[-1, -6, 2, 8], [-3, 2, 6, 1], [-1, 3, 2, 2], [-1, 5, 2, 1]],
  feather: [[-3, 3, 1, 2], [-2, -1, 3, 4], [-1, -3, 3, 3], [0, -5, 3, 3]],
  candle: [[-2, -1, 4, 6], [-1, -4, 2, 3], [-3, 5, 6, 1]],
  laser: [[-5, -2, 8, 4], [3, -1, 3, 2], [-4, 2, 3, 3], [-3, -4, 3, 2]],
};
const ICON_COL: Record<string, string[]> = {
  heart: ['#e0453a', '#e0453a', '#e0453a', '#e0453a', '#e0453a', '#e0453a', '#e0453a'],
  boots: ['#8a5a2b', '#8a5a2b', '#e8dcc0', '#e8dcc0'],
  sword: ['#c8c4d0', '#ffd23f', '#6b4a2b', '#ffd23f'],
  feather: ['#c8c4d0', '#e8dcc0', '#e8dcc0', '#e8dcc0'],
  candle: ['#e8dcc0', '#ffae35', '#8a8494'],
  laser: ['#8a8494', '#c8c4d0', '#6b4a2b', '#ff5a8a'],
};
export function drawIcon(type: string, x: number, y: number): void {
  const cx = sn(x), cy = sn(y), rects = ICON[type];
  for (const [a, b, w, h] of rects) R(cx + (a - 1) * PX, cy + (b - 1) * PX, (w + 2) * PX, (h + 2) * PX, '#0c080c');
  rects.forEach(([a, b, w, h], i) => R(cx + a * PX, cy + b * PX, w * PX, h * PX, ICON_COL[type][i]));
  if (type === 'heart') R(cx - 3 * PX, cy - 2 * PX, PX, PX, '#ff9a8a');
  if (type === 'candle') R(cx, cy - 5 * PX, PX, PX, '#ffe27a');
}
// a pickup bobs; a real one has a sparkle going round it (the fakes don't); it blinks out when about to fade
function drawPickup(k: Obj): void {
  if (k.life && k.life - k.t < 1.5) { if (ui.save.calm) G.alpha = 0.5; else if (Math.floor(k.t * 8) % 2) return; }
  const x = (k.x + 0.4) * TILE, y = (k.y + 0.4) * TILE + Math.round(Math.sin(k.t * 3) * 1.5) * PX;
  drawIcon(k.type, x, y);
  if (!k.fake) { const [sx, sy] = [[6, -6], [-6, -5], [5, 5], [-5, 4]][Math.floor(k.t * 2.5) % 4]; R(sn(x) + sx * PX, sn(y) + sy * PX, PX, PX, '#fff0a0'); }
  G.alpha = 1;
}
// the lazer: a dotted aim line while you hold it, then the beam for a moment after you fire
function drawLazer(L: Level): void {
  for (const p of L.players) {
    if (!p.laser || p.dead) continue;
    const x0 = p.x + p.w / 2, y0 = p.y + p.h / 2, dx = Math.cos(p.laser.a), dy = Math.sin(p.laser.a);
    for (let d = 0.8; d < 34; d += 0.6) R(sn((x0 + dx * d) * TILE) - 2, sn((y0 + dy * d) * TILE) - 2, 4, 4, '#ff5a8a');
  }
  const bm = L.beam;
  if (!bm) return;
  G.alpha = clamp(1 - bm.t / 0.35, 0, 1) * (ui.save.calm ? 0.6 : 1);
  const dx = Math.cos(bm.a), dy = Math.sin(bm.a);
  for (let d = 0.4; d < 34; d += 0.2) {
    const x = sn((bm.x0 + dx * d) * TILE), y = sn((bm.y0 + dy * d) * TILE);
    R(x - 6, y - 6, 12, 12, '#ff5a8a'); R(x - 2, y - 2, 4, 4, '#fff0f4');
  }
  G.alpha = 1;
}
// an attack warning: a red zone, filling bottom-up as the attack gets closer, with a dashed edge
function drawMark(m: Obj): void {
  const k = clamp(m.t / m.dur, 0, 1), col = m.col || C.danger;
  const x = sn(m.x * TILE), y = sn(m.y * TILE), w = Math.max(PX, sn(m.w * TILE)), h = Math.max(PX, sn(m.h * TILE));
  G.alpha = 0.16; R(x, y, w, h, col);
  G.alpha = 0.3; R(x, y + h - sn(h * k), w, sn(h * k), col);
  G.alpha = 0.9;
  for (let i = 0; i < w; i += 8) { R(x + i, y, Math.min(4, w - i), PX, col); R(x + i, y + h - PX, Math.min(4, w - i), PX, col); }
  for (let j = 0; j < h; j += 8) { R(x, y + j, PX, Math.min(4, h - j), col); R(x + w - PX, y + j, PX, Math.min(4, h - j), col); }
  if (m.bang && w >= 16) text('!', x + w / 2, y + Math.min(h, 40) / 2 + 2, 15, col, 'center', null, '#0a080c');
  G.alpha = 1;
}
// the knight: a small helmeted blob drawn to its hitbox (0.8 x 0.9 tiles = 12 x 13 art pixels)
export function drawPlayer(p: Partial<Player> & { x: number; y: number; w: number; h: number; face: number }, L: { g: number; invert: boolean; t?: number }): void {
  if (p.dead || p.done) return;
  // just hit: blinking (reduce flashing: a steady half-fade)
  if ((p.hurtT || 0) > 0) { if (ui.save.calm) G.alpha = 0.5; else if (Math.floor(p.hurtT! * 12) % 2) return; }
  const k = p.w / P.w; // k < 1: shrunk player
  const cx = sn((p.x + p.w / 2) * TILE), base = sn(L.g > 0 ? (p.y + p.h) * TILE : p.y * TILE);
  const skin = SKINS[p.idx || 0], o = '#0c080c';
  const w = Math.max(6, Math.round(12 * (p.sx || 1))), h = Math.max(6, Math.round(13 * (p.sy || 1)));
  G.save();
  G.translate(cx, base);
  G.scale(k, L.g < 0 ? -k : k);
  const l = -Math.round(w / 2), t = -h;
  r(l - 1, t - 1, w + 2, h + 1, o);
  r(l, t, w, h, skin.dark); r(l, t, w, h - 3, skin.main); r(l + 1, t + 4, 1, Math.max(1, h - 8), skin.hi);
  r(l, t, w, 4, '#8a8494'); r(l, t, w, 1, '#c8c4d0'); // helmet
  r(l + 2, t - 2, w - 4, 2, skin.plume); r(l + 3, t - 3, w - 6, 1, skin.plume); // crest
  const look = p.face < 0 ? -1 : p.face > 0 ? 1 : 0, ey = t + 5, py = L.invert ? 0 : 1;
  for (const ex of [2, w - 5]) { r(l + ex, ey, 3, 3, '#ffffff'); r(l + ex + 1 + Math.max(0, look) - (look < 0 ? 1 : 0), ey + py, 2, 2, o); }
  // feet while running
  if (L.t !== undefined && p.grounded && Math.abs(p.vx || 0) > 1) {
    const s = Math.floor(L.t * 10) % 2;
    r(l + 1 + s * 2, 0, 3, 1, o); r(l + w - 4 - s * 2, 0, 3, 1, o);
  }
  if (p.parry) { const bx = look < 0 ? w + l : l - 3; r(bx, t - 4, 3, 10, o); r(bx + 1, t - 3, 1, 7, '#c8c4d0'); r(bx, t + 3, 3, 1, '#ffd23f'); } // the sword on its back
  G.restore();
  G.alpha = 1;
}

function drawChain(L: Level): void {
  const [a, b] = L.players;
  if (a.dead || b.dead) return;
  const ax = (a.x + a.w / 2) * TILE, ay = (a.y + a.h / 2) * TILE, bx = (b.x + b.w / 2) * TILE, by = (b.y + b.h / 2) * TILE;
  const d = Math.hypot(bx - ax, by - ay) / TILE, sag = Math.max(0, L.rope - d) * 0.55 * TILE * L.g;
  const mx = (ax + bx) / 2, my = (ay + by) / 2 + sag, n = 18;
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t;
    const x = u * u * ax + 2 * u * t * mx + t * t * bx, y = u * u * ay + 2 * u * t * my + t * t * by;
    R(x - 2, y - 2, 4, 4, a.taut ? C.danger : i % 2 ? '#6b6b78' : '#9a9aa8');
  }
}

function drawBubble(b: { str: string; t: number; p: Player }, L: Level): void {
  const p = b.p || L.players[0];
  if (p.dead) return;
  const x = (p.x + p.w / 2) * TILE, y = (L.g > 0 ? p.y - 0.9 : p.y + p.h + 0.9) * TILE - Math.min(b.t, 0.3) * 20 * L.g;
  G.alpha = clamp((1.4 - b.t) / 0.3, 0, 1);
  const w = sn(G.measure(b.str, 32) + 16), bx = sn(x - w / 2), by = sn(y - 12);
  R(bx, by, w, 24, '#d8ccb0'); R(bx + PX, by - PX, w - 2 * PX, PX, '#d8ccb0'); R(bx + PX, by + 24, w - 2 * PX, PX, '#d8ccb0'); R(sn(x), by + 26, PX, PX, '#d8ccb0');
  text(b.str, x, y, 14, '#1a1410');
  G.alpha = 1;
}

// ---- bosses: bosses.ts paints them with this kit. r() is in art pixels from the current origin, R() in screen
// units; at(x, y, fn) moves the origin to tile (x, y) and mirrors it when flip is set.
export const D = {
  R, r, sn, PX, TILE, VW, VH, C, text,
  get G(): Gfx { return G; },
  get alpha(): number { return G.alpha; },
  set alpha(a: number) { G.alpha = a; },
  get calm(): boolean { return ui.save.calm; },
  at(x: number, y: number, fn: () => void, flip?: boolean): void {
    G.save(); G.translate(sn(x * TILE), sn(y * TILE)); if (flip) G.scale(-1, 1); fn(); G.restore();
  },
  saw(x: number, y: number, rad: number, rot: number): void { drawSaw({ x, y, r: rad, rot }); },
  crate(b: Obj): void { drawCrate(b); },
  door(b: Obj, t: number, L: Obj): void { drawDoor(b, t, L); },
  // a filled pixel disc (radius in art pixels), centred on tile (x, y)
  disc(x: number, y: number, rpx: number, col: string): void {
    const cx = sn(x * TILE), cy = sn(y * TILE);
    for (let j = -rpx; j < rpx; j++) { const hw = Math.round(Math.sqrt(rpx * rpx - (j + 0.5) * (j + 0.5))); R(cx - hw * PX, cy + j * PX, hw * 2 * PX, PX, col); }
  },
};
export type DrawKit = typeof D;
// the boss art (bosses.ts registers it, so this module doesn't import the bosses)
export const BOSS_ART: Record<string, { draw(b: Obj, L: Level, t: number, D: DrawKit): void; lit?(b: Obj, L: Level, t: number, D: DrawKit): void }> = {};
function drawBoss(b: Obj, L: Level, t: number): void {
  if (b.dead) return;
  const a = BOSS_ART[b.id];
  if (!a) return;
  // after a hit it blinks (reduce flashing: a steady half-fade instead)
  let blink = false;
  if (b.inv > 0 && !L.cine) { if (ui.save.calm) G.alpha = 0.6; else blink = Math.floor(b.inv * 12) % 2 === 1; }
  if (!blink) a.draw(b, L, t, D);
  G.alpha = 1;
}
function drawBossLit(b: Obj, L: Level, t: number): void {
  const a = BOSS_ART[b.id];
  if (!b.dead && a && a.lit) a.lit(b, L, t, D);
}

// ---- menu pieces: a stone panel with a bevel and rivets, gold-framed when selected
export function panel(x: number, y: number, w: number, h: number, on?: boolean, dim?: boolean): void {
  x = sn(x); y = sn(y); w = sn(w); h = sn(h);
  const face = dim ? '#18141c' : '#2a2430', lite = dim ? '#241f2a' : '#4a4352';
  R(x, y, w, h, '#0c080c');
  R(x + PX, y + PX, w - 2 * PX, h - 2 * PX, face);
  R(x + PX, y + PX, w - 2 * PX, PX, lite); R(x + PX, y + PX, PX, h - 2 * PX, lite);
  R(x + PX, y + h - 2 * PX, w - 2 * PX, PX, '#110d14'); R(x + w - 2 * PX, y + PX, PX, h - 2 * PX, '#110d14');
  if (on) { R(x - PX, y - PX, w + 2 * PX, 2 * PX, C.portal); R(x - PX, y + h - PX, w + 2 * PX, 2 * PX, C.portal); R(x - PX, y, 2 * PX, h, C.portal); R(x + w - PX, y, 2 * PX, h, C.portal); }
  for (const [rx, ry] of [[x + 3 * PX, y + 3 * PX], [x + w - 4 * PX, y + 3 * PX], [x + 3 * PX, y + h - 4 * PX], [x + w - 4 * PX, y + h - 4 * PX]]) R(rx, ry, PX, PX, on ? '#ffe27a' : '#6b6b78');
}
// the dungeon wall, dimmed, with a torch either side
export function menuBg(t: number, n = 0): void {
  drawBg(n);
  G.fill(0, 0, VW, VH, 'rgba(5,4,8,0.45)');
  drawFx('torch', t, 1.3 * TILE, 8 * TILE); drawFx('torch', t + 0.7, VW - 1.3 * TILE, 8 * TILE);
}

// ---- cutscene pieces: what a scene can draw over its frame, and the skip button
export const SKIP = { x: VW - 150, y: 6, w: 140, h: 30 };
export const cutUI = {
  bars(): void { G.fill(0, 0, VW, 42, '#000'); G.fill(0, VH - 56, VW, 56, '#000'); },
  caption(t: number, a: number, b: number, str: string): void {
    if (t < a || t > b) return;
    G.alpha = Math.min(1, (t - a) / 0.3, (b - t) / 0.3); text(str, VW / 2, VH - 28, 16, C.text); G.alpha = 1;
  },
  label(str: string, k: number): void { G.alpha = clamp(k * 1.6, 0, 1); text(str, VW / 2, 84, 54, C.portal, 'center', null, '#2a0a0a'); G.alpha = 1; },
  shout(str: string): void { text(str, VW / 2 + (ui.save.calm ? 0 : sn((Math.random() - 0.5) * 8)), VH / 2 - 60, 80, C.danger, 'center', null, '#000'); },
  fadeOut(t: number, a: number, b: number): void { if (t > a) G.fill(0, 0, VW, VH, `rgba(0,0,0,${clamp((t - a) / (b - a), 0, 1)})`); },
  card(t: number, title: string, sub: string, color?: string): void {
    G.fill(0, 0, VW, VH, '#000');
    G.alpha = clamp(t / 0.4, 0, 1);
    text(title, VW / 2, VH / 2 - 20, 54, color || C.portal, 'center', null, '#2a0a0a');
    text(sub, VW / 2, VH / 2 + 30, 16, C.text);
    G.alpha = 1;
  },
};
export type CutUI = typeof cutUI;
export function skipButton(t: number): void {
  R(SKIP.x, SKIP.y, SKIP.w, SKIP.h, '#2a2430'); R(SKIP.x, SKIP.y, SKIP.w, PX, '#6d6578');
  text('SKIP >>', SKIP.x + SKIP.w / 2, SKIP.y + SKIP.h / 2, 14, t > 0.5 ? C.text : C.dim);
}

// ---- the level
export function drawLevel(L: Level): void {
  const { save, admin, game } = ui;
  const t = L.t, n = areaOf(L.idx);
  G.save();
  if (L.shakeT > 0 && !save.calm) G.translate(sn((Math.random() - 0.5) * L.shakeMag * TILE), sn((Math.random() - 0.5) * L.shakeMag * TILE));
  if (L.view.mirror) { G.translate(VW, 0); G.scale(-1, 1); }
  if (L.view.flip) { G.translate(0, VH); G.scale(1, -1); }
  drawBg(n);
  drawDecor(n, t);
  for (const f of L.flags) drawFlag(f, t);
  for (const d of L.doors) drawDoor(d, t, L);
  for (const s of L.spikes) drawSpike(s);
  for (const l of L.ladders) drawLadder(l);
  for (const s of L.saws) if (s.buried) drawSaw(s); // drawn under blocks: only the exposed half shows
  for (const b of L.blocks) drawBlock(b, L);
  for (const pd of L.pads) drawPad(pd, t);
  for (const bt of L.buttons) drawButton(bt);
  for (const s of L.saws) if (!s.buried) drawSaw(s);
  for (const b of L.bosses) drawBoss(b, L, t);
  for (const l of L.lasers) drawLaser(l, t);
  // level text sits above blocks with a dark outline so gates/ceilings never cut it off
  for (const tx of L.texts) text(tx.str, tx.x * TILE, tx.y * TILE, 18, AREAS[n].text, 'left', null, '#0a080c');
  if (L.chained) drawChain(L);
  for (const p of L.players) drawPlayer(p, L);
  for (const f of fxs) drawFx(f.name, f.t, f.x, f.y);
  // reduce flashing: the lights-out flicker becomes a half-dim reveal instead of black/bright/black
  if (L.dark) { L.lastDark = L.dark; L.lastDarkT = L.t; }
  const darkR = L.dark || (save.calm && L.lastDark && L.t - L.lastDarkT < 0.4 ? L.lastDark : 0);
  if (darkR) {
    if (!L.dark) G.alpha = 0.55;
    const p = L.cur, cx = sn((p.x + p.w / 2) * TILE), cy = sn((p.y + p.h / 2) * TILE), rpx = Math.round((darkR * TILE) / PX), S = rpx * 2 + 2;
    const x0 = cx - S, y0 = cy - S, x1 = x0 + S * PX, y1 = y0 + S * PX;
    G.dark(x0, y0, rpx, '#05050e');
    G.fill(-VW, -VH, VW * 3, y0 + VH, '#05050e'); G.fill(-VW, y1, VW * 3, VH * 2, '#05050e');
    G.fill(-VW, y0, x0 + VW, y1 - y0, '#05050e'); G.fill(x1, y0, VW * 2, y1 - y0, '#05050e');
    G.alpha = 1;
  }
  for (const b of L.bosses) drawBossLit(b, L, t);
  for (const m of L.marks) drawMark(m);
  for (const k of L.pickups) drawPickup(k);
  drawLazer(L);
  for (const b of L.bubbles) drawBubble(b, L);
  G.restore();

  if (L.cine) { // an in-level cutscene: letterbox, captions, the skip button
    L.cine.s.overlay(L.cine.t, cutUI);
    skipButton(L.cine.t);
    return;
  }

  // HUD
  const two = L.mode.players > 1, barH = two ? 56 : 30;
  G.fill(0, 0, VW, barH, 'rgba(10,8,12,0.85)');
  text(`${String(L.idx + 1).padStart(2, '0')}/${LEVELS[L.mode.id].length}  ${L.def.name.toUpperCase()}`, 10, 14, 15, C.text, 'left');
  const ld = save.levelDeaths[dkey(L.mode.id, L.idx)] || 0;
  text(`deaths ${ld}  total ${save.deaths}`, VW - 10, 14, 15, C.danger, 'right');
  if (two) {
    const sh = save.shame[L.mode.id];
    text(`strikes ${'×'.repeat(game.strikes)}${'·'.repeat(Math.max(0, STRIKES - game.strikes))}`, 10, 42, 12, C.portal, 'left');
    text(`shame: RED ${sh[0]} · BLUE ${sh[1]}`, VW - 10, 42, 11, C.text, 'right');
  }
  const boss = L.bosses.find((b) => !b.dead);
  if (boss) { // name over a health bar; notches mark the phases, the last hit drains out in pale red
    const bw = 400, bx = VW / 2 - bw / 2, by = barH + 26, seg = (bw - 8) / boss.max;
    text(boss.name, VW / 2, barH + 12, 15, C.danger, 'center', null, '#0a080c');
    R(bx, by, bw, 16, '#0c080c'); R(bx + 4, by + 4, bw - 8, 8, '#3a1418');
    const drain = clamp(1 - (L.t - boss.hitT) / 0.6, 0, 1);
    R(bx + 4, by + 4, sn(seg * (boss.hp + drain)), 8, '#f0a0a0');
    R(bx + 4, by + 4, sn(seg * boss.hp), 8, C.danger); R(bx + 4, by + 4, sn(seg * boss.hp), 2, '#ff8a8a');
    for (let i = boss.perPhase; i < boss.max; i += boss.perPhase) R(bx + 4 + sn(seg * i) - 2, by, 4, 16, '#0c080c');
  }
  if (L.lives > 0 || (boss && L.mode.players === 1)) { // lives as hearts, then what you're carrying and for how long
    const p = L.players[0], hy = barH + 18;
    for (let i = 0; i < L.lives; i++) drawIcon('heart', 22 + i * 24, hy);
    let ix = 34 + Math.max(1, L.lives) * 24;
    const pow = (type: string, sec: number, col?: string): void => { drawIcon(type, ix, hy); if (sec) text(String(Math.ceil(sec)), ix + 16, hy + 1, 12, col || C.text, 'left', null, '#0a080c'); ix += sec ? 44 : 28; };
    if (p.parry) pow('sword', 0);
    if (p.laser) pow('laser', 0);
    if (L.boostT > 0) pow('boots', L.boostT);
    if (p.djT > 0) pow('feather', p.djT);
    if (L.lightT > 0) pow('candle', L.lightT);
    if (L.curseT > 0) pow('boots', L.curseT, C.danger);
    if (L.invertT > 0) text(`WRONG WAY ${Math.ceil(L.invertT)}`, ix, hy + 1, 12, C.danger, 'left', null, '#0a080c');
  }
  // persistent red/green light indicator with 0.45s yellow pre-change warning
  if (L.light) {
    const warn = L.lightEnds && L.lightEnds - L.t < 0.45;
    const col = warn ? C.spike : L.light === 'green' ? C.flag : C.danger, ly = barH + 22;
    const w = text(warn ? 'CHANGE!' : `${L.light.toUpperCase()} · ${L.light === L.go ? 'MOVE' : 'FREEZE'}`, VW / 2 + 12, ly, 15, col);
    // a shape as well as a colour: square = go, cross = freeze
    const ix = sn(VW / 2 + 12 - w / 2 - 26);
    if (warn || L.light !== L.go) { for (let k = 0; k < 6; k++) { R(ix + k * PX * 2, ly - 6 + k * PX * 2, 4, 4, col); R(ix + 10 * PX - k * PX * 2 - 4, ly - 6 + k * PX * 2, 4, 4, col); } }
    else R(ix, ly - 8, 16, 16, col);
  }

  if (L.banner) {
    let k = Math.min(1, L.banner.t * 6);
    if (L.banner.life) k = Math.min(k, clamp((L.banner.life - L.banner.t) / 0.3, 0, 1));
    G.fill(0, VH / 2 - 60, VW, 120, `rgba(10,8,12,${0.7 * k})`);
    G.alpha = k;
    text(L.banner.text, VW / 2, VH / 2 - 12, 54, L.banner.color || C.portal, 'center', null, '#2a0a0a');
    if (L.banner.sub) text(L.banner.sub, VW / 2, VH / 2 + 30, 16, C.text);
    G.alpha = 1;
  }
  drawQte(L);
  if (game.message) {
    const m = game.message, a = clamp((1.6 - m.t) / 0.3, 0, 1);
    G.alpha = a; text(m.text, VW / 2, L.qte ? VH - 60 : barH + 60, 26, C.danger, 'center', null, '#0a080c'); G.alpha = 1;
  }
  G.fill(0, VH - 28, VW, 28, 'rgba(10,8,12,0.8)');
  const hint = ui.padCount() ? 'stick move · A jump · Y restart · start levels' : ui.touchShown() && !two ? '◀ ▶ move · ▲ jump · R restart · ESC levels' : `${two ? 'P1 A D W · P2 ← → ↑' : '← → move · space jump'} · R restart · esc levels · M mute`;
  text(hint, VW / 2, VH - 14, 12, 'rgba(232,220,192,0.7)');
  const tags = [admin.unlock && 'N skip', admin.god && 'GOD', admin.speed !== 1 && `${admin.speed}x`].filter(Boolean);
  if (tags.length) text(`ADMIN: ${tags.join(' · ')}`, VW - 10, barH + 16, 12, C.danger, 'right');
}
