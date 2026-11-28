use crate::chain::step_chain;
use crate::particles::ParticlePool;
use crate::types::*;

pub struct SimEngine {
    pub players: Vec<f64>,
    pub jq: [Vec<f64>; 2],
    pub blocks: Vec<f64>,
    pub spikes: Vec<f64>,
    pub saws: Vec<f64>,
    pub lasers: Vec<f64>,
    pub pads: Vec<f64>,
    pub doors: Vec<f64>,
    pub buttons: Vec<f64>,
    pub ladders: Vec<f64>,
    pub flags: Vec<f64>,
    pub events: Vec<f64>,
    pub verts: Vec<f32>,
    pub ptrs: [u32; PTR_COUNT],
    pub saw_unit: [(f32, f32); 24],
    pub star_unit: [(f32, f32); 16],
    pub particles: ParticlePool,
    moving: Vec<usize>,
    pub snag_t: f64,
    pub g: f64,
    pub over: bool,
    pub won: bool,
    pub wind: f64,
}

impl Default for SimEngine {
    fn default() -> Self {
        Self::new()
    }
}

impl SimEngine {
    pub fn new() -> Self {
        let mut saw_unit = [(0.0f32, 0.0f32); 24];
        for (k, slot) in saw_unit.iter_mut().enumerate() {
            let a = (k as f32 / 24.0) * std::f32::consts::TAU;
            let r = if k % 2 == 1 { 0.78 } else { 1.0 };
            *slot = (a.cos() * r, a.sin() * r);
        }
        let mut star_unit = [(0.0f32, 0.0f32); 16];
        for (k, slot) in star_unit.iter_mut().enumerate() {
            let a = (k as f32 / 16.0) * std::f32::consts::TAU;
            let r = if k % 2 == 1 { 0.5 } else { 0.85 };
            *slot = (a.cos() * r, a.sin() * r);
        }
        let mut eng = Self {
            players: Vec::with_capacity(2 * PLAYER_STRIDE),
            jq: [Vec::with_capacity(8), Vec::with_capacity(8)],
            blocks: Vec::with_capacity(64 * BLOCK_STRIDE),
            spikes: Vec::with_capacity(64 * SPIKE_STRIDE),
            saws: Vec::with_capacity(32 * SAW_STRIDE),
            lasers: Vec::with_capacity(32 * LASER_STRIDE),
            pads: Vec::with_capacity(16 * PAD_STRIDE),
            doors: Vec::with_capacity(8 * DOOR_STRIDE),
            buttons: Vec::with_capacity(16 * BUTTON_STRIDE),
            ladders: Vec::with_capacity(16 * LADDER_STRIDE),
            flags: Vec::with_capacity(8 * FLAG_STRIDE),
            events: Vec::with_capacity(32 * EVT_STRIDE),
            verts: Vec::with_capacity(16384 * VERT_STRIDE),
            ptrs: [0; PTR_COUNT],
            saw_unit,
            star_unit,
            particles: ParticlePool::new(),
            moving: Vec::with_capacity(32),
            snag_t: 0.0,
            g: 1.0,
            over: false,
            won: false,
            wind: 0.0,
        };
        eng.sync_ptrs();
        eng
    }

    pub fn sync_ptrs(&mut self) {
        self.ptrs = [
            self.players.as_ptr() as usize as u32,
            self.blocks.as_ptr() as usize as u32,
            self.spikes.as_ptr() as usize as u32,
            self.saws.as_ptr() as usize as u32,
            self.lasers.as_ptr() as usize as u32,
            self.pads.as_ptr() as usize as u32,
            self.doors.as_ptr() as usize as u32,
            self.buttons.as_ptr() as usize as u32,
            self.ladders.as_ptr() as usize as u32,
            self.flags.as_ptr() as usize as u32,
            self.events.as_ptr() as usize as u32,
            self.verts.as_ptr() as usize as u32,
        ];
    }

    pub fn clear_queues(&mut self) {
        self.jq[0].clear();
        self.jq[1].clear();
        self.snag_t = 0.0;
        self.over = false;
        self.won = false;
    }

    #[inline(always)]
    pub fn num_players(&self) -> usize {
        self.players.len() / PLAYER_STRIDE
    }
    #[inline(always)]
    pub fn num_blocks(&self) -> usize {
        self.blocks.len() / BLOCK_STRIDE
    }
    #[inline(always)]
    pub fn num_spikes(&self) -> usize {
        self.spikes.len() / SPIKE_STRIDE
    }
    #[inline(always)]
    pub fn num_saws(&self) -> usize {
        self.saws.len() / SAW_STRIDE
    }
    #[inline(always)]
    pub fn num_lasers(&self) -> usize {
        self.lasers.len() / LASER_STRIDE
    }
    #[inline(always)]
    pub fn num_pads(&self) -> usize {
        self.pads.len() / PAD_STRIDE
    }
    #[inline(always)]
    pub fn num_doors(&self) -> usize {
        self.doors.len() / DOOR_STRIDE
    }
    #[inline(always)]
    pub fn num_buttons(&self) -> usize {
        self.buttons.len() / BUTTON_STRIDE
    }
    #[inline(always)]
    pub fn num_ladders(&self) -> usize {
        self.ladders.len() / LADDER_STRIDE
    }
    #[inline(always)]
    pub fn num_flags(&self) -> usize {
        self.flags.len() / FLAG_STRIDE
    }

