import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

// the floor you can see is a painting. the floor you can't see is real.
export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 6, 'Solid ground. Trust it.');
  L.spike(0, 18, 32, 'up');
  L.block(0, 15, 6, 3);
  L.block(8, 15, 3, 1, { solid: false }); L.block(14, 15, 3, 1, { solid: false });
  L.block(7, 12.5, 2.5, 0.6, { hidden: true }); L.block(12, 12.5, 2.5, 0.6, { hidden: true });
  L.block(17, 15, 4, 3);
  L.spike(18, 15, 2, 'up', { fake: true });
  for (let x = 21; x < 26; x++) L.block(x, 15, 1, 1, { crumble: 0.22 });
  L.block(26, 15, 6, 3);
  trap(L, 28, 15, 1, () => L.px > 26.5);
  L.door(30, 15);
}
