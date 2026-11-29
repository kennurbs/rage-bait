// Drawing the level world, the pixel-art way: a line-for-line port of the TS level drawing (src/draw.ts) for
// everything the simulation holds. Output is triangles in the vertex format the TS renderer shares (src/gfx.ts:
// x, y, u, v, r, g, b, a, mode) in four layers, so TS draws its own pieces in between, in the original order:
//   0: the wall, decor, flags, portals, spikes, ladders, buried saws, blocks, pads, buttons, saws   (then TS: bosses)
//   1: lasers                                                                         (then TS: the level's text)
//   2: the chain, the knights                                                         (then TS: death poofs)
//   3: particles, the darkness                                     (then TS: marks, pickups, the lazer, the HUD)
// Units are VW (960 x 540); one art pixel is PX = 2. The art (walls, tiles, pixelfx sheets, saw frames) is in the
// texture atlas TS uploads; set_atlas tells us where each piece is (the SLOT_* numbers below).
use crate::physics::SimEngine;
use crate::types::*;

const PX: f64 = 2.0;
const T: f64 = TILE;

pub const SLOT_BG: usize = 0; // + area: the wall
pub const SLOT_FACE: usize = 4; // + area: block face tile
pub const SLOT_TOP: usize = 8; // + area: block top edge
pub const SLOT_FX: usize = 12; // + fx id: a pixelfx sheet
pub const SLOT_SPIKE: usize = 32; // + ((width - 1) * SPIKE_H + rows - 1) * 2 + (up ? 0 : 1): a spike sprite
pub const SLOT_SAW: usize = 1024; // + radius (art px) * 8 + step: a saw frame
const SPIKE_W: f64 = 32.0; // the widest (art px) and tallest spike sprites TS painted
const SPIKE_H: f64 = 9.0;
pub const FX_PORTAL: usize = 0;
pub const FX_PORTAL_HOT: usize = 1;
pub const FX_TORCH: usize = 2;
pub const FX_TORCH_BLUE: usize = 3;
pub const FX_TORCH_GREEN: usize = 4;
pub const FX_BAT: usize = 5;

const fn rgb(c: u32) -> [f32; 4] {
    [((c >> 16) & 0xff) as f32 / 255.0, ((c >> 8) & 0xff) as f32 / 255.0, (c & 0xff) as f32 / 255.0, 1.0]
}
const fn rgba(c: u32, a: f32) -> [f32; 4] {
    let k = rgb(c);
    [k[0], k[1], k[2], a]
}
const PORTAL: [f32; 4] = rgb(0xffae35);
const DANGER: [f32; 4] = rgb(0xe0453a);
const SPIKE: [f32; 4] = rgb(0xd8ccb0);
const PAD: [f32; 4] = rgb(0x9a48ec);
const FLAG: [f32; 4] = rgb(0x5cc83a);
const CRATE: [f32; 4] = rgb(0x8a5a2b);
const STONE: [f32; 4] = rgb(0x4a4352);
const IRON: [f32; 4] = rgb(0x6b6b78);
const IRON_HI: [f32; 4] = rgb(0x9a9aa8);
const OUTLINE: [f32; 4] = rgb(0x0c080c);
const WHITE: [f32; 4] = rgb(0xffffff);
// the knights: main, dark, highlight, plume (constants.ts SKINS)
const SKINS: [[[f32; 4]; 4]; 2] = [
    [rgb(0xc83a4a), rgb(0x7a1c2e), rgb(0xe8707a), rgb(0xffd23f)],
    [rgb(0x3a7ac8), rgb(0x1c3e7a), rgb(0x70a8e8), rgb(0xff8a2a)],
];

// JS Math.round (halves go up), so snapping lands on the same pixels as the TS code
fn jround(v: f64) -> f64 {
    (v + 0.5).floor()
}
fn sn(v: f64) -> f64 {
    jround(v / PX) * PX
}
// the hash the TS art uses (art.ts), bit for bit
fn hash(x: i64, y: i64) -> f64 {
    let h = ((x * 374_761_393 + y * 668_265_263) as i32 ^ 0x5bd1_e995) as u32;
    let h = (h ^ (h >> 13)).wrapping_mul(1_274_126_177);
    (h ^ (h >> 16)) as f64 / 4_294_967_296.0
}

