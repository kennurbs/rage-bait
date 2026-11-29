import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 5, 'Ride the lift. Clear the guards.');
  L.block(0, 15, 32, 3); L.block(17, 7, 15, 1); L.block(17, 8, 1, 7);
  const lift = L.block(13, 14.4, 3, 0.6);
  const b1 = L.button(6, 15, 1.4, { color: 'blue' }), b2 = L.button(21, 7, 1.4, { color: 'blue' });
  L.gate(lift, 0, -7.4, () => b1.down || b2.down || (L.players.some((p) => p.done) && (L.t % 5) < 2.5), { speed: 4.5, color: 'blue' });
  L.mob('slime', 9.5, 15, { minX: 7.6, maxX: 12.8 });
  L.mob('goblin', 24.5, 7, { minX: 20.5, maxX: 28.2 });
  L.mob('archer', 29.2, 7, { dir: -1, fireRate: 1.5, aggro: 13 });
  L.on(() => lift.y < 10.5, () => { L.swapPlaces(); L.say('whoops'); });
  trap(L, 18.5, 7, 1.5, () => L.py < 7.5 && L.px > 16 && L.px < 20);
  const d = L.door(29, 7);
  L.on(() => L.near(d, 2.2), () => { L.moveDoor(d, 23.5, 7, 35); L.mirror(); L.say('nope'); });
}
