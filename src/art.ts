// Cached pixel art: the four areas' walls and block tiles, saw frames and the pixelfx sheets, painted once and packed
// into the texture array (gfx.ts). Rust draws from the same entries (see artTable()).
import { FX_DATA } from './fx-data';
import { ATLAS, type AtlasEntry, type Gfx, LH, LW, PX } from './gfx';
import type { Area } from './types';

// ---- small offscreen painter for cached art
const HEX: Record<string, number[]> = {};
const hex = (h: string): number[] =>
  HEX[h] || (HEX[h] = (() => {
    let s = h.slice(1);
    if (s.length === 3) s = [...s].map((c) => c + c).join('');
    return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
  })());
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
export const dith = (x: number, y: number): number => BAYER[(y & 3) * 4 + (x & 3)];
export const hash = (x: number, y: number): number => {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bd1e995;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export interface Painter {
  W: number;
  H: number;
  px(x: number, y: number, col: string | number[], a?: number): void;
  add(x: number, y: number, col: string, k: number): void;
  rect(x: number, y: number, w: number, h: number, col: string, a?: number): void;
  disc(cx: number, cy: number, rr: number, col: string, a?: number): void;
  glow(cx: number, cy: number, rr: number, col: string, k?: number): void;
}
export function paint(W: number, H: number, fn: (c: Painter) => void): HTMLCanvasElement {
  const d = new Float32Array(W * H * 4);
  const c: Painter = {
    W,
    H,
    px(x, y, col, a = 1) {
      x = Math.round(x);
      y = Math.round(y);
      if (x < 0 || y < 0 || x >= W || y >= H || a <= 0) return;
      const [cr, cg, cb] = typeof col === 'string' ? hex(col) : col, i = (y * W + x) * 4, da = d[i + 3], oa = a + da * (1 - a);
      d[i] = (cr * a + d[i] * da * (1 - a)) / oa;
      d[i + 1] = (cg * a + d[i + 1] * da * (1 - a)) / oa;
      d[i + 2] = (cb * a + d[i + 2] * da * (1 - a)) / oa;
      d[i + 3] = oa;
    },
    add(x, y, col, k) {
      x = Math.round(x);
      y = Math.round(y);
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const [cr, cg, cb] = hex(col), i = (y * W + x) * 4;
      d[i] += cr * k;
      d[i + 1] += cg * k;
      d[i + 2] += cb * k;
    },
    rect(x, y, w, h, col, a = 1) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) c.px(x + i, y + j, col, a);
    },
    disc(cx, cy, rr, col, a = 1) {
      for (let y = -rr; y <= rr; y++) for (let x = -rr; x <= rr; x++) if (x * x + y * y <= rr * rr + rr * 0.6) c.px(cx + x, cy + y, col, a);
    },
    glow(cx, cy, rr, col, k = 0.5) {
      for (let y = -rr; y <= rr; y++) {
        for (let x = -rr; x <= rr; x++) {
          const f = 1 - Math.hypot(x, y) / rr;
          if (f > 0) c.add(cx + x, cy + y, col, k * f * f);
        }
      }
    },
  };
  fn(c);
  const cvs = document.createElement('canvas');
  cvs.width = W;
  cvs.height = H;
  const g = cvs.getContext('2d')!, img = g.createImageData(W, H);
  for (let i = 0; i < d.length; i += 4) {
    img.data[i] = d[i];
    img.data[i + 1] = d[i + 1];
    img.data[i + 2] = d[i + 2];
    img.data[i + 3] = d[i + 3] * 255;
  }
  g.putImageData(img, 0, 0);
  return cvs;
}

// ---- the four areas of the descent, ten levels each (all three courses)
export const AREAS: Area[] = [
  { name: 'THE UPPER HALLS', mortar: '#16121c', brick: '#2a2333', brickHi: '#352c40', stone: ['#2a2430', '#4a4352', '#6d6578'], top: ['#4f7a3a', '#6b9a48'], text: '#d8ccb0', title: '#ffae35' },
  { name: 'THE CRYPT', mortar: '#0e0e16', brick: '#1c1c28', brickHi: '#242434', stone: ['#1e1e2a', '#3a3a4c', '#58586e'], top: ['#b8b4a0', '#d8d4c0'], text: '#c8d0e0', title: '#9bdcff' },
  { name: 'THE FLOODED DEPTHS', mortar: '#08141a', brick: '#11262c', brickHi: '#173238', stone: ['#14282e', '#2a4a50', '#4a7076'], top: ['#3aa890', '#6ae0c0'], text: '#c0f0e0', title: '#6ae0c0' },
  { name: 'THE MOLTEN CORE', mortar: '#0a0606', brick: '#1a1110', brickHi: '#221614', stone: ['#1a1414', '#3a2a28', '#5a4038'], top: ['#ff5a1a', '#ffb43a'], text: '#ffd8b0', title: '#ffe27a' },
];
export const areaOf = (idx: number): number => Math.min(AREAS.length - 1, Math.floor(idx / 10));

