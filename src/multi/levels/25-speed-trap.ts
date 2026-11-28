import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 5, 'Fast zone ahead. Don\'t outrun your timing.');
  L.block(0, 15, 32, 3);
  L.block(13.5, 0, 0.9, 10); L.block(16, 0, 2, 3); L.block(18.5, 0, 0.9, 10);
  L.laser(13.8, 10, 0.3, 5, { on: 0.7, off: 1.1 });
  L.laser(18.8, 10, 0.3, 5, { on: 0.7, off: 1.1, phase: 0.45 });
  const b1 = L.button(11, 15, 1.4, { color: 'red' });
  const b2 = L.button(20, 15, 1.4, { color: 'red', latch: true });
  const gate = L.block(16, 3, 2, 12);
  L.gate(gate, 0, -7, () => b1.down || b2.down, { speed: 12, closeSpeed: 24, color: 'red' });
  L.on(() => L.any((p) => p.x > 7 && p.x < 22) && !L.all((p) => p.x >= 22), () => { L.speedMul = 2.5; }, { repeat: true });
  L.on(() => L.speedMul > 1 && L.all((p) => p.x >= 22), () => { L.speedMul = 1; for (const p of L.players) p.vx = Math.min(p.vx, 8); }, { repeat: true });
  trap(L, 26, 15, 1, () => L.px > 24.5);
  L.door(29.5, 15);
}
