import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 5, 'Inverted. Swapped. And outnumbered.');
  L.spike(0, 18, 32, 'up');
  L.block(0, 15, 6, 3); L.block(8, 15, 8, 3); L.block(18, 15, 8, 3); L.block(28, 15, 4, 3);
  L.block(28.2, 11.2, 3.2, 0.6);
  L.mob('slime', 9.6, 15, { minX: 8.2, maxX: 11.6 });
  L.mob('goblin', 19.6, 15, { minX: 18.2, maxX: 21.6, speed: 2.8 });
  L.mob('archer', 29.4, 11.2, { dir: -1, fireRate: 1.45, aggro: 14 });
  L.on(() => L.px > 4.5, () => { L.invert = true; L.say('inverted!'); });
  L.on(() => L.px > 14.5, () => { L.swap = true; L.say('and swapped!'); });
  L.on(() => L.px > 24.5, () => { L.invert = false; L.say('only swapped'); });
  trap(L, 12, 15, 1, () => L.px > 10.5);
  trap(L, 22, 15, 1, () => L.px > 20.5);
  L.door(30, 15);
}
