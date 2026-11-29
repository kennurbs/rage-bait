import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 5, 'Clear the perch. Watch for the saws and swap.');
  L.block(0, 15, 32, 3); L.block(13.5, 12.2, 5, 0.6);
  L.block(26.2, 10.6, 3.2, 0.6);
  L.mob('slime', 9.5, 15, { minX: 6.5, maxX: 12.8 });
  L.mob('goblin', 17.0, 12.2, { minX: 16.0, maxX: 18.3, speed: 2.2 });
  L.mob('archer', 27.6, 10.6, { dir: -1, fireRate: 1.45, aggro: 14 });
  const sawL = L.saw(-2, 14.2, 0.8), sawR = L.saw(34, 14.2, 0.8);
  L.on(() => L.px > 7, () => { sawL.vx = 5.5; sawR.vx = -5.5; });
  L.on(() => L.py < 12.2 && L.all((p) => p.grounded), () => L.swapPlaces());
  trap(L, 25, 15, 1.5, () => L.px > 23);
  L.door(29.8, 15);
}
