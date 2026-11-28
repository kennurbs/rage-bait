import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 2.5, 'Three tiers up. Beat the rising beam.');
  L.block(0, 15, 27, 3); L.block(28, 12.5, 4, 0.6);
  L.block(4, 9.5, 23, 1); L.block(0, 7, 3, 0.6);
  L.block(5, 4.5, 27, 1);
  const lava = L.laser(0, 18.5, 32, 0.3, { on: 1e9, off: 1 });
  L.on(() => true, () => { lava.y = Math.max(-1, 18.5 - Math.max(0, L.t - 2) * 0.5); }, { repeat: true });
  L.spike(14, 15, 1.5, 'up');
  trap(L, 15, 9.5, 1.5, () => L.py < 10 && L.px < 17);
  L.on(() => L.py < 10, () => L.setRope(2.4));
  L.block(17.7, 0, 0.9, 1.5);
  L.laser(18, 1.5, 0.3, 3, { on: 0.7, off: 1.1 });
  trap(L, 24, 4.5, 1, () => L.py < 5 && L.px > 22.2);
  L.door(29.5, 4.5);
}
