import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 5, 'Anchor the edge. Swing your partner across.');
  L.spike(0, 18, 32, 'up');
  L.block(0, 15, 7, 3); L.block(12, 15, 6, 3); L.block(23, 15, 9, 3);
  L.on(() => L.px > 5, () => L.setRope(5.5));
  L.on(() => L.all((p) => p.x > 23 && p.grounded), () => L.setRope(2.4));
  trap(L, 27, 15, 1, () => L.px > 25.5);
  L.door(29.8, 15);
}
