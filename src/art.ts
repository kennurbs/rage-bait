// Cached pixel art: the four areas' walls and block tiles, saw frames and the pixelfx sheets, painted once and packed
// into the texture array (gfx.ts). Rust draws from the same entries (see artTable()).
import { FX_DATA } from './fx-data';
import { ATLAS, type AtlasEntry, type Gfx, LH, LW, PX, sn } from './gfx';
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

// ---- single-player winding-path map waypoints (art px: 480x270, 10 nodes per area)
export const MAP_NODES: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [[48, 214], [112, 196], [92, 146], [166, 158], [198, 108], [262, 88], [322, 118], [306, 180], [382, 156], [428, 94]],
  [[52, 92], [114, 118], [84, 174], [156, 206], [218, 168], [202, 108], [274, 92], [334, 134], [320, 196], [418, 168]],
  [[50, 198], [116, 162], [102, 104], [176, 94], [218, 148], [186, 204], [268, 202], [312, 146], [372, 108], [428, 144]],
  [[48, 208], [104, 160], [164, 190], [198, 128], [140, 88], [228, 80], [292, 120], [274, 186], [358, 174], [424, 100]],
];
const MAP_ENTRY: ReadonlyArray<readonly [number, number]> = [[14, 224], [14, 82], [14, 208], [14, 216]];
const SAW_NODE_IDX: ReadonlyArray<readonly [number, number]> = [[3, 5], [0, 6], [3, 8], [1, 5]];
export const MAP_SAWS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = SAW_NODE_IDX.map((pair, a) =>
  pair.map((ni) => [MAP_NODES[a][ni][0], MAP_NODES[a][ni][1] + 22] as const)
);

