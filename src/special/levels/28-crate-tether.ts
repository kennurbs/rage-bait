import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 5, 'One box is real. Push it together.');
  L.block(0, 15, 32, 3);
  L.crate(6, 15, 1, { mimic: true });
  L.crate(10, 15);
  const b1 = L.button(17, 15, 2.0, { color: 'orange' });
  L.block(22, 0, 2, 3);
  const gate = L.block(22, 3, 2, 12);
  L.gate(gate, 0, -7, () => b1.down, { speed: 10, closeSpeed: 24, color: 'orange' });
  L.on(() => b1.down, () => L.setRope(1.8));
  trap(L, 26, 15, 1, () => L.px > 24.5);
  L.door(29.8, 15);
}