impl SimEngine {
    // ---- primitives
    #[inline(always)]
    fn vert(&mut self, x: f64, y: f64, u: f64, v: f64, c: [f32; 4], mode: f32) {
        self.verts.extend_from_slice(&[x as f32, y as f32, u as f32, v as f32, c[0], c[1], c[2], c[3], mode]);
    }
    #[allow(clippy::too_many_arguments)]
    fn quad(&mut self, x0: f64, y0: f64, x1: f64, y1: f64, u0: f64, v0: f64, u1: f64, v1: f64, c: [f32; 4], mode: f32) {
        let c = [c[0], c[1], c[2], c[3] * self.alpha];
        self.vert(x0, y0, u0, v0, c, mode);
        self.vert(x1, y0, u1, v0, c, mode);
        self.vert(x1, y1, u1, v1, c, mode);
        self.vert(x0, y0, u0, v0, c, mode);
        self.vert(x1, y1, u1, v1, c, mode);
        self.vert(x0, y1, u0, v1, c, mode);
    }
    // ctx.fillRect
    fn fill(&mut self, x: f64, y: f64, w: f64, h: f64, c: [f32; 4]) {
        if self.alpha > 0.0 {
            self.quad(x, y, x + w, y + h, 0.0, 0.0, 0.0, 0.0, c, 0.0);
        }
    }
    // a rect snapped to whole art pixels, never thinner than one (R() in draw.ts)
    fn rr(&mut self, x: f64, y: f64, w: f64, h: f64, c: [f32; 4]) {
        let (x0, y0) = (sn(x), sn(y));
        let x1 = (x0 + PX).max(sn(x + w));
        let y1 = (y0 + PX).max(sn(y + h));
        self.fill(x0, y0, x1 - x0, y1 - y0, c);
    }
    fn entry(&self, slot: usize) -> Option<[f32; 5]> {
        self.atlas.get(slot).copied().filter(|e| e[3] > 0.0)
    }
    // ctx.drawImage from an atlas slot: source rect in the entry's pixels, destination in VW units
    #[allow(clippy::too_many_arguments)]
    fn image(&mut self, slot: usize, sx: f64, sy: f64, sw: f64, sh: f64, dx: f64, dy: f64, dw: f64, dh: f64) {
        let Some(e) = self.entry(slot) else { return };
        if self.alpha <= 0.0 {
            return;
        }
        let (u0, v0) = (e[1] as f64 + sx, e[2] as f64 + sy);
        self.quad(dx, dy, dx + dw, dy + dh, u0, v0, u0 + sw, v0 + sh, WHITE, 10.0 + e[0]);
    }
    // a repeating tile over a rect, its texels PX wide, anchored at (ax, ay)
    #[allow(clippy::too_many_arguments)]
    fn pattern(&mut self, slot: usize, x: f64, y: f64, w: f64, h: f64, ax: f64, ay: f64) {
        let Some(e) = self.entry(slot) else { return };
        let (ex, ey, tw, th) = (e[1] as f64, e[2] as f64, e[3] as f64 * PX, e[4] as f64 * PX);
        let ox = x - (((x - ax) % tw) + tw) % tw;
        let oy = y - (((y - ay) % th) + th) % th;
        let mut ty = oy;
        while ty < y + h {
            let mut tx = ox;
            while tx < x + w {
                let (x0, y0) = (x.max(tx), y.max(ty));
                let (x1, y1) = ((x + w).min(tx + tw), (y + h).min(ty + th));
                if x1 > x0 && y1 > y0 {
                    let mode = 10.0 + e[0];
                    self.quad(x0, y0, x1, y1, ex + (x0 - tx) / PX, ey + (y0 - ty) / PX, ex + (x1 - tx) / PX, ey + (y1 - ty) / PX, WHITE, mode);
                }
                tx += tw;
            }
            ty += th;
        }
    }
    // a pixelfx sheet's frame at time t, its pivot at (x, y)
    fn fx(&mut self, id: usize, t: f64, x: f64, y: f64, a: f32) {
        let Some(m) = self.fx.get(id).copied() else { return };
        let [w, h, px, py, cols, n, fps, looping] = m.map(|v| v as f64);
        let mut f = (t * fps).floor();
        f = if looping > 0.0 { ((f % n) + n) % n } else { f.min(n - 1.0) };
        self.alpha = a;
        self.image(SLOT_FX + id, (f % cols) * w, (f / cols).floor() * h, w, h, sn(x) - px * PX, sn(y) - py * PX, w * PX, h * PX);
        self.alpha = 1.0;
    }
    fn rand(&mut self) -> f64 {
        let mut x = self.jitter;
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        self.jitter = x;
        x as f64 / 4_294_967_296.0
    }

