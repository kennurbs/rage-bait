use crate::physics::SimEngine;
use crate::types::*;

const COL_BG1: [f32; 4] = [20.0 / 255.0, 20.0 / 255.0, 43.0 / 255.0, 1.0];
const COL_BG2: [f32; 4] = [34.0 / 255.0, 31.0 / 255.0, 69.0 / 255.0, 1.0];
const COL_GRID: [f32; 4] = [1.0, 1.0, 1.0, 0.035];
const COL_BLOCK: [f32; 4] = [217.0 / 255.0, 214.0 / 255.0, 234.0 / 255.0, 1.0];
const COL_BLOCK_TOP: [f32; 4] = [1.0, 1.0, 1.0, 1.0];
const COL_BLOCK_EDGE: [f32; 4] = [159.0 / 255.0, 154.0 / 255.0, 192.0 / 255.0, 1.0];
const COL_SPIKE: [f32; 4] = [1.0, 210.0 / 255.0, 63.0 / 255.0, 1.0];
const COL_PORTAL: [f32; 4] = [62.0 / 255.0, 230.0 / 255.0, 212.0 / 255.0, 1.0];
const COL_PORTAL_BG: [f32; 4] = [10.0 / 255.0, 46.0 / 255.0, 58.0 / 255.0, 1.0];
const COL_DANGER: [f32; 4] = [1.0, 59.0 / 255.0, 92.0 / 255.0, 1.0];
const COL_LASER_CORE: [f32; 4] = [1.0, 214.0 / 255.0, 221.0 / 255.0, 1.0];
const COL_PAD: [f32; 4] = [167.0 / 255.0, 123.0 / 255.0, 1.0, 1.0];
const COL_FLAG: [f32; 4] = [92.0 / 255.0, 1.0, 143.0 / 255.0, 1.0];
const COL_SAW: [f32; 4] = [201.0 / 255.0, 201.0 / 255.0, 214.0 / 255.0, 1.0];
const COL_CRATE: [f32; 4] = [201.0 / 255.0, 139.0 / 255.0, 74.0 / 255.0, 1.0];
const COL_CRATE_DARK: [f32; 4] = [138.0 / 255.0, 90.0 / 255.0, 43.0 / 255.0, 1.0];
const COL_EYE: [f32; 4] = [20.0 / 255.0, 20.0 / 255.0, 43.0 / 255.0, 1.0];
const COL_WHITE: [f32; 4] = [1.0, 1.0, 1.0, 1.0];
const COL_DARK_MASK: [f32; 4] = [5.0 / 255.0, 5.0 / 255.0, 14.0 / 255.0, 1.0];
const COL_P_MAIN: [[f32; 4]; 2] = [
    [1.0, 79.0 / 255.0, 139.0 / 255.0, 1.0],
    [79.0 / 255.0, 182.0 / 255.0, 1.0, 1.0],
];
const COL_P_DARK: [[f32; 4]; 2] = [
    [194.0 / 255.0, 36.0 / 255.0, 92.0 / 255.0, 1.0],
    [31.0 / 255.0, 111.0 / 255.0, 181.0 / 255.0, 1.0],
];

const T: f32 = TILE as f32;

impl SimEngine {
    #[inline(always)]
    fn push_v(&mut self, x: f32, y: f32, u: f32, v: f32, c: [f32; 4], mode: f32) {
        self.verts
            .extend_from_slice(&[x, y, u, v, c[0], c[1], c[2], c[3], mode]);
    }

    #[inline(always)]
    #[allow(clippy::too_many_arguments)]
    fn push_tri(&mut self, x0: f32, y0: f32, x1: f32, y1: f32, x2: f32, y2: f32, c: [f32; 4]) {
        self.push_v(x0, y0, 0.0, 0.0, c, 0.0);
        self.push_v(x1, y1, 0.0, 0.0, c, 0.0);
        self.push_v(x2, y2, 0.0, 0.0, c, 0.0);
    }

    #[inline(always)]
    fn push_rect(&mut self, x: f32, y: f32, w: f32, h: f32, c: [f32; 4]) {
        self.push_quad_uv(x, y, w, h, 0.0, 0.0, 0.0, 0.0, c, 0.0);
    }