// the wall behind everything: bricks plus each area's set dressing
function paintBg(n: number): HTMLCanvasElement {
  const A = AREAS[n];
  return paint(LW, LH, (c) => {
    c.rect(0, 0, c.W, c.H, A.mortar);
    for (let y = 0; y < c.H; y += 8) {
      for (let x = (y / 8) % 2 ? -8 : 0; x < c.W; x += 16) {
        c.rect(x + 1, y + 1, 15, 7, A.brick);
        c.rect(x + 1, y + 1, 15, 1, A.brickHi);
        if (hash(x, y) < 0.12) c.rect(x + 3, y + 3, 10, 3, A.mortar, 0.5); // a worn brick
      }
    }
    if (n === 1) { // crypt: cracks, skull niches, hanging chains, cobwebs
      for (const [x0, y0] of [[120, 20], [330, 60], [40, 150]]) {
        let x = x0;
        for (let y = y0; y < y0 + 30; y++) {
          x += Math.round(hash(x, y) * 2 - 1);
          c.px(x, y, '#08080e');
        }
      }
      for (const nx of [95, 255, 395]) {
        c.rect(nx - 6, 98, 13, 11, '#08080e');
        c.rect(nx - 4, 100, 9, 7, '#a8a490');
        c.rect(nx - 3, 102, 2, 2, '#08080e');
        c.rect(nx + 1, 102, 2, 2, '#08080e');
        c.rect(nx - 2, 106, 5, 1, '#78745e');
      }
      for (const [cx, len] of [[180, 50], [300, 34], [450, 60]]) for (let y = 0; y < len; y += 3) c.rect(cx + ((y / 3) % 2), y, 2, 2, '#3a3a4c');
      for (const [ox, sx] of [[0, 1], [c.W - 1, -1]]) {
        for (let k = 0; k < 18; k++) {
          c.px(ox + sx * k, k, '#c8d0e0', 0.3);
          c.px(ox + sx * k, 0, '#c8d0e0', 0.2);
          c.px(ox, k, '#c8d0e0', 0.2);
          if (k % 6 === 0) for (let j = 0; j < k; j++) c.px(ox + sx * j, k, '#c8d0e0', 0.15);
        }
      }
    }
    if (n === 2) { // flooded: water stains running down, a waterline, still water in the lower third
      for (let x = 0; x < c.W; x++) {
        const run = hash(x, 7) < 0.08 ? 20 + hash(x, 9) * 40 : 0;
        for (let y = 0; y < run; y++) c.px(x, y + 9, '#2a5a58', 0.35 * (1 - y / run));
      }
      for (let y = 170; y < c.H; y++) {
        for (let x = 0; x < c.W; x++) c.px(x, y, y === 170 ? '#4aa0a0' : (y - 170) % 6 === 0 && hash(x >> 3, y) < 0.4 ? '#2a6a70' : '#103a44', y === 170 ? 0.8 : 0.6);
      }
      for (const [x, y, col] of [[150, 150, '#6ae0c0'], [395, 160, '#9a8cff'], [60, 162, '#6ae0c0']] as const) {
        c.glow(x, y, 18, col, 0.3);
        for (let k = 0; k < 3; k++) {
          const h = 7 - k * 2;
          for (let j = 0; j < h; j++) c.rect(x - 4 + k * 4, y - j, 2, 1, j > h - 3 ? '#ffffff' : col);
        }
      }
    }
    if (n === 3) { // molten: lava falls far back, glowing cracks, heat from below
      for (const lx of [60, 300]) {
        for (let y = 0; y < c.H; y++) {
          for (let i = 0; i < 9; i++) {
            const k = dith(lx + i, y) < 0.5 + 0.3 * Math.sin((y + i * 3) / 5) ? '#ff8a2a' : '#c8401a';
            c.px(lx + i, y, i === 0 || i === 8 ? '#701a14' : k, 0.55);
          }
        }
      }
      for (let y = 120; y < c.H; y++) for (let x = 0; x < c.W; x++) if (dith(x, y) < (y - 120) / 220) c.add(x, y, '#ff4a10', 0.15);
      for (const [x0, y0] of [[140, 30], [400, 40], [230, 90], [20, 60]]) {
        let x = x0;
        for (let y = y0; y < y0 + 40; y++) {
          x += Math.round(hash(x, y) * 2 - 1);
          c.px(x, y, '#ff6a1a');
          c.add(x + 1, y, '#ff4a10', 0.2);
          c.add(x - 1, y, '#ff4a10', 0.2);
        }
      }
    }
  });
}
// block faces: a repeating brick tile, and a ragged top edge (moss, bone, algae, lava) per area
function paintTiles(n: number): { face: HTMLCanvasElement; top: HTMLCanvasElement } {
  const A = AREAS[n], [base, mid, hi] = A.stone;
  const face = paint(28, 14, (c) => {
    c.rect(0, 0, 28, 14, base);
    for (const j of [0, 7]) {
      for (const i of j ? [7, 21] : [0, 14]) {
        for (let k = 1; k < 14; k++) {
          const x = (i + k) % 28;
          c.rect(x, j + 1, 1, 6, mid);
          c.px(x, j + 1, hi);
          if (n === 3 && k > 3 && k < 8 && hash(i, j) < 0.5) c.px(x, j + 4, '#ff6a1a');
          if (n === 2 && k === 2) c.px(x, j + 2, '#9bf0e0', 0.5);
        }
      }
    }
  });
  const top = paint(60, 5, (c) => {
    for (let i = 0; i < 60; i++) {
      const t = hash(i, n + 1);
      c.px(i, 0, A.top[t < 0.5 ? 0 : 1]);
      if (t < 0.3) c.px(i, 1, A.top[0]);
      if (n === 1 && t > 0.85) c.rect(i, 1, 1, 3, A.top[1]);
      if (n === 2 && t > 0.9) c.rect(i, 1, 1, 4, '#6ae0c0', 0.7);
    }
  });
  return { face, top };
}
// saws: pre-painted frames per radius, 8 steps through one tooth
function paintSaw(rpx: number, step: number): HTMLCanvasElement {
  const S = 2 * (rpx + 4);
  return paint(S, S, (c) => {
    const cx = S / 2, rot = (step / 8) * ((Math.PI * 2) / 10);
    for (let y = -rpx - 3; y <= rpx + 3; y++) {
      for (let x = -rpx - 3; x <= rpx + 3; x++) {
        const d = Math.hypot(x, y), a = Math.atan2(y, x) + rot, f = ((((a / (Math.PI * 2)) * 10) % 1) + 1) % 1, tooth = rpx + (f < 0.5 ? 3 * (1 - f * 2) : 0);
        if (d <= tooth) c.px(cx + x, cx + y, d > rpx - 1 ? '#d8b088' : x + y < 0 ? '#a8754f' : '#6e4a36');
      }
    }
    c.disc(cx, cx, Math.max(1, Math.round(rpx * 0.3)), '#2a1a14');
    c.px(cx - 1, cx - 1, '#c83a2a');
  });
}

