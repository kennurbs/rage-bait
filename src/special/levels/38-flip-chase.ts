import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 5, 'Outrun the saw, stomp the mobs, ignore the camera.');
  L.spike(0, 18, 32, 'up');
  L.block(0, 15, 9, 3); L.block(11, 15, 6, 3); L.block(19, 15, 6, 3); L.block(27, 15, 5, 3);
  L.block(27.2, 11.4, 3.2, 0.6);
  L.mob('slime', 13.5, 15, { minX: 11.2, maxX: 16.8 });
  L.mob('goblin', 20, 15, { minX: 19.2, maxX: 21.8, speed: 2.6 });
  L.mob('archer', 28.5, 11.4, { dir: -1, fireRate: 1.45, aggro: 14 });
  const saw = L.saw(-2, 14.2, 0.8);
  L.on(() => L.px > 5, () => { saw.vx = 6.2; });
  L.on(() => L.px > 10, () => L.mirror());
  L.on(() => L.px > 19, () => { L.mirror(false); L.flipView(); L.setRope(2.0); });
  trap(L, 22, 15, 1, () => L.px > 20.5);
  L.door(29.8, 15);
}