    #[inline(always)]
    #[allow(clippy::too_many_arguments)]
    fn push_quad_uv(
        &mut self,
        x: f32,
        y: f32,
        w: f32,
        h: f32,
        u0: f32,
        v0: f32,
        u1: f32,
        v1: f32,
        c: [f32; 4],
        mode: f32,
    ) {
        let x2 = x + w;
        let y2 = y + h;
        self.push_v(x, y, u0, v0, c, mode);
        self.push_v(x2, y, u1, v0, c, mode);
        self.push_v(x2, y2, u1, v1, c, mode);
        self.push_v(x, y, u0, v0, c, mode);
        self.push_v(x2, y2, u1, v1, c, mode);
        self.push_v(x, y2, u0, v1, c, mode);
    }

    fn push_line(&mut self, x0: f32, y0: f32, x1: f32, y1: f32, thick: f32, c: [f32; 4]) {
        let dx = x1 - x0;
        let dy = y1 - y0;
        let len = dx.hypot(dy);
        if len <= 1e-5 {
            return;
        }
        let nx = -dy / len * (thick * 0.5);
        let ny = dx / len * (thick * 0.5);
        self.push_tri(x0 + nx, y0 + ny, x1 + nx, y1 + ny, x1 - nx, y1 - ny, c);
        self.push_tri(x0 + nx, y0 + ny, x1 - nx, y1 - ny, x0 - nx, y0 - ny, c);
    }

    #[allow(clippy::too_many_arguments)]
    fn push_rot_ellipse(
        &mut self,
        cx: f32,
        cy: f32,
        rx: f32,
        ry: f32,
        rot: f32,
        c: [f32; 4],
        mode: f32,
    ) {
        let (sr, cr) = rot.sin_cos();
        let corners = [
            (-rx, -ry, -1.0, -1.0),
            (rx, -ry, 1.0, -1.0),
            (rx, ry, 1.0, 1.0),
            (-rx, ry, -1.0, 1.0),
        ];
        let mut pts = [(0.0f32, 0.0f32, 0.0f32, 0.0f32); 4];
        for (idx, (lx, ly, u, v)) in corners.iter().enumerate() {
            pts[idx] = (cx + lx * cr - ly * sr, cy + lx * sr + ly * cr, *u, *v);
        }
        for &i in &[0, 1, 2, 0, 2, 3] {
            let (px, py, u, v) = pts[i];
            self.push_v(px, py, u, v, c, mode);
        }
    }

    fn push_bg(&mut self) {
        let vw = VW as f32;
        let vh = VH as f32;
        // Pad slightly past viewport so screen shake never exposes cleared edges
        let pad = T;
        self.push_v(-pad, -pad, 0.0, 0.0, COL_BG1, 0.0);
        self.push_v(vw + pad, -pad, 0.0, 0.0, COL_BG1, 0.0);
        self.push_v(vw + pad, vh + pad, 0.0, 0.0, COL_BG2, 0.0);
        self.push_v(-pad, -pad, 0.0, 0.0, COL_BG1, 0.0);
        self.push_v(vw + pad, vh + pad, 0.0, 0.0, COL_BG2, 0.0);
        self.push_v(-pad, vh + pad, 0.0, 0.0, COL_BG2, 0.0);

        for x in 0..=(COLS as usize) {
            let gx = (x as f32) * T;
            self.push_rect(gx, 0.0, 1.0, vh, COL_GRID);
        }
        for y in 0..=(ROWS as usize) {
            let gy = (y as f32) * T;
            self.push_rect(0.0, gy, vw, 1.0, COL_GRID);
        }
    }

    pub fn build_bg_verts(&mut self) {
        self.verts.clear();
        self.push_bg();
    }

