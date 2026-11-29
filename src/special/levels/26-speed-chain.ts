import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 5, 'Fast AND tied together. Good luck.');
  L.block(0, 15, 32, 3);
  L.block(11.7, 0, 0.9, 10); L.block(19.7, 0, 0.9, 10);
  L.laser(12, 10, 0.3, 5, { on: 0.7, off: 1.1 });
  L.laser(20, 10, 0.3, 5, { on: 0.7, off: 1.1, phase: 0.4 });
  L.on(() => L.px > 6 && L.px < 23, () => { L.speedMul = 2.5; L.setRope(2.0); }, { repeat: true });
  L.on(() => L.speedMul > 1 && L.all((p) => p.x >= 23), () => { L.speedMul = 1; for (const p of L.players) p.vx = Math.min(p.vx, 8); }, { repeat: true });
  trap(L, 26.5, 15, 1, () => L.px > 24.8);
  L.door(29.8, 15);
}
