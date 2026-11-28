import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

// gravity pads over a spiked ceiling and floor. the last flip flips your view, too.
export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 8, 'Pads flip gravity. Remember that.');
  L.block(0, 15, 32, 3); L.block(0, 0, 32, 3);
  L.pad(6, 15, 2, -1);
  L.spike(10, 3, 2, 'down');
  L.pad(14, 3, 2, 1);
  L.spike(18, 15, 2, 'up');
  L.pad(22, 15, 2, -1);
  L.on(() => L.g < 0 && L.px > 22.2, () => L.flipView());
  trap(L, 26, 3, 1, () => L.g < 0 && L.px > 24.5, 'down');
  L.door(29.5, 4.6);
}