    #[allow(clippy::too_many_arguments)]
    pub fn build_gameplay_verts(
        &mut self,
        t: f64,
        g: f64,
        invert: bool,
        chained: bool,
        rope: f64,
        dark_r: f64,
        cur_p_idx: usize,
    ) {
        self.verts.clear();
        let tf = t as f32;
        self.push_bg();

        // Flags
        for i in 0..self.num_flags() {
            let b = i * FLAG_STRIDE;
            let fx = (self.flags[b] as f32 + 0.45) * T;
            let top = self.flags[b + 1] as f32 * T;
            let bot = (self.flags[b + 1] + self.flags[b + 3]) as f32 * T;
            let evil = self.flags[b + 4] != 0.0;
            self.push_rect(fx, top, 3.0, bot - top, COL_BLOCK_EDGE);
            let wave = (tf * 6.0).sin() * 3.0;
            let fc = if evil { COL_DANGER } else { COL_FLAG };
            self.push_tri(
                fx + 3.0,
                top,
                fx + 30.0,
                top + 8.0 + wave,
                fx + 3.0,
                top + 17.0,
                fc,
            );
        }

        // Doors / Portals
        for i in 0..self.num_doors() {
            let b = i * DOOR_STRIDE;
            let cx = (self.doors[b + D_X] + self.doors[b + D_W] * 0.5) as f32 * T;
            let cy = (self.doors[b + D_Y] + self.doors[b + D_H] * 0.5) as f32 * T;
            let rx = (self.doors[b + D_W] * 0.5) as f32 * T;
            let ry = (self.doors[b + D_H] * 0.5) as f32 * T;

            // Soft outer glow (replaces shadowBlur = 18)
            let mut glow = COL_PORTAL;
            glow[3] = 0.55;
            self.push_quad_uv(
                cx - rx - 18.0,
                cy - ry - 18.0,
                (rx + 18.0) * 2.0,
                (ry + 18.0) * 2.0,
                -1.0,
                -1.0,
                1.0,
                1.0,
                glow,
                1.0,
            );
            // Dark core fill
            self.push_quad_uv(
                cx - rx,
                cy - ry,
                rx * 2.0,
                ry * 2.0,
                -1.0,
                -1.0,
                1.0,
                1.0,
                COL_PORTAL_BG,
                3.0,
            );
            // Outer ring
            self.push_quad_uv(
                cx - rx - 1.5,
                cy - ry - 1.5,
                (rx + 1.5) * 2.0,
                (ry + 1.5) * 2.0,
                -1.0,
                -1.0,
                1.0,
                1.0,
                COL_PORTAL,
                4.0,
            );
            // 3 counter-rotating dashed rings
            for ring in 1..=3 {
                let k = 1.0 - (ring as f32) * 0.24;
                let mut rc = COL_PORTAL;
                rc[3] = 0.25 + 0.2 * (ring as f32);
                let dir = if ring % 2 == 1 { 1.0 } else { -1.0 };
                let phase = (tf * 0.35 * dir).rem_euclid(1.0);
                let mode = 10.0 + phase * 0.99;
                self.push_quad_uv(
                    cx - rx * k - 1.5,
                    cy - ry * k - 1.5,
                    (rx * k + 1.5) * 2.0,
                    (ry * k + 1.5) * 2.0,
                    -1.0,
                    -1.0,
                    1.0,
                    1.0,
                    rc,
                    mode,
                );
            }
        }

        // Spikes
        for i in 0..self.num_spikes() {
            let b = i * SPIKE_STRIDE;
            let sout = self.spikes[b + S_OUT] as f32;
            if sout <= 0.01 {
                continue;
            }
            let sx = self.spikes[b + S_X] as f32;
            let sy = self.spikes[b + S_Y] as f32;
            let sw = self.spikes[b + S_W] as f32;
            let down = (self.spikes[b + S_FLAGS] as u32 & SF_DOWN) != 0;
            let hgt = 0.62 * T * sout;
            let n = sw.round().max(1.0) as usize;
            let tw = (sw / n as f32) * T;
            for k in 0..n {
                let x0 = sx * T + (k as f32) * tw;
                let y0 = sy * T;
                let tip_y = if down { y0 + hgt } else { y0 - hgt };
                self.push_tri(
                    x0 + 2.0,
                    y0,
                    x0 + tw * 0.5,
                    tip_y,
                    x0 + tw - 2.0,
                    y0,
                    COL_SPIKE,
                );
            }
        }

        // Ladders
        for i in 0..self.num_ladders() {
            let b = i * LADDER_STRIDE;
            let x = self.ladders[b] as f32 * T;
            let y = self.ladders[b + 1] as f32 * T;
            let w = self.ladders[b + 2] as f32 * T;
            let h = self.ladders[b + 3] as f32 * T;
            self.push_rect(x + 3.0, y, 4.0, h, COL_CRATE);
            self.push_rect(x + w - 7.0, y, 4.0, h, COL_CRATE);
            let mut ky = 6.0;
            while ky < h {
                self.push_rect(x + 3.0, y + ky, w - 6.0, 3.0, COL_CRATE);
                ky += 12.0;
            }
        }

        // Buried saws
        for i in 0..self.num_saws() {
            if self.saws[i * SAW_STRIDE + SW_BURIED] != 0.0 {
                self.draw_saw(i);
            }
        }

        // Blocks
        for i in 0..self.num_blocks() {
            self.draw_block(i, tf);
        }

        // Gravity pads
        for i in 0..self.num_pads() {
            let b = i * PAD_STRIDE;
            let px = self.pads[b + PD_X] as f32;
            let py = self.pads[b + PD_Y] as f32;
            let pw = self.pads[b + PD_W] as f32;
            let pg = self.pads[b + PD_G] as f32;
            let x = px * T;
            let y = (if pg < 0.0 { py - 0.25 } else { py }) * T;
            let w = pw * T;
            let h = 0.25 * T;
            let glow_r = 12.0 + (tf * 5.0).sin() * 5.0;
            let mut glow = COL_PAD;
            glow[3] = 0.55;
            self.push_quad_uv(
                x - glow_r,
                y - glow_r,
                w + glow_r * 2.0,
                h + glow_r * 2.0,
                -1.0,
                -1.0,
                1.0,
                1.0,
                glow,
                1.0,
            );
            self.push_rect(x, y, w, h, COL_PAD);

            let mut cc = COL_PAD;
            cc[3] = 0.6 + 0.4 * (tf * 5.0).sin();
            let n = (pw * 2.0).round().max(1.0) as usize;
            let up = pg < 0.0;
            let ay = if up {
                y - 8.0 - ((tf * 20.0) % 10.0)
            } else {
                y + h + 8.0 + ((tf * 20.0) % 10.0)
            };
            let base_dy = if up { 5.0 } else { -5.0 };
            for k in 0..n {
                let ax = x + ((k as f32) + 0.5) * (w / n as f32);
                self.push_tri(ax - 5.0, ay + base_dy, ax, ay, ax + 5.0, ay + base_dy, cc);
            }
        }

        // Buttons
        for i in 0..self.num_buttons() {
            let b = i * BUTTON_STRIDE;
            let x = self.buttons[b + BT_X] as f32 * T;
            let y = self.buttons[b + BT_Y] as f32 * T;
            let w = self.buttons[b + BT_W] as f32 * T;
            let flags = self.buttons[b + BT_FLAGS] as u32;
            let down = (flags & BTF_DOWN) != 0;
            let depth = if down { 3.0 } else { 7.0 };
            let col = unpack_rgba(self.buttons[b + BT_COLOR] as u32);
            self.push_rect(x - 2.0, y - 3.0, w + 4.0, 3.0, COL_BLOCK_EDGE);
            let blur = if down { 14.0 } else { 6.0 };
            let mut gc = col;
            gc[3] = 0.65;
            self.push_quad_uv(
                x + 3.0 - blur,
                y - depth - blur,
                w - 6.0 + blur * 2.0,
                depth - 2.0 + blur * 2.0,
                -1.0,
                -1.0,
                1.0,
                1.0,
                gc,
                1.0,
            );
            self.push_rect(x + 3.0, y - depth, w - 6.0, depth - 2.0, col);
        }

        // Exposed saws
        for i in 0..self.num_saws() {
            if self.saws[i * SAW_STRIDE + SW_BURIED] == 0.0 {
                self.draw_saw(i);
            }
        }

        // Lasers
        for i in 0..self.num_lasers() {
            let b = i * LASER_STRIDE;
            let x = self.lasers[b + L_X] as f32 * T;
            let y = self.lasers[b + L_Y] as f32 * T;
            let w = self.lasers[b + L_W] as f32 * T;
            let h = self.lasers[b + L_H] as f32 * T;
            let flags = self.lasers[b + L_FLAGS] as u32;
            let live = (flags & LF_LIVE) != 0;
            let warn = (flags & LF_WARN) != 0;
            let vert = h >= w;
            if live {
                let mut gc = COL_DANGER;
                gc[3] = 0.55;
                self.push_quad_uv(
                    x - 14.0,
                    y - 14.0,
                    w + 28.0,
                    h + 28.0,
                    -1.0,
                    -1.0,
                    1.0,
                    1.0,
                    gc,
                    1.0,
                );
                self.push_rect(x, y, w, h, COL_DANGER);
                if vert {
                    self.push_rect(x + w * 0.5 - 1.5, y, 3.0, h, COL_LASER_CORE);
                } else {
                    self.push_rect(x, y + h * 0.5 - 1.5, w, 3.0, COL_LASER_CORE);
                }
            } else {
                let mut dc = COL_DANGER;
                dc[3] = if warn {
                    0.4 + 0.4 * (tf * 60.0).sin()
                } else {
                    0.18
                };
                if vert {
                    self.push_rect(x + w * 0.5 - 1.0, y, 2.0, h, dc);
                } else {
                    self.push_rect(x, y + h * 0.5 - 1.0, w, 2.0, dc);
                }
            }
            if vert {
                self.push_rect(x - 4.0, y, w + 8.0, 5.0, COL_BLOCK_EDGE);
                self.push_rect(x - 4.0, y + h - 5.0, w + 8.0, 5.0, COL_BLOCK_EDGE);
            } else {
                self.push_rect(x, y - 4.0, 5.0, h + 8.0, COL_BLOCK_EDGE);
                self.push_rect(x + w - 5.0, y - 4.0, 5.0, h + 8.0, COL_BLOCK_EDGE);
            }
        }

        // Special mode chain overlay
        if chained
            && self.num_players() >= 2
            && !self.player_flag(0, PF_DEAD)
            && !self.player_flag(1, PF_DEAD)
        {
            let ax = (self.p_get(0, P_X) + self.p_get(0, P_W) * 0.5) as f32 * T;
            let ay = (self.p_get(0, P_Y) + self.p_get(0, P_H) * 0.5) as f32 * T;
            let bx = (self.p_get(1, P_X) + self.p_get(1, P_W) * 0.5) as f32 * T;
            let by = (self.p_get(1, P_Y) + self.p_get(1, P_H) * 0.5) as f32 * T;
            let d = (bx - ax).hypot(by - ay) / T;
            let sag = ((rope as f32 - d).max(0.0)) * 0.55 * T * (g as f32);
            let mx = (ax + bx) * 0.5;
            let my = (ay + by) * 0.5 + sag;
            let angle = (by - ay).atan2(bx - ax);
            let link_col = if self.player_flag(0, PF_TAUT) {
                COL_DANGER
            } else {
                COL_SAW
            };
            for i in 0..=16 {
                let lt = i as f32 / 16.0;
                let u = 1.0 - lt;
                let lx = u * u * ax + 2.0 * u * lt * mx + lt * lt * bx;
                let ly = u * u * ay + 2.0 * u * lt * my + lt * lt * by;
                let rot = angle
                    + if i % 2 == 1 {
                        std::f32::consts::FRAC_PI_2
                    } else {
                        0.0
                    };
                self.push_rot_ellipse(lx, ly, 4.2, 3.0, rot, link_col, 4.0);
            }
        }

        // Players
        for i in 0..self.num_players() {
            if self.player_flag(i, PF_DEAD | PF_DONE) {
                continue;
            }
            let cx = (self.p_get(i, P_X) + self.p_get(i, P_W) * 0.5) as f32 * T;
            let base = if g > 0.0 {
                (self.p_get(i, P_Y) + self.p_get(i, P_H)) as f32 * T
            } else {
                self.p_get(i, P_Y) as f32 * T
            };
            let k = (self.p_get(i, P_W) / PW) as f32;
            let w = (PW as f32) * T * (self.p_get(i, P_SX) as f32) * k;
            let h = (PH as f32) * T * (self.p_get(i, P_SY) as f32) * k;
            let y_top = if g < 0.0 { base } else { base - h };
            let dir_y = if g < 0.0 { -1.0f32 } else { 1.0f32 };

            let skin = i.min(1);
            self.push_rect(cx - w * 0.5, y_top, w, h, COL_P_DARK[skin]);
            let body_y = if g < 0.0 {
                y_top + 3.5 * k
            } else {
                y_top + 1.5 * k
            };
            self.push_rect(
                cx - w * 0.5 + 1.5 * k,
                body_y,
                w - 3.0 * k,
                h - 5.0 * k,
                COL_P_MAIN[skin],
            );

            let face = self.p_get(i, P_FACE) as f32;
            let look = face * 2.5 * k;
            let ey = base - dir_y * (h * 0.62);
            let eye_dy = if invert { -k } else { 0.8 * k } * dir_y;
            for ex_off in [-5.0f32, 5.0f32] {
                let ex = cx + ex_off * k;
                self.push_quad_uv(
                    ex + look * 0.6 - 3.6 * k,
                    ey - 4.4 * k,
                    7.2 * k,
                    8.8 * k,
                    -1.0,
                    -1.0,
                    1.0,
                    1.0,
                    COL_WHITE,
                    3.0,
                );
                self.push_quad_uv(
                    ex + look - 1.9 * k,
                    ey + eye_dy - 1.9 * k,
                    3.8 * k,
                    3.8 * k,
                    -1.0,
                    -1.0,
                    1.0,
                    1.0,
                    COL_EYE,
                    3.0,
                );
            }
        }

        // Particles directly from SoA buffers (zero copy)
        for i in 0..self.particles.count {
            let mut col = self.particles.rgba[i];
            col[3] *= (1.0 - self.particles.t[i] / self.particles.life[i]).clamp(0.0, 1.0);
            let s = self.particles.size[i] * T;
            self.push_rect(self.particles.x[i] * T, self.particles.y[i] * T, s, s, col);
        }

        // Darkness spotlight mask (replaces per-frame createRadialGradient)
        if dark_r > 0.0 && cur_p_idx < self.num_players() {
            let cx = (self.p_get(cur_p_idx, P_X) + self.p_get(cur_p_idx, P_W) * 0.5) as f32 * T;
            let cy = (self.p_get(cur_p_idx, P_Y) + self.p_get(cur_p_idx, P_H) * 0.5) as f32 * T;
            let r = (dark_r as f32) * T;
            let x0 = -T;
            let y0 = -T;
            let x1 = VW as f32 + T;
            let y1 = VH as f32 + T;
            self.push_quad_uv(
                x0,
                y0,
                x1 - x0,
                y1 - y0,
                (x0 - cx) / r,
                (y0 - cy) / r,
                (x1 - cx) / r,
                (y1 - cy) / r,
                COL_DARK_MASK,
                2.0,
            );
        }
    }

