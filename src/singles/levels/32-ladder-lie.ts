import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

// ladders 1 and 3 are real; ladder 2 climbs into the floor and spikes the ground you left. the portal
// upstairs runs to the far end, and the way back is trapped.
export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 6, 'Climb. Not that one.');
  L.block(0, 15, 32, 3);
  L.block(0, 9, 10, 1); L.block(12, 9, 20, 1);              // middle floor, hole over ladder 1
  L.block(0, 4, 19, 1); L.block(21, 4, 11, 1);              // top floor, hole over ladder 3
  L.ladder(10.4, 8.5, 1.1, 6.5);
  L.ladder(19.4, 3.5, 1.1, 5.5);
  L.ladder(24.4, 10, 1.1, 5);                               // decoy: ends under the floor
  trap(L, 23, 15, 4, () => L.py < 14 && L.px > 24 && L.px < 25.7);
  trap(L, 15, 9, 1, () => L.py < 9 && L.py > 5 && L.px > 13.6);
  const saw = L.saw(2, 8.2, 0.7);
  L.on(() => L.py < 9 && L.py > 5 && L.px > 12, () => { saw.vx = 4.5; });
  const d = L.door(29, 4);
  L.on(() => L.py < 4 && L.near(d, 2.5), () => { L.moveDoor(d, 5, 4, 45); L.say('lol bye'); });
  trap(L, 12, 4, 1, () => L.py < 4 && L.px < 15);
}
