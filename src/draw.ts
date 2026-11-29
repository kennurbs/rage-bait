// Drawing the level and the HUD (through gfx.ts). Rust draws the level world (render.rs); this draws what lives in TS
// (bosses, text, marks, pickups, the lazer, the HUD) between its layers, plus the menus' sprites. Sprites are drawn to their exact hitboxes; hazards look the same in
// every area; real and fake portals share a sprite (that's the joke); background decor never looks like a hazard.
import { AREAS, areaOf, art, FX_DATA, sawFrames } from './art';
import { C, P, SKINS, STRIKES, TILE, VH, VW } from './constants';
import { type Gfx, PX } from './gfx';
import { LEVELS } from './helpers';
import { GUIDE_GRACE, type Level, type Obj } from './level';
import { drawMobs } from './mobs';
import { dkey } from './save';
import { buildWorldVerts } from './sim/bridge';
import type { AdminState, Door, Player, SaveData, Saw } from './types';

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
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

// real and fake portals are the same sprite: that's the joke
export function drawDoor(d: Door | Obj, t: number, L: Level | Obj): void {
  drawFx(areaOf(L.idx) === 3 ? 'portal-hot' : 'portal', t, (d.x + d.w / 2) * TILE, (d.y + d.h) * TILE + 2);
}

export function drawSaw(s: Saw | Obj): void {
  const rpx = Math.max(3, Math.round((s.r * TILE) / PX)), step = ((Math.floor((s.rot / ((Math.PI * 2) / 10)) * 8) % 8) + 8) % 8;
  const e = sawFrames(rpx)[step];
  G.image(e, 0, 0, e.w, e.h, sn(s.x * TILE) - e.w, sn(s.y * TILE) - e.h, e.w * PX, e.h * PX);
}

// a quick-time event zooms the world (not the HUD) in on the knight and the boss, framed below the prompt; the
// arena tour (L.cam) zooms on whatever it shows. 2x on a whole-pixel offset keeps the art crisp once it settles;
// the offset is clamped so no edge shows.
const QTE_ZOOM = 2;
function zoomIn(L: Level): void {
  const p = L.player, b = L.bosses.find((o) => !o.dead && !o.hidden) || p, c = L.cam, z = c ? c.k : L.zoom, k = z * z * (3 - 2 * z);
  let fx = (c ? c.x : (p.x + p.w / 2 + b.x + b.w / 2) / 2) * TILE, fy = (c ? c.y : (p.y + p.h / 2 + b.y + b.h / 2) / 2) * TILE;
  if (L.view.mirror) fx = VW - fx;
  if (L.view.flip) fy = VH - fy;
  const ox = sn(clamp(VW / 2 - fx * QTE_ZOOM, VW * (1 - QTE_ZOOM), 0)), oy = sn(clamp(VH * (c ? 0.5 : 0.64) - fy * QTE_ZOOM, VH * (1 - QTE_ZOOM), 0));
  G.zoom(1 + (QTE_ZOOM - 1) * k, ox * k, oy * k);
}

