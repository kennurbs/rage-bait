import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 8, 'Floor, roof, floor, roof. Dodge the archer.');
  L.block(0, 15, 32, 3); L.block(0, 0, 32, 3);
  L.pad(6, 15, 2, -1); L.spike(11, 3, 1.5, 'down');
  L.pad(16, 3, 2, 1); L.spike(20, 15, 1.5, 'up');
  L.pad(23.5, 15, 2, -1);
  L.mob('slime', 12, 15, { minX: 8.5, maxX: 19.5 });
  L.mob('goblin', 22, 15, { minX: 21.6, maxX: 23.4, speed: 2.5 });
  L.mob('archer', 28.5, 15, { dir: -1, fireRate: 1.45, aggro: 15 });
  L.on(() => L.px > 8, () => L.setRope(2.0));
  trap(L, 26.5, 3, 1, () => L.g < 0 && L.px > 24.8, 'down');
  L.door(29.5, 4.6);
}
