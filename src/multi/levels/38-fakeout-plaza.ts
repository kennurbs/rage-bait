import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 3, 'So many doors. Hit both switches and clear the plaza.');
  L.block(0, 15, 32, 3); L.block(10, 9.5, 12, 0.8); L.ladder(8.5, 9, 1.1, 6);
  const b1 = L.button(4, 15, 1.4, { color: 'green', latch: true });
  const b2 = L.button(24, 15, 1.4, { color: 'purple', latch: true });
  const f1 = L.door(14, 15, { fake: true }), f2 = L.door(28, 15, { fake: true });
  const t1 = L.spike(13, 15, 3, 'up', { hidden: true }), t2 = L.spike(27, 15, 3, 'up', { hidden: true });
  L.on(() => L.touch(f1), () => { t1.pop(); L.banner = { text: 'FAKE', sub: '', t: 0, life: 1.4 }; });
  L.on(() => L.touch(f2), () => { t2.pop(); L.banner = { text: 'FAKE', sub: '', t: 0, life: 1.4 }; });
  L.mob('slime', 11.2, 15, { minX: 10.2, maxX: 13.4 });
  L.mob('goblin', 20.5, 15, { minX: 16.2, maxX: 23.5 });
  L.mob('goblin', 11.5, 9.5, { minX: 10.2, maxX: 13.8, speed: 2.8 });
  L.mob('archer', 20.4, 9.5, { dir: -1, fireRate: 1.45, aggro: 15 });
  const cage = [L.block(14, 5, 4, 0.5), L.block(14, 5.5, 0.5, 4), L.block(17.5, 5.5, 0.5, 4)];
  cage.forEach((c) => L.gate(c, 0, -5, () => b1.down && b2.down, { speed: 6, color: 'purple' }));
  L.on(() => b2.down, () => L.mirror());
  trap(L, 19, 15, 1.5, () => b2.down && L.px < 22 && L.py > 10);
  L.door(15.4, 9.5);
}