// the quick-time prompt: the keys as stone tiles, the next one framed in gold, a fuse burning down under them
const QTE_GLYPH: Record<string, string> = { left: '←', right: '→', jump: '↑' };
function drawQte(L: Level): void {
  const q = L.qte;
  if (q) {
    const ready = q.t >= 0, left = clamp(1 - q.t / q.time, 0, 1), cy = 150;
    G.fill(0, cy - 74, VW, 156, 'rgba(10,8,12,0.72)');
    const pulse = ui.save.calm || !ready ? 0 : Math.floor(q.t * 8) % 2;
    text(q.label, VW / 2, cy - 44, 36, pulse ? '#ffe27a' : C.portal, 'center', null, '#2a0a0a');
    if (q.mash) {
      panel(VW / 2 - 34, cy - 18, 68, 60, true);
      text(QTE_GLYPH.jump, VW / 2, cy + 12, 36, C.text);
      text(`MASH ${q.n} / ${q.mash}`, VW / 2, cy + 62, 16, C.text);
    } else {
      const n = q.keys.length, w = 60, gap = 14, x0 = VW / 2 - (n * w + (n - 1) * gap) / 2;
      q.keys.forEach((k: string, i: number) => {
        const x = x0 + i * (w + gap), done = i < q.i;
        panel(x, cy - 18, w, 56, ready && i === q.i, done);
        text(QTE_GLYPH[k], x + w / 2, cy + 10, 32, done || !ready ? C.dim : C.text);
      });
    }
    // GET READY: the fuse fills up while the keys wait, then burns down once they count
    if (!ready) text('GET READY', VW / 2, cy + 62, 16, C.text);
    const fuse = ready ? left : clamp(1 + q.t / q.grace, 0, 1);
    R(VW / 2 - 200, cy + 76, 400, 6, '#0c080c'); R(VW / 2 - 198, cy + 78, sn(396 * fuse), 2, !ready ? C.dim : left < 0.3 ? C.danger : C.portal);
  }
  if (L.qteFx) {
    const f = L.qteFx;
    G.alpha = clamp((0.7 - f.t) / 0.25, 0, 1);
    text(f.ok ? 'NICE!' : 'MISSED', VW / 2, 150, 54, f.ok ? C.flag : C.danger, 'center', null, '#0a080c');
    G.alpha = 1;
  }
}

