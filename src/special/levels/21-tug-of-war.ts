import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 6, 'Wait together. Move together. The chain has moods.');
  L.block(0, 15, 32, 3);
  L.block(9.7, 0, 0.9, 10); L.block(16.7, 0, 0.9, 10); L.block(23.7, 0, 0.9, 10);
  L.laser(10, 10, 0.3, 5, { on: 0.8, off: 1.1 });
  L.laser(17, 10, 0.3, 5, { on: 0.8, off: 1.1, phase: 0.45 });
  L.laser(24, 10, 0.3, 5, { on: 0.8, off: 1.1, phase: 0.9 });
  L.on(() => L.px > 8, () => L.setRope(1.8));
  L.on(() => L.px > 15, () => L.setRope(6.0));
  L.on(() => L.px > 22, () => L.setRope(1.6));
  trap(L, 27, 15, 1, () => L.px > 25.5);
  L.door(29.8, 15);
}
