// @ts-nocheck
import type { Level } from '../level';
import { B, clamp, lerp, ease, overlapR, rng, KEYS, PACE, kit, strike, grab, loot, camp, regrow, opening, STOP, tour, walkIn, lines } from './shared';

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
