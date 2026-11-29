import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 4.5, 'Boost up. Clear the hotel.');
  L.block(0, 15, 10, 3); L.block(10, 11.2, 8, 6.8); L.block(18, 7.4, 14, 10.6);
  const s1 = L.block(-3, 12.6, 3, 0.6), s2 = L.block(-3, 8.8, 3, 0.6);
  const b1 = L.button(13, 11.2, 1.4, { color: 'green', latch: true });
  const b2 = L.button(21, 7.4, 1.4, { color: 'purple', latch: true });
  L.gate(s1, 10, 0, () => b1.down, { speed: 12, color: 'green' });
  L.gate(s2, 18, 0, () => b2.down, { speed: 14, color: 'purple' });
  L.mob('slime', 6.8, 15, { minX: 4.8, maxX: 9.8 });
  L.mob('goblin', 15.8, 11.2, { minX: 12.8, maxX: 17.8 });
  L.mob('goblin', 23.5, 7.4, { minX: 20.6, maxX: 25 });
  L.mob('archer', 28, 7.4, { dir: -1, fireRate: 1.5, aggro: 14 });
  trap(L, 25, 7.4, 1.5, () => b2.down);
  L.on(() => L.all((p) => p.y < 7.8 && p.x > 22), () => { L.invert = true; L.say('inverted!'); });
  L.on(() => L.py < 7.8 && L.px > 27.5, () => { L.invert = false; });
  L.door(29.5, 7.4);
}
