import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(11, 15);
  L.text(10, 5, 'Boost up. Watch out for the angry box.');
  L.block(0, 11, 9, 7); L.block(9, 15, 23, 3);
  L.crate(7, 11, 1, { mimic: true });
  L.crate(4, 11);
  const b1 = L.button(15, 15, 2.0, { color: 'orange' });
  L.block(23, 0, 2, 3);
  const gate = L.block(23, 3, 2, 12);
  L.gate(gate, 0, -7, () => b1.down, { speed: 8, closeSpeed: 24, color: 'orange' });
  trap(L, 26.5, 15, 1, () => L.px > 25);
  L.door(29.8, 15);
}