    // ---- the world, in its four layers
    #[allow(clippy::too_many_arguments)]
    pub fn build_world(&mut self, t: f64, area: usize, calm: bool, g: f64, invert: bool, chained: bool, rope: f64, cur: usize, dark_r: f64, dark_a: f64) {
        self.verts.clear();
        self.alpha = 1.0;
        let n = area.min(3);
        if let Some(bg) = self.entry(SLOT_BG + n) {
            self.image(SLOT_BG + n, 0.0, 0.0, bg[3] as f64, bg[4] as f64, 0.0, 0.0, VW, VH);
        }
        self.decor(n, t);
        for i in 0..self.num_flags() {
            self.flag(i, t);
        }
        for i in 0..self.num_doors() {
            let b = i * DOOR_STRIDE;
            let (x, y, w, h) = (self.doors[b + D_X], self.doors[b + D_Y], self.doors[b + D_W], self.doors[b + D_H]);
            // real and fake portals are the same sprite: that's the joke
            self.fx(if n == 3 { FX_PORTAL_HOT } else { FX_PORTAL }, t, (x + w / 2.0) * T, (y + h) * T + 2.0, 1.0);
        }
        for i in 0..self.num_spikes() {
            self.spike(i);
        }
        for i in 0..self.num_ladders() {
            let b = i * LADDER_STRIDE;
            let (x, y, w, h) = (self.ladders[b] * T, self.ladders[b + 1] * T, self.ladders[b + 2] * T, self.ladders[b + 3] * T);
            self.rr(x + 4.0, y, 4.0, h, rgb(0x6e4a2a));
            self.rr(x + w - 8.0, y, 4.0, h, rgb(0x6e4a2a));
            let mut k = 6.0;
            while k < h {
                self.rr(x + 4.0, y + k, w - 8.0, 4.0, rgb(0x8a5a2b));
                self.rr(x + 4.0, y + k, w - 8.0, PX, rgb(0xa8754f));
                k += 12.0;
            }
        }
        for i in 0..self.num_saws() {
            if self.saws[i * SAW_STRIDE + SW_BURIED] != 0.0 {
                self.saw(i); // under the blocks: only the exposed half shows
            }
        }
        for i in 0..self.num_blocks() {
            self.block(i, t, n, calm);
        }
        for i in 0..self.num_pads() {
            self.pad(i, t);
        }
        for i in 0..self.num_buttons() {
            let b = i * BUTTON_STRIDE;
            let (x, y, w) = (self.buttons[b + BT_X] * T, self.buttons[b + BT_Y] * T, self.buttons[b + BT_W] * T);
            let depth = if (self.buttons[b + BT_FLAGS] as u32 & BTF_DOWN) != 0 { 2.0 } else { 6.0 };
            let col = unpack_rgba(self.buttons[b + BT_COLOR] as u32);
            self.rr(x - 2.0, y - 4.0, w + 4.0, 4.0, STONE);
            self.rr(x + 4.0, y - 4.0 - depth, w - 8.0, depth, col);
            self.rr(x + 4.0, y - 4.0 - depth, w - 8.0, PX, rgba(0xffffff, 0.45));
        }
        for i in 0..self.num_saws() {
            if self.saws[i * SAW_STRIDE + SW_BURIED] == 0.0 {
                self.saw(i);
            }
        }
        self.seg_ends[0] = self.verts.len() as u32;
        for i in 0..self.num_lasers() {
            self.laser(i, t, calm);
        }
        self.seg_ends[1] = self.verts.len() as u32;
        if chained && self.num_players() >= 2 {
            self.chain(g, rope);
        }
        for i in 0..self.num_players() {
            self.knight(i, t, g, invert, calm);
        }
        self.seg_ends[2] = self.verts.len() as u32;
        for i in 0..self.particles.count {
            let p = &self.particles;
            let (x, y, s, k, col) = (p.x[i] as f64 * T, p.y[i] as f64 * T, (p.size[i] as f64 * T).max(PX), (1.0 - p.t[i] / p.life[i]).clamp(0.0, 1.0), p.rgba[i]);
            self.alpha = k;
            self.rr(x, y, s, s, col);
        }
        self.alpha = 1.0;
        if dark_r > 0.0 && cur < self.num_players() {
            self.darkness(cur, dark_r, dark_a as f32);
        }
        self.seg_ends[3] = self.verts.len() as u32;
    }

