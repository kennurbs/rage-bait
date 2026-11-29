import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 6, 'The floor only holds you once.');
  L.block(0, 15, 6, 3);
  for (let x = 6; x < 24; x++) L.block(x, 15, 1, 1, { crumble: 0.22 });
  L.block(24, 15, 8, 6);
  L.on(() => L.px > 8, () => L.setRope(1.6));
  L.on(() => L.px > 14, () => L.swapPlaces());
  const m = L.spike(18, 15, 1, 'up', { hidden: true });
  L.on(() => L.px > 16.2, () => m.pop());
  const s = L.spike(27, 15, 1, 'up', { hidden: true });
  L.on(() => L.px > 25.3, () => s.pop());
  L.door(29.5, 15);
}
