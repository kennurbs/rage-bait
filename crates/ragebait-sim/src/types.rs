pub const TILE: f64 = 30.0;
pub const COLS: f64 = 32.0;
pub const ROWS: f64 = 18.0;
pub const VW: f64 = COLS * TILE;
pub const VH: f64 = ROWS * TILE;
pub const EPS: f64 = 1e-4;

pub const GRAV: f64 = 62.0;
pub const JUMP: f64 = 20.5;
pub const SPEED: f64 = 8.0;
pub const ACC_G: f64 = 90.0;
pub const ACC_A: f64 = 60.0;
pub const FRIC: f64 = 80.0;
pub const MAX_FALL: f64 = 28.0;
pub const COYOTE: f64 = 0.08;
pub const BUFFER: f64 = 0.12;
pub const PW: f64 = 0.8;
#[cfg(test)] // the knight's height comes from TS; only the tests need it
pub const PH: f64 = 0.9;

pub const PLAYER_STRIDE: usize = 18;
pub const P_X: usize = 0;
pub const P_Y: usize = 1;
pub const P_W: usize = 2;
pub const P_H: usize = 3;
pub const P_VX: usize = 4;
pub const P_VY: usize = 5;
pub const P_FACE: usize = 6;
pub const P_LAST_DX: usize = 7;
pub const P_COY: usize = 8;
pub const P_BUF: usize = 9;
pub const P_HANG: usize = 10;
pub const P_SX: usize = 11;
pub const P_SY: usize = 12;
pub const P_FLAGS: usize = 13;
pub const P_GROUND_IDX: usize = 14;
pub const P_ON_P_IDX: usize = 15;
pub const P_DJ: usize = 16; // the feather: seconds of double jump left (TS counts it down)
pub const P_HURT: usize = 17; // blinking after a hit (drawing only)

pub const PF_GROUNDED: u32 = 1 << 0;
pub const PF_JUMPING: u32 = 1 << 1;
pub const PF_CUT: u32 = 1 << 2;
pub const PF_LAGGED: u32 = 1 << 3;
pub const PF_DEAD: u32 = 1 << 4;
pub const PF_DONE: u32 = 1 << 5;
pub const PF_TAUT: u32 = 1 << 6;
pub const PF_AIR_JUMP: u32 = 1 << 7; // the feather's jump is still unused
pub const PF_SHIELD: u32 = 1 << 8; // the shield's barrier is up (drawing only)

pub const BLOCK_STRIDE: usize = 20;
pub const B_X: usize = 0;
pub const B_Y: usize = 1;
pub const B_W: usize = 2;
pub const B_H: usize = 3;
pub const B_VY: usize = 4;
pub const B_DX: usize = 5;
pub const B_DY: usize = 6;
pub const B_CRUMBLE: usize = 7;
pub const B_SHAKE_T: usize = 8;
pub const B_FLASH: usize = 9;
pub const B_SPARKLE: usize = 10;
pub const B_GOAL_X: usize = 11;
pub const B_GOAL_Y: usize = 12;
pub const B_GOAL_SPEED: usize = 13;
pub const B_ARMED: usize = 14;
pub const B_FALL: usize = 15;
pub const B_FLAGS: usize = 16;
pub const B_LINK: usize = 17;
pub const B_AX: usize = 18; // how far the block moved since it was first drawn (its texture rides along), VW units
pub const B_AY: usize = 19;

pub const BF_SOLID: u32 = 1 << 0;
pub const BF_HIDDEN: u32 = 1 << 1;
pub const BF_PENDING: u32 = 1 << 2;
pub const BF_FALLING: u32 = 1 << 3;
pub const BF_LAND: u32 = 1 << 4;
pub const BF_GONE: u32 = 1 << 5;
pub const BF_CRATE: u32 = 1 << 6;
pub const BF_MIMIC: u32 = 1 << 7;
pub const BF_SPIKY: u32 = 1 << 8;
pub const BF_GHOST: u32 = 1 << 9;
pub const BF_HAS_GOAL: u32 = 1 << 10;

pub const SPIKE_STRIDE: usize = 6;
pub const S_X: usize = 0;
pub const S_Y: usize = 1;
pub const S_W: usize = 2;
pub const S_OUT: usize = 3;
pub const S_TARGET: usize = 4;
pub const S_FLAGS: usize = 5;
pub const SF_DOWN: u32 = 1 << 0;
pub const SF_FAKE: u32 = 1 << 1;

