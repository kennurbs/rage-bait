import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 2.5, 'Climb together, or drag each other off.');
  L.block(0, 15, 32, 3);
  L.block(0, 10, 26, 1); L.block(28, 10, 4, 1);
  L.block(0, 5, 1.8, 1); L.block(3.3, 5, 28.7, 1);
  L.ladder(26.4, 9.5, 1.1, 5.5);
  L.ladder(2.0, 4.5, 1.1, 5.5);
  trap(L, 14, 15, 1, () => L.px > 12.2);
  L.on(() => L.py < 10.5, () => L.setRope(2.2));
  const saw = L.saw(15, 10, 0.7, { buried: true });
  L.on(() => true, () => { saw.x = 15 + 2 * Math.sin(L.t * 1.8); }, { repeat: true });
  trap(L, 19, 5, 1, () => L.py < 5.5 && L.px > 17.2);
  L.door(29.5, 5);
}
