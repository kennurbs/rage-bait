import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 4, 'Mind the beat, the mobs, and the chain.');
  L.block(0, 15, 32, 3); L.block(7, 0, 19, 7);
  [8, 13, 18, 23].forEach((x, i) => {
    const c = L.block(x, 7, 2, 5);
    L.gate(c, 0, 3, () => (L.t + i * 0.45) % 1.8 < 0.55, { speed: 24, closeSpeed: 8 });
  });
  L.block(26.5, 11.4, 3, 0.6);
  L.mob('slime', 11, 15, { minX: 10.1, maxX: 12.8, hop: 0, speed: 1.8 });
  L.mob('goblin', 16, 15, { minX: 15.1, maxX: 17.8, speed: 2.4 });
  L.mob('archer', 27.6, 11.4, { dir: -1, fireRate: 1.45, aggro: 13 });
  L.on(() => L.px > 6, () => L.setRope(1.8));
  trap(L, 27, 15, 1, () => L.px > 25.5);
  L.door(29.8, 15);
}
