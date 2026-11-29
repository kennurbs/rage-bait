mod chain;
mod particles;
mod physics;
mod render;
mod types;

use wasm_bindgen::prelude::*;

use crate::physics::SimEngine;
use crate::types::*;

#[wasm_bindgen]
#[derive(Default)]
pub struct SimWasm {
    inner: SimEngine,
}

#[wasm_bindgen]
impl SimWasm {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self {
            inner: SimEngine::new(),
        }
    }

    pub fn ptrs_ptr(&self) -> *const u32 {
        self.inner.ptrs.as_ptr()
    }

    pub fn clear_queues(&mut self) {
        self.inner.clear_queues();
    }

    pub fn clear_particles(&mut self) {
        self.inner.particles.clear();
    }

    pub fn burst_particles(&mut self, x: f32, y: f32, color: u32, n: usize, speed: f32) {
        self.inner.particles.burst(x, y, color, n, speed);
    }

    pub fn step_particles(&mut self, dt: f32) {
        self.inner.particles.step(dt);
    }

    pub fn set_button_sizes(&mut self, n_players: usize, n_blocks: usize, n_buttons: usize) {
        self.inner.players.resize(n_players * PLAYER_STRIDE, 0.0);
        self.inner.blocks.resize(n_blocks * BLOCK_STRIDE, 0.0);
        self.inner.buttons.resize(n_buttons * BUTTON_STRIDE, 0.0);
        self.inner.sync_ptrs();
    }

    #[allow(clippy::too_many_arguments)]
    pub fn set_sizes(
        &mut self,
        n_players: usize,
        n_blocks: usize,
        n_spikes: usize,
        n_saws: usize,
        n_lasers: usize,
        n_pads: usize,
        n_doors: usize,
        n_buttons: usize,
        n_ladders: usize,
        n_flags: usize,
    ) {
        self.inner.players.resize(n_players * PLAYER_STRIDE, 0.0);
        self.inner.blocks.resize(n_blocks * BLOCK_STRIDE, 0.0);
        self.inner.spikes.resize(n_spikes * SPIKE_STRIDE, 0.0);
        self.inner.saws.resize(n_saws * SAW_STRIDE, 0.0);
        self.inner.lasers.resize(n_lasers * LASER_STRIDE, 0.0);
        self.inner.pads.resize(n_pads * PAD_STRIDE, 0.0);
        self.inner.doors.resize(n_doors * DOOR_STRIDE, 0.0);
        self.inner.buttons.resize(n_buttons * BUTTON_STRIDE, 0.0);
        self.inner.ladders.resize(n_ladders * LADDER_STRIDE, 0.0);
        self.inner.flags.resize(n_flags * FLAG_STRIDE, 0.0);
        self.inner.sync_ptrs();
    }

    pub fn events_len(&self) -> usize {
        self.inner.events.len()
    }

    pub fn verts_len(&self) -> usize {
        self.inner.verts.len()
    }

    pub fn is_over(&self) -> bool {
        self.inner.over
    }

    pub fn step_buttons(&mut self, dt: f64) {
        self.inner.step_buttons(dt);
        self.inner.sync_ptrs();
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
        self.inner.step_sim(
            dt,
            t,
            ctl_bits,
            jump_pressed_bits,
            g,
            invert,
            swap,
            speed_mul,
            jump_delay,
            chained,
            rope,
            god,
            over_in,
            won_in,
            wind,
            hold_players,
        );
        self.inner.sync_ptrs();
    }

    // the level world, drawn in four layers (render.rs); seg_end(i) is where layer i ends in the vertex buffer
    #[allow(clippy::too_many_arguments)]
    pub fn build_world(&mut self, t: f64, area: usize, calm: bool, g: f64, invert: bool, chained: bool, rope: f64, cur: usize, dark_r: f64, dark_a: f64) {
        self.inner.build_world(t, area, calm, g, invert, chained, rope, cur, dark_r, dark_a);
        self.inner.sync_ptrs();
    }

    pub fn seg_end(&self, i: usize) -> u32 {
        self.inner.seg_ends[i]
    }

    // where a piece of art is in TS's texture atlas (render.rs SLOT_* numbers)
    pub fn set_atlas(&mut self, slot: usize, layer: f32, x: f32, y: f32, w: f32, h: f32) {
        if self.inner.atlas.len() <= slot {
            self.inner.atlas.resize(slot + 1, [0.0; 5]);
        }
        self.inner.atlas[slot] = [layer, x, y, w, h];
    }

    // a pixelfx sheet's frame data (render.rs FX_* ids)
    #[allow(clippy::too_many_arguments)]
    pub fn set_fx(&mut self, id: usize, w: f32, h: f32, px: f32, py: f32, cols: f32, n: f32, fps: f32, looping: bool) {
        if self.inner.fx.len() <= id {
            self.inner.fx.resize(id + 1, [0.0; 8]);
        }
        self.inner.fx[id] = [w, h, px, py, cols, n, fps, if looping { 1.0 } else { 0.0 }];
    }

    pub fn set_snag_t(&mut self, v: f64) {
        self.inner.snag_t = v;
    }

    pub fn snag_t(&self) -> f64 {
        self.inner.snag_t
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn add_block(eng: &mut SimEngine, x: f64, y: f64, w: f64, h: f64, flags: u32) {
        let mut b = [0.0; BLOCK_STRIDE];
        b[B_X] = x;
        b[B_Y] = y;
        b[B_W] = w;
        b[B_H] = h;
        b[B_FALL] = 1.0;
        b[B_FLAGS] = flags as f64;
        eng.blocks.extend_from_slice(&b);
    }

    fn add_player(eng: &mut SimEngine, x: f64, y: f64) {
        let mut p = [0.0; PLAYER_STRIDE];
        p[P_X] = x;
        p[P_Y] = y;
        p[P_W] = PW;
        p[P_H] = PH;
        p[P_FACE] = 1.0;
        p[P_SX] = 1.0;
        p[P_SY] = 1.0;
        p[P_GROUND_IDX] = -1.0;
        p[P_ON_P_IDX] = -1.0;
        eng.players.extend_from_slice(&p);
    }

    fn has_kill(eng: &SimEngine, cause: i32) -> bool {
        eng.events
            .as_chunks::<EVT_STRIDE>()
            .0
            .iter()
            .any(|e| e[0] as u32 == EVT_KILL && e[2] as i32 == cause)
    }

    #[test]
    fn player_lands_on_floor_and_jumps() {
        let mut eng = SimEngine::new();
        add_block(&mut eng, 0.0, 15.0, 32.0, 3.0, BF_SOLID);
        add_player(&mut eng, 2.0, 14.0);
        let dt = 1.0 / 120.0;
        for step in 1..=30 {
            eng.step_sim(
                dt,
                step as f64 * dt,
                0,
                0,
                1.0,
                false,
                false,
                1.0,
                0.0,
                false,
                4.2,
                false,
                false,
                false, 0.0, false
            );
        }
        assert!(eng.player_flag(0, PF_GROUNDED));
        assert!((eng.p_get(0, P_Y) - (15.0 - PH)).abs() < 1e-9);
        eng.step_sim(
            dt,
            31.0 * dt,
            0b100,
            1,
            1.0,
            false,
            false,
            1.0,
            0.0,
            false,
            4.2,
            false,
            false,
            false, 0.0, false
        );
        assert!(!eng.player_flag(0, PF_GROUNDED));
        assert!(eng.p_get(0, P_VY) < -15.0);
    }

    #[test]
    fn chained_anchor_and_particle_pool() {
        let mut eng = SimEngine::new();
        add_block(&mut eng, 0.0, 15.0, 4.0, 3.0, BF_SOLID);
        add_player(&mut eng, 2.0, 15.0 - PH);
        add_player(&mut eng, 8.0, 16.0);
        eng.set_player_flag(0, PF_GROUNDED, true);
        eng.step_sim(
            1.0 / 120.0,
            0.1,
            0,
            0,
            1.0,
            false,
            false,
            1.0,
            0.0,
            true,
            4.2,
            false,
            false,
            false, 0.0, false
        );
        assert!(eng.player_flag(0, PF_TAUT));
        assert!(eng.p_get(1, P_HANG) > 0.0);

        eng.particles.burst(5.0, 5.0, 0xff00_00ff, 24, 6.0);
        assert_eq!(eng.particles.count, 24);
        for _ in 0..200 {
            eng.particles.step(1.0 / 60.0);
        }
        assert_eq!(eng.particles.count, 0);

        eng.build_world(0.5, 0, false, 1.0, false, true, 4.2, 0, 3.0, 1.0);
        assert!(!eng.verts.is_empty());
        assert_eq!(eng.verts.len() % VERT_STRIDE, 0);
        // the four layers end in order, the last one at the end of the buffer
        assert!(eng.seg_ends.windows(2).all(|w| w[0] <= w[1]));
        assert_eq!(eng.seg_ends[3] as usize, eng.verts.len());
    }

    #[test]
    fn crate_push_and_crusher_events() {
        let mut eng = SimEngine::new();
        add_block(&mut eng, 0.0, 15.0, 32.0, 3.0, BF_SOLID);
        add_block(&mut eng, 5.0, 14.0, 1.0, 1.0, BF_SOLID | BF_CRATE);
        add_player(&mut eng, 4.1, 15.0 - PH);
        eng.set_player_flag(0, PF_GROUNDED, true);
        eng.p_set(0, P_VX, 8.0);
        let cx0 = eng.b_get(1, B_X);
        for s in 1..=5 {
            eng.step_sim(
                1.0 / 120.0,
                s as f64 / 120.0,
                0b010,
                0,
                1.0,
                false,
                false,
                1.0,
                0.0,
                false,
                4.2,
                false,
                false,
                false, 0.0, false
            );
        }
        assert!(eng.b_get(1, B_X) > cx0);
    }

    #[test]
    fn mimic_arms_spikes_and_kills() {
        let mut eng = SimEngine::new();
        add_block(&mut eng, 0.0, 15.0, 32.0, 3.0, BF_SOLID);
        add_block(
            &mut eng,
            5.0,
            14.0,
            1.0,
            1.0,
            BF_SOLID | BF_CRATE | BF_MIMIC,
        );
        add_player(&mut eng, 4.22, 15.0 - PH);
        eng.set_player_flag(0, PF_GROUNDED, true);
        eng.step_sim(
            0.01, 0.1, 0, 0, 1.0, false, false, 1.0, 0.0, false, 4.2, false, false, false, 0.0, false
        );
        assert!((eng.b_get(1, B_ARMED) - 0.1).abs() < 1e-9);
        assert!(!eng.block_flag(1, BF_SPIKY));
        // God mode protects against mimic spikes
        eng.step_sim(
            0.01, 0.4, 0, 0, 1.0, false, false, 1.0, 0.0, false, 4.2, true, false, false, 0.0, false
        );
        assert!(eng.block_flag(1, BF_SPIKY));
        assert!(!eng.over);
        // Normal mode kills with CAUSE_MIMIC
        eng.step_sim(
            0.01, 0.5, 0, 0, 1.0, false, false, 1.0, 0.0, false, 4.2, false, false, false, 0.0, false
        );
        assert!(eng.over && has_kill(&eng, CAUSE_MIMIC));
        // Decays after > 1.75s
        eng.step_sim(
            0.01, 2.0, 0, 0, 1.0, false, false, 1.0, 0.0, false, 4.2, false, false, false, 0.0, false
        );
        assert!(eng.block_flag(1, BF_GONE));
    }

    #[test]
    fn crusher_kills_pinned_player() {
        let mut eng = SimEngine::new();
        add_block(&mut eng, 0.0, 15.0, 32.0, 3.0, BF_SOLID);
        add_block(&mut eng, 2.0, 13.0, 2.0, 1.0, BF_SOLID | BF_HAS_GOAL);
        eng.b_set(1, B_GOAL_X, 2.0);
        eng.b_set(1, B_GOAL_Y, 14.5);
        eng.b_set(1, B_GOAL_SPEED, 30.0);
        add_player(&mut eng, 2.5, 15.0 - PH);
        eng.set_player_flag(0, PF_GROUNDED, true);
        eng.step_sim(
            0.02, 0.02, 0, 0, 1.0, false, false, 1.0, 0.0, false, 4.2, false, false, false, 0.0, false
        );
        assert!(eng.over && has_kill(&eng, CAUSE_CRUSHED));
    }

    #[test]
    fn chain_snag_on_popped_spike() {
        let mut eng = SimEngine::new();
        let mut sp = [0.0; SPIKE_STRIDE];
        sp[S_X] = 4.0;
        sp[S_Y] = 15.0;
        sp[S_W] = 2.0;
        sp[S_OUT] = 1.0;
        sp[S_TARGET] = 1.0;
        eng.spikes.extend_from_slice(&sp);
        add_player(&mut eng, 2.0, 14.2);
        add_player(&mut eng, 8.0, 14.2);
        eng.step_sim(
            1.0 / 120.0,
            0.5,
            0,
            0,
            1.0,
            false,
            false,
            1.0,
            0.0,
            true,
            4.2,
            false,
            false,
            false, 0.0, false
        );
        assert!((eng.snag_t - 1.5).abs() < 1e-9);
        assert!(eng
            .events
            .as_chunks::<EVT_STRIDE>()
            .0
            .iter()
            .any(|e| e[0] as u32 == EVT_SNAG));
    }
}
