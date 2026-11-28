import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 5, 'Fake floor below. Hidden glass above.');
  L.spike(0, 18, 32, 'up');
  L.block(0, 15, 6, 3);
  L.block(8, 15, 4, 1, { solid: false }); L.block(15, 15, 4, 1, { solid: false });
  L.block(7.5, 13, 3, 0.6, { hidden: true }); L.block(13, 11.5, 3, 0.6, { hidden: true }); L.block(18.5, 13, 3, 0.6, { hidden: true });
  L.block(24, 15, 8, 3);
  L.on(() => L.px > 7, () => L.setRope(2.2));
  trap(L, 27, 15, 1, () => L.px > 25.5);
  L.door(29.8, 15);
}
