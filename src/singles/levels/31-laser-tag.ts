import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

// laser gauntlet over pits, guarded by slimes, a goblin, and an archer on a high perch.
export default function build(L: LevelRuntime): void {
  L.spawn(1.5, 15);
  L.text(2, 4.5, 'Stomp the mobs. Beat the beams.');
  L.spike(0, 18, 32, 'up');
  L.block(0, 15, 11, 3); L.block(13, 15, 9, 3); L.block(24, 15, 8, 3);
  L.block(24.5, 11.8, 3.2, 0.6);
  [7.5, 15.5, 21, 27.2].forEach((x, i) => L.laser(x, 10, 0.3, 5, { on: 0.85, off: 0.95, phase: i * 0.45 }));
  L.mob('slime', 8.5, 15, { minX: 5.5, maxX: 10.8 });
  L.mob('goblin', 17.5, 15, { minX: 13.2, maxX: 21.8 });
  L.mob('archer', 25.8, 11.8, { dir: -1, fireRate: 1.4, aggro: 14 });
  L.on(() => L.px > 16, () => { L.speedMul = 1.65; L.say('faster!'); });
  L.on(() => L.px > 26.5, () => { L.speedMul = 1; L.player.vx = Math.min(L.player.vx, 8); L.say('normal'); });
  trap(L, 28.3, 15, 1, () => L.px > 26.8);
  L.door(30, 15);
}
