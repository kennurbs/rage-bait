import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 8, 'Flip up together. Gate closes fast.');
  L.block(0, 15, 32, 3);
  L.block(0, 0, 32, 3);
  L.pad(7, 15, 2, -1);
  L.pad(19, 3, 2, 1);
  const gate = L.block(16, 3, 2, 12);
  L.gate(gate, 0, 12, () => L.any((p) => p.x + p.w / 2 > 14) || L.players.some((p) => p.done), { speed: 12, closeSpeed: 5, color: 'purple' });
  const sp = L.spike(26, 15, 2, 'up', { hidden: true });
  L.on(() => L.g > 0 && L.py > 10 && L.px > 24, () => sp.pop());
  L.door(29, 15);
}