// pickup icons, centred on screen point (x, y), in art pixels: an outline pass, then the colours
const ICON: Record<string, number[][]> = {
  heart: [[-4, -3, 3, 1], [1, -3, 3, 1], [-5, -2, 10, 3], [-4, 1, 8, 1], [-3, 2, 6, 1], [-2, 3, 4, 1], [-1, 4, 2, 1]],
  boots: [[-2, -4, 4, 5], [-2, 1, 6, 3], [-6, -4, 4, 1], [-5, -3, 3, 1]],
  shield: [[-4, -5, 8, 6], [-3, 1, 6, 2], [-2, 3, 4, 1], [-1, 4, 2, 1], [-3, -4, 6, 5], [-2, 1, 4, 2], [-1, 3, 2, 1], [-1, -4, 2, 7], [-3, -2, 6, 1]],
  feather: [[-3, 3, 1, 2], [-2, -1, 3, 4], [-1, -3, 3, 3], [0, -5, 3, 3]],
  candle: [[-2, -1, 4, 6], [-1, -4, 2, 3], [-3, 5, 6, 1]],
  laser: [[-5, -2, 8, 4], [3, -1, 3, 2], [-4, 2, 3, 3], [-3, -4, 3, 2]],
};
const ICON_COL: Record<string, string[]> = {
  heart: ['#e0453a', '#e0453a', '#e0453a', '#e0453a', '#e0453a', '#e0453a', '#e0453a'],
  boots: ['#8a5a2b', '#8a5a2b', '#e8dcc0', '#e8dcc0'],
  shield: ['#c8c4d0', '#c8c4d0', '#c8c4d0', '#c8c4d0', '#3a5aa8', '#3a5aa8', '#3a5aa8', '#ffd23f', '#ffd23f'],
  feather: ['#c8c4d0', '#e8dcc0', '#e8dcc0', '#e8dcc0'],
  candle: ['#e8dcc0', '#ffae35', '#8a8494'],
  laser: ['#8a8494', '#c8c4d0', '#6b4a2b', '#ff5a8a'],
};
// a fake's colours: pulled toward a sickly purple
const curse = (c: string): string => {
  const n = parseInt(c.slice(1), 16), m = (v: number, t: number): number => Math.round(v * 0.55 + t * 0.45);
  return `rgb(${m(n >> 16, 0x5a)},${m((n >> 8) & 255, 0x22)},${m(n & 255, 0x6a)})`;
};
export function drawIcon(type: string, x: number, y: number, fake = false): void {
  const cx = sn(x), cy = sn(y), rects = ICON[type];
  if (fake) for (const [a, b, w, h] of rects) R(cx + (a - 2) * PX, cy + (b - 2) * PX, (w + 4) * PX, (h + 4) * PX, '#7a1a5a');   // a purple rim
  for (const [a, b, w, h] of rects) R(cx + (a - 1) * PX, cy + (b - 1) * PX, (w + 2) * PX, (h + 2) * PX, '#0c080c');
  rects.forEach(([a, b, w, h], i) => R(cx + a * PX, cy + b * PX, w * PX, h * PX, fake ? curse(ICON_COL[type][i]) : ICON_COL[type][i]));
  if (fake) { R(cx - 2 * PX, cy - PX, PX, PX, '#ff3b5c'); R(cx + PX, cy - PX, PX, PX, '#ff3b5c'); return; }   // and it's watching you
  if (type === 'heart') R(cx - 3 * PX, cy - 2 * PX, PX, PX, '#ff9a8a');
  if (type === 'candle') R(cx, cy - 5 * PX, PX, PX, '#ffe27a');
}
// a pickup bobs; a real one has a sparkle going round it. A fake (a feint) is cursed purple with red eyes, twitches
// every so often and trails dark smoke; it blinks out when about to fade
function drawPickup(k: Obj): void {
  if (k.life && k.life - k.t < 1.5) { if (ui.save.calm) G.alpha = 0.5; else if (Math.floor(k.t * 8) % 2) return; }
  const twitch = k.fake && k.t % 1.3 < 0.18 ? (Math.floor(k.t * 30) % 2 ? PX : -PX) : 0;
  const x = (k.x + 0.4) * TILE + twitch, y = (k.y + 0.4) * TILE + Math.round(Math.sin(k.t * 3) * 1.5) * PX;
  drawIcon(k.type, x, y, !!k.fake);
  if (!k.fake) { const [sx, sy] = [[6, -6], [-6, -5], [5, 5], [-5, 4]][Math.floor(k.t * 2.5) % 4]; R(sn(x) + sx * PX, sn(y) + sy * PX, PX, PX, '#fff0a0'); }
  else for (let i = 0; i < 2; i++) { const u = (k.t * 0.8 + i * 0.5) % 1; R(sn(x) + (i ? 3 : -4) * PX, sn(y) - sn((6 + u * 8) * PX), PX, PX, '#3a1a3a'); }   // smoke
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
  if (p.shield) { // the shield's barrier: an art-pixel ring round the knight, a glint going round it (as in render.rs)
    const glint = ((L.t || 0) * 3) % (Math.PI * 2);
    const dot = (x: number, y: number): void => { const d = ((Math.atan2(y, x) - glint + Math.PI * 3) % (Math.PI * 2)) - Math.PI; r(x, y - 8, 1, 1, Math.abs(d) < 0.15 ? '#ffffff' : 'rgba(154,216,255,0.75)'); };
    for (let a = -10; a <= 10; a++) { const b = Math.round(Math.sqrt(100 - a * a)); if (Math.abs(a) <= b) { dot(a, b); dot(a, -b); } if (Math.abs(a) < b) { dot(b, a); dot(-b, a); } }
  }
  G.restore();
  G.alpha = 1;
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
export const BOSS_ART: Record<string, { draw(b: Obj, L: Level, t: number, D: DrawKit): void; lit?(b: Obj, L: Level, t: number, D: DrawKit): void; guide?: BossGuide }> = {};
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

// ---- GAME OVER: a boss run lost on its last life. The world dims behind it; RETRY starts a new run
export const RETRY_BTN = { x: VW / 2 - 110, y: 330, w: 220, h: 52 };
function drawGameOver(L: Level): void {
  const g = L.gameOver!, k = clamp(g.t / 0.35, 0, 1), b = L.bosses.find((q) => !q.dead) || L.bosses[0];
  G.fill(0, 0, VW, VH, `rgba(10,8,12,${0.75 * k})`);
  G.alpha = k;
  text('GAME OVER', VW / 2, 150, 80, C.danger, 'center', null, '#1a0408');
  if (b) text(`${b.name} wins · you reached phase ${b.phase} of ${b.phases}`, VW / 2, 222, 16, C.text, 'center', null, '#0a080c');
  text(g.line, VW / 2, 258, 16, C.dim, 'center', null, '#0a080c');
  const r = RETRY_BTN, ready = g.t > 0.4;
  panel(r.x, r.y, r.w, r.h, ready);
  text('RETRY', r.x + r.w / 2, r.y + r.h / 2, 32, ready ? C.portal : C.dim);
  const hint = ui.padCount() ? 'A retry · start levels' : ui.touchShown() ? 'tap RETRY · ESC levels' : 'SPACE / ENTER retry · ESC levels';
  text(hint, VW / 2, r.y + r.h + 32, 13, C.dim, 'center', null, '#0a080c');
  G.alpha = 1;
}

// ---- the boss guide (shown once on a first visit after the arena tour, reopened anytime via GUIDE [H]): four cards,
// each a little looping stage drawn with the real sprites: how to stun it, how to strike, its attacks one by one
// (warning, then the hit, then the dodge), and what its pickups do
export const GUIDE_BTN = { x: VW - 154, y: VH - 26, w: 148, h: 24 };
export const GUIDE_OK_BTN = { x: VW / 2 - 100, y: 492, w: 200, h: 32 };
// a stage: 400 x 130 units (13.33 x 4.33 tiles), floor at y = 4; scripts work in tiles
const SW = 400, SH = 130, FL = 4;
export interface Stage {
  W: number; FL: number; t: number; D: DrawKit;
  boss(o?: Obj): Obj;   // the boss, standing at its spot unless o says otherwise (o.hz: its hazards, o.blink)
  knight(x: number, o?: { feet?: number; face?: number; vx?: number; shield?: boolean; hurt?: number }): void;
  mark(x: number, y: number, w: number, h: number, k: number): void;   // an attack warning, k = how full
  icon(type: string, x: number, y: number, fake?: boolean): void;
  say(str: string, x: number, y: number, col?: string): void;
  spikes(x0: number, x1: number): void;   // floor spikes
  arc(u: number, a: number, b: number, h: number): number;   // a jump's height at time u, from a to b
}
export interface GuideAttack {
  name: string; tip: string; tell: string; hit: string; dodge: 'jump' | 'away' | 'mash';
  zone: number[] | null;   // the warning's rect, in stage tiles
  boss?: (u: number) => Obj;   // fields over the boss's own (where it goes)
  hz?: (u: number) => Obj[];   // what it throws, drawn by the boss's own art
  fx?: (S: Stage, u: number) => void;
  shown?: (b: Obj) => boolean;   // a surprise: listed only once this is true (the Warden's archers, once they're out)
}
export interface BossGuide {
  icons: readonly string[];   // its pickups
  look: Obj;   // the boss's own fields on a stage (w, h, maybe y)
  stunned: string;   // the state it looks stunned in
  stunAnim(S: Stage): string;   // the STUN card; returns its caption
  attacks: GuideAttack[];
}
const ITEM_TIP: Record<string, string> = {
  heart: 'HEART: one more life', boots: 'BOOTS: faster, for 5s', shield: 'SHIELD: blocks one hit',
  feather: 'FEATHER: double jump, 8s', candle: 'CANDLE: more light, 9s', laser: 'LAZER: ↓ fires when aimed',
  fake: 'PURPLE ONES BITE',
};
function stage(L: Level, x0: number, y0: number, t: number, script: (S: Stage) => string): string {
  const id = L.guide!.bossId, a = BOSS_ART[id], g = a.guide!, A = AREAS[areaOf(L.idx)];
  R(x0, y0, SW, SH, '#0c080c'); R(x0 + PX, y0 + PX, SW - 2 * PX, SH - 2 * PX, A.brick);
  R(x0 + PX, y0 + FL * TILE, SW - 2 * PX, SH - FL * TILE - PX, A.stone[1]); R(x0 + PX, y0 + FL * TILE, SW - 2 * PX, PX, A.top[1]);
  G.save();
  G.translate(x0, y0);
  const S: Stage = {
    W: SW / TILE, FL, t, D,
    boss(o = {}) {
      const b: Obj = { id, face: -1, state: 'idle', st: 1, tellFor: 1, inv: 0, ...g.look, ...o };
      if (b.x === undefined) b.x = SW / TILE - 1.2 - b.w;
      if (b.y === undefined) b.y = FL - b.h;
      const hz = (o.hz || []).map((h: Obj) => ({ ...h, boss: b }));
      const fake = { t, hz, blocks: [], dark: 0, g: 1, marks: [], pickups: [], bosses: [b], player: null } as unknown as Level;
      if (o.blink) { if (ui.save.calm) G.alpha = 0.6; else if (Math.floor(t * 12) % 2) return b; }
      a.draw(b, fake, t, D);
      if (a.lit) a.lit(b, fake, t, D);
      G.alpha = 1;
      return b;
    },
    knight(x, o = {}) {
      const feet = o.feet ?? FL;
      drawPlayer({ x: x - 0.4, y: feet - 0.9, w: 0.8, h: 0.9, face: o.face ?? 1, vx: o.vx ?? 0, grounded: feet >= FL, shield: !!o.shield, hurtT: o.hurt || 0 }, { g: 1, invert: false, t });
    },
    mark(x, y, w, h, k) { drawMark({ x, y, w, h, t: k, dur: 1 }); },
    icon(type, x, y, fake) { drawIcon(type, x * TILE, y * TILE, !!fake); },
    say(str, x, y, col) { text(str, x * TILE, y * TILE, 13, col || C.text, 'center', null, '#0a080c'); },
    spikes(x0s, x1s) {
      for (let x = sn(x0s * TILE); x + 14 <= x1s * TILE; x += 16) for (let j = 0; j < 7; j++) R(x + 7 - j, FL * TILE - 14 + j * 2, j * 2 + 2, 2, j < 2 ? '#e8dcc0' : '#c8bca8');
    },
    arc: (u, a0, b0, h) => (u <= a0 || u >= b0 ? 0 : h * Math.sin((Math.PI * (u - a0)) / (b0 - a0))),
  };
  const cap = script(S);
  G.restore();
  return cap;
}
// the STRIKE card: the same for every boss
function strikeCard(S: Stage, g: BossGuide): string {
  const u = S.t % 3.8, bx = S.W - 1.2 - g.look.w, hit = u >= 2.4 && u < 3;
  S.boss({ state: g.stunned, blink: hit });
  const kx = u < 1 ? lerp(1.5, bx - 0.5, Math.min(1, u)) : u < 2.4 ? bx - 0.5 : bx - 0.5 - Math.min(1, (u - 2.4) / 0.4) * 1.6;
  S.knight(kx, { vx: u < 1 ? 4 : 0, feet: FL - S.arc(u, 2.4, 2.9, 0.8) });
  if (u >= 1.1 && u < 2.6) ['←', '↑', '→'].forEach((k, i) => {
    const x = SW / 2 - 56 + i * 38, done = Math.floor((u - 1.2) / 0.4);
    panel(x, 8, 32, 28, i === done); text(k, x + 16, 22, 15, i < done ? C.dim : C.text);
  });
  if (u >= 2.4 && u < 3.4) S.say('HIT!', bx + g.look.w / 2, FL - g.look.h - 0.5, C.portal);
  const left = u < 2.4 ? 6 : 5;   // its health: one notch of six drains
  for (let i = 0; i < 6; i++) R(10 + i * 14, 10, 12, 8, i < left ? C.danger : '#3a1418');
  return u < 1 ? 'Stunned? Walk into it.' : 'Press the arrows in order.';
}
// the DODGE card: one attack at a time, its warning filling, then the hit, then you clear of it
function attackCard(S: Stage, g: BossGuide): string {
  const n = Math.floor(S.t / 2.8) % g.attacks.length, a = g.attacks[n], u = S.t % 2.8, tell = u < 1.1, hit = u >= 1.1 && u < 1.75;
  S.boss({ state: tell ? a.tell : hit ? a.hit : 'idle', st: tell ? u : u - 1.1, tellFor: 1.1, ...(a.boss ? a.boss(u) : {}), hz: a.hz ? a.hz(u) : [] });
  if (a.zone && u < 1.75) S.mark(a.zone[0], a.zone[1], a.zone[2], a.zone[3], tell ? u / 1.1 : 1);
  if (a.fx) a.fx(S, u);
  let kx = 4, feet = FL, vx = 0;
  if (a.dodge === 'jump') feet = FL - S.arc(u, 0.8, 1.8, 1.6);
  else if (a.dodge === 'away') { const k = Math.min(1, Math.max(0, (u - 0.3) / 0.5)) - Math.min(1, Math.max(0, (u - 2.1) / 0.5)); kx = 4 - 2.4 * k; vx = u > 0.3 && u < 0.8 ? -4 : u > 2.1 && u < 2.6 ? 4 : 0; }
  else if (u >= 1.1 && u < 2) { feet = FL - 0.5; S.say('↑', kx, FL - 2, ui.save.calm || Math.floor(u * 8) % 2 ? C.portal : C.text); }   // grabbed: mash
  S.knight(kx, { feet, vx, face: a.dodge === 'away' && vx < 0 ? -1 : 1 });
  g.attacks.forEach((_, i) => R(10 + i * 10, SH - 8, 6, 4, i === n ? C.portal : '#4a4352'));
  return `${a.name}: ${a.tip}`;
}
// the ITEMS card: you pick each one up and it does its thing; the last one is a purple fake
function itemCard(S: Stage, g: BossGuide): string {
  const list = [...g.icons, 'fake'], type = list[Math.floor(S.t / 2.8) % list.length], u = S.t % 2.8, took = u > 1, ix = 7;
  const kx0 = lerp(2, ix, Math.min(1, u)), fake = type === 'fake';
  if (!took) S.icon(fake ? 'heart' : type, ix, FL - 0.5 + Math.round(Math.sin(u * 6)) * 0.03, fake);
  let kx = kx0, feet = FL, vx = u < 1 ? 5 : 0, shield = false, hurt = 0;
  if (took && type === 'boots') { kx = ix + (u - 1) * 3.4; vx = 12; if (u < 2.6) for (let i = 0; i < 3; i++) R(sn((kx - 1.2 - i * 0.5) * TILE), sn((FL - 0.3 - i * 0.25) * TILE), 12, PX, '#e8dcc0'); }
  if (took && type === 'feather') {   // a jump, and at its top another one
    const k = Math.min(1, Math.max(0, (u - 1.4) / 0.9));
    feet = FL - (u < 1.4 ? S.arc(u, 1.1, 1.7, 1.2) : 1.2 * (1 - k) + 1.2 * Math.sin(Math.PI * k));
    if (u > 1.4 && u < 1.6) R(sn(kx * TILE) - 8, sn(feet * TILE), 16, PX, '#e8dcc0');
  }
  if (took && type === 'shield') {
    shield = u < 1.9;
    const cx = lerp(S.W, kx + 0.5, Math.min(1, (u - 1.2) / 0.7));   // a skull flies in and pops on the barrier
    if (u > 1.2 && u < 1.9) { S.D.disc(cx, FL - 0.45, 5, '#0c080c'); S.D.disc(cx, FL - 0.45, 4, '#e8dcc0'); }
    if (u >= 1.9 && u < 2.3) S.say('BLOCKED!', kx, FL - 1.6, '#9ad8ff');
  }
  if (took && type === 'heart') S.say('+1 LIFE', kx, FL - 1.4 - (u - 1) * 0.6, C.portal);
  if (took && type === 'candle') {   // the dark, and the light round you growing
    const rr = (1.2 + Math.min(1, (u - 1) / 0.6) * 1.6) * TILE, cx = kx * TILE, cy = (FL - 0.45) * TILE;
    for (let y = PX; y < SH - PX; y += PX) { const d = y - cy, hw = Math.abs(d) < rr ? Math.sqrt(rr * rr - d * d) : 0; R(PX, y, Math.max(0, sn(cx - hw) - PX), PX, 'rgba(5,5,14,0.85)'); R(sn(cx + hw), y, Math.max(0, SW - PX - sn(cx + hw)), PX, 'rgba(5,5,14,0.85)'); }
  }
  if (took && type === 'laser') {   // the aim sweeps up, then it fires
    const ang = -Math.PI / 2 + Math.sin((u - 1) * 3) * 0.9, ox = kx, oy = FL - 0.6, beam = u > 2 && u < 2.4;
    for (let d = 0.5; d < 6; d += beam ? 0.15 : 0.5) {
      const x = ox + Math.cos(ang) * d, y = oy + Math.sin(ang) * d;
      if (y < 0.2 || x < 0.2 || x > S.W - 0.2) break;   // it stays on its stage
      R(sn(x * TILE) - 2, sn(y * TILE) - 2, beam ? 8 : 4, beam ? 8 : 4, '#ff5a8a');
    }
  }
  if (took && fake) { hurt = Math.max(0, 1.6 - (u - 1)); if (u < 1.6) S.say('IT BIT YOU', kx, FL - 1.5, C.danger); }
  S.knight(kx, { feet, vx, shield, hurt });
  return ITEM_TIP[type] || type;
}
function drawGuide(L: Level): void {
  const g = L.guide!, info = BOSS_ART[g.bossId]?.guide;
  G.fill(0, 0, VW, VH, 'rgba(10,8,12,0.86)');
  panel(30, 6, 900, 528);
  text(g.name, VW / 2, 32, 32, C.portal, 'center', null, '#2a0a0a');
  text('HOW TO FIGHT · 5 LIVES · 3 PHASES', VW / 2, 62, 16, C.dim);
  if (info) {
    const boss = L.bosses.find((q) => !q.dead) || L.bosses[0], g2 = { ...info, attacks: info.attacks.filter((a) => !a.shown || (boss && a.shown(boss))) };
    const card = (x: number, y: number, title: string, col: string, script: (S: Stage) => string): void => {
      panel(x, y, 424, 200);
      text(title, x + 14, y + 15, 15, col, 'left');
      const lines = [''];   // the caption, on two lines if it needs them
      for (const w of stage(L, x + 12, y + 28, g.t, script).split(' ')) {
        const l = lines[lines.length - 1];
        if (l && G.measure(`${l} ${w}`, 32) > SW + 4) lines.push(w); else lines[lines.length - 1] = l ? `${l} ${w}` : w;
      }
      lines.forEach((l, i) => text(l, x + 212, y + (lines.length > 1 ? 170 + i * 19 : 179), 15, C.text));
    };
    card(46, 80, '1. STUN IT', C.portal, (S) => info.stunAnim(S));
    card(490, 80, '2. STRIKE', C.flag, (S) => strikeCard(S, info));
    card(46, 284, '3. DODGE', C.danger, (S) => attackCard(S, g2));
    card(490, 284, 'PICKUPS', '#9ad8ff', (S) => itemCard(S, info));
  }
  const ok = GUIDE_OK_BTN, ready = g.t > GUIDE_GRACE;
  panel(ok.x, ok.y, ok.w, ok.h, ready);
  text(g.first ? 'FIGHT' : 'RESUME', ok.x + ok.w / 2, ok.y + ok.h / 2, 16, ready ? C.portal : C.dim);
  const [h1, h2] = ui.padCount() ? ['A continue', 'H guide anytime'] : ui.touchShown() ? ['tap to continue', 'tap GUIDE anytime'] : ['SPACE / ENTER continue', 'H guide anytime'];
  text(h1, ok.x - 16, ok.y + ok.h / 2, 13, C.dim, 'right');
  text(h2, ok.x + ok.w + 16, ok.y + ok.h / 2, 13, C.dim, 'left');
}

// ---- the level
export function drawLevel(L: Level): void {
  const { save, admin, game } = ui;
  const t = L.t, n = areaOf(L.idx);
  // reduce flashing: the lights-out flicker becomes a half-dim reveal instead of black/bright/black
  if (L.dark) { L.lastDark = L.dark; L.lastDarkT = L.t; }
  const darkR = L.dark || (save.calm && L.lastDark && L.t - L.lastDarkT < 0.4 ? L.lastDark : 0);
  // Rust draws the world (render.rs) in four layers; the pieces that live in TS go in between, in this order
  const shake = L.shakeT > 0 && !save.calm, sx = shake ? sn((Math.random() - 0.5) * L.shakeMag * TILE) : 0, sy = shake ? sn((Math.random() - 0.5) * L.shakeMag * TILE) : 0;
  const { v, ends } = buildWorldVerts(L, n, save.calm, darkR, L.dark ? 1 : 0.55);
  const layer = (i: number): void => G.verts(v.subarray(i ? ends[i - 1] : 0, ends[i]), L.view.mirror, L.view.flip, sx, sy);
  if (L.zoom > 0 || L.cam) zoomIn(L);
  G.save();
  G.translate(sx, sy);
  if (L.view.mirror) { G.translate(VW, 0); G.scale(-1, 1); }
  if (L.view.flip) { G.translate(0, VH); G.scale(1, -1); }
  layer(0); // the wall, decor, flags, portals, spikes, ladders, blocks, pads, buttons, saws
  for (const b of L.bosses) drawBoss(b, L, t);
  if (L.mobs.length || L.hz.some((h) => h.mobArrow)) drawMobs(L, D);
  layer(1); // lasers
  // level text sits above blocks with a dark outline so gates/ceilings never cut it off
  for (const tx of L.texts) text(tx.str, tx.x * TILE, tx.y * TILE, 18, AREAS[n].text, 'left', null, '#0a080c');
  layer(2); // the chain, the knights
  for (const f of fxs) drawFx(f.name, f.t, f.x, f.y);
  layer(3); // particles, the darkness
  for (const b of L.bosses) drawBossLit(b, L, t);
  for (const m of L.marks) drawMark(m);
  for (const k of L.pickups) drawPickup(k);
  drawLazer(L);
  for (const b of L.bubbles) drawBubble(b, L);
  G.restore();
  G.zoom();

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
    if (boss.note) text(boss.note, VW / 2, by + 30, 15, C.portal, 'center', null, '#0a080c'); // under the bar, e.g. the Mimic's GOLD 2/3
  }
  if (L.lives > 0 || (boss && L.mode.players === 1)) { // lives as hearts, then what you're carrying and for how long
    const p = L.players[0], hy = barH + 18;
    for (let i = 0; i < L.lives; i++) drawIcon('heart', 22 + i * 24, hy);
    let ix = 34 + Math.max(1, L.lives) * 24;
    const pow = (type: string, sec: number, col?: string): void => { drawIcon(type, ix, hy); if (sec) text(String(Math.ceil(sec)), ix + 16, hy + 1, 12, col || C.text, 'left', null, '#0a080c'); ix += sec ? 44 : 28; };
    if (p.shield) pow('shield', 0);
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
  if (L.gameOver) drawGameOver(L);
  if (game.message) {
    const m = game.message, a = clamp((1.6 - m.t) / 0.3, 0, 1);
    G.alpha = a; text(m.text, VW / 2, L.qte ? VH - 60 : barH + 60, 26, C.danger, 'center', null, '#0a080c'); G.alpha = 1;
  }
  G.fill(0, VH - 28, VW, 28, 'rgba(10,8,12,0.8)');
  const hint = ui.padCount() ? 'stick move · A jump · Y restart · start levels' : ui.touchShown() && !two ? '◀ ▶ move · ▲ jump · R restart · ESC levels' : boss && !two ? '← → move · space jump · R restart · esc levels' : `${two ? 'P1 A D W · P2 ← → ↑' : '← → move · space jump'} · R restart · esc levels · M mute`;
  if (boss && !two) {
    text(hint, 14, VH - 14, 12, 'rgba(232,220,192,0.7)', 'left');
    R(GUIDE_BTN.x, GUIDE_BTN.y, GUIDE_BTN.w, GUIDE_BTN.h, '#2a2430');
    R(GUIDE_BTN.x, GUIDE_BTN.y, GUIDE_BTN.w, PX, '#6d6578');
    text('GUIDE [H]', GUIDE_BTN.x + GUIDE_BTN.w / 2, GUIDE_BTN.y + GUIDE_BTN.h / 2, 12, C.portal);
  } else {
    text(hint, VW / 2, VH - 14, 12, 'rgba(232,220,192,0.7)');
  }
  const tags = [admin.unlock && 'N skip', admin.god && 'GOD', admin.speed !== 1 && `${admin.speed}x`].filter(Boolean);
  if (tags.length) text(`ADMIN: ${tags.join(' · ')}`, VW - 10, barH + 16, 12, C.danger, 'right');
  if (L.guide) drawGuide(L);
}
