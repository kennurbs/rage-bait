import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 4, 'Two lifts. Four plates. Try not to swap.');
  L.block(0, 15, 32, 3);
  L.block(11, 10, 6, 1); L.block(11, 11, 1, 4);
  L.block(20, 6, 12, 1); L.block(20, 7, 1, 8);
  const lift1 = L.block(7, 14.4, 3, 0.6);
  const lift2 = L.block(17, 9.4, 3, 0.6);
  const b1 = L.button(3, 15, 1.4, { color: 'blue' }), b2 = L.button(12.2, 10, 1.4, { color: 'blue' });
  const b3 = L.button(14.5, 10, 1.4, { color: 'purple' }), b4 = L.button(23, 6, 1.4, { color: 'purple' });
  L.gate(lift1, 0, -4.4, () => b1.down || b2.down || (L.players.some((p) => p.done) && (L.t % 5) < 2.5), { speed: 5, color: 'blue' });
  L.gate(lift2, 0, -3.4, () => b3.down || b4.down || (L.players.some((p) => p.done) && (L.t % 5) < 2.5), { speed: 5, color: 'purple' });
  L.on(() => L.all((p) => p.y < 6.5), () => { L.swap = true; L.say('swapped!'); });
  trap(L, 26, 6, 1, () => L.py < 6.5 && L.px > 24.5);
  L.door(29.5, 6);
}