// spikes: one sprite per width (art px), height (rows, as it pops out) and direction, the same pixels draw.ts's
// row-by-row spike gives, so a spike is one quad. The base row is included; the sprite's top is the spike's top. Two
// spare columns on the right: odd widths spill a pixel past their own width there, as the rows did.
export const SPIKE_W = 32, SPIKE_H = 9;
function paintSpike(wpx: number, hgt: number, up: boolean): HTMLCanvasElement {
  const sn = (v: number): number => Math.round(v / PX) * PX;
  return paint(wpx + 2, hgt, (c) => {
    // R() in VW units relative to the spike's top-left, then into art pixels
    const R = (x: number, y: number, w: number, h: number, col: string): void => {
      const x0 = sn(x), y0 = sn(y), x1 = Math.max(x0 + PX, sn(x + w)), y1 = Math.max(y0 + PX, sn(y + h));
      c.rect(x0 / PX, y0 / PX, (x1 - x0) / PX, (y1 - y0) / PX, col);
    };
    const x1 = wpx * PX, mid = sn(x1 / 2), half = x1 / 2 - PX, y0 = up ? hgt * PX : 0;
    for (let j = 0; j < hgt; j++) {
      const hw = sn((half * (j + 1)) / hgt), yy = up ? y0 - (hgt - j) * PX : y0 + (hgt - j - 1) * PX;
      R(mid - hw, yy, hw, PX, '#f4ecd8'); R(mid, yy, PX, PX, '#d8ccb0'); R(mid + PX, yy, hw, PX, '#9a8c70');
    }
    R(PX, up ? y0 - PX : y0, x1 - 2 * PX, PX, '#5a5048');
  });
}

