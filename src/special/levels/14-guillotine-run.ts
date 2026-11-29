import type { LevelRuntime } from '../../types';
import { retract } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 6, 'Heavy crushers overhead. One slow step crushes both.');
  L.block(0, 15, 32, 3);
  const c1 = L.block(9, 0, 3, 8);
  const c2 = L.block(17, 0, 3, 8);
  const c3 = L.block(25, 0, 3, 8);
  L.on(() => L.px > 7, () => L.drop(c1, 0.45, { land: true }));
  L.on(() => L.px > 15, () => L.drop(c2, 0.45, { land: true }));
  L.on(() => L.px > 23, () => L.drop(c3, 0.45, { land: true }));
  retract(L, c1); retract(L, c2); retract(L, c3);
  const s1 = L.spike(12, 15, 1, 'up', { hidden: true });
  const s2 = L.spike(20, 15, 1, 'up', { hidden: true });
  L.on(() => L.px > 10.5, () => s1.pop());
  L.on(() => L.px > 18.5, () => s2.pop());
  L.door(29.5, 15);
}
