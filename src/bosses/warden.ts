// @ts-nocheck
import type { Level } from '../level';
import { B, clamp, lerp, ease, overlapR, rng, KEYS, PACE, kit, strike, grab, loot, camp, regrow, opening, STOP, tour, walkIn, lines } from './shared';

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
