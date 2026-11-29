import type { Block, LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 6, 'The floor is not your friend.');
  // solid start
  L.block(0, 15, 6, 3);
  // three crumble sections that all trigger together when first is stepped on
  const c1: Block[] = [], c2: Block[] = [], c3: Block[] = [];
  for (let x = 6; x < 12; x++) c1.push(L.block(x, 15, 1, 1, { crumble: 0.18 }));
  L.block(12, 15, 3, 3);
  for (let x = 15; x < 20; x++) c2.push(L.block(x, 15, 1, 1, { crumble: 0.14 }));
  L.block(20, 15, 2, 3);
  for (let x = 22; x < 27; x++) c3.push(L.block(x, 15, 1, 1, { crumble: 0.1 }));
  L.block(27, 15, 5, 3);
  // hidden spikes after each safe island
  const s1 = L.spike(13, 15, 2, 'up', { hidden: true });
  const s2 = L.spike(20, 15, 1, 'up', { hidden: true });
  const s3 = L.spike(29, 15, 1, 'up', { hidden: true });
  L.on(() => L.player.grounded && [...c1].some(b => b.pending || b.falling), () => s1.pop());
  L.on(() => L.player.grounded && [...c2].some(b => b.pending || b.falling), () => s2.pop());
  L.on(() => L.px > 25.5, () => s3.pop());
  // a saw chases once player reaches mid-point
  const saw = L.saw(-2, 14.2, 0.8);
  L.on(() => L.px > 12, () => { saw.vx = 7.5; });
  L.door(30, 15);
}
