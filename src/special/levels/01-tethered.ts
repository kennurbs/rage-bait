import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 6, 'Jump together. Land together.');
  L.block(0, 15, 14, 3);
  const trap = L.block(14, 15, 4, 3);
  L.block(18, 15, 14, 3);
  L.on(() => L.px > 14.6, () => L.drop(trap, 0));
  L.on(() => L.all((p) => p.x > 18.2 && p.grounded), () => L.setRope(2.6));
  const s = L.spike(23, 15, 2, 'up', { hidden: true });
  L.on(() => L.px > 21.2, () => s.pop());
  const s2 = L.spike(27, 15, 1, 'up', { hidden: true });
  L.on(() => L.px > 25.5, () => s2.pop());
  L.door(29, 15);
}
