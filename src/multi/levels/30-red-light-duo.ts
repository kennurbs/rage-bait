import type { LevelRuntime } from '../../types';
import { trap, redGreen } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 2.6, 'Both freeze on RED. Rules flip halfway.');
  L.spike(0, 18, 32, 'up');
  L.block(0, 15, 9, 3); L.block(11, 15, 8, 3); L.block(21, 15, 11, 3);
  L.spike(14, 15, 1.5, 'up');
  trap(L, 26, 15, 1, () => L.px > 24.5);
  const setGo = redGreen(L);
  L.on(() => L.px > 16, () => { setGo('red'); L.say('MOVE ON RED'); });
  L.door(29.5, 15);
}
