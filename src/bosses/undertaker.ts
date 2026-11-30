// @ts-nocheck
import type { Level } from '../level';
import { B, clamp, lerp, ease, overlapR, rng, KEYS, PACE, kit, strike, grab, loot, camp, regrow, opening, STOP, tour, walkIn, lines } from './shared';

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
