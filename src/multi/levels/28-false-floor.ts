import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 6, 'Hold the bridge. Hope nobody swaps.');
  L.spike(0, 18, 32, 'up');
  L.block(0, 15, 6, 3); L.block(11, 15, 5, 3); L.block(21, 15, 11, 3);
  const br1 = L.block(6, 18, 5, 1), br2 = L.block(16, 18, 5, 1);
  const b1 = L.button(3.5, 15, 1.4, { color: 'green' });
  const b2 = L.button(13, 15, 1.4, { color: 'purple' });
  const b3 = L.button(23, 15, 1.4, { color: 'purple', latch: true });
  L.gate(br1, 0, -3, () => b1.down || b2.down || b3.down, { speed: 16, color: 'green' });
  L.gate(br2, 0, -3, () => b2.down || b3.down, { speed: 16, color: 'purple' });
  trap(L, 11.5, 15, 1, () => b2.down);
  L.on(() => L.player.grounded && L.px > 21.5 && !!L.other?.grounded, () => L.swapPlaces());
  trap(L, 26.5, 15, 1, () => L.px > 25);
  L.door(29.5, 15);
}
