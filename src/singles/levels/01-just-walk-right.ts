import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 6, 'Get to the portal. Easy.');
  L.block(0, 15, 18, 3);
  const trap = L.block(18, 15, 3, 3);
  L.block(21, 15, 11, 3);
  L.door(28, 15);
  L.on(() => L.px > 17.4, () => L.drop(trap, 0));
}
