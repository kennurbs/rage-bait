import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(6, 5, 'Run. Together. Every jump feeds the saw.');
  L.block(0, 15, 9, 3);
  L.block(12, 15, 4, 3);
  L.block(19, 15, 4, 3);
  L.block(26, 15, 6, 3);
  const saw = L.saw(-2, 14.2, 0.8);
  L.on(() => L.px > 3.5, () => { saw.vx = 6.5; });
  L.onJump(() => { if (saw.vx) saw.vx = Math.min(7.6, saw.vx + 0.15); });
  L.on(() => L.px > 12.5, () => L.setRope(6));
  L.on(() => L.px > 19.5, () => L.setRope(2.4));
  const s = L.spike(28, 15, 1, 'up', { hidden: true });
  L.on(() => L.px > 26.5, () => s.pop());
  L.door(30, 15);
}
