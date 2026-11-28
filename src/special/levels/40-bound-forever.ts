import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 2.6, 'Final chained exam. Everything goes wrong.');
  L.spike(0, 18, 32, 'up');
  L.block(0, 15, 10, 3);
  L.block(5.2, 0, 0.9, 10);
  L.laser(5.5, 10, 0.3, 5, { on: 0.7, off: 1.0 });
  L.pad(8, 15, 1.5, -1);
  L.block(7, 0, 11, 3); L.spike(12.5, 3, 1, 'down'); L.pad(15.5, 3, 1.5, 1);
  L.block(15, 15, 3, 3);
  for (let x = 18; x < 23; x++) L.block(x, 15, 1, 1, { crumble: 0.24 });
  L.block(23, 15, 9, 3);
  L.on(() => L.px > 18, () => L.setRope(1.8));
  L.on(() => L.px > 20, () => L.swapPlaces());
  const fake = L.door(29.5, 15, { fake: true });
  const ftrap = L.spike(24, 15, 8, 'up', { hidden: true });
  L.on(() => L.touch(fake), () => { ftrap.pop(); L.banner = { text: 'JK', sub: 'climb up!', t: 0, life: 1.8 }; });
  L.block(25.0, 12.5, 2.2, 0.6, { hidden: true });
  L.block(27.3, 10, 2.2, 0.6, { hidden: true });
  L.block(29.5, 7.5, 2.5, 0.6);
  L.door(30.2, 7.5);
}