    #[inline(always)]
    pub fn p_get(&self, i: usize, f: usize) -> f64 {
        self.players[i * PLAYER_STRIDE + f]
    }
    #[inline(always)]
    pub fn p_set(&mut self, i: usize, f: usize, v: f64) {
        self.players[i * PLAYER_STRIDE + f] = v;
    }
    #[inline(always)]
    pub fn p_add(&mut self, i: usize, f: usize, dv: f64) {
        self.players[i * PLAYER_STRIDE + f] += dv;
    }
    #[inline(always)]
    pub fn player_flag(&self, i: usize, mask: u32) -> bool {
        (self.players[i * PLAYER_STRIDE + P_FLAGS] as u32 & mask) != 0
    }
    #[inline(always)]
    pub fn set_player_flag(&mut self, i: usize, mask: u32, on: bool) {
        let idx = i * PLAYER_STRIDE + P_FLAGS;
        let mut f = self.players[idx] as u32;
        if on {
            f |= mask;
        } else {
            f &= !mask;
        }
        self.players[idx] = f as f64;
    }
    #[inline(always)]
    pub fn player_rect(&self, i: usize) -> Rect {
        let b = i * PLAYER_STRIDE;
        Rect {
            x: self.players[b + P_X],
            y: self.players[b + P_Y],
            w: self.players[b + P_W],
            h: self.players[b + P_H],
        }
    }

    #[inline(always)]
    pub fn b_get(&self, i: usize, f: usize) -> f64 {
        self.blocks[i * BLOCK_STRIDE + f]
    }
    #[inline(always)]
    pub fn b_set(&mut self, i: usize, f: usize, v: f64) {
        self.blocks[i * BLOCK_STRIDE + f] = v;
    }
    #[inline(always)]
    pub fn block_flag(&self, i: usize, mask: u32) -> bool {
        (self.blocks[i * BLOCK_STRIDE + B_FLAGS] as u32 & mask) != 0
    }
    #[inline(always)]
    pub fn set_block_flag(&mut self, i: usize, mask: u32, on: bool) {
        let idx = i * BLOCK_STRIDE + B_FLAGS;
        let mut f = self.blocks[idx] as u32;
        if on {
            f |= mask;
        } else {
            f &= !mask;
        }
        self.blocks[idx] = f as f64;
    }
    #[inline(always)]
    pub fn block_solid(&self, i: usize) -> bool {
        let f = self.blocks[i * BLOCK_STRIDE + B_FLAGS] as u32;
        (f & BF_SOLID) != 0 && (f & BF_GONE) == 0
    }
    #[inline(always)]
    pub fn block_rect(&self, i: usize) -> Rect {
        let b = i * BLOCK_STRIDE;
        Rect {
            x: self.blocks[b + B_X],
            y: self.blocks[b + B_Y],
            w: self.blocks[b + B_W],
            h: self.blocks[b + B_H],
        }
    }

    #[inline(always)]
    pub fn spike_flags(&self, i: usize) -> u32 {
        self.spikes[i * SPIKE_STRIDE + S_FLAGS] as u32
    }
    #[inline(always)]
    pub fn spike_box(&self, i: usize) -> Rect {
        let b = i * SPIKE_STRIDE;
        let x = self.spikes[b + S_X];
        let y = self.spikes[b + S_Y];
        let w = self.spikes[b + S_W];
        let down = (self.spikes[b + S_FLAGS] as u32 & SF_DOWN) != 0;
        Rect {
            x: x + 0.12,
            y: if down { y } else { y - 0.48 },
            w: w - 0.24,
            h: 0.48,
        }
    }
    #[inline(always)]
    pub fn pad_box(&self, i: usize) -> Rect {
        let b = i * PAD_STRIDE;
        let x = self.pads[b + PD_X];
        let y = self.pads[b + PD_Y];
        let w = self.pads[b + PD_W];
        let g = self.pads[b + PD_G];
        Rect {
            x,
            y: if g < 0.0 { y - 0.25 } else { y },
            w,
            h: 0.25,
        }
    }
    #[inline(always)]
    pub fn door_box(&self, i: usize) -> Rect {
        let b = i * DOOR_STRIDE;
        Rect {
            x: self.doors[b + D_X] + 0.2,
            y: self.doors[b + D_Y] + 0.2,
            w: self.doors[b + D_W] - 0.4,
            h: self.doors[b + D_H] - 0.3,
        }
    }

    #[inline(always)]
    pub fn push_event(&mut self, kind: u32, a: i32, b: i32, x: f64, y: f64) {
        self.events
            .extend_from_slice(&[kind as f64, a as f64, b as f64, x, y]);
    }