    // wall lights and life behind the level; never anything that could pass for a hazard
    fn decor(&mut self, n: usize, t: f64) {
        if n == 0 {
            for tx in [5.0, 13.0, 21.0, 29.0] {
                self.fx(FX_TORCH, t + tx * 0.37, tx * T, 6.2 * T, 1.0);
            }
        }
        if n == 1 {
            for tx in [9.0, 25.0] {
                self.fx(FX_TORCH_BLUE, t + tx * 0.37, tx * T, 6.2 * T, 1.0);
            }
            let bx = ((t * 40.0) % (VW + 600.0)) - 300.0; // a bat crosses the top every so often
            self.fx(FX_BAT, t, bx, 2.6 * T, 0.55);
        }
        if n == 2 {
            for tx in [7.0, 24.0] {
                self.fx(FX_TORCH_GREEN, t + tx * 0.37, tx * T, 6.2 * T, 1.0);
            }
        }
        // ambient motes: dust falls in the crypt, spores drift in the depths, embers rise in the core
        if n >= 1 {
            let ni = n as i64;
            for k in 0..28i64 {
                let kf = k as f64;
                let (sx, sp, ph) = (hash(k, ni) * VW, 10.0 + hash(ni, k) * 18.0, hash(k, k + ni) * VH);
                if n == 1 {
                    self.rr(sx + (t + kf).sin() * 6.0, (ph + t * sp) % VH, PX, PX, rgba(0xc8d0e0, 0.35));
                }
                if n == 2 && k % 2 == 1 {
                    self.rr(sx + (t * 0.7 + kf).sin() * 14.0, (ph - t * sp * 0.5 + VH * 4.0) % VH, PX, PX, rgba(0x9bf0e0, 0.7));
                }
                if n == 3 {
                    let col = if k % 3 != 0 { rgb(0xff8a2a) } else { rgb(0xffe27a) };
                    self.rr(sx + (t * 2.0 + kf).sin() * 8.0, (ph - t * sp * 2.4 + VH * 40.0) % VH, PX, PX, col);
                }
            }
        }
    }

    fn flag(&mut self, i: usize, t: f64) {
        let b = i * FLAG_STRIDE;
        let (fx, fy, fh, evil) = (self.flags[b], self.flags[b + 1], self.flags[b + 3], self.flags[b + 4] != 0.0);
        let (x, top, bot) = ((fx + 0.45) * T, fy * T, (fy + fh) * T);
        self.rr(x, top, 4.0, bot - top, IRON);
        let col = if evil { DANGER } else { FLAG };
        let wave = if (t * 6.0).sin() > 0.0 { 2.0 } else { 0.0 };
        for j in 0..9 {
            let jf = j as f64;
            self.rr(x + 4.0, top + jf * PX + if j > 4 { wave } else { 0.0 }, (11.0 - (jf - 4.0).abs() * 2.0) * PX, PX, col);
        }
        if evil {
            self.rr(x + 8.0, top + 6.0, PX, PX, rgb(0));
            self.rr(x + 12.0, top + 6.0, PX, PX, rgb(0));
        }
    }

    fn spike(&mut self, i: usize) {
        let b = i * SPIKE_STRIDE;
        let (sx, sy, sw, out) = (self.spikes[b + S_X], self.spikes[b + S_Y], self.spikes[b + S_W], self.spikes[b + S_OUT]);
        if out <= 0.01 {
            return;
        }
        let up = (self.spikes[b + S_FLAGS] as u32 & SF_DOWN) == 0;
        let hgt = 1f64.max(jround((0.62 * T * out) / PX)); // in art pixels
        // whole triangles spread over the exact width, so fractional rows don't spill into their neighbours
        let n = 1f64.max(jround(sw));
        let tw = (sw / n) * T;
        for i in 0..n as i64 {
            let fi = i as f64;
            let (x0, x1) = (sn(sx * T + fi * tw), sn(sx * T + (fi + 1.0) * tw));
            let (mid, half, y0) = (sn((x0 + x1) / 2.0), (x1 - x0) / 2.0 - PX, sn(sy * T));
            // a sprite with the same pixels as the rows below, when TS painted one this size
            let wpx = (x1 - x0) / PX;
            if (1.0..=SPIKE_W).contains(&wpx) && hgt <= SPIKE_H {
                let slot = SLOT_SPIKE + (((wpx - 1.0) * SPIKE_H + hgt - 1.0) * 2.0) as usize + if up { 0 } else { 1 };
                let top = if up { y0 - hgt * PX } else { y0 };
                self.image(slot, 0.0, 0.0, wpx + 2.0, hgt, x0, top, (wpx + 2.0) * PX, hgt * PX); // + the spill columns
                continue;
            }
            for j in 0..hgt as i64 {
                let jf = j as f64;
                let hw = sn((half * (jf + 1.0)) / hgt);
                let yy = if up { y0 - (hgt - jf) * PX } else { y0 + (hgt - jf - 1.0) * PX };
                self.rr(mid - hw, yy, hw, PX, rgb(0xf4ecd8));
                self.rr(mid, yy, PX, PX, SPIKE);
                self.rr(mid + PX, yy, hw, PX, rgb(0x9a8c70));
            }
            self.rr(x0 + PX, if up { y0 - PX } else { y0 }, x1 - x0 - 2.0 * PX, PX, rgb(0x5a5048));
        }
    }

