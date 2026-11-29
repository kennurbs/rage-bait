use crate::physics::SimEngine;
use crate::types::*;

pub fn step_chain(eng: &mut SimEngine, t: f64, g: f64, rope: f64) {
    if eng.num_players() < 2 {
        return;
    }
    eng.set_player_flag(0, PF_TAUT, false);
    eng.set_player_flag(1, PF_TAUT, false);
    if eng.player_flag(0, PF_DEAD) || eng.player_flag(1, PF_DEAD) {
        return;
    }
    let ax = eng.p_get(0, P_X) + eng.p_get(0, P_W) * 0.5;
    let ay = eng.p_get(0, P_Y) + eng.p_get(0, P_H) * 0.5;
    let bx = eng.p_get(1, P_X) + eng.p_get(1, P_W) * 0.5;
    let by = eng.p_get(1, P_Y) + eng.p_get(1, P_H) * 0.5;
    let dx = bx - ax;
    let dy = by - ay;
    let d = dx.hypot(dy);

    snag_check(eng, ax, ay, bx, by, t, g);

    if d <= rope || d == 0.0 {
        return;
    }
    let nx = dx / d;
    let ny = dy / d;
    let ex = d - rope;
    let a_ground = eng.player_flag(0, PF_GROUNDED);
    let b_ground = eng.player_flag(1, PF_GROUNDED);
    let mut wa = if a_ground { 0.2 } else { 1.0 };
    let mut wb = if b_ground { 0.2 } else { 1.0 };
    let sum = wa + wb;
    wa /= sum;
    wb /= sum;

    eng.p_add(0, P_X, nx * ex * wa);
    eng.p_add(0, P_Y, ny * ex * wa);
    eng.p_add(1, P_X, -nx * ex * wb);
    eng.p_add(1, P_Y, -ny * ex * wb);

    let avx = eng.p_get(0, P_VX);
    let avy = eng.p_get(0, P_VY);
    let bvx = eng.p_get(1, P_VX);
    let bvy = eng.p_get(1, P_VY);
    let rel = (bvx - avx) * nx + (bvy - avy) * ny;
    if rel > 0.0 {
        eng.p_add(0, P_VX, nx * rel * wa);
        eng.p_add(0, P_VY, ny * rel * wa);
        eng.p_add(1, P_VX, -nx * rel * wb);
        eng.p_add(1, P_VY, -ny * rel * wb);
    }

    eng.set_player_flag(0, PF_TAUT, true);
    eng.set_player_flag(1, PF_TAUT, true);
    unstick(eng, 0, g);
    unstick(eng, 1, g);

    if !eng.player_flag(0, PF_GROUNDED) && eng.player_flag(1, PF_GROUNDED) {
        eng.p_set(0, P_HANG, COYOTE);
    }
    if !eng.player_flag(1, PF_GROUNDED) && eng.player_flag(0, PF_GROUNDED) {
        eng.p_set(1, P_HANG, COYOTE);
    }
}

fn snag_check(eng: &mut SimEngine, ax: f64, ay: f64, bx: f64, by: f64, t: f64, g: f64) {
    if t < eng.snag_t {
        return;
    }
    let n_spikes = eng.num_spikes();
    let n_saws = eng.num_saws();
    for i in 1..10 {
        let fi = (i as f64) / 10.0;
        let x = ax + (bx - ax) * fi;
        let y = ay + (by - ay) * fi;
        let pt = Rect {
            x: x - 0.05,
            y: y - 0.05,
            w: 0.1,
            h: 0.1,
        };
        let mut hit = false;
        for j in 0..n_spikes {
            let sflags = eng.spike_flags(j);
            let sout = eng.spikes[j * SPIKE_STRIDE + S_OUT];
            if (sflags & SF_FAKE) == 0 && sout > 0.6 && overlap(pt, eng.spike_box(j)) {
                hit = true;
                break;
            }
        }
        if !hit {
            for j in 0..n_saws {
                let base = j * SAW_STRIDE;
                let sx = eng.saws[base + SW_X];
                let sy = eng.saws[base + SW_Y];
                let sr = eng.saws[base + SW_R];
                if (sx - x).hypot(sy - y) < sr {
                    hit = true;
                    break;
                }
            }
        }
        if !hit {
            continue;
        }
        let dir = if bx > ax {
            1.0
        } else if bx < ax {
            -1.0
        } else {
            1.0
        };
        eng.yank_player(0, dir * 7.0, -9.0 * g);
        eng.yank_player(1, -dir * 7.0, -9.0 * g);
        eng.snag_t = t + 1.0;
        eng.push_event(EVT_SNAG, 0, 0, x, y);
        eng.push_event(EVT_SFX, SFX_THUD, 0, 0.0, 0.0);
        eng.push_event(EVT_SHAKE, 0, 0, 0.15, 0.2);
        eng.push_event(EVT_RUMBLE, 100, 0, 0.4, 0.2);
        eng.particles
            .burst(x as f32, y as f32, 0xc9c9_d6ff, 10, 5.0);
        return;
    }
}

fn unstick(eng: &mut SimEngine, p_idx: usize, g: f64) {
    let n_blocks = eng.num_blocks();
    for i in 0..n_blocks {
        if !eng.block_solid(i) {
            continue;
        }
        let p_rect = eng.player_rect(p_idx);
        let b_rect = eng.block_rect(i);
        if !overlap(p_rect, b_rect) {
            continue;
        }
        eng.reveal_block(i);
        let l = p_rect.x + p_rect.w - b_rect.x;
        let r = b_rect.x + b_rect.w - p_rect.x;
        let u = p_rect.y + p_rect.h - b_rect.y;
        let dn = b_rect.y + b_rect.h - p_rect.y;
        let m = l.min(r).min(u).min(dn);
        if m == l {
            eng.p_add(p_idx, P_X, -l);
            let vx = eng.p_get(p_idx, P_VX).min(0.0);
            eng.p_set(p_idx, P_VX, vx);
        } else if m == r {
            eng.p_add(p_idx, P_X, r);
            let vx = eng.p_get(p_idx, P_VX).max(0.0);
            eng.p_set(p_idx, P_VX, vx);
        } else if m == u {
            eng.p_add(p_idx, P_Y, -u);
            if eng.p_get(p_idx, P_VY) > 0.0 {
                eng.p_set(p_idx, P_VY, 0.0);
            }
            if g > 0.0 {
                eng.set_player_flag(p_idx, PF_GROUNDED, true);
                eng.p_set(p_idx, P_GROUND_IDX, i as f64);
            }
        } else {
            eng.p_add(p_idx, P_Y, dn);
            if eng.p_get(p_idx, P_VY) < 0.0 {
                eng.p_set(p_idx, P_VY, 0.0);
            }
            if g < 0.0 {
                eng.set_player_flag(p_idx, PF_GROUNDED, true);
                eng.p_set(p_idx, P_GROUND_IDX, i as f64);
            }
        }
    }
    let pw = eng.p_get(p_idx, P_W);
    let px = clamp(eng.p_get(p_idx, P_X), 0.0, COLS - pw);
    eng.p_set(p_idx, P_X, px);
}
