import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 5, 'Saws coming from both sides. Jump in rhythm.');
  L.block(0, 15, 32, 3);
  const sawL = L.saw(-2, 14.2, 0.8);
  const sawR = L.saw(34, 14.2, 0.8);
  L.on(() => L.px > 5, () => { sawL.vx = 6.5; });
  L.on(() => L.px > 12, () => { sawR.vx = -6.5; });
  // rope tightens when dodging
  L.on(() => L.px > 14, () => L.setRope(2.2));
  const s1 = L.spike(15, 15, 2, 'up', { hidden: true });
  const s2 = L.spike(24, 15, 2, 'up', { hidden: true });
  L.on(() => L.px > 13.5, () => s1.pop());
  L.on(() => L.px > 22.5, () => s2.pop());
  L.door(29, 15);
}
