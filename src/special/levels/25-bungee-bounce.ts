import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 8, 'Short chain on the ceiling. Jump together.');
  L.spike(0, 18, 32, 'up');
  L.block(0, 15, 10, 3); L.block(14, 15, 18, 3);
  L.block(0, 0, 15, 3); L.block(18, 0, 14, 3);
  L.pad(7, 15, 2, -1); L.pad(21, 3, 2, 1);
  L.on(() => L.px > 10, () => L.setRope(2.2));
  trap(L, 26.5, 15, 1, () => L.g > 0 && L.px > 24.8);
  L.door(29.8, 15);
}
