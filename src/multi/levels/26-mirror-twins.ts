import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15); L.spawn2(29, 15);
  L.text(6, 5, 'Meet in the middle. Try not to flinch.');
  L.spike(0, 18, 32, 'up');
  L.block(0, 15, 11, 3); L.block(13, 15, 6, 3); L.block(21, 15, 11, 3);
  L.block(13, 0, 1, 3); L.block(18, 0, 1, 3);
  const gL = L.block(13, 3, 1, 12), gR = L.block(18, 3, 1, 12);
  const bL = L.button(7, 15, 1.4, { color: 'purple', latch: true });
  const bR = L.button(24, 15, 1.4, { color: 'green', latch: true });
  L.gate(gL, 0, -7, () => bR.down, { speed: 10, color: 'green' });
  L.gate(gR, 0, -7, () => bL.down, { speed: 10, color: 'purple' });
  L.on(() => bL.down && bR.down, () => L.mirror());
  trap(L, 10, 15, 1, () => L.px > 8.5 && L.px < 12);
  trap(L, 21, 15, 1, () => L.px < 23.5 && L.px > 19);
  L.door(15.4, 15);
}
