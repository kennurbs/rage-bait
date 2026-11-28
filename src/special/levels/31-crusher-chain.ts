import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 4, 'Mind the beat. Tight chain ahead.');
  L.block(0, 15, 32, 3); L.block(7, 0, 19, 7);
  [8, 13, 18, 23].forEach((x, i) => {
    const c = L.block(x, 7, 2, 5);
    L.gate(c, 0, 3, () => (L.t + i * 0.45) % 1.8 < 0.55, { speed: 24, closeSpeed: 8 });
  });
  L.on(() => L.px > 6, () => L.setRope(1.8));
  trap(L, 27, 15, 1, () => L.px > 25.5);
  L.door(29.8, 15);
}