// ---- the atlas: shelves in ATLAS x ATLAS layers
const FX_USED = ['portal', 'portal-hot', 'poof', 'torch', 'torch-blue', 'torch-green', 'bat', 'brazier'];
const SAW_MAX = 32; // radii up to this (art px) are painted up front; bigger ones on first use
export const art = {
  bg: [] as AtlasEntry[],
  face: [] as AtlasEntry[],
  top: [] as AtlasEntry[],
  fx: {} as Record<string, AtlasEntry>,
  saws: new Map<number, AtlasEntry[]>(),
  spikes: [] as AtlasEntry[], // [((wpx - 1) * SPIKE_H + hgt - 1) * 2 + (up ? 0 : 1)]
};
let gfx: Gfx | null = null;
let shelf = { layer: 0, x: 0, y: 0, h: 0 };
function place(w: number, h: number): AtlasEntry {
  if (shelf.x + w > ATLAS) shelf = { layer: shelf.layer, x: 0, y: shelf.y + shelf.h + 1, h: 0 };
  if (shelf.y + h > ATLAS) shelf = { layer: shelf.layer + 1, x: 0, y: 0, h: 0 };
  const e = { layer: shelf.layer, x: shelf.x, y: shelf.y, w, h };
  shelf.x += w + 1;
  shelf.h = Math.max(shelf.h, h);
  return e;
}

const loadImage = (src: string): Promise<HTMLImageElement> =>
  new Promise((ok, fail) => {
    const im = new Image();
    im.onload = () => ok(im);
    im.onerror = () => fail(new Error('could not load ' + src));
    im.src = src;
  });

// paint and load everything, then pack it (tallest first) and upload it
export async function buildArt(g: Gfx): Promise<void> {
  gfx = g;
  const base = import.meta.env.BASE_URL;
  const imgs = await Promise.all(FX_USED.map((n) => loadImage(`${base}assets/fx/${n}.png`)));
  const jobs: Array<{ src: TexImageSource; w: number; h: number; put: (e: AtlasEntry) => void }> = [];
  FX_USED.forEach((n, i) => jobs.push({ src: imgs[i], w: imgs[i].naturalWidth, h: imgs[i].naturalHeight, put: (e) => { art.fx[n] = e; } }));
  AREAS.forEach((_, n) => {
    const bg = paintBg(n), t = paintTiles(n);
    jobs.push({ src: bg, w: bg.width, h: bg.height, put: (e) => { art.bg[n] = e; } });
    jobs.push({ src: t.face, w: t.face.width, h: t.face.height, put: (e) => { art.face[n] = e; } });
    jobs.push({ src: t.top, w: t.top.width, h: t.top.height, put: (e) => { art.top[n] = e; } });
  });
  for (let w = 1; w <= SPIKE_W; w++) {
    for (let hgt = 1; hgt <= SPIKE_H; hgt++) {
      for (const up of [true, false]) {
        const c = paintSpike(w, hgt, up), i = ((w - 1) * SPIKE_H + hgt - 1) * 2 + (up ? 0 : 1);
        jobs.push({ src: c, w: c.width, h: c.height, put: (e) => { art.spikes[i] = e; } });
      }
    }
  }
  for (let r = 3; r <= SAW_MAX; r++) {
    const frames: AtlasEntry[] = [];
    art.saws.set(r, frames);
    for (let s = 0; s < 8; s++) {
      const c = paintSaw(r, s);
      jobs.push({ src: c, w: c.width, h: c.height, put: (e) => { frames[s] = e; } });
    }
  }
  jobs.sort((a, b) => b.h - a.h);
  const placed = jobs.map((j) => place(j.w, j.h));
  g.allocAtlas(shelf.layer + 2); // one spare layer for saws painted later
  jobs.forEach((j, i) => {
    j.put(placed[i]);
    g.upload(placed[i], j.src);
  });
}

// a saw's frames for a radius (art px), painting bigger ones on first use
export function sawFrames(rpx: number): AtlasEntry[] {
  let f = art.saws.get(rpx);
  if (!f) {
    f = [];
    for (let s = 0; s < 8; s++) {
      const c = paintSaw(rpx, s), e = place(c.width, c.height);
      gfx!.upload(e, c);
      f.push(e);
    }
    art.saws.set(rpx, f);
  }
  return f;
}

export { FX_DATA };
