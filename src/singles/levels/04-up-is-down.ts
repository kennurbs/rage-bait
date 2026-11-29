import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 7, 'Purple pads flip gravity.');
  L.block(0, 0, 32, 3);
  L.block(0, 15, 10, 3);
  L.block(10, 17, 7, 1);
  L.spike(10, 17, 7, 'up');
  L.block(17, 15, 15, 3);
  L.pad(6.5, 15, 2, -1);
  L.pad(21, 3, 2, 1);
  const s = L.spike(13, 3, 2, 'down', { hidden: true });
  L.on(() => L.g < 0 && L.px > 11, () => s.pop());
  L.door(28, 15);
}
