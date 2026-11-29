import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

// fake floors over spikes, hidden glass above, a goblin on the mid-island, and an archer watching the crumble bridge.
export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 5.5, 'Solid ground. Trust none of it.');
  L.spike(0, 18, 32, 'up');
  L.block(0, 15, 6, 3);
  L.block(8, 15, 3, 1, { solid: false }); L.block(14, 15, 3, 1, { solid: false });
  L.block(7, 12.5, 2.5, 0.6, { hidden: true }); L.block(12, 12.5, 2.5, 0.6, { hidden: true });
  L.block(17, 15, 4.5, 3);
  L.spike(17.5, 15, 1.5, 'up', { fake: true });
  L.mob('goblin', 19.6, 15, { minX: 17.2, maxX: 21.3 });
  for (let x = 21.5; x < 26.5; x++) L.block(x, 15, 1, 1, { crumble: 0.2 });
  L.block(26.5, 15, 5.5, 3);
  L.block(26.8, 11.4, 3.4, 0.6);
  L.mob('slime', 27.2, 15, { minX: 26.6, maxX: 29.5 });
  L.mob('archer', 28.2, 11.4, { dir: -1, fireRate: 1.3, aggro: 15 });
  trap(L, 28.4, 15, 1, () => L.px > 26.8);
  L.door(30, 15);
}
