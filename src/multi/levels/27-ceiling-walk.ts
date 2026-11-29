import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 7, 'Shared gravity. Wait for each other.');
  L.block(0, 15, 32, 3); L.block(0, 0, 32, 3);
  L.pad(7, 15, 2, -1);
  L.spike(12, 3, 1.5, 'down');
  L.pad(16, 3, 2, 1);
  L.on(() => L.g > 0 && L.px > 18, () => { L.swap = true; L.say('swapped!'); });
  const gate = L.block(23, 3, 2, 12);
  const b1 = L.button(19, 15, 1.4, { color: 'orange' });
  const b2 = L.button(25.5, 15, 1.4, { color: 'orange', latch: true });
  L.gate(gate, 0, -7, () => b1.down || b2.down, { speed: 12, closeSpeed: 24, color: 'orange' });
  trap(L, 27.5, 15, 1, () => L.px > 26.5);
  L.door(29.8, 15);
}
