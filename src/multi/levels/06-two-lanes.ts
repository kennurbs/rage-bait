import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 8); L.spawn2(2, 15);
  L.text(4, 3, 'Top lane, bottom lane. Each holds the other\'s door.');
  L.block(0, 15, 32, 3);
  L.block(0, 8, 20, 1);
  L.block(21, 8, 5, 1);
  const g1 = L.block(14, 4, 1, 4);
  const g2 = L.block(20, 8, 1, 7);
  const b1 = L.button(9, 15, 1.4, { color: 'green' });
  const b2 = L.button(17, 8, 1.4, { color: 'purple' });
  L.gate(g1, 0, -4, () => b1.down, { speed: 10, closeSpeed: 20, color: 'green' });
  L.gate(g2, 0, -7, () => b2.down, { speed: 10, closeSpeed: 25, color: 'purple' });
  const mid = L.spike(13, 15, 1, 'up', { hidden: true });
  L.on(() => L.py > 10 && L.px > 11.6, () => mid.pop());
  L.on(() => b2.down, () => L.flipView());
  const up = L.spike(23, 8, 1, 'up', { hidden: true });
  L.on(() => L.py < 8 && L.px > 21.3, () => up.pop());
  const low = L.spike(24, 15, 2, 'up', { hidden: true });
  L.on(() => L.py > 10 && L.px > 22.3, () => low.pop());
  L.door(29, 15);
}