export function mapCurve(area: number, seg: number, u: number): [number, number] {
  const nodes = MAP_NODES[area], entry = MAP_ENTRY[area];
  const p1 = seg < 0 ? entry : nodes[seg];
  const p2 = seg < 0 ? nodes[0] : nodes[Math.min(nodes.length - 1, seg + 1)];
  const p0 = seg <= 0 ? entry : nodes[seg - 1];
  const p3 = seg < 0 ? nodes[1] : seg + 2 < nodes.length ? nodes[seg + 2] : nodes[nodes.length - 1];
  const u2 = u * u, u3 = u2 * u;
  const cr = (a: number, b: number, c: number, d: number): number =>
    0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
  return [cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])];
}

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
    if (n === 3) { // molten: glowing cracks, heat from below (no lava falls: in the Mimic's arena they're a hazard)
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
// isometric winding fortress causeway for single-player level select, themed per area
function paintMap(n: number): HTMLCanvasElement {
  const A = AREAS[n], nodes = MAP_NODES[n];
  return paint(LW, LH, (c) => {
    // 1. area-matched backdrop
    if (n === 0) {
      for (let y = 0; y < 96; y++) {
        const k = y / 96;
        for (let x = 0; x < LW; x++) {
          const band = k + (dith(x, y) - 0.5) * 0.2;
          c.px(x, y, band < 0.35 ? '#0b0918' : band < 0.7 ? '#1a132e' : '#281c3c');
          if (y < 76 && hash(x, y) < 0.008) c.px(x, y, hash(x + 7, y) < 0.3 ? '#ffe8b0' : '#d8d8f0', 0.85);
        }
      }
      c.glow(392, 48, 28, '#ffe8b0', 0.22);
      c.disc(392, 48, 13, '#efe6c8');
      c.disc(388, 45, 3, '#cbc0a0'); c.disc(396, 52, 2, '#cbc0a0'); c.disc(395, 43, 1, '#cbc0a0');
      for (let x = 0; x < LW; x += 6) {
        const h = 14 + Math.round(hash(x, 11) * 18) + (x % 18 === 0 ? 8 : 0);
        c.rect(x, 96 - h, 6, h, '#120e20');
      }
      c.rect(0, 96, LW, LH - 96, '#050408');
      for (let y = 96; y < LH; y += 8) {
        const fade = Math.max(0, 1 - (y - 96) / 110);
        if (fade <= 0) break;
        for (let x = (y / 8) % 2 ? -8 : 0; x < LW; x += 16) {
          c.rect(x + 1, y + 1, 14, 6, '#14101c', fade * 0.55);
        }
      }
    } else if (n === 1) {
      c.rect(0, 0, LW, LH, '#06060c');
      for (let y = 0; y < 164; y += 8) {
        const fade = y < 110 ? 0.8 : Math.max(0, 1 - (y - 110) / 54) * 0.8;
        for (let x = (y / 8) % 2 ? -8 : 0; x < LW; x += 16) {
          c.rect(x + 1, y + 1, 15, 7, A.brick, fade);
          c.rect(x + 1, y + 1, 15, 1, A.brickHi, fade);
        }
      }
      for (const nx of [96, 240, 382]) {
        c.rect(nx - 6, 44, 13, 11, '#08080e');
        c.rect(nx - 4, 46, 9, 7, '#a8a490');
        c.rect(nx - 3, 48, 2, 2, '#08080e'); c.rect(nx + 1, 48, 2, 2, '#08080e');
      }
      for (const [cx, len] of [[54, 44], [176, 36], [312, 48], [446, 38]]) {
        for (let y = 24; y < 24 + len; y += 3) c.rect(cx + ((y / 3) % 2), y, 2, 2, '#3a3a4c', 0.7);
      }
      for (const [ox, sx] of [[0, 1], [LW - 1, -1]]) {
        for (let k = 0; k < 20; k++) {
          c.px(ox + sx * k, 32 + k, '#c8d0e0', 0.25);
          if (k % 5 === 0) for (let j = 0; j < k; j++) c.px(ox + sx * j, 32 + k, '#c8d0e0', 0.14);
        }
      }
      for (let y = 128; y < LH; y++) {
        const f = Math.min(1, (y - 128) / 90);
        for (let x = 0; x < LW; x++) if (dith(x, y) < f * 0.55) c.px(x, y, '#141c30', 0.45);
      }
    } else if (n === 2) {
      c.rect(0, 0, LW, 132, A.mortar);
      for (let y = 0; y < 132; y += 8) {
        for (let x = (y / 8) % 2 ? -8 : 0; x < LW; x += 16) {
          c.rect(x + 1, y + 1, 15, 7, A.brick, 0.85);
          c.rect(x + 1, y + 1, 15, 1, A.brickHi, 0.85);
        }
      }
      for (let x = 0; x < LW; x += 10) {
        const st = 10 + Math.round(hash(x, 3) * 18);
        c.rect(x, 28, 6, st, '#0b1c22'); c.rect(x + 2, 28 + st, 3, 6, '#142a30');
      }
      for (const [cx, cy, col] of [[78, 72, '#6ae0c0'], [246, 56, '#9a8cff'], [414, 70, '#6ae0c0']] as const) {
        c.glow(cx, cy, 20, col, 0.28);
        for (let k = 0; k < 3; k++) {
          const h = 8 - k * 2;
          for (let j = 0; j < h; j++) c.rect(cx - 4 + k * 4, cy - j, 2, 1, j > h - 3 ? '#ffffff' : col);
        }
      }
      c.rect(0, 132, LW, 1, '#4aa0a0');
      for (let y = 133; y < LH; y++) {
        const col = y < 175 ? '#103a44' : y < 220 ? '#0b2b34' : '#071c24';
        c.rect(0, y, LW, 1, col);
        if ((y - 133) % 7 === 0) for (let x = 0; x < LW; x += 8) if (hash(x >> 3, y) < 0.35) c.rect(x, y, 6, 1, '#2a6a70', 0.65);
      }
    } else {
      c.rect(0, 0, LW, 118, A.mortar);
      for (let y = 0; y < 118; y += 8) {
        for (let x = (y / 8) % 2 ? -8 : 0; x < LW; x += 16) {
          c.rect(x + 1, y + 1, 15, 7, A.brick);
          c.rect(x + 1, y + 1, 15, 1, A.brickHi);
        }
      }
      for (const [x0, y0] of [[84, 34], [208, 42], [354, 32], [442, 48]]) {
        let cx = x0;
        for (let y = y0; y < y0 + 38; y++) {
          cx += Math.round(hash(cx, y) * 2 - 1);
          c.px(cx, y, '#ff6a1a'); c.add(cx + 1, y, '#ff4a10', 0.22); c.add(cx - 1, y, '#ff4a10', 0.22);
        }
      }
      for (let y = 76; y < 118; y++) for (let x = 0; x < LW; x++) if (dith(x, y) < (y - 76) / 60) c.add(x, y, '#ff4a10', 0.16);
      c.rect(0, 118, LW, 1, '#ff7828');
      for (let y = 119; y < LH; y++) {
        for (let x = 0; x < LW; x++) {
          const v = hash(x >> 2, y >> 1);
          c.px(x, y, v < 0.14 ? '#ffb43a' : v < 0.42 ? '#ff5a1a' : '#7a1c0c');
        }
      }
    }

    // 2. winding causeway road mask
    const road = new Uint8Array(LW * LH);
    const stampOval = (cx: number, cy: number, rx: number, ry: number): void => {
      const x0 = Math.max(0, Math.floor(cx - rx)), x1 = Math.min(LW - 1, Math.ceil(cx + rx));
      const y0 = Math.max(0, Math.floor(cy - ry)), y1 = Math.min(LH - 1, Math.ceil(cy + ry));
      for (let y = y0; y <= y1; y++) {
        const dy = (y - cy) / ry;
        for (let x = x0; x <= x1; x++) {
          const dx = (x - cx) / rx;
          if (dx * dx + dy * dy <= 1) road[y * LW + x] = 1;
        }
      }
    };
    for (let s = -1; s < nodes.length - 1; s++) {
      for (let i = 0; i <= 48; i++) {
        const [px, py] = mapCurve(n, s, i / 48);
        stampOval(px, py, 14, 8);
      }
    }
    nodes.forEach(([nx, ny], i) => stampOval(nx, ny, i === 9 ? 21 : 17, i === 9 ? 12 : 10));

    // 3. vertical cliff / fortress wall extrusion below every bottom road edge
    const wall = new Uint8Array(LW * LH);
    const wallTop = new Int16Array(LW * LH);
    for (let x = 0; x < LW; x++) {
      for (let y = 0; y < LH; y++) {
        if (!road[y * LW + x]) continue;
        if (y + 1 < LH && road[(y + 1) * LW + x]) continue;
        const depth = n >= 2 ? Math.max(44, (n === 2 ? 156 : 144) - y) : 48 + Math.round(hash(x >> 3, 99) * 8);
        for (let k = 1; k <= depth && y + k < LH; k++) {
          const yy = y + k;
          if (road[yy * LW + x]) break;
          wall[yy * LW + x] = 1;
          wallTop[yy * LW + x] = y;
        }
      }
    }
    for (let y = 0; y < LH; y++) {
      for (let x = 0; x < LW; x++) {
        const idx = y * LW + x;
        if (!wall[idx]) continue;
        const leftOut = x === 0 || (!wall[idx - 1] && !road[idx - 1]);
        const rightOut = x === LW - 1 || (!wall[idx + 1] && !road[idx + 1]);
        const botOut = y === LH - 1 || (!wall[idx + LW] && !road[idx + LW]);
        if (leftOut || rightOut || botOut) { c.px(x, y, '#0c080c'); continue; }
        const relY = y - wallTop[idx];
        const row = y >> 2, colX = (x + (row % 2 ? 4 : 0)) & 7;
        const seam = (y & 3) === 0 || colX === 0;
        if (seam) {
          c.px(x, y, A.mortar);
        } else {
          const shade = relY > 34 || (relY > 22 && dith(x, y) < (relY - 22) / 24);
          let pcol = shade ? A.brick : (y & 3) === 1 ? A.stone[1] : A.brickHi;
          if (n === 0 && relY < 9 && hash(x >> 2, wallTop[idx]) < 0.25) pcol = A.top[relY < 4 ? 1 : 0];
          if (n === 1 && relY < 4 && (x & 3) < 2) pcol = A.top[0];
          if (n === 2 && relY < 7 && hash(x >> 2, 17) < 0.22) pcol = A.top[0];
          if (n === 3 && relY > 12 && hash(x >> 1, y >> 2) < 0.08) pcol = '#ff6a1a';
          c.px(x, y, pcol);
        }
        if (n === 2 && y === 132) c.px(x, y, '#6ae0c0');
        if (n === 3 && y === 118) c.px(x, y, '#ffb43a');
      }
    }

    // 4. dark arched tunnels in cliff faces for the spinning saws
    for (const [sx, sy] of MAP_SAWS[n]) {
      for (let dy = -11; dy <= 10; dy++) {
        for (let dx = -10; dx <= 10; dx++) {
          const xx = Math.round(sx + dx), yy = Math.round(sy + dy);
          if (xx < 0 || xx >= LW || yy < 0 || yy >= LH || road[yy * LW + xx]) continue;
          const arch = dy < 0 ? (dx / 10) ** 2 + (dy / 11) ** 2 : Math.abs(dx) / 10;
          if (arch <= 0.72) c.px(xx, yy, '#0c080c');
          else if (arch <= 1.0 && dy <= 4) c.px(xx, yy, arch > 0.88 ? A.stone[2] : A.stone[1]);
        }
      }
    }

    // 5. road flagstone deck, perimeter outline, and crenellated battlements
    for (let y = 0; y < LH; y++) {
      for (let x = 0; x < LW; x++) {
        const idx = y * LW + x;
        if (!road[idx]) continue;
        const edge = x === 0 || x === LW - 1 || y === 0 || y === LH - 1 || !road[idx - 1] || !road[idx + 1] || !road[idx - LW] || !road[idx + LW];
        if (edge) { c.px(x, y, '#0c080c'); continue; }
        const tileEdge = (y % 6 === 0 && hash(x >> 3, y) < 0.55) || ((x + (Math.floor(y / 6) % 2) * 5) % 10 === 0 && hash(x, y >> 2) < 0.45);
        c.px(x, y, tileEdge ? A.mortar : hash(x >> 2, y >> 2) < 0.25 ? A.stone[1] : A.stone[0]);
      }
    }
    for (let y = 2; y < LH - 2; y++) {
      for (let x = 2; x < LW - 2; x++) {
        const idx = y * LW + x;
        if (!road[idx]) continue;
        const topEdge = !road[idx - LW], botEdge = !road[idx + LW];
        if (!topEdge && !botEdge) continue;
        const merlon = (x % 8) < 4;
        if (topEdge) {
          c.rect(x, y - 2, 1, 2, '#0c080c');
          c.px(x, y - 1, A.stone[1]);
          if (merlon) { c.rect(x, y - 4, 1, 2, A.stone[2]); c.px(x, y - 5, '#0c080c'); }
        }
        if (botEdge && !MAP_SAWS[n].some(([sx]) => Math.abs(x - sx) < 11)) {
          c.rect(x, y, 1, 2, A.stone[1]);
          if (merlon) { c.rect(x, y - 2, 1, 2, A.stone[2]); c.px(x, y - 3, '#0c080c'); }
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
  map: [] as AtlasEntry[],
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
    const bg = paintBg(n), mp = paintMap(n), t = paintTiles(n);
    jobs.push({ src: bg, w: bg.width, h: bg.height, put: (e) => { art.bg[n] = e; } });
    jobs.push({ src: mp, w: mp.width, h: mp.height, put: (e) => { art.map[n] = e; } });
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