    fn saw(&mut self, i: usize) {
        let b = i * SAW_STRIDE;
        let (x, y, r, rot) = (self.saws[b + SW_X], self.saws[b + SW_Y], self.saws[b + SW_R], self.saws[b + SW_ROT]);
        let rpx = 3f64.max(jround((r * T) / PX)) as usize;
        let step = (((rot / (std::f64::consts::TAU / 10.0)) * 8.0).floor() % 8.0 + 8.0) % 8.0;
        let slot = SLOT_SAW + rpx * 8 + step as usize;
        let Some(e) = self.entry(slot) else { return };
        let (w, h) = (e[3] as f64, e[4] as f64);
        self.image(slot, 0.0, 0.0, w, h, sn(x * T) - w, sn(y * T) - h, w * PX, h * PX);
    }

    fn block(&mut self, i: usize, t: f64, n: usize, calm: bool) {
        if self.block_flag(i, BF_GONE) {
            return;
        }
        if self.block_flag(i, BF_CRATE) {
            return self.crate_box(i);
        }
        let b = i * BLOCK_STRIDE;
        let (bx, by, bw, bh) = (self.blocks[b + B_X], self.blocks[b + B_Y], self.blocks[b + B_W], self.blocks[b + B_H]);
        let (mut ox, mut oy) = (0.0, 0.0);
        if self.block_flag(i, BF_PENDING) {
            ox = (self.rand() - 0.5) * 3.0;
            oy = (self.rand() - 0.5) * 2.0;
        }
        let (x, y, w, h) = (sn(bx * T + ox), sn(by * T + oy), sn(bw * T), sn(bh * T));
        if self.block_flag(i, BF_HIDDEN) {
            // a few gold twinkles, staggered so one is always shining
            let sparkle = self.blocks[b + B_SPARKLE];
            let cnt = 3f64.max(jround(bw * 2.0));
            for k in 0..cnt as i64 {
                let kf = k as f64;
                let ph = (t + sparkle + kf * (1.6 / cnt) * 1.7) % 1.6;
                if ph >= 0.7 {
                    continue;
                }
                let kk = ((ph / 0.7) * std::f64::consts::PI).sin();
                let s = jround(1.0 + 2.0 * kk) * PX;
                let sx = x + w * ((sparkle * 7.0 + kf * 0.618) % 1.0);
                let sy = y + h * (0.2 + 0.6 * ((sparkle * 3.0 + kf * 0.382) % 1.0));
                self.alpha = (0.95 * kk) as f32;
                self.rr(sx - s, sy, s * 2.0 + PX, PX, PORTAL);
                self.rr(sx, sy - s, PX, s * 2.0 + PX, PORTAL);
                self.rr(sx, sy, PX, PX, rgb(0xfff8d6));
            }
            self.alpha = 1.0;
            return;
        }
        // the texture rides along when a block moves, and lines up across blocks that haven't
        let (ax, ay) = (sn(self.blocks[b + B_AX] + ox), sn(self.blocks[b + B_AY] + oy));
        if self.block_flag(i, BF_GHOST) {
            self.alpha = 0.14; // see-through: a secret room drawn behind it
        }
        self.pattern(SLOT_FACE + n, x, y, w, h, ax, ay);
        self.pattern(SLOT_TOP + n, x, y, w, h.min(5.0 * PX), ax, y);
        self.rr(x, y + h - PX, w, PX, rgba(0, 0.35));
        let link = self.blocks[b + B_LINK] as u32;
        if link != 0 {
            // linked to a button of the same colour: a column of gems
            let col = unpack_rgba(link);
            let mut k = 0.0;
            while k * 12.0 < h - 8.0 {
                self.rr(x + w / 2.0 - 4.0, y + 6.0 + k * 12.0, 8.0, 6.0, OUTLINE);
                self.rr(x + w / 2.0 - 2.0, y + 6.0 + k * 12.0, 4.0, 6.0, col);
                self.rr(x + w / 2.0 - 4.0, y + 8.0 + k * 12.0, 8.0, 2.0, col);
                k += 1.0;
            }
        }
        self.alpha = 1.0;
        let flash = self.blocks[b + B_FLASH];
        if flash > 0.0 {
            self.alpha = ((flash / 0.4) * if calm { 0.3 } else { 1.0 }) as f32;
            self.rr(x, y, w, h, PORTAL);
            self.alpha = 1.0;
        }
    }

