import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 5, 'Two boxes lie. Stomp the guards, push the real one.');
  L.block(0, 15, 32, 3);
  L.crate(6, 15);
  L.crate(11, 15, 1, { mimic: true });
  L.crate(17, 15, 1, { mimic: true });
  const b1 = L.button(22, 15, 2.0, { color: 'orange' });
  const cage = [L.block(27, 10, 4.5, 0.5), L.block(27, 10.5, 0.5, 4.5), L.block(31, 10.5, 0.5, 4.5)];
  cage.forEach((c) => L.gate(c, 0, -7, () => b1.down, { speed: 4, closeSpeed: 20, color: 'orange' }));
  L.block(23, 10.2, 3.2, 0.6);
  L.mob('slime', 8.8, 15, { minX: 7.2, maxX: 10.8, hop: 1.5 });
  L.mob('goblin', 14.2, 15, { minX: 12.2, maxX: 16.8 });
  L.mob('archer', 24.2, 10.2, { dir: -1, fireRate: 1.45, aggro: 14 });
  trap(L, 25, 15, 1, () => L.px > 23.8);
  L.door(28.65, 15);
}
