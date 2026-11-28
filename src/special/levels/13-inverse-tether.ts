import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 6, 'Flipping gravity pulls both to opposite fates.');
  L.block(0, 0, 12, 3);
  L.block(0, 15, 12, 3);
  L.pad(6, 15, 2, -1);
  L.block(14, 0, 8, 3);
  L.block(14, 15, 8, 3);
  L.pad(17, 3, 2, 1);
  L.block(24, 0, 8, 3);
  L.block(24, 15, 8, 3);
  L.on(() => L.px > 12, () => L.setRope(2.4));
  const s1 = L.spike(14, 3, 3, 'down', { hidden: true });
  const s2 = L.spike(14, 15, 3, 'up', { hidden: true });
  L.on(() => L.px > 12.5, () => { s1.pop(); s2.pop(); });
  const s3 = L.spike(26, 15, 2, 'up', { hidden: true });
  L.on(() => L.px > 24.5, () => s3.pop());
  L.door(29, 15);
}