    fn crate_box(&mut self, i: usize) {
        let b = i * BLOCK_STRIDE;
        let spiky = self.block_flag(i, BF_SPIKY);
        let j = if self.blocks[b + B_ARMED] != 0.0 && !spiky { (self.rand() - 0.5) * 4.0 } else { 0.0 };
        let (x, y, w, h) = (self.blocks[b + B_X] * T + j, self.blocks[b + B_Y] * T, self.blocks[b + B_W] * T, self.blocks[b + B_H] * T);
        if spiky {
            let (cx, cy) = (x + w / 2.0, y + h / 2.0);
            for i in 0..16 {
                // bone spikes all round
                let a = (i as f64 / 16.0) * std::f64::consts::TAU;
                let len = if i % 2 == 1 { w * 0.5 } else { w * 0.85 };
                let mut s = 0.0;
                while s < len {
                    self.rr(cx + a.cos() * s - 1.0, cy + a.sin() * s - 1.0, PX, PX, SPIKE);
                    s += PX;
                }
            }
            self.rr(x + 4.0, y + 4.0, w - 8.0, h - 8.0, rgb(0x5a1010));
            self.rr(x + 6.0, y + 6.0, w - 12.0, h - 12.0, DANGER);
            self.rr(x + w * 0.3, y + h * 0.35, 4.0, 4.0, WHITE);
            self.rr(x + w * 0.62, y + h * 0.35, 4.0, 4.0, WHITE);
            self.rr(x + w * 0.32, y + h * 0.62, w * 0.36, 2.0, rgb(0x2a0808));
            return;
        }
        self.rr(x, y, w, h, rgb(0x3a2010));
        self.rr(x + 2.0, y + 2.0, w - 4.0, h - 4.0, CRATE);
        let mut k = 12.0;
        while k < h - 4.0 {
            self.rr(x + 2.0, y + k, w - 4.0, 2.0, rgb(0x5e3a1c));
            k += 12.0;
        }
        self.rr(x, y + 6.0, w, 6.0, IRON);
        self.rr(x, y + h - 12.0, w, 6.0, IRON);
        self.rr(x, y + 6.0, w, 2.0, IRON_HI);
        self.rr(x, y + h - 12.0, w, 2.0, IRON_HI);
    }

    fn pad(&mut self, i: usize, t: f64) {
        let b = i * PAD_STRIDE;
        let (px, py, pw, pg) = (self.pads[b + PD_X], self.pads[b + PD_Y], self.pads[b + PD_W], self.pads[b + PD_G]);
        let up = pg < 0.0;
        let by = if up { py - 0.25 } else { py };
        let (x, y, w, h) = (px * T, by * T, pw * T, 0.25 * T);
        self.rr(x, y, w, h, rgb(0x2a2430));
        self.rr(x + 2.0, if up { y } else { y + h - 4.0 }, w - 4.0, 4.0, PAD);
        let n = jround(pw * 2.0);
        let on = (t * 5.0).sin() > 0.0;
        let chev = rgb(0xc684ff);
        for i in 0..n as i64 {
            // chevrons that climb away from the pad
            let ax = x + (i as f64 + 0.5) * (w / n);
            let k = ((t * 6.0) % 3.0).floor();
            let ay = if up { y - 6.0 - k * 6.0 } else { y + h + 6.0 + k * 6.0 };
            let d = if up { 2.0 } else { -2.0 };
            self.alpha = if on { 0.9 } else { 0.6 };
            self.rr(ax - 1.0, ay, PX, PX, chev);
            self.rr(ax - 3.0, ay + d, PX, PX, chev);
            self.rr(ax + 1.0, ay + d, PX, PX, chev);
        }
        self.alpha = 1.0;
    }

