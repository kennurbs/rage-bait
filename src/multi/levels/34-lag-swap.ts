import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 5, 'Jump lag. Control swaps. Mirror. Enjoy.');
  L.jumpDelay = 0.16;
  L.spike(0, 18, 32, 'up');
  L.block(0, 15, 6, 3); L.block(8, 15, 10, 3); L.block(20, 15, 12, 3);
  L.on(() => L.px > 9, () => { L.swap = true; L.say('swapped!'); });
  L.on(() => L.px > 20.5, () => { L.swap = false; L.mirror(); });
  trap(L, 13.5, 15, 1, () => L.px > 11.5);
  trap(L, 26, 15, 1, () => L.px > 24);
  L.door(30, 15);
}