    fn draw_saw(&mut self, i: usize) {
        let b = i * SAW_STRIDE;
        let cx = self.saws[b + SW_X] as f32 * T;
        let cy = self.saws[b + SW_Y] as f32 * T;
        let r = self.saws[b + SW_R] as f32 * T;
        let (sr, cr) = (self.saws[b + SW_ROT] as f32).sin_cos();
        for k in 0..24 {
            let (ux0, uy0) = self.saw_unit[k];
            let (ux1, uy1) = self.saw_unit[(k + 1) % 24];
            self.push_tri(
                cx,
                cy,
                cx + (ux0 * cr - uy0 * sr) * r,
                cy + (ux0 * sr + uy0 * cr) * r,
                cx + (ux1 * cr - uy1 * sr) * r,
                cy + (ux1 * sr + uy1 * cr) * r,
                COL_SAW,
            );
        }
        let hr = r * 0.3;
        self.push_quad_uv(
            cx - hr,
            cy - hr,
            hr * 2.0,
            hr * 2.0,
            -1.0,
            -1.0,
            1.0,
            1.0,
            COL_DANGER,
            3.0,
        );
    }

    fn draw_block(&mut self, i: usize, t: f32) {
        let flags = self.blocks[i * BLOCK_STRIDE + B_FLAGS] as u32;
        if (flags & BF_GONE) != 0 {
            return;
        }
        let bx = self.b_get(i, B_X) as f32;
        let by = self.b_get(i, B_Y) as f32;
        let bw = self.b_get(i, B_W) as f32;
        let bh = self.b_get(i, B_H) as f32;

        if (flags & BF_CRATE) != 0 {
            let armed = self.b_get(i, B_ARMED) as f32;
            let spiky = (flags & BF_SPIKY) != 0;
            let j = if armed != 0.0 && !spiky {
                ((t * 97.0 + i as f32).sin()) * 2.0
            } else {
                0.0
            };
            let x = bx * T + j;
            let y = by * T;
            let w = bw * T;
            let h = bh * T;
            if spiky {
                let cx = x + w * 0.5;
                let cy = y + h * 0.5;
                for k in 0..16 {
                    let (ux0, uy0) = self.star_unit[k];
                    let (ux1, uy1) = self.star_unit[(k + 1) % 16];
                    self.push_tri(
                        cx,
                        cy,
                        cx + ux0 * w,
                        cy + uy0 * w,
                        cx + ux1 * w,
                        cy + uy1 * w,
                        COL_SPIKE,
                    );
                }
                self.push_rect(x + 4.0, y + 4.0, w - 8.0, h - 8.0, COL_DANGER);
                return;
            }
            self.push_rect(x, y, w, h, COL_CRATE_DARK);
            self.push_rect(x + 3.0, y + 3.0, w - 6.0, h - 6.0, COL_CRATE);
            self.push_line(
                x + 4.0,
                y + 4.0,
                x + w - 4.0,
                y + h - 4.0,
                3.0,
                COL_CRATE_DARK,
            );
            self.push_line(
                x + w - 4.0,
                y + 4.0,
                x + 4.0,
                y + h - 4.0,
                3.0,
                COL_CRATE_DARK,
            );
            return;
        }

        let mut ox = 0.0f32;
        let mut oy = 0.0f32;
        if (flags & BF_PENDING) != 0 {
            ox = (t * 89.0 + i as f32).sin() * 1.5;
            oy = (t * 113.0 + i as f32).cos() * 1.0;
        }
        let x = bx * T + ox;
        let y = by * T + oy;
        let w = bw * T;
        let h = bh * T;

        if (flags & BF_HIDDEN) != 0 {
            let sparkle = self.b_get(i, B_SPARKLE) as f32;
            let n = (bw * 2.0).round().max(3.0) as usize;
            for k in 0..n {
                let ph = (t + sparkle + (k as f32) * (1.6 / n as f32) * 1.7) % 1.6;
                if ph >= 0.7 {
                    continue;
                }
                let amp = ((ph / 0.7) * std::f32::consts::PI).sin();
                let s = 2.0 + 5.0 * amp;
                let sx = x + w * ((sparkle * 7.0 + (k as f32) * 0.618) % 1.0);
                let sy = y + h * (0.2 + 0.6 * ((sparkle * 3.0 + (k as f32) * 0.382) % 1.0));
                let mut sc = COL_PORTAL;
                sc[3] = 0.9 * amp;
                let mut glow = COL_PORTAL;
                glow[3] = 0.45 * amp;
                self.push_quad_uv(
                    sx - s * 2.0,
                    sy - s * 2.0,
                    s * 4.0,
                    s * 4.0,
                    -1.0,
                    -1.0,
                    1.0,
                    1.0,
                    glow,
                    1.0,
                );
                self.push_tri(sx, sy - s, sx + s * 0.25, sy, sx - s * 0.25, sy, sc);
                self.push_tri(sx, sy + s, sx - s * 0.25, sy, sx + s * 0.25, sy, sc);
                self.push_tri(sx - s, sy, sx, sy - s * 0.25, sx, sy + s * 0.25, sc);
                self.push_tri(sx + s, sy, sx, sy + s * 0.25, sx, sy - s * 0.25, sc);
            }
            return;
        }

        let alpha = if (flags & BF_GHOST) != 0 { 0.14 } else { 1.0 };
        let mut edge = COL_BLOCK_EDGE;
        let mut body = COL_BLOCK;
        let mut top = COL_BLOCK_TOP;
        edge[3] = alpha;
        body[3] = alpha;
        top[3] = alpha;

        self.push_rect(x, y, w, h, edge);
        self.push_rect(x + 2.0, y + 2.0, w - 4.0, h - 4.0, body);
        self.push_rect(x + 2.0, y + 2.0, w - 4.0, 3.0, top);

        let link_u32 = self.blocks[i * BLOCK_STRIDE + B_LINK] as u32;
        if link_u32 != 0 {
            let mut lc = unpack_rgba(link_u32);
            lc[3] *= alpha;
            let mut ky = 0.0f32;
            while ky * 12.0 < h - 8.0 {
                self.push_rect(x + w * 0.5 - 3.0, y + 6.0 + ky * 12.0, 6.0, 6.0, lc);
                ky += 1.0;
            }
        }

        let flash = self.b_get(i, B_FLASH) as f32;
        if flash > 0.0 {
            let mut fc = COL_PORTAL;
            fc[3] = (flash / 0.4).clamp(0.0, 1.0);
            self.push_rect(x, y, w, h, fc);
        }
    }
}
