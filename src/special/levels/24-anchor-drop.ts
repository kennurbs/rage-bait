import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 9);
  L.text(2, 3, 'Lower your partner onto the switch. Don\'t let go.');
  L.spike(0, 18, 32, 'up');
  L.block(0, 9, 13, 1); L.block(17, 9, 15, 1);
  L.block(13, 11.8, 4, 1);
  const b1 = L.button(14.3, 11.8, 1.4, { color: 'green', latch: true });
  L.block(22, 0, 2, 3);
  const gate = L.block(22, 3, 2, 6);
  L.gate(gate, 0, -5, () => b1.down, { speed: 10, color: 'green' });
  trap(L, 26, 9, 1, () => L.px > 24.5);
  L.door(29.5, 9);
}
