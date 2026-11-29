import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 6, 'Hold the hatch open. Watch the exit.');
  L.block(0, 15, 32, 3); L.block(12, 9, 1.8, 1); L.block(15.3, 9, 16.7, 1);
  L.ladder(14, 8.5, 1.1, 6.5);
  const b1 = L.button(7, 15, 1.4, { color: 'green' });
  const b2 = L.button(21, 9, 1.4, { color: 'green', latch: true });
  const hatch = L.block(13.2, 8, 2.8, 1);
  L.gate(hatch, -3, 0, () => b1.down || b2.down, { speed: 12, color: 'green' });
  trap(L, 18, 9, 1, () => L.py < 9.5 && L.px > 16.3);
  const d = L.door(29, 9);
  L.on(() => L.near(d, 2.5), () => { L.moveDoor(d, 25, 15, 35); L.mirror(); L.say('downstairs!'); });
}
