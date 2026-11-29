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
import { BOSS_ART } from './draw';
import type { Level } from './level';
import { DEATH, KILLER } from './lines';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const overlapR = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const KEYS = ['left', 'right', 'jump'];
const PACE = 0.4;   // every idle gap between moves is cut to this: the bosses keep you dodging
const B = { lines: {}, killers: {} };

// the per-fight toolkit: a seeded random source, the knight's position, attack hitboxes, phase-scaled numbers
function kit(L, b, area) {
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
function strike(L, b, K, label, onFail) {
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
function grab(L, b, K, atk, onEscape, onRelease) {
  L.startQte({ mash: K.by(7, 8, 10), time: 1.45, label: 'BREAK FREE!', slow: 0.3,
    onWin() { b.safeUntil = L.t + 0.6; onEscape(); },
    onFail() { L.kill(L.player, 'boss', { boss: b, atk }); if (!L.over) { b.safeUntil = L.t + 1; (onRelease || onEscape)(); } } });
}
// pickups: every few seconds (every .. every + spread) one pops up on a free spot of the arena (never right by you)
// and fades after 7 s, three at most. table: [[weight, type, fake?], ...]. Its own random stream, so the boss's moves
// don't shift.
function loot(L, area, spots, table, every = 2.6, spread = 2.4) {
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
function camp(L, blk, sec) {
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
function regrow(L, blk, sec = 4) {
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
function opening(L, b, scene, fight) {
  L.atStart(() => {
    if (L.firstVisit(b.id)) L.playCine(scene, () => { L.markSeen(b.id); L.playCine(tour(L, B[b.id].tour), () => { fight(true); L.openGuide(true); }); });
    else fight(false);
  });
}
// the arena tour: the camera goes round the arena's pieces, each framed in gold (a mark that fills up) with what it
// does. stops: [x, y, w, h, title, line] in tiles; a wide one is shown without zooming in. No flashing: the frame
// only fills, the camera only glides
const STOP = 2.8;
function tour(L, stops) {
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
function walkIn(L, t, x1, dur) {
  const p = L.player, k = clamp(t / dur, 0, 1);
  p.x = lerp(-1.2, x1, ease(k)); p.vx = k < 1 ? 5 : 0; p.face = 1; p.grounded = true;
}
function lines(id, name, pools) {
  for (const k in pools) { B.lines[k] = pools[k][1]; B.killers[k] = pools[k][0] || name; }
}

// ===================================================================================== THE WARDEN
// Upper Halls. A giant suit of armour with a halberd, and it never moves the same way twice.
// STOMP: a ripple of floor spikes (jump it). SWEEP: the halberd at knee height (jump). CHARGE: it runs at you, and
// once it's past you it brakes and stops short: only if you got over it right by the wall (from the wall ledge, or
// the floor just past its end) is it too late, and it rams the wall and is dazed.
// Phase 2: LEAP (it lands where its shadow is) and GRAB (mash), and its BATTLE CRY calls four SKELETON ARCHERS into
// nests in the side walls (out of reach: inside the wall): one at a time they draw, a dotted line shows the shot,
// and it flies straight along it (platforms stop it). Phase 3: a second storey breaks open above each nest (8
// archers, two drawing at once), the halberd thrown like a boomerang (jump it going out, stay down coming back), and
// masonry falling from the ceiling, which dazes it too.
lines('warden', 'Warden', {
  warden: ['', ['the Warden stepped on you.', 'you walked into a wall of armour.', 'too close. it is all edges.']],
  'warden:stomp': ["Warden's stomp", ['jump the stomp. every time.', 'the floor grew teeth again.', 'it stomped. you stood there.']],
  'warden:charge': ["Warden's charge", ['it does not stop for knights.', 'charged flat. jump it or get above it.', 'you were in the lane.']],
  'warden:thrust': ['halberd', ['it can reach the scaffolds.', 'skewered from below.', 'step off before it stabs up.']],
  'warden:sweep': ['halberd', ['the halberd took your legs.', 'swept off your feet.', 'jump the sweep, not into it.']],
  'warden:leap': ["Warden's slam", ['watch the shadow. it lands there.', 'squashed from a great height.', 'you stood where it was landing.']],
  'warden:throw': ['flying halberd', ['jump it going out. stay down coming back.', 'the halberd came back. they do that.']],
  'warden:grab': ['gauntlet', ['crushed in a gauntlet. mash faster.', 'it squeezed. you did not mash.']],
  'warden:debris': ['falling masonry', ['the ceiling is falling. read the dust.', 'masonry. on your head.']],
  'warden:vault': ["Warden's vault", ['it can climb.', 'the scaffold was not a hiding place.', 'it landed where the red was.']],
  'warden:lob': ['lobbed halberd', ['it throws overhand too.', 'the halberd came down on your scaffold.']],
  'warden:arrow': ['skeleton archer', ['the line was the warning.', 'four archers. one knight.', 'shot from the wall. get under something.']],
});
B.warden = {
  guide: {
    icons: ['heart', 'shield', 'boots', 'feather'],
    // the guide's little stages (draw.ts): how it looks there, its stun, its attacks (in stage tiles, floor at 4)
    look: { w: 2.2, h: 2.6, hasHalberd: true, pose: null },
    stunned: 'dazed',
    stunAnim(S) {   // a wall on the left. Jumped far from it, the charge brakes and stops; jumped right by it, it can't
      const far = S.t % 7.2 < 3.6, u = S.t % 3.6;
      S.D.R(0, 0, 14, S.FL * 30, '#3a3440'); S.D.R(12, 0, 2, S.FL * 30, '#4a4352');
      if (far) {
        const x = u < 1.1 ? lerp(S.W - 3.4, 3.6, clamp((u - 0.5) / 0.6, 0, 1)) : 3.6 - 1.2 * (1 - (1 - clamp((u - 1.1) / 0.4, 0, 1)) ** 2);   // past you, it brakes
        S.boss({ x, state: u < 0.5 ? 'chargeTell' : u < 1.5 ? 'charge' : 'idle', face: u > 1.8 ? 1 : -1 });
        S.knight(6.6, { feet: S.FL - S.arc(u, 0.5, 1.35, 3) });
        return u < 1.5 ? 'Jumped far from the wall...' : '...it stops in time.';
      }
      S.boss({ x: lerp(S.W - 3.4, 0.5, clamp((u - 0.5) / 0.8, 0, 1)), state: u < 0.5 ? 'chargeTell' : u < 1.3 ? 'charge' : 'dazed' });
      if (u > 1.3 && u < 1.7) for (let i = 0; i < 4; i++) S.D.R(16 + i * 8, (S.FL - 0.3) * 30 - (u - 1.3) * 60 - i * 6, 4, 4, '#8a8494');
      S.knight(2.9, { feet: S.FL - S.arc(u, 0.73, 1.63, 3.1) });
      return u < 1.3 ? 'Jump its CHARGE by a wall.' : 'Too late to stop: dazed!';
    },
    attacks: [
      { name: 'SWEEP', tip: 'jump the halberd', tell: 'sweepTell', hit: 'sweep', dodge: 'jump', zone: [3, 3.3, 6.8, 0.6],
        hz: (u) => (u >= 1.1 && u < 1.75 ? [{ atk: 'sweep', x: 3, y: 3.3, w: 6.8, h: 0.6 }] : []) },
      { name: 'STOMP', tip: 'jump the spikes', tell: 'stompTell', hit: 'idle', dodge: 'jump', zone: [0.3, 3.5, 9.4, 0.5],
        fx: (S, u) => { if (u >= 1.1 && u < 1.75) S.spikes(0.3, 9.7); } },
      { name: 'LEAP', tip: 'step off the red', tell: 'leapTell', hit: 'drop', dodge: 'away', zone: [2.9, 1.4, 2.2, 2.6],
        boss: (u) => { const k = clamp((u - 1.1) / 0.5, 0, 1), back = clamp((u - 2) / 0.5, 0, 1); return { x: lerp(lerp(9.93, 2.9, ease(k)), 9.93, ease(back)), y: 1.4 - 1.4 * Math.sin(Math.PI * k) - 1.4 * Math.sin(Math.PI * back) }; } },
      { name: 'GRAB', tip: 'mash ↑ to break free', tell: 'walk', hit: 'grab', dodge: 'mash', zone: null, boss: () => ({ x: 4.6 }) },
      { name: 'ARCHERS', tip: 'step off their line', tell: 'idle', hit: 'idle', dodge: 'away', zone: null, shown: (b) => b.archers.some((a) => a.open),
        fx: (S, u) => {   // phase 2: one draws (its line to you), looses, the arrow flies along it
          paintArcher(0.3, 1.6, 1, u < 1.1 ? u / 1.1 : 0, S.D);
          const ax = 1.2, ay = 1.05, k = clamp((u - 1.1) / 0.35, 0, 1);
          if (u < 1.1) for (let i = 1; i < 12; i += 2) S.D.R(S.D.sn(lerp(ax, 4, i / 12) * 30) - 2, S.D.sn(lerp(ay, 3.55, i / 12) * 30) - 2, 4, 4, S.D.C.danger);
          else if (u < 1.6) drawWardenHz({ atk: 'arrow', x: lerp(ax, 4.4, k), y: lerp(ay, 3.95, k), rot: Math.atan2(2.5, 2.8) }, null, u, S.D);
        } },
      { name: 'THROW', tip: 'jump it, stay down', tell: 'throwTell', hit: 'throwing', dodge: 'jump', zone: [0.3, 3.2, 9.6, 0.7],
        hz: (u) => (u >= 1.1 && u < 1.9 ? [{ atk: 'throw', x: lerp(9.5, 0.6, (u - 1.1) / 0.8), y: 3.55, rot: u * 14 }] : []) },
    ],
  },
  // the arena tour (first visit): [x, y, w, h, title, line]. Only what you can see from the start: never a hidden trap
  tour: [
    [8, 12, 3, 0.35, 'LOW SCAFFOLDS', 'It fits under them: up here, its charge runs below you.'],
    [30.6, 11.5, 0.4, 3.5, 'THE WALLS', 'Jump its charge right by one: it cannot stop.'],
    [1, 14.3, 30, 0.7, 'THE FLOOR', 'Its stomp grows spikes here. Jump them.'],
  ],
  build(L) {
    L.spawn(3.2, 15);
    L.block(0, 15, 32, 3); L.block(0, 0, 32, 2);
    L.block(0, 2, 1, 13); L.block(31, 2, 1, 13);
    L.block(1, 12, 3.2, 0.35); L.block(27.8, 12, 3.2, 0.35);   // ledges by the walls: the Warden fits under them
    // scaffolds: two low ones it fits under, a high bridge in the middle, a perch on each side. The bridge pops
    // its spikes if you camp on it, the left perch crumbles (and grows back), the right one isn't there at all
    const scaf = (x, y, w, o) => L.block(x, y, w, 0.35, o);
    scaf(8, 12, 3); scaf(21, 12, 3);
    const bridge = scaf(13, 9, 6), perch = scaf(5, 9, 3, { crumble: 0.3 });
    scaf(24, 9, 3, { solid: false });
    const arena = [camp(L, bridge, 1.2), regrow(L, perch),
      loot(L, 0, [[2.6, 11.4], [29.4, 11.4], [9.5, 11.4], [22.5, 11.4], [14.2, 8.4], [17.8, 8.4], [6.5, 8.4], [25.5, 8.4], [12, 14.4], [20, 14.4], [16, 14.4]],
        [[0.5, 'heart'], [0.6, 'heart', 'bite'], [2, 'boots'], [0.6, 'boots', 'slow'], [1, 'shield'], [1.4, 'feather'], [0.5, 'feather', 'invert']])];
    const floor = [];
    for (let x = 1; x < 31; x++) floor.push(L.spike(x, 15, 1, 'up', { hidden: true }));
    const b = L.boss({ id: 'warden', name: 'THE WARDEN', x: 22.5, y: 12.4, w: 2.2, h: 2.6, hp: 6, perPhase: 2,
      state: 'wait', st: 0, stun: 0, hasHalberd: true, debrisIn: 2.5, pose: null });
    const K = kit(L, b, 0), FY = 15 - b.h;
    const wc = () => b.x + b.w / 2, CHARGE = () => K.by(14, 16, 18);   // its charge speed
    // how far you are: 0 within 4 tiles, 1 from 14 on. Far off, it winds up and idles less, and charges faster: the
    // distance is warning enough
    const far = () => clamp((Math.abs(K.px() - wc()) - 4) / 10, 0, 1), quick = () => 1 - 0.5 * far();
    // SKELETON ARCHERS: nests in the side walls, sealed (plain wall) until the battle cry breaks the four lower ones
    // open (phase 2); phase 3 breaks open a second storey above each, another skeleton in it (8 in all). They're inside
    // the wall, so you can't get up there. One draws at a time (two in phase 3): a.draw, the shot it will loose in
    // a.shot along its dotted line; then the next after a short gap. Their own random stream, so the Warden's moves
    // don't shift. Arrows stick in whatever solid they hit; a dazed, struck or roaring Warden holds their fire
    const AR = rng(4242 + 7919 * L.deaths + 104729 * L.checkpoint), DRAW = 0.65, SPEED = 18;
    b.archers = [[1, 5.2, 1], [1, 8.6, 1], [-1, 5.2, 1], [-1, 8.6, 1], [1, 3.75, 2], [1, 7.15, 2], [-1, 3.75, 2], [-1, 7.15, 2]]
      .map(([dir, y, tier]) => ({ dir, y, tier, x: dir > 0 ? 0.35 : 30.85, up: 0, draw: 0, shot: null, open: false }));
    b.archersOn = false;
    const lanes = [{ wait: 1.2, a: null }, { wait: 0.6, a: null }];   // who is drawing; the second only in phase 3
    let last = null;
    function archersTick(dt) {
      for (const a of b.archers) a.up = clamp(a.up + (b.archersOn && a.open ? dt : -dt) / 0.5, 0, 1);
      const hold = !b.archersOn || ['dazed', 'struck', 'hurt', 'roar', 'dying', 'wait'].includes(b.state);
      lanes.forEach((l, i) => {
        if (hold) {   // hold fire
          if (l.a) { l.a.draw = 0; l.a.shot = null; l.a = null; }
          l.wait = Math.max(l.wait, 0.5 + i * 0.3);
          return;
        }
        if (i >= (b.phase >= 3 ? 2 : 1)) return;
        if (l.a) {
          if ((l.a.draw += dt) < DRAW) return;
          K.hz({ atk: 'arrow', ...l.a.shot, r: 0.2, step: flyArrow });
          L.sound('pop');
          l.a.draw = 0; l.a.shot = null; l.a = null; l.wait = (b.phase >= 3 ? 0.3 : 0.2) + AR() * 0.3;
          return;
        }
        if ((l.wait -= dt) > 0) return;
        const free = b.archers.filter((a) => a.open && a.up >= 1 && !a.shot && a !== last);   // never the same one twice running
        if (!free.length) return;
        const a = (l.a = last = free[Math.floor(AR() * free.length)]);
        const x = a.dir > 0 ? 1.15 : 30.85, y = a.y - 0.55, dx = K.px() - x, dy = K.py() - y, d = Math.hypot(dx, dy) || 1;
        a.shot = { x, y, vx: (dx / d) * SPEED, vy: (dy / d) * SPEED, rot: Math.atan2(dy, dx), to: { x: K.px(), y: K.py() }, at: L.t + DRAW };   // aimed where you are now
        L.sound('click');
      });
    }
    function flyArrow(h, dt) {
      if (h.stuck !== undefined) { if ((h.stuck -= dt) <= 0) h.gone = true; return; }
      h.x += h.vx * dt; h.y += h.vy * dt;
      if (L.blocks.some((s) => s.solid && !s.gone && h.x > s.x && h.x < s.x + s.w && h.y > s.y && h.y < s.y + s.h)) { h.live = false; h.stuck = 0.7; }
    }
    // the wall breaks open: tier 1 (phase 2's four) or tier 2 (phase 3's second storey)
    function openNests(tier) {
      for (const a of b.archers) if (a.tier === tier && !a.open) { a.open = true; L.fx(a.x + 0.4, a.y - 0.6, '#8a8494', 16, 6); L.fx(a.x + 0.4, a.y - 0.5, '#e8dcc0', 8, 3); }
    }
    // the BATTLE CRY (phase 2 starts): the camera closes in on it roaring, then pulls back as the archers rise
    function battlecry() {
      K.once = {};   // the intro's cues are spent
      return {
        dur: 3.4,
        update(t) {
          L.cam = { x: wc(), y: b.y + 1.2, k: ease(t / 0.4) * (1 - ease((t - 1.7) / 0.5)) };
          K.cue(t, 0.45, () => { L.sound('trap'); L.shake(0.7, 0.9); L.fx(wc(), b.y + 0.6, '#ffe27a', 16, 6); });
          K.cue(t, 2.1, () => { L.sound('thud'); openNests(1); });
          for (const a of b.archers) if (a.tier === 1) a.up = clamp((t - 2.1) / 0.5, 0, 1);
        },
        overlay(t, ui) {
          ui.bars();
          if (t > 0.45 && t < 1.8) ui.shout('TO ARMS!');
          ui.caption(t, 2.1, 3.4, 'Archers in the walls. Their aim shows as a line.');
        },
        end() { L.cam = null; b.archersOn = true; for (const a of b.archers) if (a.tier === 1) { a.up = 1; a.open = true; } },
      };
    }

    function stomp(cx, radius) {
      L.sound('thud'); L.shake(0.25, 0.35);
      L.fx(cx, 14.8, '#8a8494', 10, 5);
      for (const s of floor) {
        const d = Math.abs(s.x + 0.5 - cx);
        if (d < b.w / 2 + 0.2 || d > radius) continue;
        s.boss = b; s.atk = 'stomp';
        L.wait(d * 0.03, () => { s.pop(); L.wait(0.35, () => s.hide()); });
      }
    }
    function daze(sec) { K.set('dazed'); b.stun = sec; L.sound('thud'); K.clear('throw'); }
    function idle(lo, hi) {
      if (b.y < FY - 0.05) { K.set('drop', { vy: 0 }); return; }   // up on a scaffold: down first
      K.set('idle'); b.idleFor = K.range(lo, hi) * PACE * (1 - 0.4 * far());
    }
    // the scaffold you stand on (it vaults up there, it lobs its halberd onto it)
    const perchOf = () => { const p = L.player; return p.grounded && p.ground && p.ground.y < 14 && p.ground.solid ? p.ground : null; };
    function debris() {
      const x = clamp(K.px() - 0.9 + K.range(-2.6, 2.6), 1.2, 29);
      K.mark({ x, y: 2, w: 1.8, h: 13, dur: 1.4 });   // the whole column: it falls through the scaffolds
      K.hz({ atk: 'debris', x, y: 2, w: 1.8, h: 1, live: false, warn: 0.75, vy: 0,
        step(h, dt) {
          if (h.warn > 0) { h.warn -= dt; return; }
          h.live = true; h.vy = Math.min(h.vy + 70 * dt, 34); h.y += h.vy * dt;
          if (overlapR(h, b) && !['dazed', 'struck', 'wait'].includes(b.state)) {
            h.gone = true; L.fx(h.x + 0.9, h.y + 0.5, '#8a8494', 18, 7); daze(K.by(1.8, 1.6, 1.5)); return;
          }
          if (h.y + h.h >= 15) { h.gone = true; L.fx(h.x + 0.9, 14.6, '#8a8494', 14, 6); L.sound('thud'); L.shake(0.12, 0.2); }
        } });
    }
    // the warnings, shown for exactly as long as the wind-up (a feint shows them too, then does nothing)
    function warn(kind, dur) {
      const c = wc(), f = b.face, fr = f > 0 ? b.x + b.w : b.x;
      if (kind === 'stomp' || kind === 'land') {
        const r = kind === 'land' ? 3.5 : K.by(8, 9, 10), a = b.w / 2 + 0.2;
        K.mark({ x: Math.max(1, c - r), y: 14.1, w: Math.max(0, r - a), h: 0.9, dur });
        K.mark({ x: c + a, y: 14.1, w: Math.max(0, Math.min(31, c + r) - c - a), h: 0.9, dur });
      } else if (kind === 'sweep') K.mark({ x: f > 0 ? fr : fr - 3.4, y: b.y + b.h - 1.1, w: 3.4, h: 1.1, dur });
      else if (kind === 'charge') K.mark({ x: f > 0 ? b.x : 1, y: FY, w: f > 0 ? 31 - b.x : b.x + b.w - 1, h: b.h, dur, bang: true });
      else if (kind === 'grab') K.mark({ x: f > 0 ? fr : fr - 1.5, y: b.y + 0.3, w: 1.5, h: 2.3, dur });
      else if (kind === 'throw') K.mark({ x: f > 0 ? fr : 1.2, y: 13.8, w: f > 0 ? 30.8 - fr : fr - 1.2, h: 1.1, dur });
      else if (kind === 'thrust') b.tm = K.mark({ x: c - 0.6, y: b.y - 4.6, w: 1.2, h: 4.6, dur, bang: true });
    }
    // the gauntlet closes on you: mash out, or lose a life and get dropped
    function seize() {
      const p = L.player, reach = { x: b.face > 0 ? b.x + b.w : b.x - 1.5 };
      K.set('grab');
      p.x = reach.x + 0.75 - p.w / 2; p.y = b.y + 0.5; p.vx = p.vy = 0;
      grab(L, b, K, 'grab', () => {
        p.vy = -15 * L.g; p.vx = -b.face * 9; p.grounded = false;
        K.set('recover', { recoverFor: 0.7 });
      }, () => { if (b.state === 'grab') K.set('recover', { recoverFor: 0.6 }); });
    }
    function choose() {
      const d = Math.abs(K.px() - wc()), high = L.player.y + L.player.h < 12.8;
      b.face = Math.sign(K.px() - wc()) || b.face;
      const p = b.phase, rubble = L.hz.some((h) => h.atk === 'debris');   // no stomp, charge or leap under falling masonry
      const pick = K.weighted([
        [d < 1.9 && p >= 2 ? 3 : 0, 'grab'],
        [b.hasHalberd && d < 4.6 && !high ? 3 : 0, 'sweep'],
        [b.hasHalberd && d < 3 && high ? 4 : 0, 'thrust'],
        [rubble ? 0 : high ? 0.4 : d < 10 ? 2.2 : 0.8, 'stomp'],
        [rubble ? 0 : d > 3 ? (high ? 1.2 : 2.6) : 0.5, 'charge'],
        [p >= 2 && !rubble ? (high ? 3 : 1.8) : 0, 'leap'],
        [p >= 3 && b.hasHalberd ? 1.8 : 0, 'throw'],
        [0.6, 'walk'], [0.2, 'hop'], [0.4, 'feint'],
        [rubble ? 0 : p >= 2 ? 0.8 : 0.4, 'psych'],     // a charge that stops dead halfway
        [p >= 2 && d > 4 ? 0.9 : 0, 'playdead'],        // it falls over, stars and all, but its visor stays lit
        [perchOf() && !rubble ? 3.2 : 0, 'vault'],       // up onto your scaffold, then a sweep along it
        [high && b.hasHalberd ? 2.4 : 0, 'lob'],         // the halberd, overhand, onto your scaffold
      ]);
      if (pick === 'walk') { K.set('walk'); b.walkDir = K.chance(0.9) ? b.face : -b.face; b.walkFor = K.range(0.2, 0.7); }
      else if (pick === 'hop') { K.set('hop'); b.hopDir = -b.face; }
      else if (pick === 'feint') { K.set('feint'); b.tellFor = K.range(0.22, 0.42); b.feintAs = K.pick(['stompTell', 'chargeTell']); warn(b.feintAs.slice(0, -4), b.tellFor); }
      else if (pick === 'playdead') { K.set('playdead', { fakeFor: K.range(1.6, 2.4) }); L.sound('thud'); L.shake(0.3, 0.4); }
      else if (pick === 'vault') {
        const s = perchOf(), tell = K.by(0.45, 0.38, 0.32) * quick();
        b.vto = { x: clamp(K.px() - b.w / 2, s.x - 0.6, s.x + s.w - b.w + 0.6), y: s.y - b.h };
        K.set('vaultTell', { tellFor: tell });
        K.mark({ x: b.vto.x, y: b.vto.y, w: b.w, h: b.h, dur: tell + 0.7, bang: true });
      } else if (pick === 'lob') {
        const s = perchOf(), tell = 0.45 * quick();
        b.lobTo = { x: K.px(), y: (s ? s.y : 15) - 0.6 };
        K.set('lobTell', { tellFor: tell });
        K.mark({ x: b.lobTo.x - 0.8, y: b.lobTo.y - 0.8, w: 1.6, h: 1.4, dur: tell + 0.9, bang: true });
      }
      else {
        const kind = pick === 'psych' ? 'charge' : pick;
        const q = ['charge', 'stomp', 'leap', 'throw'].includes(kind) ? quick() : 1;   // the ones that reach you from afar
        K.set(kind + 'Tell', { psych: pick === 'psych' ? K.range(0.2, 0.4) : 0, v: CHARGE() * (1 + 0.25 * far()), tellFor: q * { stomp: K.by(0.45, 0.38, 0.32), sweep: K.by(0.37, 0.32, 0.27), charge: K.by(0.5, 0.42, 0.36),
          leap: K.by(0.37, 0.32, 0.27), throw: 0.42, grab: K.by(0.28, 0.25, 0.22), thrust: K.by(0.41, 0.35, 0.3) }[kind] });
        if (kind !== 'leap') warn(kind, b.tellFor);
      }
    }

    b.update = (b, dt) => {
      if (L.qte) return;
      b.st += dt;
      K.tick(dt);
      for (const f of arena) f(dt);
      archersTick(dt);
      if (b.stun > 0) { b.stun -= dt; if (b.stun <= 0 && b.state === 'dazed') idle(0.1, 0.2); }
      // phase 3: masonry falls, but only between its big attacks (never on top of a charge or a leap)
      if (b.phase >= 3 && ['idle', 'walk', 'hop', 'recover', 'dazed'].includes(b.state)) { b.debrisIn -= dt; if (b.debrisIn <= 0) { debris(); b.debrisIn = K.range(2.0, 3.2); } }
      switch (b.state) {
        case 'wait': case 'dazed': case 'struck': return;
        case 'idle': if (b.st >= b.idleFor) choose(); return;
        case 'roar': if (b.st >= 1.1) idle(0.1, 0.3); return;
        case 'walk':
          b.face = b.walkDir; b.x = clamp(b.x + b.walkDir * K.by(3.4, 4.4, 5.4) * dt, 1, 31 - b.w);
          if (K.chance(dt * 0.5)) b.walkDir = -b.walkDir;   // it changes its mind
          if (b.st >= b.walkFor) idle(0.05, K.by(0.55, 0.4, 0.28));
          return;
        case 'hop': {
          const k = Math.min(1, b.st / 0.32);
          b.x = clamp(b.x + b.hopDir * 9 * dt, 1, 31 - b.w); b.y = FY - Math.sin(k * Math.PI) * 1.2;
          if (k >= 1) { b.y = FY; idle(0.05, 0.2); }
          return;
        }
        case 'feint': if (b.st >= b.tellFor) idle(0.05, 0.2); return;
        case 'playdead': if (b.st >= b.fakeFor) { K.set('roar'); L.sound('trap'); L.say('HA'); } return;
        case 'vaultTell': if (b.st >= b.tellFor) { K.set('vault', { vx0: b.x, vy0: b.y }); b.atk = 'vault'; L.sound('jump'); } return;
        case 'vault': {   // up onto the scaffold, where the red was, then it sweeps along it
          const k = Math.min(1, b.st / 0.7);
          b.atk = 'vault'; b.x = lerp(b.vx0, b.vto.x, k); b.y = lerp(b.vy0, b.vto.y, k) - Math.sin(k * Math.PI) * 3;
          if (k >= 1) {
            L.shake(0.35, 0.5); L.sound('thud'); L.fx(wc(), b.y + b.h, '#8a8494', 14, 6);
            b.face = Math.sign(K.px() - wc()) || b.face; K.set('sweepTell', { tellFor: 0.4 }); warn('sweep', 0.4);
          }
          return;
        }
        case 'drop':   // down off the scaffold: a small ripple where it lands
          if (b.st < 0.05 && !b.dropWarned) { const y0 = b.y; b.y = FY; warn('land', 0.35); b.y = y0; b.dropWarned = true; }
          b.vy += 50 * dt; b.y = Math.min(FY, b.y + b.vy * dt);
          if (b.y >= FY) { b.dropWarned = false; L.shake(0.3, 0.4); stomp(wc(), 3.5); K.set('recover', { recoverFor: 0.3 }); }
          return;
        case 'lobTell':
          if (b.st >= b.tellFor) {
            b.hasHalberd = false; K.set('recover', { recoverFor: 0.6 }); L.sound('jump');
            const x0 = wc(), y0 = b.y + 0.3, T = 0.9, G = 30, to = b.lobTo;
            K.hz({ atk: 'lob', x: x0, y: y0, r: 0.55, vx: (to.x - x0) / T, vy: (to.y - y0 - 0.5 * G * T * T) / T, rot: 0, t: 0, stuck: 0,
              step(h, dt) {
                h.rot += dt * 20;
                if (h.back) {   // home again, harmless
                  const dx = wc() - h.x, dy = b.y + 1 - h.y, dd = Math.hypot(dx, dy);
                  if (dd < 0.6) { h.gone = true; b.hasHalberd = true; return; }
                  h.x += (dx / dd) * 13 * dt; h.y += (dy / dd) * 13 * dt; return;
                }
                if (h.stuck > 0) { h.stuck -= dt; if (h.stuck <= 0) { h.back = true; h.live = false; } return; }
                h.t += dt; h.vy += G * dt; h.x += h.vx * dt; h.y += h.vy * dt;
                if (h.t >= T) { h.x = to.x; h.y = to.y; h.stuck = 0.6; L.sound('thud'); L.shake(0.15, 0.2); L.fx(h.x, h.y + 0.4, '#8a8494', 10, 5); }
              } });
          }
          return;
        case 'skid':   // the psych: it digs its heels in and stops
          b.x = clamp(b.x + b.face * CHARGE() * Math.max(0, 1 - b.st / 0.35) * dt, 1, 31 - b.w);
          if (b.st >= 0.5) { L.say('psych!'); K.set('recover', { recoverFor: 0.3 }); }
          return;
        case 'recover': if (b.st >= b.recoverFor) idle(0.05, 0.3); return;
        case 'hurt':
          b.x = clamp(b.x + b.hurtDir * 7 * dt, 1, 31 - b.w);
          if (b.st >= 0.4) idle(0.2, 0.4);
          return;
        case 'stompTell': if (b.st >= b.tellFor) { stomp(wc(), K.by(8, 9, 10)); K.set('recover', { recoverFor: 0.35 }); } return;
        case 'sweepTell':
          if (b.st >= b.tellFor) {
            K.set('sweep');
            b.sweep = K.hz({ atk: 'sweep', x: b.face > 0 ? b.x + b.w : b.x - 3.4, y: b.y + b.h - 1.1, w: 3.4, h: 1 });
            L.sound('jump');
          }
          return;
        case 'thrustTell':   // it steps under you, then stabs straight up
          b.x = clamp(b.x + clamp(K.px() - wc(), -6 * dt, 6 * dt), 1, 31 - b.w);
          if (b.tm) b.tm.x = wc() - 0.6;
          if (b.st >= b.tellFor) { K.set('thrust'); b.sweep = K.hz({ atk: 'thrust', x: wc() - 0.6, y: b.y - 4.6, w: 1.2, h: 4.6 }); L.sound('jump'); }
          return;
        case 'thrust':
          if (b.st >= 0.25) { b.sweep.gone = true; K.set('recover', { recoverFor: K.by(0.45, 0.35, 0.28) }); }
          return;
        case 'sweep':
          b.sweep.x = b.face > 0 ? b.x + b.w : b.x - 3.4;
          if (b.st >= 0.22) { b.sweep.gone = true; K.set('recover', { recoverFor: K.by(0.4, 0.3, 0.22) }); }
          return;
        case 'chargeTell':
          if (b.st < 0.1) b.face = Math.sign(K.px() - wc()) || b.face;
          if (b.st >= b.tellFor) { K.set('charge', { v0: b.v, brake: 0 }); b.atk = 'charge'; }
          return;
        case 'charge': {
          b.atk = 'charge';
          if (b.psych && b.st >= b.psych) { K.set('skid'); b.psych = 0; return; }
          // once it's past you (you got over it, or it hit you) it brakes, a beat later, and stops within STOP tiles:
          // only if you made it pass you right by the wall is it too late, and it rams the wall
          if (!b.brake && ((K.px() - wc()) * b.face < -0.2 || L.player.hurtT > 0)) b.brake = 0.04;
          if (b.brake && (b.brake -= dt) <= 0) b.v = Math.max(0, b.v - (b.v0 ** 2 / (2 * K.by(3.5, 3.3, 3.1))) * dt);
          b.x += b.face * b.v * dt;
          if (K.chance(dt * (b.brake ? 60 : 30))) L.fx(wc() - b.face, 14.8, '#8a8494', 2, 3);
          if (b.v <= 0) { b.face = Math.sign(K.px() - wc()) || b.face; K.set('recover', { recoverFor: K.by(0.35, 0.28, 0.22) }); return; }
          if (b.x <= 1 || b.x >= 31 - b.w) {
            b.x = clamp(b.x, 1, 31 - b.w); L.shake(0.45, 0.7);
            L.fx(b.face > 0 ? 31 : 1, 12, '#8a8494', 24, 8);
            daze(K.by(2.1, 1.8, 1.5));   // you're right there: long enough to turn round and strike
          }
          return;
        }
        case 'leapTell':
          if (b.st >= b.tellFor) {
            K.set('leap', { leapX0: b.x, leapTo: clamp(K.px() - b.w / 2, 1, 31 - b.w) }); b.atk = 'leap'; L.sound('jump');
            K.mark({ x: b.leapTo, y: FY, w: b.w, h: b.h, dur: 0.85, bang: true });
            const x0 = b.x; b.x = b.leapTo; warn('land', 0.85); b.x = x0;
          }
          return;
        case 'leap': {
          const k = Math.min(1, b.st / 0.85);
          b.atk = 'leap';
          b.x = lerp(b.leapX0, b.leapTo, k); b.y = FY - Math.sin(k * Math.PI) * 6;
          if (k >= 1) { b.y = FY; L.shake(0.4, 0.55); stomp(wc(), 3.5); K.set('recover', { recoverFor: K.by(0.5, 0.4, 0.3) }); }
          return;
        }
        case 'grabTell':
          if (b.st >= b.tellFor) {
            const reach = { x: b.face > 0 ? b.x + b.w : b.x - 1.5, y: b.y + 0.3, w: 1.5, h: 2.3 }, p = L.player;
            if (!overlapR(p, reach) || p.hurtT > 0) { K.set('recover', { recoverFor: 0.45 }); return; }
            seize();
          }
          return;
        case 'throwTell':
          if (b.st >= b.tellFor) {
            b.hasHalberd = false; K.set('throwing'); L.sound('jump');
            K.hz({ atk: 'throw', x: wc() + b.face * 1.4, y: 14.35, r: 0.55, vx: b.face * 15, out: true, rot: 0,
              step(h, dt) {
                h.x += h.vx * dt; h.rot += dt * 20;
                if (h.out && (h.x < 1.7 || h.x > 30.3)) {
                  h.out = false; h.y = 12.9; L.sound('click');
                  const tx = wc(); K.mark({ x: Math.min(h.x, tx), y: 12.35, w: Math.abs(tx - h.x), h: 1.1, dur: Math.abs(tx - h.x) / 15 });
                }
                if (!h.out) {
                  const tx = wc();
                  h.vx = Math.sign(tx - h.x) * 15;
                  if (Math.abs(tx - h.x) < 0.5) { h.gone = true; b.hasHalberd = true; if (b.state === 'throwing') K.set('recover', { recoverFor: 0.25 }); }
                }
              } });
          }
          return;
        case 'throwing': {
          const dir = Math.sign(K.px() - wc());
          b.face = dir || b.face; b.x = clamp(b.x + dir * 1.6 * dt, 1, 31 - b.w);
          return;
        }
        default: return;
      }
    };
    // dazed: touch it to strike. Fumble the keys and it catches your blade, and sweeps at once
    b.onTouch = (b) => {
      if (L.t < (b.safeUntil || 0)) return true;
      if (b.state === 'playdead') { L.say('it was faking'); seize(); return true; }
      if (b.state !== 'dazed') return false;
      strike(L, b, K, 'STRIKE!', () => {
        b.face = Math.sign(K.px() - wc()) || b.face;
        K.set('sweepTell', { tellFor: 0.26 }); L.say('it caught your blade');
      });
      return true;
    };
    // a halberd the shield knocked away flies home
    b.onBlock = (b, src) => { if (src.atk === 'throw' || src.atk === 'lob') { b.hasHalberd = true; if (b.state === 'throwing') K.set('recover', { recoverFor: 0.3 }); } };
    b.onHit = () => {
      const p = L.player, dir = Math.sign(wc() - K.px()) || 1;
      K.set('hurt', { hurtDir: dir }); p.vx = -dir * 7; p.vy = -11 * L.g; p.grounded = false;
    };
    b.onPhase = () => {
      K.set('roar'); b.inv = 1.3; L.sound('trap'); L.shake(0.6, 0.6);
      const p = L.player, d = K.px() - wc();
      if (Math.abs(d) < 6) { p.vx = Math.sign(d) * 11; p.vy = -8 * L.g; p.grounded = false; }
      if (b.phase === 2) L.playCine(battlecry());
      if (b.phase === 3) { b.debrisIn = 1.4; L.say('more archers. and the ceiling.'); L.sound('thud'); openNests(2); }   // twice the archers
    };
    b.onDefeat = () => L.playCine(outro(), () => { L.killBoss(b); L.win(); });

    // ---- cutscenes. Parts of the armour are drawn at offsets (art pixels) from where they sit when whole.
    const PILE = { legs: [12, 0], body: [2, 11], arms: [-8, 13], pauldrons: [6, 22], helmet: [-16, 26], halberd: [40, 8] };
    function intro() {
      const order = [['legs', 2.4], ['body', 2.7], ['arms', 3.0], ['pauldrons', 3.25], ['helmet', 3.55]];
      return {
        dur: 7.2,
        update(t) {
          walkIn(L, t, 3.2, 1.3);
          b.face = -1; b.pose = { visor: t > 4.4 ? (t < 4.9 ? '#ffe27a' : null) : 'off', off: {} };
          for (const [part, at] of order) {
            const k = ease((t - at) / 0.4), [px, py] = PILE[part];
            b.pose.off[part] = [lerp(px, 0, k), lerp(py, 0, k) - Math.sin(k * Math.PI) * 14];
            b.pose.rattle = t > 1.6 && t < 2.4;
            K.cue(t, at + 0.4, () => { L.sound('click'); L.fx(b.x + 1.1, 13.5, '#8a8494', 6, 4); });
          }
          const hk = ease((t - 4.6) / 0.3);
          b.pose.off.halberd = [lerp(PILE.halberd[0], 0, hk), lerp(PILE.halberd[1], 0, hk) - Math.sin(hk * Math.PI) * 10];
          K.cue(t, 1.7, () => L.sound('trap'));
          K.cue(t, 5.0, () => { L.sound('thud'); L.shake(0.5, 0.6); L.fx(b.x + 1.1, 14.8, '#8a8494', 30, 9); });
        },
        overlay(t, ui) {
          ui.bars();
          ui.caption(t, 0.4, 2.2, 'The upper halls. Empty, they said.');
          ui.caption(t, 2.3, 4.3, '...');
          if (t > 5.2) ui.label('THE WARDEN', t - 5.2);
          ui.caption(t, 5.5, 7.1, 'keeper of the upper halls');
        },
        end() { b.pose = null; const p = L.player; p.x = 3.2; p.vx = 0; },
      };
    }
    function outro() {
      K.once = {};   // the intro's cues are spent
      const scatter = { legs: [4, 0], body: [-6, 11], arms: [10, 13], pauldrons: [-12, 22], halberd: [18, 37] };
      b.face = Math.sign(K.px() - wc()) || -1;
      const flip = b.face > 0, ox = (flip ? b.x + b.w : b.x) * 30, p = L.player;
      const target = p.x < b.x ? (p.x + p.w + 0.2) * 30 : (p.x - 0.2) * 30 - 26;   // the helmet's left edge, by your feet
      const roll = flip ? (ox - target) / 2 - 23 : (target - ox) / 2 - 10;
      b.pose = { visor: null, off: {} }; b.atk = null; K.set('dying');
      return {
        dur: 6.6,
        update(t) {
          b.pose.visor = t < 2.4 ? 'flicker' : t < 4.2 ? 'off' : t < 4.5 ? '#6a4a20' : 'off';
          const kneel = ease(t / 0.8) * 5;
          for (const part of ['legs', 'body', 'arms', 'pauldrons', 'halberd']) {
            const at = { halberd: 1.0, arms: 1.5, pauldrons: 1.9, body: 2.4, legs: 2.6 }[part], k = ease((t - at) / 0.5), [sx, sy] = scatter[part];
            b.pose.off[part] = [lerp(0, sx, k), lerp(part === 'legs' ? 0 : kneel, sy, k) - Math.sin(k * Math.PI) * 8];
            K.cue(t, at, () => L.sound('click'));
          }
          const hk = ease((t - 1.2) / 1.6);
          b.pose.off.helmet = [lerp(0, roll, hk), lerp(kneel, 26, Math.min(1, hk * 2)) - Math.sin(Math.min(1, hk * 2) * Math.PI) * 12];
          b.pose.roll = hk > 0 && hk < 1 ? Math.floor(t * 10) % 2 : 0;
          K.cue(t, 0.05, () => { L.sound('trap'); L.shake(0.5, 0.7); });
          K.cue(t, 2.6, () => { L.sound('thud'); L.fx(b.x + 1.1, 14.6, '#8a8494', 26, 8); });
        },
        overlay(t, ui) {
          ui.bars();
          ui.caption(t, 3.0, 4.6, 'The armour was empty. It always was.');
          if (t > 4.8) ui.label('THE WARDEN', t - 4.8);
          ui.caption(t, 5.0, 6.6, 'scrapped');
        },
      };
    }
    opening(L, b, intro(), (watched) => {
      b.pose = null;
      if (b.phase >= 2) { b.archersOn = true; for (const a of b.archers) if (a.tier < b.phase) { a.up = 1; a.open = true; } }   // a preview's &phase=
      if (watched) idle(0.3, 0.5); else { K.set('roar'); L.sound('trap'); }
    });
  },

  // ---- art: 33 x 39 art pixels, facing left (the halberd side is the front)
  draw(b, L, t, D) {
    const flip = b.face > 0, pose = b.pose || {};
    const st = { feint: b.feintAs, vaultTell: 'leapTell', vault: 'leap', drop: 'leap', lobTell: 'throwTell' }[b.state] || b.state;
    const off = {};
    for (const k in pose.off || {}) off[k] = [pose.off[k][0], pose.off[k][1] - (pose.rattle && !D.calm ? Math.floor(t * 20 + k.length) % 2 : 0)];
    const o = '#0c080c', steel = '#8a8494', hi = '#c8c4d0', dk = '#5a5462', belt = '#3a3040', wood = '#6b4a2b';
    for (const a of b.archers || []) paintNest(a, t, D);
    for (const h of L.hz) if (h.boss === b) drawWardenHz(h, b, t, D);
    if (b.state === 'leap') D.R((b.leapTo) * 30, 15 * 30 - 6, b.w * 30, 6, 'rgba(10,8,12,0.55)');   // where it will land
    const bob = st === 'idle' || st === 'wait' ? Math.floor(t * 2) % 2 : 0;
    const walk = st === 'walk' || st === 'charge' || st === 'throwing' ? Math.floor(t * (st === 'charge' ? 16 : 8)) % 2 : 0;
    const crouch = st === 'leapTell' ? 4 : 0, lean = st === 'chargeTell' || st === 'charge' ? -2 : st === 'stompTell' ? 1 : 0;
    const dazed = st === 'dazed' || st === 'struck' || st === 'playdead';
    const visor = pose.visor === 'flicker' ? (D.calm || Math.floor(t * 6) % 2 ? '#6a4a20' : '#ffe27a') : pose.visor ? pose.visor
      : st === 'playdead' ? D.C.portal : dazed ? '#6a4a20' : st === 'chargeTell' || st === 'roar' || st === 'charge' ? '#ffe27a' : D.C.portal;
    const halberd = st === 'sweep' || st === 'thrust' || st === 'throwing' || !b.hasHalberd ? 'none'
      : st === 'sweepTell' || st === 'throwTell' ? 'raised' : st === 'thrustTell' ? 'up' : 'held';
    const P = (part) => off[part] || [0, 0];
    D.at(flip ? b.x + b.w : b.x, b.y, () => {
      const r = D.r;
      // back arm
      { const [x, y] = P('arms'); r(24 + x + lean, 15 + y + bob + crouch, 7, 11, o); r(25 + x + lean, 16 + y + bob + crouch, 5, 9, dk); }
      // legs
      { const [x, y] = P('legs');
        const lift = [st === 'stompTell' ? 8 : walk * 3, st === 'leap' ? 4 : (1 - walk) * (st === 'walk' || st === 'charge' ? 3 : 0)];
        if (st === 'leap') lift[0] = 4;
        for (const [i, lx] of [[0, 8], [1, 18]]) {
          const y0 = 25 + y - lift[i] + (crouch ? 2 : 0);
          r(lx - 1 + x, y0, 8, 14 - (crouch ? 2 : 0), o); r(lx + x, y0 + 1, 6, 11 - (crouch ? 2 : 0), dk); r(lx + x, y0 + 1, 6, 3, steel); r(lx + 1 + x, y0 + 5, 4, 2, hi);
          r(lx - 2 + x, 36 + y - lift[i], 9, 3, o); r(lx - 1 + x, 36 + y - lift[i], 7, 2, steel);
        }
      }
      // cuirass
      { const [x, y] = P('body'), yy = 11 + y + bob + crouch, xx = 5 + x + lean;
        r(xx, yy, 23, 17, o); r(xx + 1, yy + 1, 21, 15, steel); r(xx + 2, yy + 2, 3, 11, hi); r(xx + 11, yy + 3, 1, 8, dk);
        r(xx + 4, yy + 8, 15, 1, dk); r(xx + 1, yy + 11, 21, 3, belt); r(xx + 9, yy + 11, 4, 3, '#ffd23f'); }
      // front arm (down, reaching for a grab, or raised with the halberd)
      { const [x, y] = P('arms'), yy = 15 + y + bob + crouch, xx = 2 + x + lean;
        if (st === 'grabTell' || st === 'grab') { r(xx - 16, yy + 1, 18, 6, o); r(xx - 15, yy + 2, 16, 4, steel); r(xx - 20, yy - 2, 7, 11, o); r(xx - 19, yy - 1, 5, 9, hi); }
        else if (halberd === 'raised') { r(xx, yy - 12, 6, 14, o); r(xx + 1, yy - 11, 4, 12, steel); }
        else { r(xx, yy, 6, 11, o); r(xx + 1, yy + 1, 4, 9, steel); r(xx - 1, yy + 9, 7, 5, o); r(xx, yy + 10, 5, 3, hi); } }
      // pauldrons
      { const [x, y] = P('pauldrons'), yy = 9 + y + bob + crouch, xx = x + lean;
        r(xx + 1, yy, 11, 8, o); r(xx + 2, yy + 1, 9, 6, hi); r(xx + 2, yy + 5, 9, 1, dk);
        r(xx + 21, yy, 11, 8, o); r(xx + 22, yy + 1, 9, 6, steel); }
      // helmet: a great helm with a burning visor slit and a red crest
      if (!b.headless) { const [x, y] = P('helmet'), yy = (dazed ? 2 : 0) + y + bob + crouch + (st === 'chargeTell' ? 2 : st === 'roar' ? -2 : 0), xx = 10 + x + lean + (dazed ? 2 : 0) + (pose.roll || 0);
        r(xx, yy + 1, 13, 12, o); r(xx + 1, yy + 2, 11, 10, steel); r(xx + 1, yy + 2, 11, 2, hi);
        if (visor !== 'off') r(xx + 2, yy + 6, 9, 2, visor); else r(xx + 2, yy + 6, 9, 2, o);
        r(xx + 3, yy + 9, 1, 1, o); r(xx + 5, yy + 9, 1, 1, o); r(xx + 7, yy + 9, 1, 1, o);
        r(xx + 5, yy - 1, 3, 2, '#c83a4a');
        if (dazed && !D.calm) for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; r(Math.round(xx + 6 + Math.cos(a) * 9), Math.round(yy - 3 + Math.sin(a) * 2), 2, 2, '#ffe27a'); }
        else if (dazed) for (let i = 0; i < 3; i++) r(xx + i * 6, yy - 4, 2, 2, '#ffe27a'); }
      // halberd: held upright at the front edge, or raised behind for a sweep / throw
      { const [x, y] = P('halberd');
        if (halberd === 'held') {
          r(x, 2 + y, 2, 37, o); r(x, 2 + y, 1, 37, wood);
          r(x - 1, 4 + y, 7, 8, o); r(x, 5 + y, 5, 6, hi); r(x, 0 + y, 2, 4, hi);
        } else if (halberd === 'up') {   // gripped low, the blade pointing at the scaffolds
          r(14, -6, 2, 32, o); r(14, -6, 1, 32, wood); r(12, -12, 6, 7, o); r(13, -11, 4, 5, hi);
        } else if (halberd === 'raised') { r(4, 1, 29, 3, o); r(5, 2, 27, 1, wood); r(27, -3, 6, 10, o); r(28, -2, 4, 8, hi); }
      }
    }, flip);
  },
};
// the Warden's attacks: the swept halberd, the thrown one, masonry and its dust
// an archer's nest, once broken open: a niche in the side wall with a ledge (drawing only: nothing to stand on), the skeleton
// in it once summoned, and while it draws, a dotted line along its shot
function paintNest(a, t, D) {
  if (!a.open) return;   // sealed: just the wall
  const wx = a.dir > 0 ? 0 : 31, top = (a.y - 1.35) * 30, face = a.dir > 0 ? 30 : 930;
  D.R(wx * 30 + 2, top + 4, 26, 1.35 * 30 - 4, '#0c080c'); D.R(wx * 30 + 6, top, 18, 4, '#0c080c'); D.R(wx * 30 + 4, top + 6, 22, 1.35 * 30 - 6, '#16121c');
  D.R(a.dir > 0 ? wx * 30 + 2 : face - 10, a.y * 30, 36, 6, '#0c080c'); D.R(a.dir > 0 ? wx * 30 + 2 : face - 10, a.y * 30, 36, 2, '#6d6578'); D.R(a.dir > 0 ? face : face - 8, a.y * 30 + 6, 8, 4, '#2a2430');
  if (a.up <= 0) return;
  D.alpha = a.up;
  paintArcher(a.x, a.y, a.dir, a.shot ? Math.min(1, a.draw / 0.8) : 0, D);
  D.alpha = 1;
  if (a.shot) for (let i = 1, n = Math.ceil(Math.hypot(a.shot.to.x - a.shot.x, a.shot.to.y - a.shot.y) * 2); i <= n; i += 2) {
    const k = i / n;
    D.R(D.sn(lerp(a.shot.x, a.shot.to.x, k) * 30) - 2, D.sn(lerp(a.shot.y, a.shot.to.y, k) * 30) - 2, 4, 4, D.C.danger);
  }
}
// a skeleton archer, 0.8 x 1 tile, feet at (x .. x + 0.8, y); pull 0..1 = how far the string is drawn
function paintArcher(x, y, dir, pull, D) {
  const r = D.r, o = '#0c080c', bone = '#e8dcc0', dkb = '#a89c88', wood = '#6b4a2b', str = '#c8c4d0';
  D.at(dir > 0 ? x : x + 0.8, y - 1, () => {
    r(2, 0, 7, 6, o); r(3, 1, 5, 4, bone); r(6, 2, 1, 2, o); r(5, 4, 1, 1, o);   // skull
    r(3, 6, 5, 6, o); r(4, 7, 3, 1, bone); r(4, 9, 3, 1, bone); r(5, 6, 1, 6, dkb);   // ribs, spine
    r(3, 12, 2, 3, o); r(6, 12, 2, 3, o); r(4, 12, 1, 3, bone); r(6, 12, 1, 3, bone);   // legs
    r(9, 1, 3, 11, o); r(10, 2, 1, 1, wood); r(11, 3, 1, 7, wood); r(10, 10, 1, 1, wood);   // the bow
    const sx = 10 - Math.round(pull * 4);
    r(sx, 3, 1, 3, str); r(sx, 7, 1, 3, str); r(sx, 6, 1, 1, str); r(7, 6, 3, 1, bone);   // the string, the arm
    if (pull > 0) { r(sx, 6, 14 - sx, 1, wood); r(13, 5, 2, 3, str); }   // an arrow, nocked
  }, dir < 0);
}

function drawWardenHz(h, b, t, D) {
  const r = D.r, o = '#0c080c';
  if (h.atk === 'arrow') {   // a shaft along its flight, steel at the front, fletching behind: about its hitbox
    const cx = D.sn(h.x * 30), cy = D.sn(h.y * 30), ca = Math.cos(h.rot), sa = Math.sin(h.rot);
    for (let i = -3; i <= 3; i++) D.R(cx + Math.round(ca * i) * 2 - 1, cy + Math.round(sa * i) * 2 - 1, 3, 3, i >= 2 ? '#c8c4d0' : i <= -2 ? '#e8dcc0' : '#6b4a2b');
    return;
  }
  if (h.atk === 'thrust') {   // the halberd stabbing straight up, exactly the hitbox
    D.at(h.x, h.y, () => { const hh = Math.round(h.h * 15); r(8, 8, 2, hh - 8, o); r(8, 8, 1, hh - 8, '#6b4a2b'); r(4, 0, 10, 10, o); r(5, 1, 8, 8, '#c8c4d0'); r(8, -3, 2, 4, '#c8c4d0'); }, false);
  } else if (h.atk === 'sweep') {   // the halberd swung flat at knee height, exactly the hitbox
    D.at(h.x, h.y, () => { const w = Math.round(h.w * 15), y = 6; r(0, y, w, 3, o); r(0, y + 1, w, 1, '#6b4a2b'); const bx = b.face > 0 ? w - 7 : 0; r(bx, 0, 7, 15, o); r(bx + 1, 1, 5, 13, '#c8c4d0'); }, false);
  } else if (h.atk === 'throw' || h.atk === 'lob') {   // a spinning halberd: a stepped pole, the blade at one end
    const a = Math.round(h.rot / (Math.PI / 4)) * (Math.PI / 4), cx = D.sn(h.x * 30), cy = D.sn(h.y * 30);
    for (let i = -7; i <= 7; i++) D.R(cx + Math.round(Math.cos(a) * i) * 2 - 1, cy + Math.round(Math.sin(a) * i) * 2 - 1, 4, 4, i > 4 ? '#c8c4d0' : '#6b4a2b');
    D.R(cx + Math.round(Math.cos(a) * 7) * 2 - 4, cy + Math.round(Math.sin(a) * 7) * 2 - 4, 8, 8, '#c8c4d0');
  } else if (h.atk === 'debris') {
    if (!h.live) {   // dust trickling from the ceiling, its shadow on the floor
      const x = h.x * 30, k = 1 - h.warn / 0.75;
      D.R(x, 15 * 30 - 6, h.w * 30, 6, `rgba(10,8,12,${0.25 + 0.45 * k})`);
      for (let i = 0; i < 4; i++) D.R(x + 6 + i * 13, 2 * 30 + ((t * 120 + i * 37) % (k * 200 + 20)), 2, 4, '#8a8494');
      return;
    }
    D.at(h.x, h.y, () => { r(0, 0, 27, 15, o); r(1, 1, 25, 13, '#6d6578'); r(1, 1, 25, 3, '#8a8494'); r(9, 4, 1, 10, o); r(18, 1, 1, 7, o); }, false);
  }
}

// ================================================================================== THE UNDERTAKER
// Crypt. A lich in the dark: it drifts, blinks out and back in somewhere else (its eyes show first). It is a
// ghost: you pass through it; only what it throws and swings can kill you.
// SKULLS bounce along the floor (jump them). BONES: the floor cracks under you, then spikes (move).
// SOUL ORB: it rolls after you. Touch it and you die; land on it from above and it shoots back into the lich,
// which drops, stunned. Phase 2: GRAVE HANDS (mash) and the dark closing in. Phase 3: it blinks in beside
// you and swings its SCYTHE. The lich and everything it throws glow through the dark.
lines('undertaker', 'Undertaker', {
  undertaker: ['', ['you walked into the lich.', 'cold hands. colder lich.', 'it was right there in the dark.']],
  'undertaker:skull': ['skull', ['a skull to the shins. jump them.', 'they bounce. you did not.', 'bowled over by a skull.']],
  'undertaker:bones': ['bone spikes', ['the floor cracked. that was the warning.', 'bones from below.', 'move when the floor glows.']],
  'undertaker:orb': ['soul orb', ['land ON the orb, not in it.', 'the soul orb ate you.', 'jump on it. from above.']],
  'undertaker:hands': ['grave hands', ['dragged under. mash faster.', 'the dead wanted company.']],
  'undertaker:scythe': ['scythe', ['eyes beside you in the dark: move.', 'reaped.', 'it appeared next to you. that is the move.']],
});
B.undertaker = {
  guide: {
    icons: ['heart', 'candle', 'shield', 'feather'],
    look: { w: 1.4, h: 2.6, y: 0.7, fade: 1, coffins: [] },
    stunned: 'stunned',
    stunAnim(S) {   // the orb rolls at you, you land on it, it shoots back into the lich
      const u = S.t % 3.8, back = clamp((u - 1.45) / 0.5, 0, 1), hit = u >= 1.95, k = clamp((u - 1.45) / 0.8, 0, 1);
      const ox = u < 1.45 ? lerp(S.W - 2.6, 4.5, clamp((u - 0.3) / 1.15, 0, 1)) : lerp(4.5, S.W - 2, ease(back));
      const oy = u < 1.45 ? S.FL - 0.3 : lerp(S.FL - 0.3, 2, ease(back));
      S.boss({ state: hit ? 'stunned' : u < 0.3 ? 'orbTell' : 'idle', y: hit ? S.FL - 2.6 : 0.7, hz: hit ? [] : [{ atk: 'orb', x: ox, y: oy, r: 0.3, kick: u >= 1.45 }] });
      S.knight(4, { feet: S.FL - (u < 1.45 ? S.arc(u, 0.95, 1.6, 1.4) : 0.7 * (1 - k) + 1.2 * Math.sin(Math.PI * k)) });
      return hit ? 'Bounced back: it is stunned!' : 'Land ON its glowing orb.';
    },
    attacks: [
      { name: 'SKULLS', tip: 'jump them', tell: 'skullTell', hit: 'idle', dodge: 'jump', zone: [0.3, 3.2, 10, 0.8],
        hz: (u) => (u >= 1.1 && u < 1.9 ? [{ atk: 'skull', x: lerp(10, 0.6, (u - 1.1) / 0.8), y: 3.7 - Math.abs(Math.sin((u - 1.1) * 9)) * 0.5 }] : []) },
      { name: 'BONES', tip: 'move off the crack', tell: 'bonesTell', hit: 'idle', dodge: 'away', zone: [3.4, 3.2, 1.2, 0.8],
        hz: (u) => (u < 1.1 ? [{ atk: 'bones', live: false, x: 3.55, gy: 4, warn: 1.1 - u, w0: 1.1 }] : u < 1.75 ? [{ atk: 'bones', live: true, x: 3.55, y: 3.2, up: u - 1.1 }] : []) },
      { name: 'GRAVE HANDS', tip: 'grabbed? mash ↑', tell: 'handsTell', hit: 'idle', dodge: 'mash', zone: [3.6, 3.1, 0.9, 0.9],
        hz: (u) => (u < 1.1 ? [{ atk: 'hands', live: false, x: 3.7, gy: 4 }] : u < 2 ? [{ atk: 'hands', live: true, x: 3.7, y: 3.1 }] : []) },
      { name: 'SCYTHE', tip: 'eyes beside you? move', tell: 'scytheTell', hit: 'scythe', dodge: 'away', zone: [3, 1.8, 2.2, 2.2],
        boss: () => ({ x: 5.4, y: 1.2 }), hz: (u) => (u >= 1.1 && u < 1.75 ? [{ atk: 'scythe', x: 3.2, y: 1.6, w: 1.2, h: 1.2 }] : []) },
    ],
  },
  tour: [
    [7.5, 12, 3, 0.35, 'LOW SLABS', 'Bones and hands come up out of whatever you stand on.'],
    [1, 14.3, 30, 0.7, 'THE FLOOR', 'It cracks and glows before bones burst out. Move.'],
  ],
  build(L) {
    L.spawn(2.6, 15);
    L.block(0, 15, 32, 3); L.block(0, 0, 32, 2); L.block(0, 2, 1, 13); L.block(31, 2, 1, 13);
    const coffins = [5, 16, 27].map((cx) => ({ x: cx - 0.8, y: 12.2, w: 1.6, h: 2.8, open: 0, rattle: 0 }));
    // tomb slabs, their edges lit faintly in the dark. The middle one pops its spikes if you camp on it, the bone
    // ledge on the left crumbles (and grows back), the one on the right is a ghost: it looks the same, it isn't there
    const slab = (x, y, w, o) => L.block(x, y, w, 0.35, { edge: true, ...o });
    slab(7.5, 12, 3); slab(21.5, 12, 3);
    const mid = slab(13.5, 9.5, 5), ledge = slab(2, 9.5, 3, { crumble: 0.3 });
    slab(27, 9.5, 3, { solid: false });
    const arena = [camp(L, mid, 1.2), regrow(L, ledge),
      loot(L, 1, [[9, 11.4], [23, 11.4], [14.5, 8.9], [17.5, 8.9], [3.5, 8.9], [28.5, 8.9], [11.5, 14.4], [20.5, 14.4], [2.5, 14.4], [29.5, 14.4]],
        [[0.8, 'heart'], [0.5, 'heart', 'bite'], [2, 'candle'], [0.8, 'candle', 'dark'], [1.4, 'shield'], [1.2, 'boots'], [1, 'feather'], [0.4, 'boots', 'invert']])];
    const b = L.boss({ id: 'undertaker', name: 'THE UNDERTAKER', x: 15.3, y: 10.4, w: 1.4, h: 2.6, hp: 6, perPhase: 2,
      state: 'wait', st: 0, stun: 0, fade: 0, coffins, tx: 15, ty: 10.4, orbIn: 3, lightR: 5, dim: 0, flick: 2 });
    const K = kit(L, b, 1);
    const lc = () => b.x + b.w / 2;
    const light = (r) => { L.dark = Math.round(r * 2) / 2; };

    function idle(lo, hi) { K.set('idle'); b.idleFor = K.range(lo, hi) * PACE; b.tx = clamp(K.px() + K.range(5, 8) * (K.px() < 16 ? 1 : -1) - b.w / 2, 2, 28.6); b.ty = K.range(9.4, 12.4); }
    function blink(x, y, low = 9.2) { K.set('blinkOut'); b.to = { x: clamp(x, 1.4, 29.2), y: clamp(y, low, 12.4) }; }
    // what the knight stands on: bones and hands come up out of it (the floor while you're in the air)
    const under = () => { const p = L.player; return p.grounded && p.ground && p.ground.y < 14 ? p.ground : { x: 1, y: 15, w: 30 }; };
    function orb(dud) {
      const dir = Math.sign(K.px() - lc()) || 1;
      // it drops from the lich's hand to the floor, harmless until it lands
      K.mark({ x: lc() + dir * 1.1 - 0.6, y: 13.9, w: 1.2, h: 1.1, dur: 0.45 });
      K.hz({ atk: 'orb', dud, stompable: true, x: lc() + dir * 1.1, y: b.y + 1, r: 0.55, vx: 0, vy: 0, kick: false, life: 7, live: false,
        step(h, dt) {
          h.life -= dt;
          if (!h.live && !h.kick) { h.vy += 30 * dt; h.y += h.vy * dt; if (h.y >= 14.45) { h.y = 14.45; h.live = true; L.sound('thud'); } return; }
          if (h.kick) {   // flying back into the lich
            if (b.hidden || b.fade < 0.9) { h.y += Math.sin(L.t * 6) * dt; return; }
            const dx = lc() - h.x, dy = b.y + b.h / 2 - h.y, d = Math.hypot(dx, dy);
            if (d < 1.0) { h.gone = true; L.fx(h.x, h.y, '#a77bff', 30, 9); stun(K.by(2.4, 2.1, 1.8)); return; }
            h.x += (dx / d) * 15 * dt; h.y += (dy / d) * 15 * dt; return;
          }
          if (h.life <= 0) { h.gone = true; L.fx(h.x, h.y, '#a77bff', 12, 4); return; }
          const a = 6, vmax = K.by(5, 6, 7);
          h.vx = clamp(h.vx + Math.sign(K.px() - h.x) * a * dt, -vmax, vmax); h.x = clamp(h.x + h.vx * dt, 1.6, 30.4);
        },
        // land on it from above and it flies back at the lich
        onTouch(h, p) {
          if (h.kick) return true;
          if (p.vy * L.g > 0 && p.y + p.h < h.y + 0.05 && h.dud) {   // the dud: it bursts into skulls, both ways
            h.gone = true; p.vy = -14 * L.g; p.grounded = false; L.sound('trap'); L.say('a dud'); L.fx(h.x, h.y, '#a77bff', 18, 7);
            for (const d of [-1, 1]) K.hz({ atk: 'skull', x: h.x + d * 0.6, y: 14.64, r: 0.36, vx: d * 5.5, vy: -3, rot: 0, life: 2.6, step: skullStep });
            return true;
          }
          if (p.vy * L.g > 0 && p.y + p.h < h.y + 0.05) {   // coming down on its upper half
            h.kick = true; h.live = false; p.vy = -14 * L.g; p.grounded = false; L.sound('flip'); L.fx(h.x, h.y - 0.5, '#ffe27a', 14, 6);
            return true;
          }
          return false;
        } });
    }
    function skullStep(h, dt) {
      h.vy += 40 * dt; h.y += h.vy * dt; h.x += h.vx * dt; h.rot += dt * 10; h.life -= dt;
      if (h.y > 14.64) { h.y = 14.64; h.vy = -5; }
      // they crumble at a wall, or after about 14 tiles: you can outrun a stream as well as jump it
      if (h.x < 1.3 || h.x > 30.7 || h.life <= 0) { h.gone = true; L.fx(h.x, h.y, '#e8dcc0', 6, 3); }
    }
    // the lane the skulls will roll down, from the lich's side toward you
    function skullLane(dur) {
      const dir = Math.sign(K.px() - lc()) || 1, x0 = clamp(lc() + dir * 0.9, 1.3, 30.7), x1 = clamp(x0 + dir * 14.3, 1.3, 30.7);
      K.mark({ x: Math.min(x0, x1), y: 14.1, w: Math.abs(x1 - x0), h: 0.9, dur, bang: true });
    }
    function skulls() {
      const n = K.by(3, 3, 4), dir = Math.sign(K.px() - lc()) || 1;   // one running jump clears the whole stream
      for (let i = 0; i < n; i++) L.wait(i * 0.3, () => {
        if (b.dead) return;
        K.hz({ atk: 'skull', x: lc() + dir * 0.9, y: 14.64, r: 0.36, vx: dir * 5.5, vy: -3, rot: 0, life: 2.6, step: skullStep });
        L.sound('pop');
      });
    }
    function bones() {
      // under you, then (phase 2) where you're heading, then (phase 3) behind you too; the gaps between them are safe
      const xs = [K.px()], dir = Math.sign(L.player.vx) || K.pick([-1, 1]), g = under();
      if (b.phase >= 2) xs.push(K.px() + dir * 3.2);
      if (b.phase >= 3) xs.push(K.px() - dir * 3.2);
      for (const x of xs) {
        if (x < g.x || x > g.x + g.w) continue;   // on a slab, only what fits on it
        const cx = clamp(x, Math.max(1.9, g.x + 0.9), Math.min(30.1, g.x + g.w - 0.9)), warn = K.by(0.8, 0.7, 0.6);
        K.mark({ x: cx - 0.9, y: g.y - 1.6, w: 1.8, h: 1.6, dur: warn, bang: true });
        K.hz({ atk: 'bones', gy: g.y, w0: warn, x: cx - 0.9, y: g.y - 1.6, w: 1.8, h: 1.6, live: false, warn, up: 0,
          step(h, dt) {
            if (h.warn > 0) { h.warn -= dt; if (h.warn <= 0) { h.live = true; L.sound('pop'); L.fx(h.x + 0.9, h.gy - 0.2, '#e8dcc0', 8, 5); } return; }
            h.up += dt; if (h.up > 0.45) h.gone = true;
          } });
      }
    }
    function hands() {
      const g = under(), cx = clamp(K.px(), Math.max(1.7, g.x + 0.6), Math.min(30.3, g.x + g.w - 0.6)), warn = K.by(0.7, 0.65, 0.55);
      K.mark({ x: cx - 0.6, y: g.y - 1, w: 1.2, h: 1, dur: warn, bang: true });
      K.hz({ atk: 'hands', gy: g.y, x: cx - 0.6, y: g.y - 1, w: 1.2, h: 1, live: false, warn, up: 0,
        step(h, dt) {
          if (h.warn > 0) { h.warn -= dt; if (h.warn <= 0) { h.live = true; L.fx(h.x + 0.6, h.gy - 0.1, '#6b4a2b', 10, 5); } return; }
          h.up += dt; if (h.up > 0.35) h.gone = true;
        },
        onTouch(h, p) {   // they grab instead of killing: mash to get free
          h.gone = true; p.vx = p.vy = 0; p.x = h.x + 0.2;
          grab(L, b, K, 'hands', () => { p.vy = -14 * L.g; p.grounded = false; L.fx(h.x + 0.6, 14.6, '#e8dcc0', 12, 6); });
          return true;
        } });
    }
    function stun(sec) { K.set('stunned'); b.stun = sec; b.y = 15 - b.h; b.hidden = false; b.fade = 1; L.sound('thud'); L.shake(0.3, 0.4); K.clear(); }
    function choose() {
      const d = Math.abs(K.px() - lc()), p = b.phase, orbOut = L.hz.some((h) => h.atk === 'orb');
      const pick = K.weighted([
        [orbOut || d < 4 ? 0 : b.orbIn <= 0 ? 6 : 0.6, 'orb'],
        [L.hz.some((h) => h.atk === 'bones') || (L.hz.some((h) => h.atk === 'skull') && p < 3) ? 0 : orbOut ? [0, 0, 0.5, 1][p] : 2.2, 'skulls'],   // one stream at a time
        [(orbOut && p < 3) || (L.hz.some((h) => h.atk === 'skull') && p < 3) ? 0 : 2.4, 'bones'],   // not under a skull stream
        [p >= 2 && !orbOut ? 1.6 : p >= 2 ? 0.8 : 0, 'hands'],
        [p >= 3 ? 2 : 0, 'scythe'],
        [p >= 2 && b.dim <= 0 ? 0.7 : 0, 'dark'],
        [0.9, 'blink'], [0.4, 'drift'],
        [0.5, 'feint'],                              // hands up, the lane lit... and nothing
        [p >= 2 && d > 4 ? 0.8 : 0, 'collapse'],      // it drops in a heap like it's stunned: its eyes stay bright
      ]);
      if (pick === 'orb') { K.set('orbTell', { tellFor: 0.8, dud: p >= 2 && K.chance(0.35) }); b.orbIn = K.range(5, 8); }
      else if (pick === 'skulls') { K.set('skullTell', { tellFor: K.by(0.7, 0.6, 0.5) }); skullLane(b.tellFor); }
      else if (pick === 'feint') { K.set('feint', { tellFor: K.range(0.5, 0.7) }); skullLane(b.tellFor); }
      else if (pick === 'collapse') { K.set('collapse', { fakeFor: K.range(1.6, 2.4) }); b.y = 15 - b.h; L.sound('thud'); }
      else if (pick === 'bones') { K.set('bonesTell', { tellFor: 0.25 }); }
      else if (pick === 'hands') K.set('handsTell', { tellFor: 0.2 });
      else if (pick === 'scythe') { const side = K.px() > 16 ? -1 : 1; b.scythe = true; blink(K.px() + side * 2.5 - b.w / 2, under().y - b.h, 6.5); }
      else if (pick === 'dark') { K.set('laugh'); b.dim = 2.6; L.sound('trap'); }
      else if (pick === 'blink') blink(K.px() + K.range(4, 9) * K.pick([-1, 1]) - b.w / 2, K.range(9.4, 12.4));
      else idle(0.4, 1.0);
    }

    b.update = (b, dt) => {
      // the light: its radius shrinks with each phase and for a while after it laughs; it flickers off now and then
      b.dim -= dt; b.flick -= dt;
      const want = Math.max(1.5, (b.dim > 0 ? 2.8 : [0, 5, 4.6, 4.2][b.phase]) + (L.lightT > 0 ? 2.5 : 0) - (L.darkT > 0 ? 2.4 : 0));   // a candle helps; a fake one snuffs it
      if (b.flick <= 0) { b.flick = K.range(3, 5.5); light(0); L.wait(0.07, () => light(want)); }
      else if (L.dark) light(want);
      if (L.qte) return;
      b.st += dt; b.orbIn -= dt;
      K.tick(dt);
      for (const f of arena) f(dt);
      if (!['stunned', 'struck', 'blinkOut', 'away', 'blinkIn', 'dying', 'wait', 'scytheTell', 'scythe', 'collapse'].includes(b.state)) {
        // a restless drift with a tremor
        b.x = clamp(b.x + clamp(b.tx - b.x, -2.6 * dt, 2.6 * dt), 1.4, 29.2);
        b.y = clamp(b.y + clamp(b.ty - b.y, -2 * dt, 2 * dt) + Math.sin(L.t * 3.1) * 0.6 * dt, 9.2, 12.4);
        b.face = Math.sign(K.px() - lc()) || b.face;
      }
      switch (b.state) {
        case 'wait': case 'struck': return;
        case 'idle': if (b.st >= b.idleFor) choose(); return;
        case 'roar': if (b.st >= 1.2) idle(0.2, 0.5); return;
        case 'laugh': if (b.st >= 0.8) idle(0.1, 0.4); return;
        case 'blinkOut':
          b.fade = Math.max(0, 1 - b.st / 0.25);
          if (b.st >= 0.25) { b.hidden = true; K.set('away'); b.awayFor = K.range(0.15, 0.45); }
          return;
        case 'away':
          if (b.st >= b.awayFor) { b.x = b.to.x; b.y = b.to.y; b.tx = b.x; b.ty = b.y; K.set('blinkIn'); }
          return;
        case 'blinkIn':   // the eyes show first (a fair warning), then the body; it can only hurt you once it's whole
          b.fade = Math.min(1, b.st / 0.4);
          if (b.st >= 0.4) {
            b.hidden = false; b.fade = 1;
            if (b.scythe) {
              b.scythe = false; b.face = Math.sign(K.px() - lc()) || 1; K.set('scytheTell', { tellFor: 0.5 });
              K.mark({ x: b.face > 0 ? b.x + b.w : b.x - 2.4, y: b.y + 0.2, w: 2.4, h: 2.4, dur: 0.5, bang: true });
            }
            else idle(0.15, 0.5);
          }
          return;
        case 'orbTell': if (b.st >= b.tellFor) { orb(b.dud); idle(0.3, 0.6); } return;
        case 'feint': if (b.st >= b.tellFor) { K.set('laugh'); L.say('heh'); } return;
        case 'collapse': if (b.st >= b.fakeFor) { K.set('laugh'); L.sound('trap'); L.say('HA'); b.ty = 10.4; } return;
        case 'skullTell': if (b.st >= b.tellFor) { skulls(); idle(0.4, 0.8); } return;
        case 'bonesTell': if (b.st >= b.tellFor) { bones(); idle(0.5, 0.9); } return;
        case 'handsTell': if (b.st >= b.tellFor) { hands(); idle(0.5, 0.9); } return;
        case 'scytheTell':
          if (b.st >= b.tellFor) {
            K.set('scythe');
            b.swing = K.hz({ atk: 'scythe', x: b.face > 0 ? b.x + b.w : b.x - 2.4, y: b.y + 0.2, w: 2.4, h: 2.4 });
            L.sound('jump');
          }
          return;
        case 'scythe': if (b.st >= 0.2) { b.swing.gone = true; blink(K.px() + K.range(5, 9) * K.pick([-1, 1]), K.range(9.4, 12)); } return;
        case 'stunned':
          b.stun -= dt;
          if (b.stun <= 0) { L.sound('trap'); blink(K.px() + 8 * (K.px() < 16 ? 1 : -1), 10.4); }
          return;
        case 'hurt': if (b.st >= 0.5) blink(K.px() + 8 * (K.px() < 16 ? 1 : -1), 10.4); return;
        default: return;
      }
    };
    b.onTouch = (b) => {
      if (b.state === 'collapse' && L.t >= (b.safeUntil || 0)) {   // it was faking: the grave hands have you
        const p = L.player; L.say('it was faking'); K.set('laugh'); p.vx = p.vy = 0;
        grab(L, b, K, 'hands', () => { p.vy = -14 * L.g; p.grounded = false; });
        return true;
      }
      if (b.state !== 'stunned' || L.t < (b.safeUntil || 0)) return true;   // a ghost: you pass through it
      strike(L, b, K, 'BANISH!', () => { L.say('it slipped away'); skulls(); blink(K.px() + 8 * (K.px() < 16 ? 1 : -1), 10.4); });
      return true;
    };
    b.onHit = () => {
      K.set('hurt'); K.clear(); const p = L.player, dir = Math.sign(lc() - K.px()) || 1;
      p.vx = -dir * 7; p.vy = -11 * L.g; p.grounded = false;
      for (const c of coffins) c.rattle = 0.6;
    };
    b.onPhase = () => {
      K.set('roar'); b.inv = 1.4; L.sound('trap'); L.shake(0.6, 0.6); b.y = Math.min(b.y, 10.4);
      coffins[b.phase === 2 ? 0 : 2].open = 1;
      L.fx(coffins[b.phase === 2 ? 0 : 2].x + 0.8, 12.5, '#2a1e30', 30, 9);
      const p = L.player, d = K.px() - lc();
      if (Math.abs(d) < 6) { p.vx = Math.sign(d) * 11; p.vy = -8 * L.g; p.grounded = false; }
    };
    b.onDefeat = () => L.playCine(outro(), () => { L.killBoss(b); L.dark = 0; L.win(); });

    function intro() {
      const c = coffins[1];
      return {
        dur: 7.6,
        update(t) {
          walkIn(L, t, 3.4, 1.4);
          light(t < 6.6 ? 14 : lerp(14, 5, ease((t - 6.6) / 0.9)));
          c.rattle = t > 2.2 && t < 3.0 ? 1 : 0;
          if (t >= 3.0) c.open = 1;
          const k = ease((t - 3.0) / 1.4);
          b.x = 15.3; b.y = lerp(13.2, 10.2, k); b.fade = k; b.hidden = t < 3.0; b.face = -1;
          b.scytheOut = t > 5.0;
          K.cue(t, 1.6, () => { L.sound('thud'); L.shake(0.2, 0.25); });
          K.cue(t, 3.0, () => { L.sound('trap'); L.shake(0.4, 0.5); L.fx(16, 12.6, '#2a1e30', 40, 10); L.fx(16, 12, '#4a4352', 16, 7); });
          K.cue(t, 5.0, () => L.sound('reveal'));
        },
        overlay(t, ui) {
          ui.bars();
          ui.caption(t, 0.4, 2.4, 'The crypt. Something is breathing.');
          ui.caption(t, 3.6, 5.2, 'heh. heh. heh.');
          if (t > 5.4) ui.label('THE UNDERTAKER', t - 5.4);
          ui.caption(t, 5.6, 7.4, 'keeper of the crypt');
        },
        end() { b.y = 10.2; b.fade = 1; b.hidden = false; b.scytheOut = false; c.open = 1; c.rattle = 0; light(5); const p = L.player; p.x = 3.4; p.vx = 0; },
      };
    }
    function outro() {
      K.once = {};   // the intro's cues are spent
      K.set('dying'); b.hidden = false; b.fade = 1;
      const y0 = b.y;
      return {
        dur: 6.8,
        update(t) {
          b.cracks = clamp((t - 0.3) / 1.6, 0, 1);
          b.burst = t > 2.0;
          b.y = t < 2.0 ? y0 - ease(t / 2) * 0.8 : y0;
          light(t < 2.4 ? 5 : lerp(5, 0, ease((t - 2.4) / 1.8)));
          K.cue(t, 0.1, () => { L.sound('trap'); L.shake(0.6, 0.5); });
          K.cue(t, 2.0, () => { L.sound('thud'); for (let i = 0; i < 4; i++) L.fx(lc(), b.y + 1, i % 2 ? '#2a1e30' : '#a77bff', 26, 12); });
          coffins.forEach((cf, i) => K.cue(t, 3.0 + i * 0.35, () => { cf.open = 0; L.sound('thud'); L.fx(cf.x + 0.8, 12.4, '#4a4352', 8, 4); }));
        },
        overlay(t, ui) {
          ui.bars();
          ui.caption(t, 2.6, 4.4, 'The candles relight, one by one.');
          if (t > 4.6) ui.label('THE UNDERTAKER', t - 4.6);
          ui.caption(t, 4.8, 6.8, 'laid to rest');
        },
      };
    }
    opening(L, b, intro(), (watched) => {
      light(5); b.fade = 1; b.hidden = false;
      if (watched) idle(0.3, 0.6); else { K.set('roar'); L.sound('trap'); coffins[1].open = 1; }
    });
  },

  // everything of the crypt is drawn over the darkness, so it can be read
  draw() {},
  lit(b, L, t, D) {
    const r = D.r, o = '#0c080c';
    // coffins: background furniture, a faint violet edge so you can find your way
    for (const c of b.coffins) {
      const jig = c.rattle > 0 && !D.calm ? Math.floor(t * 24) % 2 : 0;
      D.at(c.x, c.y - jig * 0.05, () => {
        const w = 24, h = 42, edge = 'rgba(167,123,255,0.5)';
        r(2, 0, w - 4, h, '#120c16'); r(0, 4, w, h - 8, '#120c16');
        r(2, 0, w - 4, 1, edge); r(0, 4, 1, h - 8, edge); r(w - 1, 4, 1, h - 8, edge); r(2, h - 1, w - 4, 1, edge);
        if (c.open) { r(3, 3, w - 6, h - 6, '#05030a'); r(w + 1, 10, 6, h - 10, '#2a1e30'); r(w + 1, 10, 6, 1, edge); }
        else { r(11, 8, 2, 14, edge); r(7, 12, 10, 2, edge); }
      }, false);
    }
    for (const s of L.blocks) if (s.edge && !s.gone) {   // the slabs: a faint edge, the same on the ghost one
      const ec = 'rgba(167,123,255,0.45)';
      D.R(s.x * 30, s.y * 30, s.w * 30, 2, ec); D.R(s.x * 30, s.y * 30, 2, s.h * 30, ec); D.R((s.x + s.w) * 30 - 2, s.y * 30, 2, s.h * 30, ec);
    }
    for (const h of L.hz) if (h.boss === b) drawCryptHz(h, b, t, D);
    if (b.dead || b.burst || (b.hidden && b.state !== 'away' && !(b.state === 'blinkIn'))) return;   // gone in a cloud of bats
    const W = 21, H = 39, flip = b.face > 0;
    // the eyes come first when it blinks in: a warning of where it will be
    if (b.state === 'away' || b.state === 'blinkIn') {
      const at = b.state === 'away' ? b.to : b;
      if (b.state === 'blinkIn' || b.st > 0.05) D.at(at.x, at.y, () => { r(6, 6, 3, 2, '#ffe27a'); r(12, 6, 3, 2, '#ffe27a'); }, false);
      if (b.state === 'away') return;
    }
    const stunned = b.state === 'stunned' || b.state === 'struck' || b.state === 'collapse', casting = b.state && (b.state.endsWith('Tell') || b.state === 'feint');
    D.alpha = b.fade === undefined ? 1 : Math.max(0.05, b.fade);
    D.at(flip ? b.x + b.w : b.x, b.y, () => {
      const robe = '#2a1e30', fold = '#3e2c48', bone = '#e8dcc0';
      const eye = casting ? '#ffe27a' : b.state === 'collapse' ? '#c8a8ff' : stunned ? '#4a3a5a' : '#a77bff';   // faking: the eyes stay bright
      if (stunned) {   // collapsed in a heap, the skull on the floor
        r(0, 26, W, 13, o); r(1, 27, W - 2, 11, robe); r(3, 29, 6, 1, fold); r(12, 31, 6, 1, fold);
        r(4, 22, 9, 8, o); r(5, 23, 7, 6, bone); r(6, 25, 2, 2, eye); r(9, 25, 2, 2, eye);
        if (!D.calm) for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; r(Math.round(8 + Math.cos(a) * 8), Math.round(18 + Math.sin(a) * 2), 2, 2, '#ffe27a'); }
        return;
      }
      // scythe behind: pole at the back, the blade over the head
      if (b.state !== 'scythe' && (b.state !== 'wait' || b.scytheOut)) {
        r(17, 1, 2, 38, o); r(17, 1, 1, 38, '#4a3a2a');
        r(5, 0, 14, 3, o); r(6, 1, 12, 1, '#c8c4d0'); r(3, 2, 4, 3, o); r(4, 2, 2, 2, '#c8c4d0');
      }
      const hem = Math.floor(t * 6) % 2;
      r(1, 12, W - 4, H - 14, o); r(2, 13, W - 6, H - 16, robe); r(5, 16, 2, 16, fold); r(11, 18, 2, 14, fold);
      for (let i = 0; i < W - 4; i += 3) r(1 + i, H - 2 - ((i / 3 + hem) % 2) * 2, 2, 2 + ((i / 3 + hem) % 2) * 2, robe);   // the tattered hem
      r(3, 0, W - 8, 14, o); r(4, 1, W - 10, 12, robe);   // hood
      r(6, 3, 9, 9, o); r(6, 4, 8, 7, bone); r(7, 6, 2, 2, eye); r(11, 6, 2, 2, eye); r(8, 10, 4, 1, o);   // the skull
      const up = casting ? -6 : 0;   // hands raised to cast
      r(0, 18 + up, 3, 7, bone); r(W - 5, 18 + up, 3, 7, bone);
      if (b.cracks) for (let i = 0; i < 6; i++) if (b.cracks > i / 6) r(4 + ((i * 5) % 11), 14 + i * 4, 6 - (i % 3), 1, '#ffe27a');
    }, flip);
    D.alpha = 1;
    if (b.state === 'orbTell') {   // the orb gathering in its hands
      const k = Math.min(1, b.st / b.tellFor);
      D.disc(b.x + b.w / 2 + (flip ? 0.9 : -0.9), b.y + 0.8, Math.max(1, Math.round(8 * k)), k > 0.85 && !D.calm && Math.floor(t * 12) % 2 ? '#ffffff' : '#c8a8ff');
    }
  },
};
function drawCryptHz(h, b, t, D) {
  const r = D.r, o = '#0c080c';
  if (h.atk === 'skull') {
    D.disc(h.x, h.y, 5, o); D.disc(h.x, h.y, 4, '#e8dcc0');
    D.at(h.x - 0.2, h.y - 0.13, () => { r(0, 0, 2, 2, o); r(3, 0, 2, 2, o); r(1, 4, 3, 1, o); }, false);
  } else if (h.atk === 'bones') {
    if (!h.live) {   // the crack, glowing brighter until it breaks
      const k = 1 - h.warn / (h.w0 || 0.6);
      D.at(h.x, h.gy - 0.2, () => { for (let i = 0; i < 27; i += 3) r(i, (i / 3) % 2, 3, 1, k > 0.6 && !D.calm && Math.floor(t * 14) % 2 ? '#ffffff' : '#a77bff'); }, false);
      return;
    }
    const k = Math.min(1, h.up / 0.06);
    D.at(h.x, h.y, () => { const hh = Math.round(24 * k); for (let i = 0; i < 4; i++) { const x = 1 + i * 7; for (let j = 0; j < hh; j += 2) { const hw = Math.max(1, Math.round((j / hh) * 3)); r(x + 3 - hw, 24 - hh + j, hw * 2, 2, '#e8dcc0'); } } }, false);
  } else if (h.atk === 'orb') {
    const pulse = D.calm ? 0 : Math.floor(t * 10) % 2;
    if (!h.dud || h.kick) D.disc(h.x, h.y, 9 + pulse, h.kick ? 'rgba(255,226,122,0.35)' : 'rgba(167,123,255,0.35)');   // a dud has no glow
    D.disc(h.x, h.y, 8, h.kick ? '#ffd23f' : '#a77bff'); D.disc(h.x, h.y, 5, h.kick ? '#fff0a0' : '#e0d0ff');
  } else if (h.atk === 'hands') {
    if (!h.live) { D.at(h.x, h.gy - 0.4, () => { r(1, 3, 16, 3, '#6b4a2b'); r(4, 1, 10, 2, '#6b4a2b'); }, false); return; }
    D.at(h.x, h.y, () => { for (const x of [2, 10]) { r(x, 2, 6, 13, '#e8dcc0'); r(x - 1, 0, 2, 5, '#e8dcc0'); r(x + 2, 0, 1, 3, '#e8dcc0'); r(x + 5, 0, 2, 5, '#e8dcc0'); r(x + 1, 6, 4, 1, o); } }, false);
  } else if (h.atk === 'scythe') {   // the blade's arc, exactly the hitbox
    D.at(h.x, h.y, () => { const w = 36, hh = 36; for (let i = 0; i < 12; i++) { const a = (i / 11) * Math.PI; r(Math.round(w / 2 + Math.cos(a) * (w / 2 - 3) * (b.face > 0 ? 1 : -1)) - 2, Math.round(hh / 2 - Math.sin(a) * (hh / 2 - 3)) - 2 + 14, 5, 4, '#c8c4d0'); } }, false);
  }
}

// ==================================================================================== OLD GNASHER
// Flooded Depths. An eel of saw blades. It swims the upper half, darting and doubling back.
// LUNGE: its jaw opens and it aims at where you stand (the line shows), then flies straight there. Keep one
// of the spiked anchors between you and it, and it impales itself and tumbles on to your feet, stunned.
// SAWS roll along your surface (jump them). Phase 2: a CURRENT drags you toward its open mouth (walk against
// it; get swallowed and you mash; get free and it chokes, stunned). Phase 3: GEYSERS, and upside down.
lines('gnasher', 'Gnasher', {
  gnasher: ['', ['Old Gnasher ate you.', 'all teeth, and you touched them.', 'its body is saws. all of it.']],
  'gnasher:lunge': ["Gnasher's lunge", ['keep an anchor between you and it.', 'it flew straight at you. it always does.', 'out of the line. or behind an anchor.']],
  'gnasher:saw': ['rolling saw', ['the saws roll. jump them.', 'sawn off at the ankles.']],
  'gnasher:swallow': ["Gnasher's gullet", ['swallowed. mash faster.', 'walk against the current.']],
  'gnasher:geyser': ['geyser', ['the bubbles were the warning.', 'blasted into the ceiling.']],
  'gnasher:fake': ['playing dead', ['its eye was open.', 'it was faking. eels do that.', 'dead eels do not blink.']],
});
const ANCHORS = [{ x: 7, y: 8.4, w: 3, h: 0.8 }, { x: 22, y: 8.4, w: 3, h: 0.8 }];
// the guide's lunge: where its head is at time u, and its body of saws trailing behind
function gnasherAt(u) {
  const k = ease(clamp((u - 1.1) / 0.3, 0, 1)), back = ease(clamp((u - 2) / 0.6, 0, 1));
  return { x: lerp(lerp(9.6, 3.2, k), 9.6, back), y: lerp(lerp(0.5, 2.8, k), 0.5, back), jaw: u < 1.4 ? 1 : 0.3, aim: { x: 4, y: 3.5 } };
}
const gnasherBody = (h) => [1, 2, 3].map((i) => ({ atk: null, x: h.x + 0.8 + i * 0.7, y: h.y + 0.6, r: 0.45, rot: i, live: true }));
B.gnasher = {
  anchors: ANCHORS,
  guide: {
    icons: ['heart', 'shield', 'boots', 'feather'],
    look: { w: 1.6, h: 1.2, jaw: 0 },
    stunned: 'stunned',
    stunAnim(S) {   // you stand behind a spiked anchor; it lunges along its aim and impales itself
      const u = S.t % 3.6, D = S.D, ax = 6.3 * 30, ay = 2.1 * 30, aw = 1.9 * 30;
      D.R(ax + aw / 2 - 1, 0, 2, ay, '#3a4a58');
      D.R(ax, ay, aw, 12, '#0c080c'); D.R(ax + 2, ay + 2, aw - 4, 8, '#5a6a78');
      for (let x = ax + 2; x + 10 <= ax + aw; x += 12) for (let j = 0; j < 4; j++) D.R(x + 4 - j, ay - 8 + j * 2, j * 2 + 2, 2, '#c8c4d0');
      const k = ease(clamp((u - 1) / 0.3, 0, 1)), x = lerp(S.W - 3.4, 7.6, k);
      const y = u < 1.7 ? lerp(0.3, 1.2, k) : lerp(1.2, S.FL - 1.2, ease(clamp((u - 1.7) / 0.4, 0, 1)));
      const body = [1, 2, 3].map((i) => ({ atk: null, x: x + 0.8 + i * 0.7, y: u < 1.7 ? y + 0.6 : S.FL - 0.45, r: 0.45, rot: i, live: u < 1.3 }));
      S.boss({ x, y, state: u < 1 ? 'lungeTell' : u < 1.3 ? 'lunge' : u < 1.7 ? 'impaled' : 'stunned', jaw: u < 1.3 ? 1 : 0.4, aim: { x: 4.2, y: S.FL - 0.45 }, hz: body });
      S.knight(4.2);
      return u < 1.3 ? 'Hide behind a spiked ANCHOR.' : 'It impaled itself: stunned!';
    },
    attacks: [
      { name: 'LUNGE', tip: 'get out of its line', tell: 'lungeTell', hit: 'lunge', dodge: 'away', zone: [3.2, 2.9, 1.6, 1.1],
        boss: (u) => gnasherAt(u), hz: (u) => gnasherBody(gnasherAt(u)) },
      { name: 'SAWS', tip: 'jump them', tell: 'sawTell', hit: 'idle', dodge: 'jump', zone: [0.3, 3.1, 10, 0.9],
        boss: () => ({ x: 9.6, y: 0.5 }),
        hz: (u) => [...gnasherBody({ x: 9.6, y: 0.5 }), ...(u >= 1.1 && u < 1.9 ? [{ atk: 'saw', x: lerp(10, 0.6, (u - 1.1) / 0.8), y: 3.55, r: 0.45, rot: -u * 10 }] : [])] },
      { name: 'GEYSER', tip: 'bubbles first: move', tell: 'geyserTell', hit: 'idle', dodge: 'away', zone: [3.3, 0.3, 1.4, 3.7],
        boss: () => ({ x: 9.6, y: 0.5 }), hz: () => gnasherBody({ x: 9.6, y: 0.5 }),
        fx: (S, u) => {
          if (u >= 1.1 && u < 1.75) S.D.R(3.4 * 30, 0.3 * 30, 1.2 * 30, 3.7 * 30, 'rgba(232,248,255,0.75)');
          else if (u < 1.1) for (let i = 0; i < 3; i++) S.D.R((3.6 + i * 0.35) * 30, (3.8 - ((u * 2 + i * 0.3) % 1) * 0.8) * 30, 4, 4, '#e8f8ff');
        } },
    ],
  },
  tour: [
    [7, 8.4, 3, 0.8, 'SPIKED ANCHORS', 'Keep one between you and its lunge: it impales itself.'],
    [1, 3, 30, 5.5, 'UP HIGH', 'It hunts from up here. Its aim shows as a dotted line.'],
  ],
  build(L) {
    L.spawn(1.2, 15);
    L.block(0, 15, 32, 3); L.block(0, 0, 32, 3);
    for (const a of ANCHORS) { L.block(a.x, a.y, a.w, a.h); L.spike(a.x, a.y, a.w, 'up'); L.spike(a.x, a.y + a.h, a.w, 'down'); }
    // sunken ledges, out from under the anchors. The middle one (no anchor over it) pops its spikes if you camp on
    // it, the rotten plank crumbles (and floats back), the right plank is a reflection in the water: not there
    const ledge = (x, y, w, o) => L.block(x, y, w, 0.35, o);
    ledge(2.5, 12, 3); ledge(26.5, 12, 3);
    const mid = ledge(14, 10.5, 4), plank = ledge(10.5, 12.5, 2.5, { crumble: 0.3 });
    ledge(19, 12.5, 2.5, { solid: false });
    const arena = [camp(L, mid, 1.2), regrow(L, plank),
      loot(L, 2, [[4, 11.4], [28, 11.4], [15, 9.9], [17, 9.9], [11.75, 11.9], [20.25, 11.9], [1.5, 14.4], [30.5, 14.4], [8.5, 14.4], [16, 14.4], [23.5, 14.4]],
        [[0.8, 'heart'], [0.5, 'heart', 'bite'], [2, 'boots'], [0.6, 'boots', 'slow'], [1.6, 'shield'], [1.4, 'feather'], [0.5, 'feather', 'invert']])];
    const b = L.boss({ id: 'gnasher', name: 'OLD GNASHER', x: 24, y: 5.4, w: 1.6, h: 1.2, hp: 6, perPhase: 2,
      state: 'wait', st: 0, stun: 0, tx: 20, ty: 6, speed: 4, jaw: 0, zone: 'up', zoneFor: 4 });
    const K = kit(L, b, 2);
    const head = () => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
    // the body: 7 saws following the head's path, one every 0.75 tiles
    const trail = [], body = [];
    for (let i = 0; i < 80; i++) trail.push({ x: 25.6 + i * 0.1, y: 6 });
    for (let i = 0; i < 7; i++) body.push(K.hz({ atk: 'body', x: 26 + i * 0.75, y: 6, r: 0.45, rot: i }));
    for (const s of body) s.atk = null;   // touching the body is a plain Gnasher death
    const surfaceY = () => (L.g > 0 ? 15 : 3);
    const zoneY = (z) => (z === 'up' ? [4.6, 7.4] : [10.6, 13.4]);

    function wander() {
      const [y0, y1] = zoneY(b.zone);
      b.tx = clamp(K.px() + K.range(-9, 9), 3, 29); b.ty = K.range(y0, y1); b.speed = K.range(3, K.by(7, 8.5, 10)); b.pause = K.chance(0.3) ? K.range(0.1, 0.3) : 0;
    }
    function pickZone() { b.zone = 'up'; b.zoneFor = K.range(2.5, 5); }   // it hunts from up high: the anchors give cover
    function idle(lo, hi) { K.set('idle'); b.idleFor = K.range(lo, hi) * PACE; }
    function saws() {
      const n = K.by(2, 3, 4), sy = L.g > 0 ? 15 - 0.42 : 3 + 0.42, from = K.px() < 16 ? 30.5 : 1.5, dir = from > 16 ? -1 : 1;
      for (let i = 0; i < n; i++) L.wait(i * 0.38, () => {
        if (b.dead) return;
        K.hz({ atk: 'saw', x: from, y: sy, r: 0.42, vx: dir * 6.5, rot: 0, step(h, dt) { h.x += h.vx * dt; h.rot += dt * 14; if (h.x < 0.5 || h.x > 31.5) h.gone = true; } });
        L.sound('pop');
      });
    }
    function geysers() {
      const xs = [clamp(K.px() - 0.7, 1, 29.6)];
      while (xs.length < 3) { const x = K.range(1, 29.6); if (xs.every((o) => Math.abs(o - x) > 3)) xs.push(x); }
      for (const x of xs) K.mark({ x, y: 3, w: 1.4, h: 12, dur: 0.65, bang: true });
      for (const x of xs) K.hz({ atk: 'geyser', x, y: 3, w: 1.4, h: 12, live: false, warn: 0.65, up: 0,
        step(h, dt) { if (h.warn > 0) { h.warn -= dt; if (h.warn <= 0) { h.live = true; L.sound('thud'); } return; } h.up += dt; if (h.up > 0.6) h.gone = true; } });
    }
    function stun(sec) { K.set('stunned'); b.stun = sec; L.sound('thud'); L.shake(0.3, 0.4); for (const s of body) s.live = false; K.clear(); }
    function choose() {
      const p = b.phase;
      const sawsOut = L.hz.some((h) => h.atk === 'saw'), high = b.y + b.h / 2 < 9;
      const pick = K.weighted([
        [sawsOut && p < 3 ? 0 : 3.2, 'lunge'],   // not while its saws are still rolling at you (until phase 3)
        [high && !sawsOut ? 1.6 : 0, 'saws'],     // one stream at a time, only from up high (never on a flat lunge)
        [p >= 2 && !sawsOut ? 1.2 : 0, 'current'], [p >= 3 ? 1.4 : 0, 'geysers'], [0.6, 'swim'],
        [sawsOut && p < 3 ? 0 : 0.8, 'double'],              // a lunge that stops halfway, re-aims and goes again
        [p >= 2 && !sawsOut ? 0.7 : 0, 'playdead'],          // it sinks to the floor, limp... with its eye open
      ]);
      if (pick === 'lunge' || pick === 'double') aimLunge(K.by(0.55, 0.46, 0.38), pick === 'double');
      else if (pick === 'playdead') K.set('sink', { to: clamp(K.px() + K.pick([-1, 1]) * K.range(3, 5), 2, 29) });
      else if (pick === 'saws') { K.set('sawTell', { tellFor: 0.45 }); K.mark({ x: 1, y: 14.1, w: 30, h: 0.9, dur: 0.45, bang: true }); }
      else if (pick === 'current') {
        // it parks at the far end of your surface, mouth open, and drags you in
        const end = K.px() < 16 ? 29 : 1.4;
        K.set('toMouth', { mouth: { x: end, y: L.g > 0 ? 15 - b.h - 0.05 : 3.05 } });
      } else if (pick === 'geysers') { K.set('geyserTell'); geysers(); }
      else { wander(); idle(0.6, 1.4); }
    }
    // the jaw opens and it aims where you are: a warning on that spot until it gets there
    function aimLunge(tell, again) {
      const h = head(), aim = { x: K.px(), y: K.py() };
      K.set('lungeTell', { tellFor: tell, aim, again }); b.face = Math.sign(aim.x - h.x) || b.face;
      b.lm = K.mark({ x: aim.x - 0.8, y: aim.y - 0.8, w: 1.6, h: 1.6, dur: tell + Math.hypot(aim.x - h.x, aim.y - h.y) / 24, bang: true });
    }
    function swimTo(x, y, sp, dt) {
      const dx = x - b.x, dy = y - b.y, d = Math.hypot(dx, dy);
      if (d < 0.05) return true;
      const m = Math.min(d, sp * dt);
      b.x += (dx / d) * m; b.y += (dy / d) * m;
      if (Math.abs(dx) > 0.05) b.face = Math.sign(dx);
      return d <= sp * dt;
    }

    b.update = (b, dt) => {
      if (b.state !== 'gape') L.wind = 0;
      if (L.qte) return;
      b.st += dt;
      K.tick(dt);
      for (const f of arena) f(dt);
      // the body follows the head's path
      const h = head();
      if (Math.hypot(h.x - trail[0].x, h.y - trail[0].y) > 0.1) { trail.unshift({ x: h.x, y: h.y }); trail.length = 80; }
      body.forEach((s, i) => { const q = trail[Math.min(trail.length - 1, (i + 1) * 7 + 1)]; s.x = q.x; s.y = q.y; if (s.live) s.rot += dt * 10; });
      if (b.limpUntil && L.t >= b.limpUntil) { b.limpUntil = 0; for (const s of body) s.live = true; }
      b.jaw = ['lungeTell', 'lunge', 'gape', 'toMouth'].includes(b.state) ? 1 : ['stunned', 'choke', 'playdead'].includes(b.state) ? 0.5 : 0;
      if (b.lastG !== L.g) { b.lastG = L.g; b.zoneFor = Math.min(b.zoneFor, K.range(0.4, 0.9)); }   // you flipped: it re-hunts from afar
      switch (b.state) {
        case 'wait': case 'struck': return;
        case 'idle': case 'swim': {
          b.zoneFor -= dt;
          if (b.zoneFor <= 0) { pickZone(); wander(); }
          if (b.pause > 0) b.pause -= dt;
          else if (swimTo(b.tx - b.w / 2, b.ty - b.h / 2, b.speed, dt)) wander();
          if (K.chance(dt * 0.8)) { b.tx = clamp(b.x - (b.tx - b.x), 3, 29); }   // it doubles back
          // it only attacks from up high: back down near the floor, it swims up first
          if (b.state === 'idle' && b.st >= b.idleFor && b.y + b.h / 2 < 8) choose();
          else if (b.y + b.h / 2 >= 8 && b.ty > 7.4) wander();
          return;
        }
        case 'roar': swimTo(b.x, 5, 14, dt); if (b.st >= 1.2) { wander(); idle(0.2, 0.5); } return;   // roaring, it rises out of reach
        case 'lungeTell':
          if (b.st >= b.tellFor) {
            const d = Math.hypot(b.aim.x - h.x, b.aim.y - h.y) || 1;
            K.set('lunge', { dir: { x: (b.aim.x - h.x) / d, y: (b.aim.y - h.y) / d } }); b.atk = 'lunge'; L.sound('jump');
          }
          return;
        case 'lunge': {
          b.atk = 'lunge';
          if (b.again && b.st >= 0.13) { b.again = false; b.lm.gone = true; aimLunge(0.35, false); return; }   // psych: it stops and re-aims
          b.x += b.dir.x * 24 * dt; b.y += b.dir.y * 24 * dt;
          for (const a of ANCHORS) if (overlapR(b, a)) {   // impaled on the anchor: it drops onto your floor
            K.set('impaled', { fallDir: Math.sign(b.dir.y) || 1 }); L.sound('thud'); L.shake(0.4, 0.5); L.fx(h.x, h.y, '#9ab0c0', 20, 8);
            for (const s of body) s.live = false;   // impaled, it goes limp: harmless until it shakes free
            return;
          }
          if (b.y < 3 || b.y + b.h > 15 || b.x < 0.5 || b.x + b.w > 31.5) {
            b.x = clamp(b.x, 0.5, 31.5 - b.w); b.y = clamp(b.y, 3, 15 - b.h);
            K.set('bonk'); L.sound('thud'); L.shake(0.25, 0.3);
          }
          return;
        }
        case 'bonk':   // teeth in the floor (harmless for a moment), then straight back up, fast
          if (b.st >= 0.45) { pickZone(); idle(0.3, 0.6); b.tx = b.x + b.w / 2; b.ty = 5.6; b.speed = 12; b.pause = 0; }
          return;
        case 'impaled': if (b.st >= 0.35) K.set('falling'); return;
        case 'falling': {   // through the anchor it tumbles on along its line, to land, stunned, at your feet
          const ty = b.fallDir > 0 ? 15 - b.h : 3;
          b.x = clamp(b.x + b.dir.x * 14 * dt, 0.5, 31.5 - b.w); b.y += Math.abs(b.dir.y) * b.fallDir * 14 * dt;
          if ((b.fallDir > 0 && b.y >= ty) || (b.fallDir < 0 && b.y <= ty)) { b.y = ty; stun(K.by(2.3, 2.0, 1.8)); }
          return;
        }
        case 'stunned': case 'choke':
          b.stun -= dt;
          if (b.stun <= 0) { for (const s of body) s.live = true; pickZone(); wander(); K.set('bonk'); }
          return;
        case 'sawTell': if (b.st >= b.tellFor) { saws(); wander(); idle(0.5, 0.9); } return;
        case 'sink':   // down to the floor beside you, to play dead
          if (swimTo(b.to - b.w / 2, 15 - b.h, 14, dt)) { K.set('playdead', { fakeFor: K.range(1.6, 2.4) }); b.atk = 'fake'; for (const s of body) s.live = false; L.sound('thud'); }
          return;
        case 'playdead':
          b.atk = 'fake';
          if (b.st >= b.fakeFor) { for (const s of body) s.live = true; L.say('HA'); pickZone(); wander(); K.set('bonk'); }
          return;
        case 'geyserTell': if (b.st >= 1.4) idle(0.3, 0.6); return;
        case 'toMouth':
          if (swimTo(b.mouth.x - b.w / 2, b.mouth.y, 12, dt)) { K.set('gape'); b.face = Math.sign(K.px() - (b.x + b.w / 2)) || 1; L.sound('trap'); }
          return;
        case 'gape':   // the current drags you toward its open mouth
          L.wind = b.st > 0.5 ? b.face * -1 * K.by(0, 4.5, 5.5) : 0;
          if (b.st >= 2.7) { L.wind = 0; pickZone(); wander(); idle(0.3, 0.6); }
          return;
        case 'hurt':   // hit: it shoots straight back up, out of your way
          swimTo(b.x, 5, 14, dt);
          if (b.st >= 0.5) { pickZone(); idle(0.3, 0.6); b.tx = b.x + b.w / 2; b.ty = 5.6; b.speed = 12; b.pause = 0; }
          return;
        default: return;
      }
    };
    b.onTouch = (b, p) => {
      if (L.t < (b.safeUntil || 0) || ['impaled', 'falling', 'bonk', 'hurt', 'roar'].includes(b.state)) return true;
      if (b.state === 'stunned' || b.state === 'choke') {
        strike(L, b, K, 'RIP IT OUT!', () => { L.say('it shook you off'); for (const s of body) s.live = true; K.set('bonk'); saws(); });
        return true;
      }
      if (b.state === 'gape') {   // swallowed: mash, and if you get out it chokes on you
        L.wind = 0; p.vx = p.vy = 0; K.set('struck');
        grab(L, b, K, 'swallow', () => { p.vy = -14 * L.g; p.vx = -b.face * 9; p.grounded = false; stun(K.by(1.6, 1.4, 1.2)); b.state = 'choke'; },
          () => { if (b.state !== 'struck') return; p.vy = -14 * L.g; p.vx = -b.face * 9; p.grounded = false; pickZone(); wander(); K.set('bonk'); });
        return true;
      }
      return false;
    };
    b.onHit = () => {
      K.set('hurt'); b.y = clamp(b.y - L.g * 2.5, 3, 15 - b.h); L.wind = 0;
      const p = L.player; p.vx = -(Math.sign(b.x + b.w / 2 - K.px()) || 1) * 7; p.vy = -10 * L.g; p.grounded = false;
      b.limpUntil = L.t + 1.2;   // its body stays limp a moment: you're standing right next to it
    };
    b.onPhase = () => {
      K.set('roar'); b.inv = 1.4; L.sound('trap'); L.shake(0.6, 0.6);
      b.limpUntil = L.t + 1.4; for (const s of body) s.live = false;
      if (b.phase === 3) L.flipView(true);
    };
    b.onDefeat = () => L.playCine(outro(), () => { L.killBoss(b); L.win(); });

    function intro() {
      return {
        dur: 7.4,
        update(t) {
          walkIn(L, t, 3.6, 1.3);
          // it circles under the surface, a row of saw fins, then bursts out
          const k = clamp((t - 2.2) / 1.8, 0, 1);
          if (t < 4.0) { b.x = lerp(30, 12, k); b.y = 14.6; b.under = true; }
          else { const j = ease((t - 4.0) / 0.6); b.under = false; b.x = lerp(12, 20, j); b.y = lerp(14.6, 5.6, j); }
          b.face = t < 4.0 ? -1 : 1; b.jaw = t > 4.4 && t < 5.6 ? 1 : 0;
          const hd = head();
          if (Math.hypot(hd.x - trail[0].x, hd.y - trail[0].y) > 0.1) { trail.unshift({ x: hd.x, y: hd.y }); trail.length = 80; }
          body.forEach((s, i) => { const q = trail[Math.min(trail.length - 1, (i + 1) * 7 + 1)]; s.x = q.x; s.y = q.y; s.rot += 0.1; });
          K.cue(t, 2.0, () => L.sound('pop'));
          K.cue(t, 4.0, () => { L.sound('thud'); L.shake(0.5, 0.6); L.fx(12.8, 14.6, '#7fd8e8', 40, 11); });
          K.cue(t, 4.6, () => L.sound('trap'));
        },
        overlay(t, ui) {
          ui.bars();
          ui.caption(t, 0.4, 2.2, 'The flooded depths. Mind the water.');
          ui.caption(t, 2.4, 3.9, '...is that a fin?');
          if (t > 5.2) ui.label('OLD GNASHER', t - 5.2);
          ui.caption(t, 5.4, 7.2, 'all teeth, no mercy');
        },
        end() { b.under = false; b.x = 20; b.y = 5.6; b.jaw = 0; const p = L.player; p.x = 3.6; p.vx = 0; },
      };
    }
    function outro() {
      K.once = {};   // the intro's cues are spent
      K.set('dying'); for (const s of body) s.live = false;
      L.flipView(false); L.g = 1;
      return {
        dur: 6.6,
        update(t) {
          body.forEach((s, i) => {   // the saws break off from the tail end, one by one
            const at = 0.4 + (body.length - 1 - i) * 0.25;
            if (t > at) { s.y = Math.min(15.6, s.y + (t - at) * 0.6); s.off = true; s.rot += 0.3; }
            K.cue(t, at, () => { L.sound('pop'); L.fx(s.x, s.y, '#9ab0c0', 8, 5); });
          });
          b.jaw = t < 2.4 ? (Math.floor(t * 8) % 2) : 0.5;
          if (t > 2.6) b.y = Math.min(15.2, b.y + 0.08);
          K.cue(t, 2.6, () => { L.sound('thud'); L.fx(b.x + 0.8, 14.6, '#7fd8e8', 30, 9); });
        },
        overlay(t, ui) {
          ui.bars();
          ui.caption(t, 3.0, 4.6, 'Bubbles. Then nothing.');
          if (t > 4.6) ui.label('OLD GNASHER', t - 4.6);
          ui.caption(t, 4.8, 6.6, 'scrap metal now');
        },
      };
    }
    opening(L, b, intro(), (watched) => {
      b.under = false;
      if (b.phase >= 3) L.flipView(true);   // a phase 3 checkpoint starts upside down
      if (watched) { wander(); idle(0.4, 0.7); } else { K.set('roar'); L.sound('trap'); }
    });
  },

  draw(b, L, t, D) {
    const r = D.r, o = '#0c080c';
    for (const h of L.hz) if (h.boss === b && h.atk !== 'body' && h.atk !== null) drawDepthsHz(h, b, t, D);
    if (b.state === 'gape' && b.st > 0.5) {   // streaks of current flowing into its mouth
      const y = b.y + b.h / 2, dir = b.face > 0 ? -1 : 1;
      for (let i = 0; i < 9; i++) D.R((((t * 9 * dir + i * 3.6) % 32) + 32) % 32 * 30, (y + ((i % 3) - 1) * 0.5) * 30, 14, 2, 'rgba(232,248,255,0.6)');
    }
    if (b.under) {   // only its saw fins show above the water line
      for (const s of L.hz) if (s.boss === b && s.r === 0.45) D.R(s.x * 30 - 6, 15 * 30 - 14 + (Math.floor(t * 8 + s.x) % 2) * 2, 12, 12, '#9ab0c0');
      return;
    }
    // body: saws, then a tail fin on the last one
    const segs = L.hz.filter((h) => h.boss === b && h.r === 0.45);
    for (const s of segs) D.saw(s.x, s.y, 0.45, s.live ? s.rot : 0);
    const tail = segs[segs.length - 1];
    if (tail && !tail.off) D.at(tail.x - 0.3, tail.y - 0.6, () => { r(0, 0, 9, 4, '#5a6a78'); r(2, 14, 9, 4, '#5a6a78'); }, false);
    if (b.state === 'lungeTell') {   // where it will fly: a dotted line to the spot it locked on
      const h = { x: b.x + b.w / 2, y: b.y + b.h / 2 }, n = 24;
      for (let i = 1; i < n; i++) if (i % 2 === 0) D.R(D.sn(lerp(h.x, b.aim.x, i / n) * 30) - 2, D.sn(lerp(h.y, b.aim.y, i / n) * 30) - 2, 4, 4, '#ffe27a');
    }
    const stunned = b.state === 'stunned' || b.state === 'choke' || b.state === 'struck' || b.state === 'playdead', faking = b.state === 'playdead';
    const flip = b.face > 0, jit = b.state === 'impaled' && !D.calm ? (Math.floor(t * 30) % 2) * 0.06 : 0;
    D.at((flip ? b.x + b.w : b.x) + jit, b.y, () => {
      const W = 24, H = 18, iron = '#5a6a78', lite = '#9ab0c0', jaw = Math.round((b.jaw || 0) * 5);
      // upper head, then the lower jaw dropping open
      r(0, 0, W, 11, o); r(1, 1, W - 2, 9, iron); r(1, 1, W - 2, 2, lite); r(16, -2, 6, 3, o);   // dorsal fin stub
      r(2, 10 + jaw, W - 4, 8 - Math.min(jaw, 3), o); r(3, 11 + jaw, W - 6, 5 - Math.min(jaw, 3), '#4a5866');
      for (let i = 1; i < 12; i += 3) { r(i, 10, 2, 2, '#f4ecd8'); r(i + 1, 10 + jaw - 1, 2, 2, '#f4ecd8'); }   // teeth
      if (jaw > 2) r(1, 12, 10, jaw - 1, '#2a0a10');
      const eyeCol = stunned && !faking ? '#6a5a20' : b.state === 'lungeTell' ? '#ffffff' : '#ffe27a';   // faking: the eye stays open
      r(5, 3, 5, 5, o); r(6, 4, 3, 3, eyeCol); if (!stunned || faking) r(6, 5, 1, 2, o);
      if (stunned && !D.calm) for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; r(Math.round(12 + Math.cos(a) * 9), Math.round(-4 + Math.sin(a) * 2), 2, 2, '#ffe27a'); }
    }, flip);
  },
};
function drawDepthsHz(h, b, t, D) {
  const r = D.r;
  if (h.atk === 'saw') D.saw(h.x, h.y, h.r, h.rot);
  else if (h.atk === 'geyser') {
    if (!h.live) {   // bubbles rising from the floor first
      const k = 1 - h.warn / 0.65;
      for (let i = 0; i < 5; i++) D.R(h.x * 30 + 4 + i * 8, 15 * 30 - ((t * 140 + i * 31) % (40 + k * 120)), 4, 4, '#7fd8e8');
      return;
    }
    D.R(h.x * 30, h.y * 30, h.w * 30, h.h * 30, 'rgba(127,216,232,0.75)');
    D.R(h.x * 30, h.y * 30, 4, h.h * 30, '#e8f8ff'); D.R((h.x + h.w) * 30 - 4, h.y * 30, 4, h.h * 30, '#e8f8ff');
  }
}

// ======================================================================================== THE MIMIC
// Molten Core, the last level: 12 hits, in 3 phases of 4, and touching it is always a bite (no mashing out).
// The arena fights you too: three LAVAFALLS pour from the ceiling on their own clocks (drips and a red column
// first), and FLOOR SPIKES under each rock poke out, pop and sink. Phase 1, on the ground: it POUNCES where you
// stand, lashes its TONGUE along the floor (jump it), throws MOLTEN COINS in arcs (step out from under), DASHES at
// you (jump it) and hides among crates. It never flips your controls. It can't be hurt directly: collect 3 of
// the GOLD coins lying about the arena and a GIANT COIN flies in from behind you and knocks it out; touch it then
// to STRIKE. Phase 2: it grows wings and flies: bullet-hell coin barrages (double rings, spirals, counter-turning
// flowers, aimed fans, a rain with one gap), swoops, and the only way to hurt it is THE LAZER (a pickup:
// its aim sweeps until you press DOWN). Phase 3, the final test: all of that denser, in the dark, with the floor
// turning to lava every few seconds (up on the rock or burn).
lines('mimicBoss', 'Mimic', {
  mimicBoss: ['', ['the Mimic got you.', 'not treasure. teeth.', 'do not touch the chest. it bites.']],
  'mimicBoss:tongue': ['tongue', ['jump the tongue.', 'licked to death. a new low.']],
  'mimicBoss:coins': ['molten gold', ['molten coins. step out from under.', 'the red ones are hot.', 'rich, briefly.']],
  'mimicBoss:leap': ["Mimic's pounce", ['it lands on the red. you were on the red.', 'pounced on by furniture.']],
  'mimicBoss:dash': ['charging chest', ['it charges. jump it.', 'run over by a chest.']],
  'mimicBoss:lavafall': ['lavafall', ['the ceiling dripped first. it always does.', 'you walked into a waterfall of lava.', 'it pours. wait for it.']],
  'mimicBoss:lava': ['lava geyser', ['the pit glowed first.', 'the lava wanted a turn too.']],
  'mimicBoss:barrage': ['coin barrage', ['bullet hell, but coins.', 'you got rich. briefly.', 'the coins have gaps. find one.']],
  'mimicBoss:rain': ['gold rain', ['find the gap.', 'it is raining gold. the gap was marked.', 'everywhere but one spot was red.']],
  'mimicBoss:swoop': ['flying chest', ['it can fly now. look up.', 'swooped.', 'the red spot was where it landed.']],
  'mimicBoss:rising': ['rising lava', ['the floor is lava. it said so.', 'get up on the rock when it glows.', 'it rose. you did not.']],
});
const PITS = [[9, 11], [21, 23]];
B.mimicBoss = {
  pits: PITS,
  guide: {
    icons: ['heart', 'laser', 'shield', 'feather'],
    look: { w: 1.8, h: 1.4, lid: 0, legs: 1, eyes: true, wings: 0, fly: false, decoys: [] },
    stunned: 'stunned',
    stunAnim(S) {
      const T = S.t % 6.4;
      if (T < 3.6) {   // phase 1: three gold coins call the giant coin
        const u = T, kx = lerp(1.2, 8, clamp((u - 0.2) / 1.4, 0, 1)), got = [3, 5, 7].filter((x) => kx >= x).length, hit = u >= 2.5;
        const hz = [3, 5, 7].filter((x) => kx < x).map((x) => ({ atk: 'gold', x, y: S.FL - 0.45, life: 9 }));
        if (u >= 1.9 && !hit) hz.push({ atk: 'giant', x: lerp(-0.5, S.W - 2.2, (u - 1.9) / 0.6), y: S.FL - 0.9 });
        S.boss({ state: hit ? 'stunned' : 'idle', hz });
        S.knight(kx, { vx: u > 0.2 && u < 1.6 ? 5 : 0 });
        S.say(`GOLD ${got}/3`, 2.2, 0.55, '#ffd23f');
        return hit ? 'A GIANT COIN knocks it out!' : 'Phase 1: grab 3 GOLD coins.';
      }
      const u = T - 3.6, ang = -0.36 - 1.2 * Math.max(0, 1 - u / 1.4), beam = u > 1.4 && u < 1.8;   // phase 2+: it flies
      S.boss({ fly: true, wings: 1, legs: 0, x: 9, y: 0.5, state: beam ? 'hurtAir' : 'hover', blink: u > 1.4 && u < 2.2 });
      for (let d = 0.5; d < 6.4; d += beam ? 0.15 : 0.5) {
        const x = 4 + Math.cos(ang) * d, y = S.FL - 0.6 + Math.sin(ang) * d;
        if (y < 0.2) break;   // it stays on its stage
        S.D.R(S.D.sn(x * 30) - 2, S.D.sn(y * 30) - 2, beam ? 8 : 4, beam ? 8 : 4, '#ff5a8a');
      }
      S.knight(4);
      return 'Flying? THE LAZER, then ↓.';
    },
    attacks: [
      { name: 'POUNCE', tip: 'step off the red', tell: 'leapTell', hit: 'leap', dodge: 'away', zone: [3.1, 2.6, 1.8, 1.4],
        boss: (u) => { const k = clamp((u - 1.1) / 0.5, 0, 1), back = clamp((u - 2) / 0.5, 0, 1); return { x: lerp(lerp(10.33, 3.1, k), 10.33, back), y: 2.6 - 1.6 * Math.sin(Math.PI * k) - 1.6 * Math.sin(Math.PI * back) }; } },
      { name: 'TONGUE', tip: 'jump it', tell: 'tongueTell', hit: 'tongue', dodge: 'jump', zone: [2.2, 3.55, 8.1, 0.45],
        hz: (u) => (u >= 1.1 && u < 1.75 ? [{ atk: 'tongue', x: 2.2, y: 3.6, w: 8.1, h: 0.3 }] : []) },
      { name: 'MOLTEN COINS', tip: 'step aside', tell: 'coinTell', hit: 'idle', dodge: 'away', zone: [3.2, 0.3, 1.6, 3.7],
        hz: (u) => (u >= 1.1 && u < 1.75 ? [0, 1, 2].map((i) => ({ atk: 'coins', live: true, x: 3.5 + i * 0.5, y: 0.5 + (u - 1.1) * 5 + i * 0.4, r: 0.15 })) : []) },
      { name: 'DASH', tip: 'jump it', tell: 'dashTell', hit: 'dash', dodge: 'jump', zone: [0.3, 2.6, 10, 1.4],
        boss: (u) => (u < 1.1 ? {} : { x: lerp(10.33, 0.4, clamp((u - 1.1) / 0.4, 0, 1)) }) },
      { name: 'BARRAGE', tip: 'find the gaps', tell: 'rainTell', hit: 'ring', dodge: 'away', zone: null,
        boss: () => ({ fly: true, wings: 1, legs: 0, x: 8, y: 0.4 }),
        hz: (u) => (u >= 1.1 && u < 2.2 ? Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2, d = 0.6 + (u - 1.1) * 4; return { atk: 'barrage', x: 8.9 + Math.cos(a) * d, y: 1.1 + Math.sin(a) * d, r: 0.13 }; }).filter((c) => c.x > 0.3 && c.x < 13 && c.y > 0.2 && c.y < 4) : []) },
      { name: 'SWOOP', tip: 'step off the red', tell: 'swoopTell', hit: 'swoop', dodge: 'away', zone: [3.1, 2.4, 1.8, 1.6],
        boss: (u) => { const k = clamp((u - 1.1) / 0.4, 0, 1), back = clamp((u - 1.9) / 0.6, 0, 1); return { fly: true, wings: 1, legs: 0, x: lerp(lerp(9, 3.1, k), 9, back), y: lerp(lerp(0.4, 2.6, k), 0.4, back) }; } },
    ],
  },
  tour: [
    [9, 15, 2, 1.4, 'LAVA PITS', 'A fall costs a life. Rock hangs over both: short hops.'],
    [1.3, 2, 0.8, 13, 'LAVAFALLS', 'The ceiling drips, then lava pours. Wait for it.'],
  ],
  build(L) {
    L.spawn(13, 15);
    L.block(0, 15, 9, 3, { edge: true }); L.block(11, 15, 10, 3, { edge: true }); L.block(23, 15, 9, 3, { edge: true });
    L.block(9, 16.4, 2, 1.6); L.block(21, 16.4, 2, 1.6);
    L.spike(9, 16.4, 2, 'up').pit = true; L.spike(21, 16.4, 2, 'up').pit = true;   // a fall in costs a life and puts you back on safe ground
    L.block(0, 0, 32, 2); L.block(0, 2, 1, 13); L.block(31, 2, 1, 13);
    // cooling rock: a ledge each side, a low shelf in the middle with a perch above it (camp on the perch and its
    // spikes pop), a crust over the left pit that crumbles (and cools back), and a plain one over the right pit
    const rock = (x, y, w, o) => L.block(x, y, w, 0.35, { edge: true, ...o });
    rock(2.5, 12, 3); rock(26.5, 12, 3); rock(13.5, 12, 5);
    const perch = rock(14.5, 9, 3), crust = rock(8.5, 12, 3, { crumble: 0.3 });
    rock(20.5, 12, 3);
    const arena = [camp(L, perch, 1.2), regrow(L, crust),
      loot(L, 3, [[4, 11.4], [28, 11.4], [14, 11.4], [18, 11.4], [16, 8.4], [10, 11.4], [22, 11.4], [5, 14.4], [16, 14.4], [27, 14.4], [1.5, 14.4], [30.5, 14.4]],
        [[4, 'heart'], [0.9, 'heart', 'bite'], [2, 'boots'], [0.8, 'boots', 'bite'], [1.6, 'shield'], [0.6, 'shield', 'bite'], [1.2, 'feather'], [0.5, 'feather', 'slow']],
        1.6, 2)];   // more often than the other bosses, a third of it hearts; no fake that flips your controls here
    // where THE LAZER turns up: open floor and plain rock tops, never on spikes, in a lavafall, over a pit, on the
    // crust or the perch
    const LZ = [[7.2, 14.4], [12.2, 14.4], [19.7, 14.4], [24.7, 14.4], [4, 11.4], [14.2, 11.4], [17.8, 11.4], [28, 11.4]];
    const b = L.boss({ id: 'mimicBoss', name: 'THE MIMIC', x: 26.5, y: 13.6, w: 1.8, h: 1.4, hp: 12, perPhase: 4,
      state: 'wait', st: 0, stun: 0, lid: 0, legs: 0, wings: 0, fly: false, lzIn: 1, hx: 16, hy: 5, gold: 0 });
    const K = kit(L, b, 3), GR = 40, T = 0.85, FY = 15 - b.h;
    const mc = () => b.x + b.w / 2;
    const overPit = (x) => PITS.some(([a, z]) => x > a && x < z);
    const decoys = [];

    // ---- the arena's own hazards, on their own random stream; they run whatever the Mimic does (K.clear skips h.arena)
    const AR = rng(5150 + 7919 * L.deaths + 104729 * L.checkpoint);
    // LAVAFALLS: a crack in the ceiling drips and its column turns red for 1 s, then pours lava down to the floor for
    // 1.4 s: one in each corner (where gold turns up) and one over the right pit (cross between pours). They keep off
    // the open floor between the rocks and the pits: that's where the dash and the tongue can be jumped. h.k ('off' |
    // 'warn' | 'pour') and h.left (seconds left of it) are what the bot plans with
    for (const [i, x] of [1.3, 21.6, 29.9].entries()) {
      K.hz({ atk: 'lavafall', arena: true, x, y: 2, w: 0.8, h: 13, live: false, k: 'off', left: 1.5 + i * 1.3 + AR() * 1.5,
        step(h, dt) {
          if (h.k === 'pour' && AR() < dt * 12) L.fx(h.x + 0.4, 14.9, AR() < 0.5 ? '#ffd23f' : '#ff7a1a', 2, 4);
          if ((h.left -= dt) > 0) return;
          if (h.k === 'off') { h.k = 'warn'; h.left = 1; K.mark({ x: h.x, y: 2, w: h.w, h: 13, dur: 1 }); }
          else if (h.k === 'warn') { h.k = 'pour'; h.left = 1.4; h.live = true; L.sound('thud'); }
          else { h.k = 'off'; h.left = 2.2 + AR() * 1.6; h.live = false; }
        } });
    }
    // FLOOR SPIKES under each rock, so it's no shelter: linger under one 0.8 s and its spikes poke out (marked) for
    // 0.5 s, pop for 1.2 s, then sink and rest 1.5 s. sp.cyc = { k: 'down' | 'poke' | 'up' | 'rest', left, on }
    const strips = [[2.5, 3], [13.5, 5], [26.5, 3]].map(([x, w]) => {
      const sp = L.spike(x, 15, w, 'up', { hidden: true });
      sp.cyc = { k: 'down', left: 0, on: 0 };
      return sp;
    });
    arena.push((dt) => {
      const p = L.player, under = (sp) => p.grounded && p.y + p.h > 14.5 && K.px() > sp.x && K.px() < sp.x + sp.w;
      for (const sp of strips) {
        const c = sp.cyc;
        if (c.k === 'down') {
          c.on = under(sp) ? c.on + dt : 0;
          if (c.on > 0.8) { c.k = 'poke'; c.left = 0.5; c.on = 0; sp.target = 0.35; L.sound('click'); K.mark({ x: sp.x + 0.12, y: 14.52, w: sp.w - 0.24, h: 0.48, dur: 0.5 }); }
        } else if ((c.left -= dt) <= 0) {
          if (c.k === 'poke') { c.k = 'up'; c.left = 1.2; sp.pop(); }
          else if (c.k === 'up') { c.k = 'rest'; c.left = 1.5; sp.hide(); }
          else c.k = 'down';
        }
      }
    });
    // GOLD (phase 1): three coins lie about the arena at a time, never right by you, gone after 9 s. Three call the
    // GIANT COIN: it flies in from behind you and knocks the Mimic out, the only way to stun it on the ground
    const GOLD = [[1.7, 14.45], [8.3, 14.45], [11.9, 14.45], [19.2, 14.45], [23.7, 14.45], [30.3, 14.45],   // on the floor
      [6.2, 12.8], [12.9, 12.8], [25.9, 12.8],                                                              // a jump up
      [4, 11.45], [16, 11.45], [28, 11.45],                                                                 // on the rock
      [16, 8.45], [10, 11.45], [22, 11.45]];                                  // the spiked perch, the crust, the rock over the right pit
    let goldIn = 0.5;
    const giantOut = () => L.hz.some((h) => h.atk === 'giant');
    arena.push((dt) => {
      if (b.phase > 1 || b.fly) return;
      if (b.gold >= 3 && !giantOut() && !['stunned', 'struck', 'hurt', 'roar', 'wait'].includes(b.state)) { b.gold = 0; giant(); }
      const out = L.hz.filter((h) => h.atk === 'gold');
      if (out.length >= 3 || (goldIn -= dt) > 0) return;
      goldIn = 0.3;
      const free = GOLD.filter(([x, y]) => Math.hypot(x - K.px(), y - K.py()) > 4 && out.every((h) => Math.abs(h.x - x) + Math.abs(h.y - y) > 1.5)
        && L.pickups.every((k) => Math.abs(k.x + 0.4 - x) + Math.abs(k.y + 0.4 - y) > 1));
      if (!free.length) return;
      const [x, y] = free[Math.floor(AR() * free.length)];
      K.hz({ atk: 'gold', arena: true, stompable: true, x, y, r: 0.32, life: 9,
        step(h, dt) { if ((h.life -= dt) <= 0) h.gone = true; },
        onTouch(h) { h.gone = true; b.gold = Math.min(3, b.gold + 1); L.fx(h.x, h.y, '#ffd23f', 10, 5); L.sound('reveal'); return true; } });
    });
    function giant() {
      L.say('GOLD RUSH!'); L.sound('win');
      K.hz({ atk: 'giant', arena: true, live: false, x: K.px() < mc() ? 0.6 : 31.4, y: K.py() - 1, r: 0.9, sp: 6,
        step(h, dt) {   // speeds up, homing in on the chest wherever it is (disguised, mid-air)
          h.sp = Math.min(22, h.sp + 40 * dt);
          const tx = mc(), ty = b.y + b.h / 2, d = Math.hypot(tx - h.x, ty - h.y);
          if (d < 1) { h.gone = true; return bonk(); }
          h.x += ((tx - h.x) / d) * h.sp * dt; h.y += ((ty - h.y) / d) * h.sp * dt;
        } });
    }
    function bonk() {
      if (b.dead || b.fly) return;
      if (b.disguise || b.hidden) { for (const d of decoys) L.fx(d.x + d.w / 2, d.y + d.h / 2, '#8a5a2b', 12, 6); decoys.length = 0; const mid = mc(); b.w = 1.8; b.h = 1.4; b.x = mid - b.w / 2; b.disguise = null; b.hidden = false; }
      if (b.tongue) b.tongue.gone = true;
      b.y = FY; b.x = clamp(b.x, 1, 31 - b.w);
      const pit = PITS.find(([a, z]) => mc() > a - 0.9 && mc() < z + 0.9);   // knocked out on the floor, on your side
      if (pit) b.x = K.px() > (pit[0] + pit[1]) / 2 ? pit[1] + 0.1 : pit[0] - b.w - 0.1;
      L.shake(0.4, 0.5); for (let i = 0; i < 3; i++) L.fx(mc(), b.y + 0.5, '#ffd23f', 14, 8);
      L.say('KNOCKED OUT!'); stun(3);
    }

    // phase 1 gives you a job (the gold), so it pauses longer between moves than the other bosses
    function idle(lo, hi) { K.set('idle'); b.idleFor = K.range(lo, hi) * PACE * (b.phase === 1 ? 2.2 : 1); }
    function leap() {
      const px = K.px(), dx = px - mc(), dir = Math.sign(dx) || -1;
      // close: it lands right where you stand. far: it hops closer. Never into the lava: short of the pit instead
      let tx = Math.abs(dx) <= 9 ? px + K.range(-0.4, 0.4) : mc() + dir * 6;
      for (const [a, z] of PITS) if (tx > a - 0.9 && tx < z + 0.9) tx = mc() < a ? a - 1.0 : z + 1.0;
      tx = clamp(tx, 1.9, 30.1);
      K.mark({ x: tx - 0.9, y: FY, w: 1.8, h: b.h, dur: T, bang: true });
      K.set('leap', { vx: (tx - mc()) / T, vy: -0.5 * GR * T, face: dir, atk: 'leap' }); L.sound('jump');
    }
    function coins() {
      const n = K.by(4, 6, 8);
      for (let i = 0; i < n; i++) {
        const land = clamp(K.px() + K.range(-2.8, 2.8), 1.5, 30.5), time = K.range(0.75, 1.05), x0 = mc(), y0 = b.y + 0.2;
        K.mark({ x: land - 0.35, y: 14.3, w: 0.7, h: 0.7, dur: time });
        K.hz({ atk: 'coins', x: x0, y: y0, r: 0.28, vx: (land - x0) / time, vy: (14.72 - y0 - 0.5 * GR * time * time) / time, sizzle: 0,
          step(h, dt) {
            if (h.sizzle > 0) { h.sizzle -= dt; if (h.sizzle <= 0) h.gone = true; return; }
            h.vy += GR * dt; h.x += h.vx * dt; h.y += h.vy * dt;
            if (h.y >= 14.72 && !overPit(h.x)) { h.y = 14.72; h.live = false; h.sizzle = 0.3; L.fx(h.x, 14.8, '#ffd23f', 3, 3); }
            if (h.y > 17) h.gone = true;
          } });
      }
      L.sound('pop');
    }
    function geyser() {
      const [a, z] = K.pick(PITS);
      K.mark({ x: a, y: 6, w: z - a, h: 10.4, dur: 0.7, bang: true });
      K.hz({ atk: 'lava', x: a, y: 6, w: z - a, h: 10.4, live: false, warn: 0.7, up: 0,
        step(h, dt) { if (h.warn > 0) { h.warn -= dt; if (h.warn <= 0) { h.live = true; L.sound('thud'); L.shake(0.2, 0.3); } return; } h.up += dt; if (h.up > 0.7) h.gone = true; } });
    }
    function stun(sec) { K.set('stunned'); b.stun = sec; L.sound('thud'); K.clear(); }
    function disguise() {
      // it vanishes, and 3 crates appear; one of them is the Mimic
      L.fx(mc(), b.y + 0.7, '#ffd23f', 20, 8); b.hidden = true;
      const kind = 'crate', spots = [];
      let guard = 0;
      while (spots.length < 3 && guard++ < 200) {
        const x = K.range(2, 29);
        if (Math.abs(x - K.px()) < 3.5 || overPit(x) || overPit(x + 1.4) || PITS.some(([a, z]) => x + 1.4 > a && x < z)) continue;
        if (spots.every((s) => Math.abs(s - x) > 2.4)) spots.push(x);
      }
      const real = Math.floor(K.R() * spots.length);
      spots.forEach((x, i) => { if (i !== real) decoys.push({ x, y: kind === 'door' ? 13.4 : 13.6, w: kind === 'door' ? 1.2 : 1.4, h: kind === 'door' ? 1.6 : 1.4, kind }); });
      const x = spots[real];
      b.w = kind === 'door' ? 1.2 : 1.4; b.h = kind === 'door' ? 1.6 : 1.4; b.x = x; b.y = 15 - b.h; b.disguise = kind;
      L.wait(0.25, () => { b.hidden = false; });
      K.set('hiding', { hideFor: K.by(1.8, 1.8, 1.6) });
    }
    function reveal() {
      for (const d of decoys) L.fx(d.x + d.w / 2, d.y + d.h / 2, '#8a5a2b', 12, 6);
      decoys.length = 0;
      const mid = mc(); b.w = 1.8; b.h = 1.4; b.x = mid - b.w / 2; b.y = FY; b.disguise = null;
      L.sound('trap'); K.set('leapTell', { tellFor: 0.35 });
    }
    function tongueTell(tell) {
      K.set('tongueTell', { tellFor: tell });
      K.mark({ x: b.face > 0 ? b.x + b.w : b.x - 8, y: 13.85, w: 8, h: 0.6, dur: tell });
    }
    function dashTell(tell, stopAt) {
      b.face = Math.sign(K.px() - mc()) || b.face;
      K.set('dashTell', { tellFor: tell, stopAt });
      K.mark({ x: b.face > 0 ? b.x : 1, y: FY, w: b.face > 0 ? 31 - b.x : b.x + b.w - 1, h: b.h, dur: tell, bang: true });
    }

    // ---- flying (phases 2 and 3)
    const LR = rng(4242 + 7919 * L.deaths);   // where the lazers turn up: its own stream
    const lava = { k: 'down', t: 0, next: 4, y: 16.4, hz: null };
    function bullet(a, sp) {
      K.hz({ atk: 'barrage', x: mc(), y: b.y + 0.8, r: 0.24, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, shootable: true, life: 7,
        step(h, dt) { h.x += h.vx * dt; h.y += h.vy * dt; h.life -= dt; if (h.life <= 0 || h.x < 0.6 || h.x > 31.4 || h.y < 1.6 || h.y > 16) h.gone = true; } });
    }
    const aim = () => Math.atan2(K.py() - (b.y + 0.8), K.px() - mc());
    function ring(turn) { for (let i = 0, n = K.by(0, 16, 20); i < n; i++) bullet(b.off + ((i + turn) / n) * Math.PI * 2, K.by(0, 4.4, 5)); L.sound('pop'); }
    function hover() { b.hx = clamp(K.px() + (K.px() < 16 ? 1 : -1) * K.range(4, 8) - b.w / 2, 1.5, 28.7); b.hy = K.range(3.6, 6.2); }
    // the rain's gap, the one way through: on open floor on your stretch, never under rock (its spikes pop if you
    // wait there) or in a lavafall. Until the rain is down it throws nothing else, won't swoop, and the floor won't
    // turn to lava (rainOut)
    const GAPS = [7.2, 12.2, 19.4, 24.7], rainOut = () => L.hz.some((h) => h.atk === 'rain' && h.y < 13);
    function rainTell() {
      const side = (x) => (x < 10 ? 0 : x < 22 ? 1 : 2), mine = GAPS.filter((x) => side(x) === side(K.px()));
      b.gap = mine[Math.floor(K.R() * mine.length)];
      K.set('rainTell', { tellFor: 0.9 });
      K.mark({ x: 1, y: 2.3, w: b.gap - 1.9 - 1, h: 12.7, dur: 0.9, bang: true });
      K.mark({ x: b.gap + 1.9, y: 2.3, w: 31 - b.gap - 1.9, h: 12.7, dur: 0.9, bang: true });
    }
    function flyChoose() {
      const p = b.phase, out = L.hz.filter((h) => h.atk === 'barrage').length;
      hover();
      if (out > (p >= 3 ? 16 : 10) || rainOut()) { K.set('hover', { idleFor: 0.2 }); return; }   // the last barrage mostly clears first; the rain's gap stays safe
      const pick = K.weighted([[2, 'ring'], [1.6, 'spiral'], [1.4, 'flower'], [2, 'fan'], [lava.k === 'down' ? 1.3 : 0, 'rain'], [1.1, 'swoop'], [0.2, 'hover']]);
      if (pick === 'hover') K.set('hover', { idleFor: K.range(0.3, 0.6) * PACE });
      else if (pick === 'rain') rainTell();
      else if (pick === 'swoop') {
        const g = L.player.grounded && L.player.ground ? L.player.ground.y : 15, tell = K.by(0, 0.55, 0.45);
        b.to = { x: clamp(K.px() - b.w / 2, 1, 31 - b.w), y: g - b.h };
        K.set('swoopTell', { tellFor: tell });
        K.mark({ x: b.to.x, y: b.to.y, w: b.w, h: b.h, dur: tell + 0.38, bang: true });
      } else K.set(pick + 'Tell', { tellFor: K.by(0, 0.45, 0.38) });
    }
    function dropLazer() {
      const side = (x) => (x < 10 ? 0 : x < 22 ? 1 : 2), d = (x, y) => Math.hypot(x - K.px(), y - K.py());
      const lying = L.pickups.filter((k) => k.type === 'laser');
      let ok = LZ.filter(([x, y]) => d(x, y) > 2.5 && !(lava.k !== 'down' && y > 13) && lying.every((k) => Math.abs(k.x + 0.4 - x) + Math.abs(k.y + 0.4 - y) > 1));
      const near = ok.filter(([x, y]) => side(x) === side(K.px()) && d(x, y) < 10);   // on your stretch of floor if it can
      if (near.length) ok = near;
      if (!ok.length) return;
      const [x, y] = ok[Math.floor(LR() * ok.length)];
      L.pickup('laser', x, y, { life: 12 });
    }
    // phase 3: the floor turns to lava every few seconds (marked first), holds, sinks. Up on the rock you're fine
    function lavaTick(dt) {
      lava.t += dt;
      if (lava.k === 'down' && lava.t > lava.next && !rainOut()) { lava.k = 'warn'; lava.t = 0; K.mark({ x: 1, y: 13, w: 30, h: 3.4, dur: 1.6, bang: true }); L.say('THE FLOOR IS LAVA'); L.sound('trap'); }
      else if (lava.k === 'warn' && lava.t > 1.6) { lava.k = 'up'; lava.t = 0; lava.hz = K.hz({ atk: 'rising', x: 1, y: 16.4, w: 30, h: 0, respawn: { x: 15.6, y: 11.1 } }); }
      else if (lava.k === 'up') { lava.y = 16.4 - Math.min(1, lava.t) * 3.4; if (lava.t > 4.5) { lava.k = 'sink'; lava.t = 0; } }
      else if (lava.k === 'sink') { lava.y = 13 + Math.min(1, lava.t) * 3.4; if (lava.t > 1) { lava.k = 'down'; lava.t = 0; lava.next = K.range(7, 10); if (lava.hz) lava.hz.gone = true; lava.hz = null; } }
      if (lava.hz) { lava.hz.y = lava.y; lava.hz.h = 16.4 - lava.y; }
    }
    function flyUpdate(dt) {
      if (['hover', 'ringTell', 'spiralTell', 'flowerTell', 'fanTell', 'rainTell', 'ring', 'spiral', 'flower', 'fan', 'hurtAir', 'roar', 'climb'].includes(b.state)) {
        const sp = b.state === 'climb' ? 12 : 5;   // it drifts to its spot, bobbing
        b.x += clamp(b.hx - b.x, -sp * dt, sp * dt); b.y += clamp(b.hy - b.y, -sp * dt, sp * dt) + Math.sin(L.t * 4) * 0.4 * dt;
      }
      b.face = Math.sign(K.px() - mc()) || b.face;
      // lazers turn up all the time: two lying about while you have none, a spare one while you hold one
      if (L.pickups.filter((k) => k.type === 'laser').length < (L.player.laser ? 1 : 2)) { b.lzIn -= dt; if (b.lzIn <= 0) { dropLazer(); b.lzIn = 0.8 + LR() * 0.6; } }
      if (b.phase >= 3) {
        lavaTick(dt);
        L.dark = Math.max(1.5, 5 + (L.lightT > 0 ? 2.5 : 0) - (L.darkT > 0 ? 2.4 : 0));
      }
      const p = b.phase;
      switch (b.state) {
        case 'hover': if (b.st >= b.idleFor) flyChoose(); return;
        case 'roar': if (b.st >= 1.4) { hover(); K.set('hover', { idleFor: 0.2 }); } return;
        case 'hurtAir': if (b.st >= 0.6) { hover(); K.set('hover', { idleFor: 0.3 }); } return;
        case 'ringTell': if (b.st >= b.tellFor) { K.set('ring', { off: K.range(0, 6.3), rings: 1 }); ring(0); } return;
        case 'ring':   // more rings, each turned half a gap: two in phase 2, three in phase 3
          if (b.rings < K.by(0, 2, 3) && b.st >= b.rings * 0.4) ring(b.rings++ % 2 ? 0.5 : 0);
          if (b.st >= K.by(0, 0.8, 1.2)) K.set('hover', { idleFor: K.range(0.3, 0.6) * PACE });
          return;
        case 'spiralTell': if (b.st >= b.tellFor) K.set('spiral', { spin: aim() + Math.PI, emit: 0, turn: K.pick([-1, 1]) * 0.33 }); return;
        case 'spiral':
          if ((b.emit -= dt) <= 0) { b.emit = 0.09; for (let a = 0, n = K.by(0, 2, 3); a < n; a++) bullet(b.spin + (a / n) * Math.PI * 2, K.by(0, 4, 4.6)); b.spin += b.turn; }
          if (b.st >= 2) K.set('hover', { idleFor: K.range(0.3, 0.6) * PACE });
          return;
        case 'flowerTell': if (b.st >= b.tellFor) K.set('flower', { spin: aim(), emit: 0 }); return;
        case 'flower':   // two spirals turning opposite ways: the gaps open and close
          if ((b.emit -= dt) <= 0) {
            b.emit = 0.15;
            for (let a = 0, n = K.by(0, 2, 3); a < n; a++) { const o = (a / n) * Math.PI * 2; bullet(b.spin + o, 4); bullet(-b.spin + o, 4); }
            b.spin += 0.21;
          }
          if (b.st >= 1.8) K.set('hover', { idleFor: K.range(0.3, 0.6) * PACE });
          return;
        case 'fanTell': if (b.st >= b.tellFor) K.set('fan', { volley: 0 }); return;
        case 'fan':   // volleys, each aimed where you are
          if (b.st >= b.volley * 0.32) {
            const a0 = aim(), n = K.by(0, 5, 7);
            for (let i = 0; i < n; i++) bullet(a0 + (i - (n - 1) / 2) * 0.18, K.by(0, 6.5, 7.5));
            L.sound('pop'); if (++b.volley >= K.by(0, 3, 4)) K.set('hover', { idleFor: K.range(0.3, 0.6) * PACE });
          }
          return;
        case 'rainTell':
          if (b.st >= b.tellFor) {
            for (let x = 1.4; x < 30.7; x += 1) if (Math.abs(x - b.gap) > 1.7) K.hz({ atk: 'rain', x, y: 2.3, r: 0.24, vx: 0, vy: 6.5, shootable: true, life: 4,
              step(h, dt) { h.y += h.vy * dt; h.life -= dt; if (h.life <= 0 || h.y > 16) h.gone = true; } });
            L.sound('pop'); K.set('hover', { idleFor: K.range(0.6, 0.9) });
          }
          return;
        case 'swoopTell': if (b.st >= b.tellFor) K.set('swoop', { from: { x: b.x, y: b.y } }); return;
        case 'swoop': {   // down onto the red spot, then back up
          const k = Math.min(1, b.st / 0.38);
          b.atk = 'swoop'; b.x = lerp(b.from.x, b.to.x, k); b.y = lerp(b.from.y, b.to.y, k * k);
          if (k >= 1) { L.shake(0.3, 0.4); L.sound('thud'); L.fx(mc(), b.y + b.h, '#ffd23f', 12, 6); hover(); K.set('climb'); }
          return;
        }
        case 'climb': if (Math.abs(b.y - b.hy) < 0.3) K.set('hover', { idleFor: K.range(0.3, 0.6) * PACE }); return;
        case 'sprout':   // wings, then up
          b.wings = Math.min(1, b.st / 1.2); b.y = lerp(FY, 5, ease((b.st - 0.4) / 1.4));
          if (b.st >= 2) { b.fly = true; hover(); K.set('hover', { idleFor: 0.4 }); }
          return;
        default: return;
      }
    }

    function choose() {
      const d = Math.abs(K.px() - mc()), p = b.phase;
      // under rock there's no room to jump a dash or a tongue, so it doesn't start one while you're under (or by) one
      const roofed = L.blocks.some((s) => s.edge && s.solid && s.h < 1 && s.y > 11 && s.y < 13 && K.py() > s.y && K.px() > s.x - 0.45 && K.px() < s.x + s.w + 0.45);
      const pick = K.weighted([
        [d <= 9 ? 2.6 : 4, 'leap'], [d < 8 && !roofed ? 2 : 0, 'tongue'], [1.6, 'coins'], [roofed ? 0 : d > 3 ? 1.6 : 0.3, 'dash'],
        [1, 'disguise'], [0.3, 'scuttle'], [0.1, 'sit'],
        [d > 3 && !roofed ? 0.7 : 0, 'fakedash'],   // it dashes, stops short... and the tongue comes out
        [d > 4 ? 0.8 : 0, 'faking'],            // it flips over, stars and all: the eyes stay lit
      ]);
      b.face = Math.sign(K.px() - mc()) || b.face;
      if (pick === 'leap') K.set('leapTell', { tellFor: K.by(0.5, 0.42, 0.35) });
      else if (pick === 'tongue') tongueTell(K.by(0.45, 0.38, 0.32));
      else if (pick === 'coins') K.set('coinTell', { tellFor: 0.4 });
      else if (pick === 'dash' || pick === 'fakedash') dashTell(0.35, pick === 'fakedash' ? K.range(0.15, 0.3) : 0);
      else if (pick === 'faking') { K.set('faking', { fakeFor: K.range(1.6, 2.4) }); L.sound('thud'); }
      else if (pick === 'disguise') disguise();
      else if (pick === 'scuttle') { K.set('scuttle', { dir: K.chance(0.6) ? -b.face : b.face, runFor: K.range(0.25, 0.6) }); }
      else idle(0.4, 0.9);   // sitting still, like any chest
    }

    b.update = (b, dt) => {
      if (L.qte) return;
      b.st += dt;
      K.tick(dt);
      for (const f of arena) f(dt);
      b.note = b.phase === 1 && !b.fly ? (giantOut() ? 'GOLD RUSH!' : `GOLD ${b.gold}/3`) : null;
      b.lid = ['tongueTell', 'tongue', 'coinTell', 'dash', 'leap', 'ring', 'spiral', 'flower', 'fan', 'swoop', 'sprout'].includes(b.state) || (b.fly && b.state.endsWith('Tell')) ? 1 : b.state === 'leapTell' ? 0.5 : 0;
      b.legs = b.fly || ['idle', 'hiding', 'stunned', 'struck', 'wait', 'faking', 'sprout'].includes(b.state) ? 0 : 1;
      if (b.fly || b.state === 'sprout') return flyUpdate(dt);
      switch (b.state) {
        case 'wait': case 'struck': return;
        case 'idle': if (b.st >= b.idleFor) choose(); return;
        case 'roar': if (b.st >= 1.2) idle(0.2, 0.4); return;
        case 'scuttle': {
          const nx = clamp(b.x + b.dir * 11 * dt, 1, 31 - b.w);
          if (!overPit(nx + b.w / 2)) b.x = nx; else b.dir = -b.dir;
          if (b.st >= b.runFor) idle(0.05, 0.3);
          return;
        }
        case 'leapTell': if (b.st >= b.tellFor) leap(); return;
        case 'leap':
          b.vy += GR * dt; b.x += b.vx * dt; b.y += b.vy * dt;
          if (b.st >= T) {
            b.y = FY; b.x = clamp(b.x, 1, 31 - b.w);
            if (overPit(mc())) { K.set('lava'); b.vy = 3; L.sound('trap'); }
            else { L.sound('thud'); L.shake(0.15, 0.2); idle(K.by(0.4, 0.3, 0.2), K.by(0.8, 0.6, 0.45)); }
          }
          return;
        case 'lava':   // it burns, then claws its way out at the pit's edge on your side
          b.y = Math.min(b.y + b.vy * dt, 16.4 - b.h * 0.5); L.fx(mc(), 16.2, '#ff7a1a', 1, 4);
          if (b.st >= 0.7) {
            const [a, z] = PITS.find(([a, z]) => mc() > a - 0.5 && mc() < z + 0.5) || PITS[0];
            const right = K.px() > (a + z) / 2;
            b.x = right ? z : a - b.w; b.y = FY; L.fx(mc(), 15, '#ff7a1a', 16, 6); idle(0.2, 0.4);
          }
          return;
        case 'stunned':
          b.stun -= dt;
          if (b.stun <= 0) { L.sound('trap'); dashTell(0.25, 0); }
          return;
        case 'tongueTell':
          if (b.st >= b.tellFor) {
            K.set('tongue'); b.tongue = K.hz({ atk: 'tongue', x: mc(), y: 14.15, w: 0, h: 0.6, dir: b.face }); L.sound('jump');
          }
          return;
        case 'tongue': {   // out fast, a moment, back
          const len = b.st < 0.15 ? (b.st / 0.15) * 8 : b.st < 0.35 ? 8 : Math.max(0, 8 - ((b.st - 0.35) / 0.15) * 8);
          b.tongue.w = len; b.tongue.x = b.face > 0 ? b.x + b.w : b.x - len;
          if (b.st >= 0.5) { b.tongue.gone = true; idle(0.2, 0.5); }
          return;
        }
        case 'coinTell': if (b.st >= b.tellFor) { coins(); idle(0.4, 0.8); } return;
        case 'dashTell': if (b.st >= b.tellFor) { b.face = Math.sign(K.px() - mc()) || b.face; K.set('dash', { atk: 'dash' }); L.sound('jump'); } return;
        case 'dash': {
          if (b.stopAt && b.st >= b.stopAt) { b.stopAt = 0; L.say('blep'); tongueTell(0.3); return; }   // stops short: tongue
          const nx = clamp(b.x + b.face * K.by(12, 13, 14) * dt, 1, 31 - b.w);
          if (PITS.some(([a, z]) => nx + b.w / 2 > a - 0.5 && nx + b.w / 2 < z + 0.5)) { idle(0.2, 0.5); return; }   // it brakes at the lava
          b.x = nx;
          if (b.st >= 1.1 || b.x <= 1 || b.x >= 31 - b.w) idle(0.3, 0.6);
          return;
        }
        case 'hiding': if (b.st >= b.hideFor) reveal(); return;
        case 'faking': if (b.st >= b.fakeFor) { L.say('HA'); dashTell(0.3, 0); } return;
        case 'hurt': if (b.st >= 0.5) idle(0.3, 0.5); return;
        default: return;
      }
    };
    // any touch is a bite (a life, no escaping it). Knocked out by the giant coin, a touch is your STRIKE
    b.onTouch = (b, p) => {
      if (L.t < (b.safeUntil || 0)) return true;
      if (b.state === 'lava') return true;
      if (b.state === 'stunned') { strike(L, b, K, 'SLAM IT SHUT!', () => { L.say('it bit your sword'); dashTell(0.2, 0); }); return true; }
      if (b.state === 'faking') L.say('it was faking');
      return false;
    };
    // the shield only saves you (no stun: gold is the only way). In the air, a blocked body slam knocks it back up
    b.onBlock = (b, src) => { if (b.fly && src === b) { hover(); K.set('hurtAir'); } };
    // THE LAZER: the only thing that hurts it in the air
    b.onBeam = (b) => {
      if (!b.fly || b.inv > 0 || ['roar', 'sprout'].includes(b.state)) { L.say('it shrugged it off'); return; }
      L.hitBoss(b);
    };
    b.onHit = () => {
      if (b.fly) { K.clear('rising'); hover(); b.hy = Math.min(b.hy, 4.5); K.set('hurtAir'); for (let i = 0; i < 3; i++) L.fx(mc(), b.y + 0.5, '#ffd23f', 10, 7); return; }
      K.set('hurt');
      const p = L.player, dir = Math.sign(mc() - K.px()) || 1;
      p.vx = -dir * 7; p.vy = -11 * L.g; p.grounded = false;
      for (let i = 0; i < 3; i++) L.fx(mc(), b.y + 0.5, '#ffd23f', 10, 7);
    };
    b.onPhase = () => {
      L.sound('trap'); L.shake(0.6, 0.6); K.clear('rising');
      for (const h of L.hz) if (h.atk === 'gold' || h.atk === 'giant') h.gone = true;   // gold is phase 1's
      b.gold = 0;
      if (b.phase === 2) {   // it grows wings
        decoys.length = 0; b.disguise = null; b.hidden = false; b.w = 1.8; b.h = 1.4; b.y = FY;
        K.set('sprout'); b.inv = 2.4; L.say('...it has WINGS?!');
        const p = L.player, d = K.px() - mc();
        if (Math.abs(d) < 6) { p.vx = Math.sign(d) * 11; p.vy = -8 * L.g; p.grounded = false; }
      } else { K.set('roar'); b.inv = 1.6; L.say('LIGHTS OUT'); lava.next = 3; }
    };
    b.onDefeat = () => L.playCine(outro(), () => { L.killBoss(b); L.win(); });

    function intro() {
      return {
        dur: 7.4,
        update(t) {
          walkIn(L, t, 13, 2.2);
          const p = L.player;
          if (t > 2.4 && t < 3.0) { p.x = 13 + ease((t - 2.4) / 0.6) * 3; p.vx = 4; } else if (t >= 3.0) { p.x = 16; p.vx = 0; }
          b.x = 24; b.y = FY; b.face = -1;
          b.lid = t > 3.2 && t < 3.6 ? 0.3 : t >= 4.0 ? 1 : 0;
          b.eyes = t > 3.4; b.legs = t > 4.0 ? 1 : 0;
          b.y = t > 4.0 && t < 4.6 ? FY - Math.sin(((t - 4.0) / 0.6) * Math.PI) * 1.4 : FY;
          K.cue(t, 3.2, () => L.sound('click'));
          K.cue(t, 4.0, () => { L.sound('trap'); L.shake(0.5, 0.6); for (let i = 0; i < 3; i++) L.fx(24.9, 14, '#ffd23f', 14, 8); });
          K.cue(t, 4.6, () => { L.sound('thud'); L.fx(24.9, 14.8, '#ff7a1a', 20, 7); });
        },
        overlay(t, ui) {
          ui.bars();
          ui.caption(t, 0.4, 2.6, 'The molten core. And... treasure?');
          if (t > 4.0 && t < 5.2) ui.shout('MIMIC!');
          if (t > 5.3) ui.label('THE MIMIC', t - 5.3);
          ui.caption(t, 5.5, 7.3, 'the treasure bites back');
        },
        end() { b.lid = 0; b.legs = 0; b.eyes = false; b.y = FY; b.x = 24; const p = L.player; p.x = 16; p.vx = 0; },
      };
    }
    function outro() {
      K.once = {};   // the intro's cues are spent
      K.set('dying'); b.hidden = false; b.disguise = null; b.w = 1.8; b.h = 1.4; b.y = FY; decoys.length = 0;
      b.fly = false; b.wings = 0; L.dark = 0; b.x = clamp(b.x, 1, 31 - b.w);
      if (PITS.some(([a, z]) => mc() > a - 0.9 && mc() < z + 0.9)) b.x = 15.1;   // it comes down on solid rock
      return {
        dur: 6.4,
        update(t) {
          b.lid = t < 1.6 ? Math.floor(t * 10) % 2 : 1;
          b.legs = t < 2.2 ? 1 : 0;
          b.burst = t > 1.8;
          if (t > 2.2) b.shrink = Math.min(1, (t - 2.2) / 1.2);
          K.cue(t, 0.1, () => { L.sound('trap'); L.shake(0.5, 0.6); });
          K.cue(t, 1.8, () => { L.sound('thud'); L.shake(0.6, 0.7); for (let i = 0; i < 6; i++) L.fx(mc(), b.y + 0.4, i % 2 ? '#ffd23f' : '#fff0a0', 30, 13); });
        },
        overlay(t, ui) {
          ui.bars();
          ui.caption(t, 2.6, 4.2, 'Gold everywhere. Some of it was teeth.');
          if (t > 4.3) ui.label('THE MIMIC', t - 4.3);
          ui.caption(t, 4.5, 6.4, 'was this the treasure?');
        },
      };
    }
    b.decoys = decoys;
    opening(L, b, intro(), (watched) => {
      if (b.phase >= 2) { b.fly = true; b.wings = 1; b.y = 5; hover(); K.set('hover', { idleFor: 0.6 }); return; }   // a preview's &phase=: already in the air
      if (watched) idle(0.3, 0.6); else { K.set('roar'); L.sound('trap'); }
    });
  },

  draw(b, L, t, D) { if (!L.dark) paintMimic(b, L, t, D); },
  // phase 3 is in the dark: the rock's edges, the lava, the coins and the chest are drawn over it
  lit(b, L, t, D) {
    if (!L.dark) return;
    for (const s of L.blocks) if (s.edge && !s.gone) D.R(s.x * 30, s.y * 30, s.w * 30, 2, 'rgba(255,122,26,0.55)');
    paintMimic(b, L, t, D);
  },
};
function paintMimic(b, L, t, D) {
  {
    const r = D.r, o = '#0c080c';
    for (const h of L.hz) if (h.boss === b) drawCoreHz(h, b, t, D);
    for (const d of b.decoys || []) drawChest(d, d.kind, L, t, D);
    if (b.hidden) return;
    if (b.disguise) return drawChest(b, b.disguise, L, t, D);
    const flip = b.face > 0, sh = b.shrink || 0;
    if (b.burst && sh >= 1) return;
    D.at(flip ? b.x + b.w : b.x, b.y, () => {
      const W = 27, H = 21, wood = '#8a5a2b', dk = '#4a2e1a', gold = '#ffd23f';
      const legs = b.legs ? 1 : 0, step = Math.floor(t * 14) % 2, lift = legs ? 6 : 0;
      const stunned = b.state === 'stunned' || b.state === 'struck' || b.state === 'faking';
      if (legs) for (let i = 0; i < 4; i++) {   // four spidery legs
        const lx = 2 + i * 7, up = (i + step) % 2 ? 2 : 0;
        r(lx, H - 7 + up, 2, 7 - up, o); r(lx - 2, H - 1, 4, 1, o);
      }
      const by = 8 - lift, open = Math.round((b.lid || 0) * 6) + (b.state === 'leapTell' && !D.calm ? Math.floor(t * 16) % 2 * 2 : 0);
      if (b.wings) {   // bat wings, a bone along the top, flapping
        const k = b.wings, f = Math.floor(t * 8) % 2;
        for (const [sx, dir] of [[0, -1], [W, 1]]) for (let i = 0; i < 4; i++) {
          const len = Math.max(1, Math.round((13 - i * 3) * k)), y = by - 4 + i * 2 + (i ? 0 : -f * 2) + (i === 3 ? f : 0);
          r(dir < 0 ? sx - len : sx, y - (i ? 0 : 1), len, i ? 2 : 3, i ? '#7a1c2e' : o); if (!i) r(dir < 0 ? sx - len : sx, y, len, 1, '#e8dcc0');
        }
      }
      r(0, by, W, H - 8, o); r(1, by + 1, W - 2, H - 10, wood); r(1, by + H - 11, W - 2, 2, dk); r(0, by + 4, W, 2, gold);
      r(W / 2 - 2, by + 2, 4, 4, gold);
      r(0, by - 8 - open, W, 8, o); r(1, by - 7 - open, W - 2, 6, wood); r(0, by - 2 - open, W, 2, gold);   // lid
      if (open) {
        r(1, by - open, W - 2, open, '#3a0a10');
        for (let i = 2; i < W - 2; i += 4) { r(i, by - open, 2, 2, '#f4ecd8'); r(i + 1, by - 2, 2, 2, '#f4ecd8'); }
        const ec = stunned && b.state !== 'faking' ? '#6a5a20' : '#ffe27a';   // faking: the eyes stay lit
        r(6, by - open + 2, 3, 2, ec); r(W - 9, by - open + 2, 3, 2, ec);
      } else if (b.eyes) { r(6, by - 2, 3, 1, '#ffe27a'); r(W - 9, by - 2, 3, 1, '#ffe27a'); }
      if (b.state === 'lava' && !D.calm) for (let i = 0; i < 4; i++) r(3 + i * 6, by - 10 - ((Math.floor(t * 12) + i) % 3) * 2, 3, 3, i % 2 ? '#ffd23f' : '#ff7a1a');
      if (stunned && !D.calm) for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1; r(Math.round(13 + Math.cos(a) * 10), Math.round(by - 12 + Math.sin(a) * 2), 2, 2, '#ffe27a'); }
    }, flip);
    if (b.fly && b.state.endsWith('Tell')) D.disc(b.x + b.w / 2, b.y + 0.8, Math.round(2 + 5 * Math.min(1, b.st / b.tellFor)), '#ffd23f');   // gold gathering in its mouth
  }
}
// a chest disguise: a crate, or a portal that is just like the real one
function drawChest(d, kind, L, t, D) {
  if (kind === 'door') D.door({ x: d.x, y: d.y, w: d.w, h: d.h }, t, L);
  else D.crate({ x: d.x, y: d.y, w: d.w, h: d.h });
}
function drawCoreHz(h, b, t, D) {
  const r = D.r, o = '#0c080c';
  if (h.atk === 'tongue' && h.w > 0) {
    D.at(h.x, h.y, () => { const w = Math.round(h.w * 15); r(0, 1, w, 7, o); r(0, 2, w, 5, '#e0607a'); r(0, 3, w, 1, '#f4a0b0'); const tip = b.face > 0 ? w - 4 : 0; r(tip, 0, 4, 9, '#e0607a'); }, false);
  } else if (h.atk === 'barrage' || h.atk === 'rain') {   // a coin, drawn to its hitbox
    D.disc(h.x, h.y, 4, '#0c080c'); D.disc(h.x, h.y, 3, '#ffd23f'); D.disc(h.x, h.y, 1, '#fff0a0');
  } else if (h.atk === 'rising') {
    const y = D.sn(h.y * 30);
    D.R(30, y, 900, 16.4 * 30 - y, 'rgba(255,122,26,0.85)'); D.R(30, y, 900, 4, '#ffd23f');
    for (let i = 0; i < 14; i++) D.R(30 + ((i * 67 + Math.floor(t * 30) * 2) % 896), y + 8 + (i % 3) * 10, 4, 4, '#ffd23f');
  } else if (h.atk === 'coins') {   // molten: red-hot, nothing like the gold you collect
    D.disc(h.x, h.y, 4, '#0c080c'); D.disc(h.x, h.y, 3, h.live ? '#ff4a1a' : '#8a2a10'); D.disc(h.x, h.y, 1, '#ffd23f');
  } else if (h.atk === 'gold') {   // gold to collect: it spins, glints, and blinks for its last 2 s
    if (h.life < 2 && !D.calm && Math.floor(t * 8) % 2) return;
    const cx = D.sn(h.x * 30), cy = D.sn(h.y * 30), rx = [4, 3, 1, 3][Math.floor(t * 8 + h.x) % 4];
    const oval = (rw, rh, col) => { for (let j = -rh; j < rh; j++) { const hw = Math.max(1, Math.round(rw * Math.sqrt(1 - ((j + 0.5) / rh) ** 2))); D.R(cx - hw * 2, cy + j * 2, hw * 4, 2, col); } };
    oval(rx + 1, 5, '#0c080c'); oval(rx, 4, '#ffd23f'); if (rx > 1) oval(rx - 1, 2, '#fff0a0');
    if (!D.calm && Math.floor(t * 3 + h.x) % 3 === 0) D.R(cx + 6, cy - 10, 2, 2, '#ffffff');
  } else if (h.atk === 'giant') {   // the giant coin, on its way to the chest
    D.disc(h.x, h.y, 14, '#0c080c'); D.disc(h.x, h.y, 13, '#ffd23f'); D.disc(h.x, h.y, 9, '#d8a428'); D.disc(h.x, h.y, 7, '#ffd23f');
    D.R(D.sn(h.x * 30) - 14, D.sn(h.y * 30) - 18, 6, 4, '#fff0a0');
  } else if (h.atk === 'lavafall') {   // the crack it pours from glows all the time; drips while it's red, then the column
    const x = D.sn(h.x * 30), w = D.sn(h.w * 30), top = 60, bot = 450;
    D.R(x, top, w, 4, '#ff7a1a'); D.R(x + 6, top, w - 12, 2, '#ffd23f');
    if (h.k === 'warn') { for (let i = 0; i < 3; i++) D.R(x + 4 + i * 8, top + D.sn((t * 260 + i * 70) % 380), 4, 6, i % 2 ? '#ffd23f' : '#ff7a1a'); return; }
    if (h.k !== 'pour') return;
    D.R(x, top, w, bot - top, '#ff7a1a'); D.R(x, top, 2, bot - top, '#ffd23f'); D.R(x + w - 2, top, 2, bot - top, '#cc3a1a');
    for (let i = 0; i < 6; i++) D.R(x + 6 + (i % 3) * 4, top + D.sn((t * 300 + i * 67) % (bot - top - 12)), 2, 12, '#ffd23f');
  } else if (h.atk === 'lava') {
    if (!h.live) { const k = 1 - h.warn / 0.7; for (let i = 0; i < 4; i++) D.R(h.x * 30 + 6 + i * 13, 16.4 * 30 - ((t * 120 + i * 23) % (20 + k * 60)), 6, 6, i % 2 ? '#ffd23f' : '#ff7a1a'); return; }
    D.R(h.x * 30, h.y * 30, h.w * 30, h.h * 30, 'rgba(255,122,26,0.85)');
    D.R(h.x * 30 + 8, h.y * 30, h.w * 30 - 16, h.h * 30, '#ffd23f');
  }
}

export const BOSSES: Record<string, { build(L: Level): void }> = B;
// the bosses' death lines and streak names join the rest; their art is drawn by draw.ts
Object.assign(DEATH, B.lines);
Object.assign(KILLER, B.killers);
for (const k of Object.keys(B)) if (B[k].draw) BOSS_ART[k] = B[k];