    pub fn yank_player(&mut self, p_idx: usize, vx: f64, vy: f64) {
        self.p_set(p_idx, P_VX, vx);
        self.p_set(p_idx, P_VY, vy);
        self.set_player_flag(p_idx, PF_GROUNDED, false);
        self.p_set(p_idx, P_GROUND_IDX, -1.0);
        self.p_set(p_idx, P_ON_P_IDX, -1.0);
    }

    pub fn reveal_block(&mut self, i: usize) {
        if !self.block_flag(i, BF_HIDDEN) {
            return;
        }
        self.set_block_flag(i, BF_HIDDEN, false);
        self.b_set(i, B_FLASH, 0.4);
        self.push_event(EVT_SFX, SFX_REVEAL, 0, 0.0, 0.0);
        let cx = self.b_get(i, B_X) + self.b_get(i, B_W) * 0.5;
        let cy = self.b_get(i, B_Y) + self.b_get(i, B_H) * 0.5;
        self.particles
            .burst(cx as f32, cy as f32, 0x3ee6_d4ff, 12, 5.0);
    }

    fn emit_kill(&mut self, p_idx: usize, cause: i32, god: bool, src: usize) {
        if self.over {
            return;
        }
        if god && cause != CAUSE_FELL {
            return;
        }
        self.over = true;
        self.push_event(EVT_KILL, p_idx as i32, cause, if src == usize::MAX { -1.0 } else { src as f64 }, 0.0);
    }

    pub fn step_buttons(&mut self, dt: f64) {
        self.events.clear();
        let n_buttons = self.num_buttons();
        let n_players = self.num_players();
        let n_blocks = self.num_blocks();

        for i in 0..n_buttons {
            let base = i * BUTTON_STRIDE;
            let zone = Rect {
                x: self.buttons[base + BT_X],
                y: self.buttons[base + BT_Y] - 0.4,
                w: self.buttons[base + BT_W],
                h: 0.45,
            };
            let flags = self.buttons[base + BT_FLAGS] as u32;
            let was = (flags & BTF_DOWN) != 0;
            let mut down_now = (flags & BTF_LATCHED) != 0;

            if !down_now {
                for j in 0..n_players {
                    if !self.player_flag(j, PF_DEAD | PF_DONE) && overlap(self.player_rect(j), zone)
                    {
                        down_now = true;
                        break;
                    }
                }
            }
            if !down_now {
                for j in 0..n_blocks {
                    if self.block_flag(j, BF_CRATE)
                        && !self.block_flag(j, BF_GONE)
                        && overlap(self.block_rect(j), zone)
                    {
                        down_now = true;
                        break;
                    }
                }
            }

            let mut new_flags = flags & !BTF_DOWN;
            if down_now {
                new_flags |= BTF_DOWN;
                if (flags & BTF_LATCH) != 0 {
                    new_flags |= BTF_LATCHED;
                }
            }
            self.buttons[base + BT_FLAGS] = new_flags as f64;
            self.buttons[base + BT_HELD] = if down_now {
                self.buttons[base + BT_HELD] + dt
            } else {
                0.0
            };
            if down_now && !was {
                self.push_event(EVT_SFX, SFX_CLICK, 0, 0.0, 0.0);
            }
        }
    }

    #[allow(clippy::too_many_arguments)]
    pub fn step_sim(
        &mut self,
        dt: f64,
        t: f64,
        ctl_bits: u32,
        jump_pressed_bits: u32,
        g: f64,
        invert: bool,
        swap: bool,
        speed_mul: f64,
        jump_delay: f64,
        chained: bool,
        rope: f64,
        god: bool,
        over_in: bool,
        won_in: bool,
        wind: f64,
        hold_players: bool,
    ) {
        self.events.clear();
        self.wind = wind;
        self.g = g;
        self.over = over_in;
        self.won = won_in;

        self.step_world(dt, t, god);
        if hold_players {
            return;
        }

        if !self.over && !self.won {
            let n_players = self.num_players();
            for i in 0..n_players {
                if !self.player_flag(i, PF_DEAD | PF_DONE) {
                    self.step_player(
                        i,
                        dt,
                        t,
                        ctl_bits,
                        jump_pressed_bits,
                        invert,
                        swap,
                        speed_mul,
                        jump_delay,
                    );
                }
            }
        }

        if !self.over && !self.won && chained {
            step_chain(self, t, self.g, rope);
        }

        if !self.over && !self.won {
            let n_players = self.num_players();
            for i in 0..n_players {
                if self.player_flag(i, PF_DEAD | PF_DONE) {
                    continue;
                }
                self.check_contacts(i, god);
                if self.over || self.won {
                    break;
                }
            }
        }
    }

