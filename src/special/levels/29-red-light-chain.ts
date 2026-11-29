import type { LevelRuntime } from '../../types';
import { trap, redGreen } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 2.6, 'Stop together on RED. Rules flip halfway.');
  L.spike(0, 18, 32, 'up');
  L.block(0, 15, 10, 3); L.block(12, 15, 8, 3); L.block(22, 15, 10, 3);
  L.on(() => L.px > 8, () => L.setRope(2.4));
  trap(L, 26, 15, 1, () => L.px > 24.5);
  const setGo = redGreen(L);
  L.on(() => L.px > 16, () => { setGo('red'); L.say('MOVE ON RED'); });
  L.door(29.8, 15);
}
