import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 5, 'Wait on the perch. Watch for the swap.');
  L.block(0, 15, 32, 3); L.block(13.5, 12.2, 5, 0.6);
  const sawL = L.saw(-2, 14.2, 0.8), sawR = L.saw(34, 14.2, 0.8);
  L.on(() => L.px > 7, () => { sawL.vx = 5.5; sawR.vx = -5.5; });
  L.on(() => L.py < 12.2 && L.all((p) => p.grounded), () => L.swapPlaces());
  trap(L, 25, 15, 1.5, () => L.px > 23);
  L.door(29.8, 15);
}
