import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(10, 6, 'Take your time.');
  L.block(0, 15, 9, 3);
  L.block(11, 15, 7, 3);
  L.block(20, 15, 5, 3);
  L.block(26, 15, 1, 3);
  const trap = L.block(27, 15, 2, 3);
  L.block(29, 15, 3, 3);
  const saw = L.saw(-2, 14.2, 0.8);
  L.on(() => L.px > 4, () => { saw.vx = 7; });
  L.on(() => L.px > 26.1, () => L.drop(trap, 0));
  L.door(30, 15);
}
