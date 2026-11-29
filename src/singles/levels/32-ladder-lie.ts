import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

// three tiers with a decoy ladder, chasing saw, fleeing portal, and mobs patrolling every floor.
export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 6, 'Climb. Stomp. Not that ladder.');
  L.block(0, 15, 32, 3);
  L.block(0, 9, 10, 1); L.block(12, 9, 20, 1);
  L.block(0, 4, 19, 1); L.block(21, 4, 11, 1);
  L.ladder(10.4, 8.5, 1.1, 6.5);
  L.ladder(19.4, 3.5, 1.1, 5.5);
  L.ladder(24.4, 10, 1.1, 5);
  L.mob('slime', 7.2, 15, { minX: 4.5, maxX: 10.2 });
  L.mob('goblin', 16, 15, { minX: 12, maxX: 23 });
  L.mob('goblin', 16, 9, { minX: 12.2, maxX: 19.2 });
  L.mob('archer', 26.5, 9, { dir: -1, fireRate: 1.35, aggro: 16 });
  L.mob('goblin', 24.5, 4, { minX: 21.2, maxX: 28.5 });
  L.mob('slime', 14.5, 4, { minX: 7, maxX: 18.8 });
  trap(L, 23, 15, 4, () => L.py < 14 && L.px > 24 && L.px < 25.7);
  trap(L, 15, 9, 1, () => L.py < 9 && L.py > 5 && L.px > 13.6);
  const saw = L.saw(2, 8.2, 0.7);
  L.on(() => L.py < 9 && L.py > 5 && L.px > 12, () => { saw.vx = 5.0; });
  const d = L.door(29, 4);
  L.on(() => L.py < 4 && L.near(d, 2.5), () => { L.moveDoor(d, 4.5, 4, 45); L.say('lol bye'); });
  trap(L, 11.5, 4, 1, () => L.py < 4 && L.px < 14.5);
}