pub const SAW_STRIDE: usize = 7;
pub const SW_X: usize = 0;
pub const SW_Y: usize = 1;
pub const SW_R: usize = 2;
pub const SW_VX: usize = 3;
pub const SW_VY: usize = 4;
pub const SW_ROT: usize = 5;
pub const SW_BURIED: usize = 6;

pub const LASER_STRIDE: usize = 8;
pub const L_X: usize = 0;
pub const L_Y: usize = 1;
pub const L_W: usize = 2;
pub const L_H: usize = 3;
pub const L_ON: usize = 4;
pub const L_OFF: usize = 5;
pub const L_PHASE: usize = 6;
pub const L_FLAGS: usize = 7;
pub const LF_LIVE: u32 = 1 << 0;
pub const LF_WARN: u32 = 1 << 1;

pub const PAD_STRIDE: usize = 4;
pub const PD_X: usize = 0;
pub const PD_Y: usize = 1;
pub const PD_W: usize = 2;
pub const PD_G: usize = 3;

pub const DOOR_STRIDE: usize = 9;
pub const D_X: usize = 0;
pub const D_Y: usize = 1;
pub const D_W: usize = 2;
pub const D_H: usize = 3;
pub const D_SPIN: usize = 4;
pub const D_TW_X: usize = 5;
pub const D_TW_Y: usize = 6;
pub const D_TW_SPEED: usize = 7;
pub const D_FLAGS: usize = 8;
pub const DF_FAKE: u32 = 1 << 0;
pub const DF_HAS_TWEEN: u32 = 1 << 1;

pub const BUTTON_STRIDE: usize = 6;
pub const BT_X: usize = 0;
pub const BT_Y: usize = 1;
pub const BT_W: usize = 2;
pub const BT_HELD: usize = 3;
pub const BT_FLAGS: usize = 4;
pub const BT_COLOR: usize = 5;
pub const BTF_DOWN: u32 = 1 << 0;
pub const BTF_LATCHED: u32 = 1 << 1;
pub const BTF_LATCH: u32 = 1 << 2;

pub const LADDER_STRIDE: usize = 4;
pub const FLAG_STRIDE: usize = 5;

pub const EVT_STRIDE: usize = 5;
pub const EVT_SFX: u32 = 1;
pub const EVT_KILL: u32 = 2;
pub const EVT_DOOR: u32 = 3;
pub const EVT_JUMP_HOOK: u32 = 5;
pub const EVT_PAD_FLIP: u32 = 6;
pub const EVT_SHAKE: u32 = 7;
pub const EVT_MIMIC_SAY: u32 = 8;
pub const EVT_SNAG: u32 = 9;
pub const EVT_RUMBLE: u32 = 10;

pub const PTR_COUNT: usize = 12;

pub const SFX_JUMP: i32 = 0;
pub const SFX_TRAP: i32 = 2;
pub const SFX_THUD: i32 = 3;
pub const SFX_POP: i32 = 4;
pub const SFX_FLIP: i32 = 5;
pub const SFX_REVEAL: i32 = 8;
pub const SFX_CLICK: i32 = 9;

pub const CAUSE_CRUSHED: i32 = 1;
pub const CAUSE_MIMIC: i32 = 2;
pub const CAUSE_SPIKES: i32 = 3;
pub const CAUSE_SAW: i32 = 4;
pub const CAUSE_LASER: i32 = 5;
pub const CAUSE_FELL: i32 = 6;

pub const VERT_STRIDE: usize = 9;

#[derive(Clone, Copy)]
pub struct Rect {
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
}

#[inline(always)]
pub fn clamp(v: f64, a: f64, b: f64) -> f64 {
    if v < a {
        a
    } else if v > b {
        b
    } else {
        v
    }
}

#[inline(always)]
pub fn approach(v: f64, t: f64, d: f64) -> f64 {
    if v < t {
        (v + d).min(t)
    } else {
        (v - d).max(t)
    }
}

#[inline(always)]
pub fn overlap(a: Rect, b: Rect) -> bool {
    a.x < b.x + b.w - EPS && a.x + a.w > b.x + EPS && a.y < b.y + b.h - EPS && a.y + a.h > b.y + EPS
}

#[inline(always)]
pub fn unpack_rgba(c: u32) -> [f32; 4] {
    [
        ((c >> 24) & 0xff) as f32 / 255.0,
        ((c >> 16) & 0xff) as f32 / 255.0,
        ((c >> 8) & 0xff) as f32 / 255.0,
        (c & 0xff) as f32 / 255.0,
    ]
}
