import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 6, 'The plate is on a timer. Move fast.');
  L.block(0, 15, 32, 3);
  // A button that holds the gate open with generous time for partner
  const btn = L.button(7, 15, 1.4, { color: 'red' });
  const b2 = L.button(24, 15, 1.4, { color: 'red' });
  // gate that opens while either button is pressed
  L.block(16, 0, 2, 3);
  const gate = L.block(16, 3, 2, 12);
  L.gate(gate, 0, -6, () => btn.down || b2.down || L.players.some((p) => p.done), { speed: 12, closeSpeed: 25, color: 'red' });
  // spikes on each side
  const sl = L.spike(4, 15, 2, 'up', { hidden: true });
  const sr = L.spike(20, 15, 2, 'up', { hidden: true });
  L.on(() => btn.down, () => sl.pop());
  L.on(() => L.px > 18.5, () => sr.pop());
  L.door(29, 15);
}
