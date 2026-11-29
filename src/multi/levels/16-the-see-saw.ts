import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(4, 15); L.spawn2(26, 15);
  L.text(3, 5, 'One up, one down. Neither stays.');
  L.block(0, 15, 8, 3); L.block(24, 15, 8, 3);
  // central platforms that tilt: left side holds one, right holds the other
  const platL = L.block(8, 13, 6, 2);
  const platR = L.block(18, 13, 6, 2);
  const btnL = L.button(10, 13, 1.4, { color: 'orange' });
  const btnR = L.button(20.6, 13, 1.4, { color: 'green' });
  const sp1 = L.spike(12.8, 13, 1.2, 'up', { hidden: true });
  const sp2 = L.spike(18, 13, 1.2, 'up', { hidden: true });
  // when left is pressed, right plate drops; vice versa (keep buttons & spikes synced to platform y)
  L.gate(platR, 0, 2, () => { btnR.y = platR.y; sp2.y = platR.y; return btnL.down && !btnR.down; }, { speed: 8, closeSpeed: 12, color: 'orange' });
  L.gate(platL, 0, 2, () => { btnL.y = platL.y; sp1.y = platL.y; return btnR.down && !btnL.down; }, { speed: 8, closeSpeed: 12, color: 'green' });
  const cage = [L.block(14, 10.5, 4, 0.5), L.block(14, 11, 0.5, 4), L.block(17.5, 11, 0.5, 4)];
  cage.forEach((c) => L.gate(c, 0, -8, () => (btnL.down && btnR.down) || L.players.some((p) => p.done), { speed: 8, closeSpeed: 5, color: 'purple' }));
  L.on(() => L.any((p) => p.x + 0.4 > 12.0 && p.x + 0.4 < 14), () => sp1.pop());
  L.on(() => L.any((p) => p.x + 0.4 > 18 && p.x + 0.4 < 19.6), () => sp2.pop());
  L.block(14, 15, 4, 3);
  L.door(15.4, 15);
}
