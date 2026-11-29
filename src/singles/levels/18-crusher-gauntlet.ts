import type { LevelRuntime } from '../../types';
import { retract } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 6, 'Watch the shadows. Time your dash.');
  L.block(0, 15, 32, 3);
  // three crushers with distinct telegraph delays instead of near-instant drop
  const c1 = L.block(8, 0, 3, 7);
  const c2 = L.block(15, 0, 3, 7);
  const c3 = L.block(22, 0, 3, 7);
  L.on(() => L.px > 6.5, () => L.drop(c1, 0.45, { land: true }));
  L.on(() => L.px > 13.5, () => L.drop(c2, 0.45, { land: true }));
  L.on(() => L.px > 20.5, () => L.drop(c3, 0.45, { land: true }));
  retract(L, c1); retract(L, c2); retract(L, c3);
  // hidden pop spike between the second and third crusher
  const s = L.spike(18.5, 15, 1, 'up', { hidden: true });
  L.on(() => L.px > 17, () => s.pop());
  // slow, steady saw from behind to keep pacing active without rushing
  const saw = L.saw(-2, 14.2, 0.75);
  L.on(() => L.px > 10, () => { saw.vx = 4.5; });
  L.door(29, 15);
}
