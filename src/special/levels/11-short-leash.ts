import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 6, 'Rope shrinks as you move. Don\'t straggle.');
  L.block(0, 15, 8, 3);
  L.block(10, 15, 6, 3);
  L.block(18, 15, 6, 3);
  L.block(26, 15, 6, 3);
  L.on(() => L.px > 8, () => L.setRope(3.2));
  L.on(() => L.px > 16, () => L.setRope(2.2));
  L.on(() => L.px > 24, () => L.setRope(1.6));
  const s1 = L.spike(10, 15, 1, 'up', { hidden: true });
  const s2 = L.spike(18, 15, 1, 'up', { hidden: true });
  const s3 = L.spike(26, 15, 1, 'up', { hidden: true });
  L.on(() => L.px > 8.5, () => s1.pop());
  L.on(() => L.px > 16.5, () => s2.pop());
  L.on(() => L.px > 24.5, () => s3.pop());
  L.door(30, 15);
}
