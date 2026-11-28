import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

// four beams, timed to never line up. halfway the run goes 2.2x.
export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 6, 'Wait for the gaps. Then go.');
  L.block(0, 15, 32, 3);
  [8, 14, 20, 26].forEach((x, i) => L.laser(x, 10, 0.3, 5, { on: 0.9, off: 1.0, phase: i * 0.5 }));
  L.on(() => L.px > 16, () => { L.speedMul = 2.2; L.say('2x speed'); });
  L.on(() => L.px > 26.8, () => { L.speedMul = 1; L.player.vx = Math.min(L.player.vx, 8); L.say('normal'); });
  trap(L, 28, 15, 1, () => L.px > 26.5);
  L.door(30, 15);
}
