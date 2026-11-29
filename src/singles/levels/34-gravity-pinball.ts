import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

// gravity pads over spikes, slimes and goblins on the floor, an archer downrange, and a view flip at the end.
export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 7.5, 'Flip, dodge, stomp. Mind the archer.');
  L.block(0, 15, 32, 3); L.block(0, 0, 32, 3);
  L.pad(6, 15, 2, -1);
  L.spike(10, 3, 2, 'down');
  L.pad(14, 3, 2, 1);
  L.spike(18, 15, 2, 'up');
  L.pad(22.5, 15, 2, -1);
  L.mob('slime', 11.5, 15, { minX: 8.5, maxX: 17.5, hop: 1.25 });
  L.mob('goblin', 20.8, 15, { minX: 20.1, maxX: 22.4, speed: 3.2 });
  L.mob('archer', 28.5, 15, { dir: -1, fireRate: 1.4, aggro: 16 });
  L.on(() => L.g < 0 && L.px > 22.7, () => L.flipView());
  trap(L, 26, 3, 1, () => L.g < 0 && L.px > 24.5, 'down');
  L.door(29.5, 4.6);
}
