import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 9); L.spawn2(2, 15);
  L.text(2, 3, 'Open the floor. Drop the box. Stomp the guards.');
  L.block(0, 15, 32, 3);
  L.block(2, 9, 10, 1); L.block(14, 9, 8, 1);
  L.ladder(0.5, 8.5, 1.1, 6.5);
  const td = L.block(12, 9, 2, 1);
  L.crate(5, 9); L.crate(9, 9, 1, { mimic: true });
  L.mob('slime', 16.5, 9, { minX: 14.2, maxX: 19.8 });
  L.mob('archer', 20.5, 9, { dir: -1, fireRate: 1.5, aggro: 14 });
  L.mob('goblin', 17.5, 15, { minX: 14.5, maxX: 24.5 });
  const b1 = L.button(6, 15, 1.4, { color: 'orange' });
  const b2 = L.button(12.1, 15, 1.8, { color: 'purple' });
  L.gate(td, 2, 0, () => b1.down, { speed: 12, color: 'orange' });
  L.block(25, 0, 2, 3);
  const gate = L.block(25, 3, 2, 12);
  L.gate(gate, 0, -7, () => b2.down, { speed: 10, color: 'purple' });
  trap(L, 28, 15, 1, () => L.px > 26.5);
  L.door(30, 15);
}
