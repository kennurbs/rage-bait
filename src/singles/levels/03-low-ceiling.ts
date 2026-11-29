import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(20, 5, 'Watch your head.');
  L.block(0, 15, 32, 3);
  L.block(11, 0, 8, 9);
  const crusher = L.block(11, 9, 8, 3);
  L.on(() => L.px > 10.9, () => L.drop(crusher, 0.12, { land: true }));
  const s = L.spike(24, 15, 1, 'up', { hidden: true });
  L.on(() => L.px > 22.2, () => s.pop());
  L.door(28, 15);
}
