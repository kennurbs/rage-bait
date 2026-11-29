import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 5, 'Three crushers, one beam. Trade off.');
  L.block(0, 15, 32, 3); L.block(8, 0, 16, 6.5);
  const c1 = L.block(8, 10, 4, 5), c2 = L.block(14, 10, 4, 5), c3 = L.block(20, 10, 4, 5);
  const b1 = L.button(5, 15, 1.4, { color: 'orange' });
  const b2 = L.button(12.3, 15, 1.4, { color: 'green' });
  const b3 = L.button(25.5, 15, 1.4, { color: 'green', latch: true });
  L.gate(c1, 0, -3.5, () => b1.down || b2.down || b3.down, { speed: 14, closeSpeed: 28, color: 'orange' });
  L.gate(c2, 0, -3.5, () => b2.down || b3.down, { speed: 14, closeSpeed: 28, color: 'green' });
  L.gate(c3, 0, -3.5, () => b2.down || b3.down, { speed: 14, closeSpeed: 28, color: 'green' });
  L.laser(18.8, 6.5, 0.3, 8.5, { on: 0.7, off: 1.1 });
  trap(L, 28, 15, 1, () => L.px > 26.8);
  L.door(30, 15);
}
