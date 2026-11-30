// @ts-nocheck
import type { Level } from '../level';
import { B, clamp, lerp, ease, overlapR, rng, KEYS, PACE, kit, strike, grab, loot, camp, regrow, opening, STOP, tour, walkIn, lines } from './shared';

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
