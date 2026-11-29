import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 5, 'Jump lag. Swaps. Mirror. And mobs.');
  L.jumpDelay = 0.16;
  L.spike(0, 18, 32, 'up');
  L.block(0, 15, 6, 3); L.block(8, 15, 10, 3); L.block(20, 15, 12, 3);
  L.block(25.5, 11.4, 3.2, 0.6);
  L.mob('slime', 11.2, 15, { minX: 8.4, maxX: 13.2 });
  L.mob('goblin', 15.6, 15, { minX: 14.7, maxX: 17.8, speed: 3.0 });
  L.mob('slime', 23.2, 15, { minX: 20.5, maxX: 25.5 });
  L.mob('archer', 26.8, 11.4, { dir: -1, fireRate: 1.45, aggro: 14 });
  L.on(() => L.px > 9, () => { L.swap = true; L.say('swapped!'); });
  L.on(() => L.px > 20.5, () => { L.swap = false; L.mirror(); });
  trap(L, 13.5, 15, 1, () => L.px > 11.5);
  trap(L, 26, 15, 1, () => L.px > 24);
  L.door(30, 15);
}
