import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 6, 'Plates hold things up. Do not overstay.');
  L.block(0, 15, 32, 3);
  L.block(10, 0, 10, 7);
  const crs = [L.block(10, 10, 5, 5), L.block(15, 10, 5, 5)];
  const s = L.button(5, 15, 1.4, { color: 'red' }), e = L.button(25, 15, 1.4, { color: 'red' });
  let reversed = false, bumpUntil = -1;
  const open = () => L.t >= bumpUntil && (reversed ? !s.down && !e.down : s.down || e.down);
  crs.forEach((c) => L.gate(c, 0, -3, open, { speed: 12, closeSpeed: 25, color: 'red' }));
  L.on(() => L.px > 21, () => L.wait(0.4, () => { reversed = true; L.say('plates reversed'); }));
  // jumping anywhere makes the crushers twitch
  L.onJump(() => { bumpUntil = L.t + 0.15; });
  const es = L.spike(24.7, 15, 2, 'up', { hidden: true });
  L.on(() => e.held > 2.3, () => { es.pop(); L.say('too long!'); });
  L.door(29, 15);
}