    fn step_world(&mut self, dt: f64, t: f64, god: bool) {
        self.moving.clear();
        let n_blocks = self.num_blocks();
        let n_players = self.num_players();

        for i in 0..n_blocks {
            if self.block_flag(i, BF_GONE) {
                continue;
            }
            let ox = self.b_get(i, B_X);
            let oy = self.b_get(i, B_Y);

            if self.block_flag(i, BF_HAS_GOAL) && !self.block_flag(i, BF_FALLING) {
                let gx = self.b_get(i, B_GOAL_X) - ox;
                let gy = self.b_get(i, B_GOAL_Y) - oy;
                let dist = gx.hypot(gy);
                let mv = self.b_get(i, B_GOAL_SPEED) * dt;
                if dist <= mv {
                    self.b_set(i, B_X, self.b_get(i, B_GOAL_X));
                    self.b_set(i, B_Y, self.b_get(i, B_GOAL_Y));
                } else {
                    self.b_set(i, B_X, ox + (gx / dist) * mv);
                    self.b_set(i, B_Y, oy + (gy / dist) * mv);
                }
            }

            if self.block_flag(i, BF_CRATE) && !self.block_flag(i, BF_FALLING) {
                let vy = (self.b_get(i, B_VY) + GRAV * dt).min(MAX_FALL);
                self.b_set(i, B_VY, vy);
                let new_y = self.b_get(i, B_Y) + vy * dt;
                self.b_set(i, B_Y, new_y);
                for j in 0..n_blocks {
                    if j == i || !self.block_solid(j) {
                        continue;
                    }
                    let br = self.block_rect(i);
                    let or = self.block_rect(j);
                    if !overlap(br, or) {
                        continue;
                    }
                    let cur_vy = self.b_get(i, B_VY);
                    if cur_vy > 0.0 {
                        if cur_vy > 6.0 {
                            self.push_event(EVT_SFX, SFX_THUD, 0, 0.0, 0.0);
                        }
                        self.b_set(i, B_Y, or.y - br.h);
                    } else {
                        self.b_set(i, B_Y, or.y + or.h);
                    }
                    self.b_set(i, B_VY, 0.0);
                }
                if self.b_get(i, B_Y) > ROWS + 4.0 {
                    self.set_block_flag(i, BF_GONE, true);
                }
            }

            if self.block_flag(i, BF_MIMIC) && !self.block_flag(i, BF_GONE) {
                let br = self.block_rect(i);
                let mz = Rect {
                    x: br.x - 0.06,
                    y: br.y - 0.06,
                    w: br.w + 0.12,
                    h: br.h + 0.12,
                };
                let mut toucher: Option<usize> = None;
                for j in 0..n_players {
                    if !self.player_flag(j, PF_DEAD | PF_DONE) && overlap(self.player_rect(j), mz) {
                        toucher = Some(j);
                        break;
                    }
                }
                let armed = self.b_get(i, B_ARMED);
                if armed == 0.0 {
                    if let Some(tp) = toucher {
                        self.b_set(i, B_ARMED, t);
                        self.push_event(EVT_SFX, SFX_TRAP, 0, 0.0, 0.0);
                        self.push_event(EVT_MIMIC_SAY, tp as i32, 0, 0.0, 0.0);
                    }
                }
                let armed = self.b_get(i, B_ARMED);
                if armed != 0.0 && !self.block_flag(i, BF_SPIKY) && t - armed > 0.25 {
                    self.set_block_flag(i, BF_SPIKY, true);
                    self.push_event(EVT_SFX, SFX_POP, 0, 0.0, 0.0);
                }
                if self.block_flag(i, BF_SPIKY) {
                    if let Some(tp) = toucher {
                        self.emit_kill(tp, CAUSE_MIMIC, god, i);
                    }
                }
                if armed != 0.0 && t - armed > 1.75 {
                    self.set_block_flag(i, BF_GONE, true);
                    self.particles.burst(
                        (br.x + br.w * 0.5) as f32,
                        (br.y + br.h * 0.5) as f32,
                        0xc98b_4aff,
                        20,
                        6.0,
                    );
                }
            }

            let flash = self.b_get(i, B_FLASH);
            if flash > 0.0 {
                self.b_set(i, B_FLASH, flash - dt);
            }

            let crumble = self.b_get(i, B_CRUMBLE);
            if crumble != 0.0 && !self.block_flag(i, BF_PENDING) && !self.block_flag(i, BF_FALLING)
            {
                for j in 0..n_players {
                    if !self.player_flag(j, PF_DEAD | PF_DONE)
                        && (self.p_get(j, P_GROUND_IDX) as i32) == (i as i32)
                    {
                        self.set_block_flag(i, BF_PENDING, true);
                        self.b_set(i, B_SHAKE_T, crumble);
                        self.set_block_flag(i, BF_LAND, false);
                        break;
                    }
                }
            }

            if self.block_flag(i, BF_PENDING) {
                let st = self.b_get(i, B_SHAKE_T) - dt;
                self.b_set(i, B_SHAKE_T, st);
                if st <= 0.0 {
                    self.set_block_flag(i, BF_PENDING, false);
                    self.set_block_flag(i, BF_FALLING, true);
                    self.push_event(EVT_SFX, SFX_TRAP, 0, 0.0, 0.0);
                }
            }

            if self.block_flag(i, BF_FALLING) {
                let f = {
                    let raw = self.b_get(i, B_FALL);
                    if raw != 0.0 {
                        raw
                    } else {
                        1.0
                    }
                };
                let vy = (self.b_get(i, B_VY) + GRAV * 1.4 * f * dt).min(40.0 * f);
                self.b_set(i, B_VY, vy);
                let new_y = self.b_get(i, B_Y) + vy * dt;
                self.b_set(i, B_Y, new_y);

                if self.block_flag(i, BF_LAND) {
                    for j in 0..n_blocks {
                        if j != i && self.block_solid(j) && !self.block_flag(j, BF_FALLING) {
                            let br = self.block_rect(i);
                            let or = self.block_rect(j);
                            if overlap(br, or) {
                                self.b_set(i, B_Y, or.y - br.h);
                                self.b_set(i, B_VY, 0.0);
                                self.set_block_flag(i, BF_FALLING, false);
                                self.set_block_flag(i, BF_LAND, false);
                                self.push_event(EVT_SHAKE, 0, 0, 0.3, 0.35);
                                self.push_event(EVT_SFX, SFX_THUD, 0, 0.0, 0.0);
                                self.particles.burst(
                                    (br.x + br.w * 0.5) as f32,
                                    or.y as f32,
                                    0xd9d6_eaff,
                                    18,
                                    6.0,
                                );
                            }
                        }
                    }
                }
                if self.b_get(i, B_Y) > ROWS + 6.0 {
                    self.set_block_flag(i, BF_GONE, true);
                }
            }

            let dx = self.b_get(i, B_X) - ox;
            let dy = self.b_get(i, B_Y) - oy;
            self.b_set(i, B_DX, dx);
            self.b_set(i, B_DY, dy);
            if self.block_solid(i) && (dx != 0.0 || dy != 0.0) {
                self.moving.push(i);
            }
        }

        let n_moving = self.moving.len();
        for i in 0..n_players {
            if self.over {
                break;
            }
            if self.player_flag(i, PF_DEAD | PF_DONE) {
                continue;
            }
            let g_idx = self.p_get(i, P_GROUND_IDX) as i32;
            if g_idx >= 0 && (g_idx as usize) < n_blocks {
                let dx = self.b_get(g_idx as usize, B_DX);
                if dx != 0.0 {
                    self.p_add(i, P_X, dx);
                }
            }
            let on_p = self.p_get(i, P_ON_P_IDX) as i32;
            if on_p >= 0 && (on_p as usize) < n_players {
                let q = on_p as usize;
                if !self.player_flag(q, PF_DEAD | PF_DONE) {
                    let ldx = self.p_get(q, P_LAST_DX);
                    if ldx != 0.0 {
                        self.p_add(i, P_X, ldx);
                    }
                }
            }

            for m_i in 0..n_moving {
                let b_idx = self.moving[m_i];
                let pr = self.player_rect(i);
                let br = self.block_rect(b_idx);
                if !overlap(pr, br) {
                    continue;
                }
                let bdx = self.b_get(b_idx, B_DX);
                let bdy = self.b_get(b_idx, B_DY);
                if bdy.abs() >= bdx.abs() {
                    let py = if bdy > 0.0 { br.y + br.h } else { br.y - pr.h };
                    self.p_set(i, P_Y, py);
                    self.p_set(i, P_VY, self.b_get(b_idx, B_VY));
                } else {
                    let px = if bdx > 0.0 { br.x + br.w } else { br.x - pr.w };
                    self.p_set(i, P_X, px);
                }
                let pr_after = self.player_rect(i);
                for k in 0..n_blocks {
                    if k != b_idx && self.block_solid(k) && overlap(pr_after, self.block_rect(k)) {
                        self.emit_kill(i, CAUSE_CRUSHED, god, b_idx);
                        break;
                    }
                }
                if self.over {
                    break;
                }
            }
        }

        let n_spikes = self.num_spikes();
        for i in 0..n_spikes {
            let b = i * SPIKE_STRIDE;
            self.spikes[b + S_OUT] =
                approach(self.spikes[b + S_OUT], self.spikes[b + S_TARGET], dt * 14.0);
        }

        let n_saws = self.num_saws();
        for i in 0..n_saws {
            let b = i * SAW_STRIDE;
            self.saws[b + SW_X] += self.saws[b + SW_VX] * dt;
            self.saws[b + SW_Y] += self.saws[b + SW_VY] * dt;
            self.saws[b + SW_ROT] += dt * 12.0;
        }

        let n_lasers = self.num_lasers();
        for i in 0..n_lasers {
            let b = i * LASER_STRIDE;
            let on = self.lasers[b + L_ON];
            let off = self.lasers[b + L_OFF];
            let phase = self.lasers[b + L_PHASE];
            let c = (t + phase) % (on + off);
            let live = c < on;
            let warn = !live && c > on + off - 0.35;
            let mut flags = 0u32;
            if live {
                flags |= LF_LIVE;
            }
            if warn {
                flags |= LF_WARN;
            }
            self.lasers[b + L_FLAGS] = flags as f64;
        }

        let n_doors = self.num_doors();
        for i in 0..n_doors {
            let b = i * DOOR_STRIDE;
            self.doors[b + D_SPIN] += dt;
            let flags = self.doors[b + D_FLAGS] as u32;
            if (flags & DF_HAS_TWEEN) != 0 {
                let dx = self.doors[b + D_TW_X] - self.doors[b + D_X];
                let dy = self.doors[b + D_TW_Y] - self.doors[b + D_Y];
                let dist = dx.hypot(dy);
                let mv = self.doors[b + D_TW_SPEED] * dt;
                if dist <= mv {
                    self.doors[b + D_X] = self.doors[b + D_TW_X];
                    self.doors[b + D_Y] = self.doors[b + D_TW_Y];
                    self.doors[b + D_FLAGS] = (flags & !DF_HAS_TWEEN) as f64;
                } else {
                    self.doors[b + D_X] += (dx / dist) * mv;
                    self.doors[b + D_Y] += (dy / dist) * mv;
                }
            }
        }
    }

