import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(11, 15);
  L.text(10, 5, 'Some crates are friends. Some are not.');
  L.block(0, 11, 8, 7); L.block(8, 15, 24, 3);
  // four crates; two mimic, two real
  L.crate(2, 11, 1, { mimic: true });
  const crate1 = L.crate(5, 11);
  L.crate(14, 15, 1, { mimic: true });
  const crate2 = L.crate(18, 15);
  const btn = L.button(8.1, 15, 2.4, { color: 'orange' });
  const btn2 = L.button(22, 15, 2.4, { color: 'purple' });
  const cage = [L.block(26, 10, 4.5, 0.5), L.block(26, 10.5, 0.5, 4.5), L.block(30, 10.5, 0.5, 4.5)];
  cage.forEach(c => L.gate(c, 0, -7, () => btn.down && btn2.down, { speed: 3, closeSpeed: 20, color: 'orange' }));
  const sp = L.spike(21, 15, 2, 'up', { hidden: true });
  L.on(() => crate1.y > 13.5, () => sp.pop());
  L.on(() => crate2.y > 13.5, () => { L.say('second button!'); });
  L.door(27.65, 15);
}
