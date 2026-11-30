// @ts-nocheck
// shortcut: not type-checked (a near-verbatim port of sanga-descent's js/bosses.js, which the boss bots in
// tests/solve.ts were tuned against); give it real types when it is next reworked.
/*
 * The four area bosses: single-player levels 10, 20, 30 and 40 (their level files just call BOSSES.<id>.build).
 *
 * Each boss is { build(L), draw(b, L, t, D), lit?(b, L, t, D) }. build makes the arena, the boss, its moves and
 * its intro and defeat cutscenes; draw paints it with D, the drawing kit from draw.ts (r = art pixels from the
 * origin D.at() sets, R = screen units). Art faces left; facing right mirrors it.
 *
 * You can't attack. Every boss is beaten by dodging one of its own attacks so that it hurts itself, which stuns
 * it; touching it then starts the STRIKE quick-time event. 6 hits, in 3 phases of 2; a phase is a checkpoint.
 * Grabs start a BREAK FREE mash (fail = death). Each attempt is seeded from the death count: it moves
 * differently every time, but never with Math.random, so the test bot can be run against any attempt.
 */
import type { Level } from '../level';
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, k) => a + (b - a) * k;
export const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
export const overlapR = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const KEYS = ['left', 'right', 'jump'];
export const PACE = 0.4;   // every idle gap between moves is cut to this: the bosses keep you dodging
export const B: any = { lines: {}, killers: {} };