    #[allow(clippy::too_many_arguments)]
    fn step_player(
        &mut self,
        p_idx: usize,
        dt: f64,
        t: f64,
        ctl_bits: u32,
        jump_pressed_bits: u32,
        invert: bool,
        swap: bool,
        speed_mul: f64,
        jump_delay: f64,
    ) {
        let g = self.g;
        let src = if swap { 1 - p_idx } else { p_idx };
        let c_left = (ctl_bits & (1 << (src * 3))) != 0;
        let c_right = (ctl_bits & (1 << (src * 3 + 1))) != 0;
        let c_jump = (ctl_bits & (1 << (src * 3 + 2))) != 0;
        let jump_fresh = (jump_pressed_bits & (1 << src)) != 0;

        let x0 = self.p_get(p_idx, P_X);
        let mut dir = (if c_right { 1.0 } else { 0.0 }) - (if c_left { 1.0 } else { 0.0 });
        if invert {
            dir = -dir;
        }
        let grounded = self.player_flag(p_idx, PF_GROUNDED);
        let mut acc = if grounded { ACC_G } else { ACC_A };
        if dir == 0.0 && grounded {
            acc = FRIC;
        }
        let vx = approach(
            self.p_get(p_idx, P_VX),
            dir * SPEED * speed_mul,
            acc * speed_mul * dt,
        );
        self.p_set(p_idx, P_VX, vx);
        if dir != 0.0 {
            self.p_set(p_idx, P_FACE, dir);
        }

        if jump_fresh {
            if jump_delay > 0.0 {
                self.jq[p_idx].push(t + jump_delay);
            } else {
                self.p_set(p_idx, P_BUF, BUFFER);
                self.set_player_flag(p_idx, PF_LAGGED, false);
            }
        }
        while !self.jq[p_idx].is_empty() && self.jq[p_idx][0] <= t {
            self.jq[p_idx].remove(0);
            self.p_set(p_idx, P_BUF, 0.04);
            self.set_player_flag(p_idx, PF_LAGGED, true);
        }

        let buf = self.p_get(p_idx, P_BUF) - dt;
        self.p_set(p_idx, P_BUF, buf);
        let coy = if grounded {
            COYOTE
        } else {
            self.p_get(p_idx, P_COY) - dt
        };
        self.p_set(p_idx, P_COY, coy);
        let hang = self.p_get(p_idx, P_HANG) - dt;
        self.p_set(p_idx, P_HANG, hang);

        let air = !(coy > 0.0 || hang > 0.0) && self.p_get(p_idx, P_DJ) > 0.0 && self.player_flag(p_idx, PF_AIR_JUMP);
        if buf > 0.0 && (coy > 0.0 || hang > 0.0 || air) {
            if air {
                self.set_player_flag(p_idx, PF_AIR_JUMP, false);
                let pr = self.player_rect(p_idx);
                self.particles.burst((pr.x + pr.w * 0.5) as f32, (pr.y + pr.h) as f32, 0xe8dc_c0ff, 10, 4.0);
            }
            self.p_set(p_idx, P_VY, -JUMP * g);
            self.p_set(p_idx, P_BUF, 0.0);
            self.p_set(p_idx, P_COY, 0.0);
            self.p_set(p_idx, P_HANG, 0.0);
            self.set_player_flag(p_idx, PF_GROUNDED, false);
            self.p_set(p_idx, P_GROUND_IDX, -1.0);
            let lagged = self.player_flag(p_idx, PF_LAGGED);
            self.set_player_flag(p_idx, PF_JUMPING, !lagged);
            self.set_player_flag(p_idx, PF_CUT, false);
            self.p_set(p_idx, P_SX, 0.7);
            self.p_set(p_idx, P_SY, 1.3);
            self.push_event(EVT_SFX, SFX_JUMP, 0, 0.0, 0.0);
            self.push_event(EVT_JUMP_HOOK, p_idx as i32, 0, 0.0, 0.0);
        }

        let cur_vy = self.p_get(p_idx, P_VY);
        if self.player_flag(p_idx, PF_JUMPING)
            && !self.player_flag(p_idx, PF_CUT)
            && !c_jump
            && cur_vy * g < 0.0
        {
            self.p_set(p_idx, P_VY, cur_vy * 0.5);
            self.set_player_flag(p_idx, PF_CUT, true);
        }

        let mut vy = clamp(self.p_get(p_idx, P_VY) + GRAV * g * dt, -MAX_FALL, MAX_FALL);
        let n_ladders = self.num_ladders();
        if n_ladders > 0 {
            let pr = self.player_rect(p_idx);
            for i in 0..n_ladders {
                let lb = i * LADDER_STRIDE;
                let lr = Rect {
                    x: self.ladders[lb],
                    y: self.ladders[lb + 1],
                    w: self.ladders[lb + 2],
                    h: self.ladders[lb + 3],
                };
                if overlap(pr, lr) {
                    vy = if c_jump {
                        -6.0 * g
                    } else {
                        (vy * g).min(2.0) * g
                    };
                    break;
                }
            }
        }
        self.p_set(p_idx, P_VY, vy);

        // Horizontal
        let vx = self.p_get(p_idx, P_VX);
        self.p_add(p_idx, P_X, (vx + self.wind) * dt);
        let n_blocks = self.num_blocks();
        for i in 0..n_blocks {
            if !self.block_solid(i) {
                continue;
            }
            let pr = self.player_rect(p_idx);
            let br = self.block_rect(i);
            if !overlap(pr, br) {
                continue;
            }
            let cur_vx = self.p_get(p_idx, P_VX);
            if self.block_flag(i, BF_CRATE) && cur_vx != 0.0 {
                let amt = if cur_vx > 0.0 {
                    pr.x + pr.w - br.x
                } else {
                    pr.x - (br.x + br.w)
                };
                if self.push_crate(i, amt) {
                    continue;
                }
            }
            self.reveal_block(i);
            if cur_vx > 0.0 {
                self.p_set(p_idx, P_X, br.x - pr.w);
            } else if cur_vx < 0.0 {
                self.p_set(p_idx, P_X, br.x + br.w);
            }
            self.p_set(p_idx, P_VX, 0.0);
        }
        let pw = self.p_get(p_idx, P_W);
        let px = self.p_get(p_idx, P_X);
        if px < 0.0 {
            self.p_set(p_idx, P_X, 0.0);
            self.p_set(p_idx, P_VX, 0.0);
        } else if px > COLS - pw {
            self.p_set(p_idx, P_X, COLS - pw);
            self.p_set(p_idx, P_VX, 0.0);
        }

        // Vertical
        let was_grounded = self.player_flag(p_idx, PF_GROUNDED);
        self.set_player_flag(p_idx, PF_GROUNDED, false);
        self.p_set(p_idx, P_GROUND_IDX, -1.0);
        self.p_set(p_idx, P_ON_P_IDX, -1.0);
        let foot0 = if g > 0.0 {
            self.p_get(p_idx, P_Y) + self.p_get(p_idx, P_H)
        } else {
            self.p_get(p_idx, P_Y)
        };
        let vy = self.p_get(p_idx, P_VY);
        self.p_add(p_idx, P_Y, vy * dt);

        for i in 0..n_blocks {
            if !self.block_solid(i) {
                continue;
            }
            let pr = self.player_rect(p_idx);
            let br = self.block_rect(i);
            if !overlap(pr, br) {
                continue;
            }
            self.reveal_block(i);
            let cur_vy = self.p_get(p_idx, P_VY);
            if cur_vy > 0.0 {
                self.p_set(p_idx, P_Y, br.y - pr.h);
            } else if cur_vy < 0.0 {
                self.p_set(p_idx, P_Y, br.y + br.h);
            }
            if cur_vy * g > 0.0 {
                self.set_player_flag(p_idx, PF_GROUNDED, true);
                self.p_set(p_idx, P_GROUND_IDX, i as f64);
            }
            self.p_set(p_idx, P_VY, 0.0);
        }

        // Head-stacking
        let n_players = self.num_players();
        if n_players > 1 && self.p_get(p_idx, P_VY) * g >= 0.0 {
            for q_idx in 0..n_players {
                if q_idx == p_idx || self.player_flag(q_idx, PF_DEAD | PF_DONE) {
                    continue;
                }
                let pr = self.player_rect(p_idx);
                let qr = self.player_rect(q_idx);
                if !overlap(pr, qr) {
                    continue;
                }
                let head = if g > 0.0 { qr.y } else { qr.y + qr.h };
                let ok = if g > 0.0 {
                    foot0 <= head + 0.12
                } else {
                    foot0 >= head - 0.12
                };
                if ok {
                    self.p_set(p_idx, P_Y, if g > 0.0 { qr.y - pr.h } else { qr.y + qr.h });
                    self.p_set(p_idx, P_VY, 0.0);
                    self.set_player_flag(p_idx, PF_GROUNDED, true);
                    self.p_set(p_idx, P_ON_P_IDX, q_idx as f64);
                }
            }
        }

        let x_now = self.p_get(p_idx, P_X);
        self.p_set(p_idx, P_LAST_DX, x_now - x0);
        if self.player_flag(p_idx, PF_GROUNDED) && !was_grounded {
            self.p_set(p_idx, P_SX, 1.25);
            self.p_set(p_idx, P_SY, 0.78);
            self.set_player_flag(p_idx, PF_JUMPING, false);
        }
        let sx = approach(self.p_get(p_idx, P_SX), 1.0, dt * 4.0);
        let sy = approach(self.p_get(p_idx, P_SY), 1.0, dt * 4.0);
        self.p_set(p_idx, P_SX, sx);
        self.p_set(p_idx, P_SY, sy);
    }

