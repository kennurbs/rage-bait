import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 5, 'Fake floor below. Hidden glass and mobs above.');
  L.spike(0, 18, 32, 'up');
  L.block(0, 15, 6, 3);
  L.block(8, 15, 4, 1, { solid: false }); L.block(15, 15, 4, 1, { solid: false });
  L.block(7.5, 13, 3, 0.6, { hidden: true }); L.block(13, 11.5, 3, 0.6, { hidden: true }); L.block(18.5, 13, 3, 0.6, { hidden: true });
  L.block(24, 15, 8, 3);
  L.block(26.5, 11.4, 3.2, 0.6);
  L.mob('slime', 14, 11.5, { minX: 13.1, maxX: 15.9, hop: 0, speed: 1.5 });
  L.mob('goblin', 25.2, 15, { minX: 24.2, maxX: 26.8, speed: 2.8 });
  L.mob('archer', 27.8, 11.4, { dir: -1, fireRate: 1.45, aggro: 15 });
  L.on(() => L.px > 7, () => L.setRope(2.2));
  trap(L, 27, 15, 1, () => L.px > 25.5);
  L.door(29.8, 15);
}
