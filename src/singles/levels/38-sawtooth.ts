import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

// three floors up while the lava rises; saws, slimes, goblins, and an archer guard every tier.
export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 2.4, 'Up we go. Stomp on the run.');
  L.block(0, 15, 27, 3); L.block(28, 12.5, 4, 0.6);
  L.block(0, 9.5, 26, 1); L.block(0, 7, 3, 0.6);
  L.block(4, 4.5, 28, 1);
  const lava = L.laser(0, 18.5, 32, 0.3, { on: 1e9, off: 1 });
  L.on(() => true, () => { lava.y = Math.max(-1, 18.5 - Math.max(0, L.t - 2) * 0.62); }, { repeat: true });
  const patrol = (lo: number, hi: number, y: number, f: number, ph = 0): void => {
    const s = L.saw((lo + hi) / 2, y, 0.7, { buried: true });
    L.on(() => true, () => { s.x = lo + (hi - lo) * (0.5 + 0.5 * Math.sin(L.t * f + ph)); }, { repeat: true });
  };
  patrol(12, 14, 15, 1.8); patrol(15, 17, 9.5, 2.1); patrol(8, 10, 9.5, 1.6, 1); patrol(15, 17, 4.5, 2.4);
  L.mob('slime', 8.5, 15, { minX: 5.5, maxX: 11 });
  L.mob('goblin', 20, 15, { minX: 15.5, maxX: 25.5 });
  L.mob('goblin', 20, 9.5, { minX: 18, maxX: 24.2 });
  L.mob('archer', 4.5, 9.5, { dir: 1, fireRate: 1.4, aggro: 14 });
  L.mob('slime', 10.5, 4.5, { minX: 6, maxX: 14 });
  L.mob('goblin', 21.5, 4.5, { minX: 18.5, maxX: 24.5 });
  trap(L, 25, 4.5, 1, () => L.py < 5 && L.px > 23);
  L.door(29.5, 4.5);
}