    fn laser(&mut self, i: usize, t: f64, calm: bool) {
        let b = i * LASER_STRIDE;
        let (lx, ly, lw, lh) = (self.lasers[b + L_X], self.lasers[b + L_Y], self.lasers[b + L_W], self.lasers[b + L_H]);
        let flags = self.lasers[b + L_FLAGS] as u32;
        let (x, y, w, h, vert) = (lx * T, ly * T, lw * T, lh * T, lh >= lw);
        if (flags & LF_LIVE) != 0 {
            self.alpha = 0.35;
            self.rr(x - if vert { 2.0 } else { 0.0 }, y - if vert { 0.0 } else { 2.0 }, w + if vert { 4.0 } else { 0.0 }, h + if vert { 0.0 } else { 4.0 }, DANGER);
            self.alpha = 1.0;
            self.rr(x, y, w, h, DANGER);
            if vert {
                self.rr(x + w / 2.0 - 1.0, y, PX, h, rgb(0xffd6dd));
            } else {
                self.rr(x, y + h / 2.0 - 1.0, w, PX, rgb(0xffd6dd));
            }
        } else {
            self.alpha = if (flags & LF_WARN) != 0 {
                if calm { 0.75 } else if (t * 60.0).sin() > 0.0 { 0.9 } else { 0.3 }
            } else {
                0.25
            };
            let mut j = 0.0;
            if vert {
                while j < h {
                    self.rr(x + w / 2.0 - 1.0, y + j, PX, PX, DANGER);
                    j += 6.0;
                }
            } else {
                while j < w {
                    self.rr(x + j, y + h / 2.0 - 1.0, PX, PX, DANGER);
                    j += 6.0;
                }
            }
            self.alpha = 1.0;
        }
        // emitters at both ends
        if vert {
            self.rr(x - 4.0, y, w + 8.0, 6.0, STONE);
            self.rr(x - 4.0, y + h - 6.0, w + 8.0, 6.0, STONE);
            self.rr(x + w / 2.0 - 1.0, y + 2.0, PX, PX, DANGER);
        } else {
            self.rr(x, y - 4.0, 6.0, h + 8.0, STONE);
            self.rr(x + w - 6.0, y - 4.0, 6.0, h + 8.0, STONE);
            self.rr(x + 2.0, y + h / 2.0 - 1.0, PX, PX, DANGER);
        }
    }

    fn chain(&mut self, g: f64, rope: f64) {
        if self.player_flag(0, PF_DEAD) || self.player_flag(1, PF_DEAD) {
            return;
        }
        let c = |e: &SimEngine, i: usize| ((e.p_get(i, P_X) + e.p_get(i, P_W) / 2.0) * T, (e.p_get(i, P_Y) + e.p_get(i, P_H) / 2.0) * T);
        let ((ax, ay), (bx, by)) = (c(self, 0), c(self, 1));
        let d = (bx - ax).hypot(by - ay) / T;
        let sag = (rope - d).max(0.0) * 0.55 * T * g;
        let (mx, my) = ((ax + bx) / 2.0, (ay + by) / 2.0 + sag);
        let taut = self.player_flag(0, PF_TAUT);
        for i in 0..=18 {
            let tt = i as f64 / 18.0;
            let u = 1.0 - tt;
            let x = u * u * ax + 2.0 * u * tt * mx + tt * tt * bx;
            let y = u * u * ay + 2.0 * u * tt * my + tt * tt * by;
            let col = if taut { DANGER } else if i % 2 == 1 { IRON } else { IRON_HI };
            self.rr(x - 2.0, y - 2.0, 4.0, 4.0, col);
        }
    }

