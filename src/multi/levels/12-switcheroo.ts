import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(4, 15); L.spawn2(26, 15);
  L.text(4, 5, 'Your partner holds YOUR door.');
  L.block(0, 15, 8, 3);
  L.block(0, 0, 2, 3); L.block(2, 0, 2, 12);
  const gateL = L.block(2, 12, 2, 3);
  L.block(8, 15, 16, 3);
  L.block(30, 0, 2, 3); L.block(28, 0, 2, 12);
  const gateR = L.block(28, 12, 2, 3);
  L.block(24, 15, 8, 3);
  const btnL = L.button(22, 15, 1.4, { color: 'green', latch: true });   // near right player opens left gate
  const btnR = L.button(8, 15, 1.4, { color: 'purple', latch: true });  // near left player opens right gate
  L.gate(gateL, 0, -3, () => btnL.down, { speed: 10, closeSpeed: 30, color: 'green' });
  L.gate(gateR, 0, -3, () => btnR.down, { speed: 10, closeSpeed: 30, color: 'purple' });
  // spikes pop mid-bridge when players swap sides
  const smid = L.spike(14, 15, 3, 'up', { hidden: true });
  L.on(() => L.any(p => p.x + 0.4 > 13 && p.x + 0.4 < 17), () => smid.pop());
  L.on(() => L.swap, () => { L.say('controls flipped!'); });
  L.on(() => L.all(p => p.x + 0.4 > 10 && p.x + 0.4 < 22), () => { L.swap = true; });
  L.on(() => L.all(p => p.x + 0.4 < 4 || p.x + 0.4 > 28), () => { L.swap = false; });
  L.door(0, 15);   // left door
  L.door(30.4, 15);  // right door
}
