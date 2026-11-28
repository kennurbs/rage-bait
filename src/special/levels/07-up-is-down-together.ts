import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 8, 'When one flips, you both flip.');
  L.block(0, 0, 14, 3);
  L.block(17, 0, 15, 3);
  L.block(0, 15, 10, 3);
  L.block(10, 17, 9, 1);
  L.spike(10, 17, 9, 'up');
  L.block(19, 15, 13, 3);
  L.pad(6, 15, 2, -1);
  L.pad(23, 3, 2, 1);
  L.on(() => L.px > 9, () => L.setRope(2.5));
  const s = L.spike(20, 3, 1, 'down', { hidden: true });
  L.on(() => L.g < 0 && L.px > 18.4, () => s.pop());
  L.door(29, 15);
}