    // the knight: a small helmeted blob drawn to its hitbox (0.8 x 0.9 tiles = 12 x 13 art pixels)
    fn knight(&mut self, i: usize, lt: f64, g: f64, invert: bool, calm: bool) {
        if self.player_flag(i, PF_DEAD | PF_DONE) {
            return;
        }
        let hurt = self.p_get(i, P_HURT);
        if hurt > 0.0 {
            // just hit: blinking (reduce flashing: a steady half-fade)
            if calm {
                self.alpha = 0.5;
            } else if ((hurt * 12.0).floor() as i64) % 2 == 1 {
                return;
            }
        }
        let (px, py, pw, ph) = (self.p_get(i, P_X), self.p_get(i, P_Y), self.p_get(i, P_W), self.p_get(i, P_H));
        let k = pw / PW; // k < 1: shrunk
        let cx = sn((px + pw / 2.0) * T);
        let base = sn(if g > 0.0 { (py + ph) * T } else { py * T });
        let ky = if g < 0.0 { -k } else { k };
        let [main, dark, hi, plume] = SKINS[i.min(1)];
        let w = 6f64.max(jround(12.0 * self.p_get(i, P_SX)));
        let h = 6f64.max(jround(13.0 * self.p_get(i, P_SY)));
        // r(): a rect in art pixels around the knight's feet, scaled with it
        let r = |e: &mut SimEngine, x: f64, y: f64, rw: f64, rh: f64, c: [f32; 4]| {
            let (x0, y0) = (cx + x * PX * k, base + y * PX * ky);
            e.fill(x0, y0, rw * PX * k, rh * PX * ky, c);
        };
        let (l, t) = (-jround(w / 2.0), -h);
        r(self, l - 1.0, t - 1.0, w + 2.0, h + 1.0, OUTLINE);
        r(self, l, t, w, h, dark);
        r(self, l, t, w, h - 3.0, main);
        r(self, l + 1.0, t + 4.0, 1.0, 1f64.max(h - 8.0), hi);
        r(self, l, t, w, 4.0, rgb(0x8a8494)); // helmet
        r(self, l, t, w, 1.0, rgb(0xc8c4d0));
        r(self, l + 2.0, t - 2.0, w - 4.0, 2.0, plume); // crest
        r(self, l + 3.0, t - 3.0, w - 6.0, 1.0, plume);
        let face = self.p_get(i, P_FACE);
        let look = if face < 0.0 { -1.0 } else if face > 0.0 { 1.0 } else { 0.0 };
        let (ey, pyy) = (t + 5.0, if invert { 0.0 } else { 1.0 });
        for ex in [2.0, w - 5.0] {
            r(self, l + ex, ey, 3.0, 3.0, WHITE);
            r(self, l + ex + 1.0 + f64::max(0.0, look) - if look < 0.0 { 1.0 } else { 0.0 }, ey + pyy, 2.0, 2.0, OUTLINE);
        }
        // feet while running
        if self.player_flag(i, PF_GROUNDED) && self.p_get(i, P_VX).abs() > 1.0 {
            let s = ((lt * 10.0).floor() as i64 % 2) as f64;
            r(self, l + 1.0 + s * 2.0, 0.0, 3.0, 1.0, OUTLINE);
            r(self, l + w - 4.0 - s * 2.0, 0.0, 3.0, 1.0, OUTLINE);
        }
        if self.player_flag(i, PF_SHIELD) {
            // the shield's barrier: an art-pixel ring round the knight, a glint going round it (as in draw.ts)
            use std::f64::consts::{PI, TAU};
            let glint = (lt * 3.0) % TAU;
            let dot = |e: &mut SimEngine, x: f64, y: f64| {
                let d = (y.atan2(x) - glint + PI).rem_euclid(TAU) - PI;
                r(e, x, y - 8.0, 1.0, 1.0, if d.abs() < 0.15 { WHITE } else { rgba(0x9ad8ff, 0.75) });
            };
            for a in -10i32..=10 {
                let b = f64::from(100 - a * a).sqrt().round() as i32;
                let (af, bf) = (f64::from(a), f64::from(b));
                if a.abs() <= b {
                    dot(self, af, bf);
                    dot(self, af, -bf);
                }
                if a.abs() < b {
                    dot(self, bf, af);
                    dot(self, -bf, af);
                }
            }
        }
        self.alpha = 1.0;
    }

    // darkness: a dithered circle of light around the knight (dithered in the shader), black everywhere else
    fn darkness(&mut self, cur: usize, dark_r: f64, a: f32) {
        let (px, py, pw, ph) = (self.p_get(cur, P_X), self.p_get(cur, P_Y), self.p_get(cur, P_W), self.p_get(cur, P_H));
        let (cx, cy) = (sn((px + pw / 2.0) * T), sn((py + ph / 2.0) * T));
        let rpx = jround((dark_r * T) / PX);
        let s = rpx * 2.0 + 2.0;
        let (x0, y0) = (cx - s, cy - s);
        let (x1, y1) = (x0 + s * PX, y0 + s * PX);
        let col = rgb(0x05050e);
        self.alpha = a;
        self.quad(x0, y0, x1, y1, 0.0, 0.0, s, s, col, 100.0 + rpx as f32);
        self.fill(-VW, -VH, VW * 3.0, y0 + VH, col);
        self.fill(-VW, y1, VW * 3.0, VH * 2.0, col);
        self.fill(-VW, y0, x0 + VW, y1 - y0, col);
        self.fill(x1, y0, VW * 2.0, y1 - y0, col);
        self.alpha = 1.0;
    }
}
