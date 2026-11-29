import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

// the flag shrinks you; stomp the tunnel slime while tiny, outrun the saw, then break past the goblin and archer.
export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 5.5, 'Take the flag. Stomp even when tiny.');
  L.block(0, 15, 32, 3);
  const f = L.flag(6.8, 15);
  L.block(9.8, 0, 1.8, 14.3); L.block(11.6, 0, 10.4, 12.1); L.block(22, 0, 1.8, 14.3);
  L.spike(13.6, 15, 1, 'up'); L.spike(19, 15, 1, 'up');
  L.mob('slime', 16.2, 15, { minX: 14.8, maxX: 18.8, hop: 0, speed: 2.2 });
  L.block(27, 11.8, 3.4, 0.6);
  L.mob('goblin', 26.4, 15, { minX: 25.4, maxX: 28.8 });
  L.mob('archer', 28.4, 11.8, { dir: -1, fireRate: 1.3, aggro: 11 });
  const saw = L.saw(-2, 14.2, 0.8);
  L.on(() => L.player.grounded && Math.abs(L.px - 7.3) < 1.3, () => {
    f.evil = true; saw.vx = 4.6;
    const p = L.player; p.x += p.w / 4; p.y += p.h / 2; p.w /= 2; p.h /= 2;
    L.say('tiny!'); L.shake(0.2, 0.2);
  });
  L.on(() => L.px > 24.3, () => {
    const p = L.player; p.y -= p.h; p.x -= p.w / 2; p.w *= 2; p.h *= 2;
    L.say('big again');
  });
  trap(L, 27.8, 15, 1, () => L.px > 26.3);
  L.door(30, 15);
}
