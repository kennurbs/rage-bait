import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(4, 6, 'Timing is everything. Speed is not.');
  L.block(0, 15, 32, 3);
  // three saws at different heights, moving across a corridor
  const s1 = L.saw(10, 14.2, 0.7);
  const s2 = L.saw(18, 13.5, 0.7);
  const s3 = L.saw(26, 14.2, 0.7);
  L.on(() => L.px > 6, () => { s1.vx = 5; });
  L.on(() => L.px > 14, () => { s2.vx = -5; });
  L.on(() => L.px > 22, () => { s3.vx = 5; });
  // invisible walls that reveal as narrow corridors
  L.block(9, 9, 1, 4, { hidden: true });
  L.block(17, 9, 1, 4, { hidden: true });
  L.block(25, 9, 1, 4, { hidden: true });
  const sp = L.spike(29, 15, 1, 'up', { hidden: true });
  L.on(() => L.px > 27.5, () => sp.pop());
  L.door(30, 15);
}
