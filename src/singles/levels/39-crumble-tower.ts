import type { LevelRuntime } from '../../types';
import { ferry } from '../../helpers';

// crumbling climb guarded by slimes, a top goblin, and an archer sniping across the ferry.
export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 2.4, 'Everything crumbles. And shoots back.');
  L.spike(0, 18, 32, 'up');
  L.block(0, 15, 5.2, 3);
  [[7, 13.5], [12, 11.5], [17, 9.5], [22, 7.5]].forEach(([x, y]) => L.block(x, y, 2.8, 0.6, { crumble: 0.48 }));
  L.mob('slime', 12.9, 11.5, { minX: 12.1, maxX: 14.7, hop: 1.6, speed: 1.6 });
  L.mob('slime', 22.9, 7.5, { minX: 22.1, maxX: 24.7, hop: 1.6, speed: 1.6 });
  L.block(26, 5.5, 6, 1); L.block(0, 5.5, 6.5, 1);
  L.mob('goblin', 28.4, 5.5, { minX: 27.2, maxX: 30.8 });
  L.mob('archer', 3.8, 5.5, { dir: 1, fireRate: 1.45, aggro: 18 });
  ferry(L, L.block(22, 5.5, 3, 0.6), 8, 5.5, 5.5, 1.2);
  const d = L.door(29.5, 5.5);
  L.on(() => L.near(d, 2.5), () => { L.moveDoor(d, 1.8, 5.5, 45); L.mirror(); L.say('see ya!'); });
}