// the per-fight toolkit: a seeded random source, the knight's position, attack hitboxes, phase-scaled numbers
export function kit(L, b, area) {
  const R = rng(9973 * (area + 1) + 7919 * L.deaths + 104729 * L.checkpoint);
  const K = {
    R,
    chance: (p) => R() < p,
    range: (a, z) => a + R() * (z - a),
    pick: (a) => a[Math.floor(R() * a.length)],
    weighted(list) {   // [[weight, value], ...]
      let sum = 0;
      for (const [w] of list) sum += Math.max(0, w);
      let x = R() * sum;
      for (const [w, v] of list) { if (w <= 0) continue; x -= w; if (x <= 0) return v; }
      return list[list.length - 1][1];
    },
    px: () => L.player.x + L.player.w / 2,
    py: () => L.player.y + L.player.h / 2,
    hz: (o) => L.hit({ boss: b, ...o }),
    mark: (o) => L.mark(o),   // a red warning zone over exactly where an attack will land
    by: (a, z, c) => [a, a, z, c][b.phase],   // a value for phase 1, 2, 3
    set(state, extra) { b.state = state; b.st = 0; b.atk = null; if (extra) Object.assign(b, extra); },
    tick(dt) { for (const h of L.hz) if (h.boss === b && h.step) h.step(h, dt); },
    // a stunned or hit boss drops whatever it had cast (body parts, the arena's own hazards and the given kinds stay)
    clear(...keep) { for (const h of L.hz) if (h.boss === b && h.atk && !h.arena && !keep.includes(h.atk)) h.gone = true; },
    once: {},
    cue(t, at, fn) { if (t >= at && !K.once[at]) { K.once[at] = 1; fn(); } },
  };
  return K;
}
// STRIKE: a sequence of 3 / 4 / 5 keys (by phase); a hit if it's all pressed in time, in order
export function strike(L, b, K, label, onFail) {
  const n = K.by(3, 4, 5), keys = [];
  while (keys.length < n) {
    const k = K.pick(KEYS);
    if (keys.length >= 2 && k === keys[keys.length - 1] && k === keys[keys.length - 2]) continue;
    keys.push(k);
  }
  K.set('struck'); b.stun = 0;
  L.startQte({ keys, time: K.by(1.7, 1.6, 1.6), label,
    onWin() { b.safeUntil = L.t + 0.6; L.hitBoss(b, null); },
    onFail() { b.safeUntil = L.t + 0.5; onFail(); } });
}
// BREAK FREE: mash jump, or lose a life, and it lets go of you (onRelease, else onEscape)
export function grab(L, b, K, atk, onEscape, onRelease) {
  L.startQte({ mash: K.by(7, 8, 10), time: 1.45, label: 'BREAK FREE!', slow: 0.3,
    onWin() { b.safeUntil = L.t + 0.6; onEscape(); },
    onFail() { L.kill(L.player, 'boss', { boss: b, atk }); if (!L.over) { b.safeUntil = L.t + 1; (onRelease || onEscape)(); } } });
}
// pickups: every few seconds (every .. every + spread) one pops up on a free spot of the arena (never right by you)
// and fades after 7 s, three at most. table: [[weight, type, fake?], ...]. Its own random stream, so the boss's moves
// don't shift.
export function loot(L, area, spots, table, every = 2.6, spread = 2.4) {
  const R = rng(31337 * (area + 1) + 7919 * L.deaths);
  let wait = 1.5;
  return (dt) => {
    if ((wait -= dt) > 0) return;
    wait = every + R() * spread;
    const p = L.player, out = L.pickups;
    if (out.length >= 3) return;
    const free = spots.filter(([x, y]) => out.every((k) => Math.abs(k.x + 0.4 - x) + Math.abs(k.y + 0.4 - y) > 1) && Math.hypot(p.x + p.w / 2 - x, p.y + p.h / 2 - y) > 3);
    if (!free.length) return;
    const [x, y] = free[Math.floor(R() * free.length)];
    let v = R() * table.reduce((a, r) => a + r[0], 0), row = table[0];
    for (const r of table) { v -= r[0]; if (v <= 0) { row = r; break; } }
    L.pickup(row[1], x, y, { fake: row[2], life: 7 });
  };
}
// a platform that punishes camping: stand on it for sec and its spikes poke out (the warning), then pop
export function camp(L, blk, sec) {
  const sp = L.spike(blk.x, blk.y, blk.w, 'up', { hidden: true });
  let on = 0;
  blk.trap = true;
  return (dt) => {
    const p = L.player;
    on = on < 0 ? on + dt : p.grounded && p.ground === blk ? on + dt : 0;
    if (on > sec) { on = -2.2; sp.target = 0.35; L.sound('click'); L.wait(0.4, () => { sp.pop(); L.wait(0.9, () => sp.hide()); }); }
  };
}
// a crumbling platform grows back a few seconds after it falls
export function regrow(L, blk, sec = 4) {
  const x0 = blk.x, y0 = blk.y;
  let away = 0;
  return (dt) => {
    if (!blk.falling && !blk.gone) return;
    if ((away += dt) < sec) return;
    const p = L.player;
    if (p.x < x0 + blk.w && p.x + p.w > x0 && p.y < y0 + blk.h && p.y + p.h > y0) return;   // not inside you
    Object.assign(blk, { x: x0, y: y0, vy: 0, falling: false, pending: false, gone: false, flash: 0.4 }); away = 0;
  };
}
// the intro and the arena tour play on a knight's first visit only, then the guide; later attempts open straight
// into the fight
export function opening(L, b, scene, fight) {
  L.atStart(() => {
    if (L.firstVisit(b.id)) L.playCine(scene, () => { L.markSeen(b.id); L.playCine(tour(L, B[b.id].tour), () => { fight(true); L.openGuide(true); }); });
    else fight(false);
  });
}
// the arena tour: the camera goes round the arena's pieces, each framed in gold (a mark that fills up) with what it
// does. stops: [x, y, w, h, title, line] in tiles; a wide one is shown without zooming in. No flashing: the frame
// only fills, the camera only glides
export const STOP = 2.8;
export function tour(L, stops) {
  const at = (t) => Math.min(stops.length - 1, Math.floor(t / STOP)), end = stops.length * STOP;
  const focus = (s) => ({ x: s[0] + s[2] / 2, y: s[1] + s[3] / 2, k: s[2] > 12 || s[3] > 6 ? 0 : 1 });
  const dark = L.dark;   // the crypt: lit for the tour, dark again after
  let mark = null;
  return {
    dur: end + 0.5,
    update(t) {
      L.dark = 0;
      const i = at(t), u = t - i * STOP, s = stops[i], a = focus(stops[Math.max(0, i - 1)]), z = focus(s), k = ease(u / 0.5);
      L.cam = { x: i ? lerp(a.x, z.x, k) : z.x, y: i ? lerp(a.y, z.y, k) : z.y, k: (i ? lerp(a.k, z.k, k) : z.k * k) * (1 - ease((t - end) / 0.5)) };
      if (!mark || mark.i !== i) {
        L.marks = L.marks.filter((m) => !m.tour);
        mark = { tour: true, i, x: s[0] - 0.25, y: s[1] - 0.25, w: s[2] + 0.5, h: s[3] + 0.5, t: 0, dur: STOP - 0.3, col: '#ffd23f' };
        L.marks.push(mark);
      }
      mark.t = Math.min(mark.dur, u);
    },
    overlay(t, ui) {
      ui.bars();
      if (t > end) return;
      const i = at(t);
      ui.label(stops[i][4], t - i * STOP);
      ui.caption(t, i * STOP, (i + 1) * STOP - 0.05, stops[i][5]);
    },
    end() { L.cam = null; L.dark = dark; L.marks = L.marks.filter((m) => !m.tour); },
  };
}
// a knight walking in from the left edge during a cutscene
export function walkIn(L, t, x1, dur) {
  const p = L.player, k = clamp(t / dur, 0, 1);
  p.x = lerp(-1.2, x1, ease(k)); p.vx = k < 1 ? 5 : 0; p.face = 1; p.grounded = true;
}
export function lines(id, name, pools) {
  for (const k in pools) { B.lines[k] = pools[k][1]; B.killers[k] = pools[k][0] || name; }
}
