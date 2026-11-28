import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 5, 'Anchor on the ledge. Swing partner across the pit.');
  L.block(0, 15, 8, 3);
  L.block(8, 17, 8, 1);
  L.spike(8, 17, 8, 'up');
  L.block(16, 15, 16, 3);
  // overhead anchor block
  L.block(11, 12.2, 3, 1);
  L.on(() => L.px > 7, () => L.setRope(5.5));
  L.on(() => L.all((p) => p.x > 16.5 && p.grounded), () => L.setRope(2.5));
  const s = L.spike(26, 15, 2, 'up', { hidden: true });
  L.on(() => L.px > 24.5, () => s.pop());
  L.door(29, 15);
}
