import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 5, 'The chain snags on spikes. Stay tight.');
  L.block(0, 15, 32, 3);
  L.on(() => L.px > 6, () => L.setRope(1.4));
  const saw = L.saw(-2, 14.2, 0.8);
  L.on(() => L.px > 6, () => { saw.vx = 4.5; });
  [8, 13, 18].forEach((x) => L.spike(x, 15, 1, 'up'));
  trap(L, 23, 15, 1, () => L.px > 21.5);
  trap(L, 27, 15, 1, () => L.px > 25.5);
  L.door(30, 15);
}
