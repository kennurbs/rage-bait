import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 8); L.spawn2(2, 15);
  L.text(2, 2.5, 'Upper lane has a beam. Lower lane flips upside down.');
  L.block(0, 15, 32, 3); L.block(0, 8, 25, 1);
  L.block(12, 0, 1, 4);
  const g1 = L.block(12, 4, 1, 4), g2 = L.block(16, 9, 1, 6);
  const b1 = L.button(9, 15, 1.4, { color: 'green' });
  const b2 = L.button(15, 8, 1.4, { color: 'purple', latch: true });
  L.gate(g1, 0, -4, () => b1.down, { speed: 10, closeSpeed: 20, color: 'green' });
  L.gate(g2, 0, 6, () => b2.down, { speed: 10, color: 'purple' });
  L.laser(20, 0, 0.3, 8, { on: 0.8, off: 1.0 });
  L.on(() => b2.down, () => L.flipView());
  trap(L, 27, 15, 1, () => L.py > 10 && L.px > 25.5);
  L.door(29.8, 15);
}
