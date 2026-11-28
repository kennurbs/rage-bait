import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 6, 'Watch the teeth. Don\'t forget the switch.');
  L.block(0, 15, 32, 3); L.block(0, 0, 32, 3);
  for (const [lo, hi, f] of [[9, 11.5, 1.8], [20.5, 23, 2.2]]) {
    const s = L.saw((lo + hi) / 2, 15, 0.7, { buried: true });
    L.on(() => true, () => { s.x = lo + (hi - lo) * (0.5 + 0.5 * Math.sin(L.t * f)); }, { repeat: true });
  }
  const gate = L.block(16, 3, 2, 12);
  const b1 = L.button(13.5, 15, 1.4, { color: 'red' });
  const b2 = L.button(18.5, 15, 1.4, { color: 'red', latch: true });
  L.gate(gate, 0, -7, () => b1.down || b2.down, { speed: 12, closeSpeed: 24, color: 'red' });
  L.on(() => L.all((p) => p.x > 18), () => { L.swap = true; L.say('swapped!'); });
  trap(L, 26.5, 15, 1, () => L.px > 25);
  L.door(29.8, 15);
}
