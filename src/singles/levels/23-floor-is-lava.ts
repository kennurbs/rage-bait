import type { LevelRuntime, Saw } from '../../types';

// three-tier zigzag with a laser rising from below. tiers 1 and 3: the free gaps between spike
// strips grow spikes when you jump at them; some visible strips are fake and are the only footing.
// tier 2: spiked crushers, then half-buried saws that lunge to where your jump would land.
// tier 3 also has a double fake (fake spikes on a fake floor); the portal jump inverts controls.
export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(1, 1.6, 'The floor is lava.');
  L.text(7, 12.6, 'Just jump through the gaps.');
  L.spike(0, 18, 32, 'up');
  // the "lava": a full-width laser that rises through the whole level
  const lava = L.laser(0, 18.5, 32, 0.3, { on: 1e9, off: 1 });
  L.on(() => true, () => { lava.y = Math.max(-1, 18.5 - Math.max(0, L.t - 1.5) * 0.85); }, { repeat: true });
  // a clean-looking gap whose spikes pop as soon as you jump at it (only on the tier above floorY).
  // the popped spikes sit 0.2 in from each side so they never visually merge with a fake strip.
  const gap = (x: number, floorY: number, w = 1): void => {
    const g = L.spike(x + 0.2, floorY, w - 0.4, 'up', { hidden: true });
    L.on(() => !L.player.grounded && L.py < floorY && L.py > floorY - 4 && L.px > x - 0.3 && L.px < x + w + 0.3, () => g.pop());
  };
  // tier 1 (surface y 15), heading right: [gap][FAKE][gap][real][gap][FAKE][gap][real]
  L.block(0, 15, 5, 1);
  L.block(7, 15, 11, 1);
  gap(7, 15, 2);
  L.spike(9, 15, 2, 'up', { fake: true });
  gap(11, 15, 1.2);
  L.spike(12.2, 15, 1, 'up');
  gap(13.2, 15);
  L.spike(14.2, 15, 2, 'up', { fake: true });
  gap(16.2, 15);
  L.spike(17.2, 15, 0.8, 'up');
  L.block(20, 15, 6, 1);
  L.block(28.5, 12.25, 3.5, 0.5);                    // step up to tier 2
  // tier 2 (surface y 9.5), heading left
  L.block(3, 9.5, 24, 1);
  // spiked crushers: a solid block with a spike row on its underside
  const crusher = (x: number, ph: number): void => {
    const c = L.block(x, 5, 2, 2);
    const s = L.spike(x, 7, 2, 'down');
    // open() runs every frame, even during the death animation, so the spikes stay attached
    L.gate(c, 0, 2.02, () => { s.y = c.y + c.h; return (L.t + ph) % 1.8 < 0.6; }, { speed: 22, closeSpeed: 6 });
  };
  crusher(21, 0);
  crusher(16, 0.43);   // slams just as someone who was blocked by the first one runs under it
  // saws, half-buried. each patrols lo..hi at a speed that keeps surging and dragging.
  // the two floor saws also guard a stretch of floor (glo..ghi): when you jump, a saw lunges to
  // wherever that jump would land, then stalls for a breather. so jump long, steer back mid-air
  // to land short of it, then hop over it while it stalls.
  interface LungeSaw {
    s: Saw;
    lo: number;
    hi: number;
    glo?: number;
    ghi?: number;
    f: number;
    ph: number;
    dir: number;
    goal: number | null;
    rest: number;
  }
  const saws: LungeSaw[] = [
    { s: L.saw(13, 9.5, 0.7, { buried: true }), lo: 11, hi: 13, glo: 10.5, ghi: 13.5, f: 1.7, ph: 0, dir: -1, goal: null, rest: 0 },
    { s: L.saw(5, 9.5, 0.7, { buried: true }), lo: 5, hi: 7, glo: 4.5, ghi: 7.5, f: 2.3, ph: 1.3, dir: -1, goal: null, rest: 0 },
    { s: L.saw(18.7, 5, 0.6, { buried: true }), lo: 18.7, hi: 20.3, f: 1.3, ph: 0.6, dir: -1, goal: null, rest: 0 },
    { s: L.saw(24.7, 5, 0.6, { buried: true }), lo: 24.7, hi: 27.3, f: 2.9, ph: 2.1, dir: -1, goal: null, rest: 0 },
  ];
  L.onJump((p) => {
    if (L.py < 5 || L.py > 9.5) return;
    const land = L.px + p.vx * 0.66;
    for (const n of saws) {
      if (n.glo === undefined || n.ghi === undefined || n.goal !== null || L.t < n.rest || land < n.glo - 1.5 || land > n.ghi + 1.5) continue;
      n.goal = Math.max(n.glo, Math.min(n.ghi, land));
    }
  });
  // timers keep running during the death animation (triggers don't), so the saws never drift off
  const tick = () => {
    for (const n of saws) {
      const s = n.s;
      if (n.goal !== null) {
        const d = n.goal - s.x;
        s.vx = Math.sign(d) * Math.min(9, Math.abs(d) * 20);
        if (Math.abs(d) < 0.05) { s.x = n.goal; s.vx = 0; n.goal = null; n.rest = L.t + 1.5; }
      } else if (L.t < n.rest) s.vx = 0;
      else {
        if (s.x <= n.lo) n.dir = 1;
        if (s.x >= n.hi) n.dir = -1;
        s.vx = n.dir * (0.6 + 4.4 * Math.sin(L.t * n.f + n.ph) ** 2);
      }
    }
    L.wait(0, tick);
  };
  tick();
  L.block(0, 6.75, 2.2, 0.5);                        // step up to tier 3
  // tier 3 (surface y 4), heading right: [real][gap][FAKE][gap][DOUBLE FAKE][gap][FAKE][gap]
  L.block(4, 4, 7.5, 1);
  L.spike(6.5, 4, 1, 'up');
  gap(7.5, 4);
  L.spike(8.5, 4, 2, 'up', { fake: true });
  gap(10.5, 4);
  L.block(11.5, 4, 1.5, 1, { solid: false });        // double fake: fake spikes on a fake floor
  L.spike(11.5, 4, 1.5, 'up', { fake: true });
  L.block(13, 4, 15, 1);
  gap(13, 4);
  L.spike(14, 4, 2, 'up', { fake: true });
  gap(16, 4);
  // one last real strip in front of the portal. jumping it inverts your controls, so holding
  // right drifts you back to before the strip, and spikes pop up right where you land.
  L.spike(22, 4, 1.5, 'up');
  L.door(26, 4);
  const back = L.spike(18, 4, 3.5, 'up', { hidden: true });
  L.onJump(() => { if (L.py < 4 && L.px > 19) L.invert = true; });
  L.on(() => L.invert && L.player.grounded && L.py < 4 && L.px < 22, () => back.pop());
}