    fn push_crate(&mut self, b_idx: usize, amt: f64) -> bool {
        let ox = self.b_get(b_idx, B_X);
        let nx = ox + amt;
        self.b_set(b_idx, B_X, nx);
        let w = self.b_get(b_idx, B_W);
        let mut ok = nx >= 0.0 && nx + w <= COLS;
        if ok {
            let br = self.block_rect(b_idx);
            let n_blocks = self.num_blocks();
            for j in 0..n_blocks {
                if j != b_idx && self.block_solid(j) && overlap(br, self.block_rect(j)) {
                    ok = false;
                    break;
                }
            }
        }
        if !ok {
            self.b_set(b_idx, B_X, ox);
            return false;
        }
        let prev_dx = self.b_get(b_idx, B_DX);
        self.b_set(b_idx, B_DX, prev_dx + amt);
        true
    }

    fn check_contacts(&mut self, p_idx: usize, god: bool) {
        let pr = self.player_rect(p_idx);

        let n_spikes = self.num_spikes();
        for i in 0..n_spikes {
            let sflags = self.spike_flags(i);
            let sout = self.spikes[i * SPIKE_STRIDE + S_OUT];
            if (sflags & SF_FAKE) == 0 && sout > 0.6 && overlap(pr, self.spike_box(i)) {
                self.emit_kill(p_idx, CAUSE_SPIKES, god, i);
                if self.over {
                    return;
                }
            }
        }

        let n_saws = self.num_saws();
        for i in 0..n_saws {
            let b = i * SAW_STRIDE;
            let sx = self.saws[b + SW_X];
            let sy = self.saws[b + SW_Y];
            let sr = self.saws[b + SW_R];
            let cx = clamp(sx, pr.x, pr.x + pr.w);
            let cy = clamp(sy, pr.y, pr.y + pr.h);
            if (sx - cx).hypot(sy - cy) < sr * 0.82 {
                self.emit_kill(p_idx, CAUSE_SAW, god, i);
                if self.over {
                    return;
                }
            }
        }

        let n_lasers = self.num_lasers();
        for i in 0..n_lasers {
            let b = i * LASER_STRIDE;
            if (self.lasers[b + L_FLAGS] as u32 & LF_LIVE) != 0 {
                let lr = Rect {
                    x: self.lasers[b + L_X],
                    y: self.lasers[b + L_Y],
                    w: self.lasers[b + L_W],
                    h: self.lasers[b + L_H],
                };
                if overlap(pr, lr) {
                    self.emit_kill(p_idx, CAUSE_LASER, god, i);
                    if self.over {
                        return;
                    }
                }
            }
        }

        if pr.y > ROWS + 1.0 || pr.y < -3.0 {
            self.emit_kill(p_idx, CAUSE_FELL, god, usize::MAX);
            return;
        }

        let n_pads = self.num_pads();
        for i in 0..n_pads {
            let pg = self.pads[i * PAD_STRIDE + PD_G];
            if self.g != pg && overlap(pr, self.pad_box(i)) {
                self.g = pg;
                self.push_event(EVT_SFX, SFX_FLIP, 0, 0.0, 0.0);
                self.push_event(EVT_PAD_FLIP, p_idx as i32, pg as i32, 0.0, 0.0);
                let n_players = self.num_players();
                for q in 0..n_players {
                    self.set_player_flag(q, PF_JUMPING | PF_GROUNDED, false);
                    self.p_set(q, P_GROUND_IDX, -1.0);
                }
                self.particles.burst(
                    (pr.x + pr.w * 0.5) as f32,
                    (pr.y + pr.h * 0.5) as f32,
                    0xa77b_ffff,
                    14,
                    6.0,
                );
            }
        }

        let n_doors = self.num_doors();
        for i in 0..n_doors {
            let dflags = self.doors[i * DOOR_STRIDE + D_FLAGS] as u32;
            if (dflags & (DF_FAKE | DF_HAS_TWEEN)) != 0 {
                continue;
            }
            if overlap(pr, self.door_box(i)) {
                self.push_event(EVT_DOOR, p_idx as i32, i as i32, 0.0, 0.0);
                return;
            }
        }
    }
}
