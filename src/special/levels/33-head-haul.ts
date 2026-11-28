import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 4, 'Boost, haul, and ignore the fake.');
  L.block(0, 15, 10, 3); L.block(10, 11.2, 8, 6.8); L.block(18, 7.4, 14, 10.6);
  const fake = L.door(23, 7.4, { fake: true });
  const ftrap = L.spike(22, 7.4, 3, 'up', { hidden: true });
  L.on(() => L.touch(fake), () => { ftrap.pop(); L.banner = { text: 'FAKE', sub: '', t: 0, life: 1.4 }; });
  trap(L, 26.5, 7.4, 1, () => L.py < 8 && L.px > 24.8);
  L.door(29.8, 7.4);
}
