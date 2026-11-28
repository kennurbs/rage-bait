import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 6, 'Crumbling floor and a tightening chain.');
  L.block(0, 15, 5, 3);
  for (let x = 5; x < 25; x++) L.block(x, 15, 1, 1, { crumble: 0.22 });
  L.block(25, 15, 7, 3);
  L.on(() => L.px > 8, () => L.setRope(2.0));
  L.on(() => L.px > 15, () => { L.swapPlaces(); L.say('swapped!'); });
  const s = L.spike(18, 15, 1, 'up', { hidden: true });
  L.on(() => L.px > 16.5, () => s.pop());
  const s2 = L.spike(28, 15, 1, 'up', { hidden: true });
  L.on(() => L.px > 26.5, () => s2.pop());
  L.door(30, 15);
}
