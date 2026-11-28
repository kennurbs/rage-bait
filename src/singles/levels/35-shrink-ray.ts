import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

// the checkpoint flag shrinks you. only a tiny player fits the slots, and a saw starts chasing.
export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 6, 'Checkpoint ahead. Take it.');
  L.block(0, 15, 32, 3);
  const f = L.flag(7, 15);
  L.block(10, 0, 2, 14.3); L.block(12, 0, 10, 12.2); L.block(22, 0, 2, 14.3);   // slot, tunnel, slot
  L.spike(14.5, 15, 1, 'up'); L.spike(18.5, 15, 1, 'up');
  const saw = L.saw(-2, 14.2, 0.8);
  L.on(() => L.player.grounded && Math.abs(L.px - 7.5) < 1.3, () => {
    f.evil = true; saw.vx = 4.5;
    const p = L.player; p.x += p.w / 4; p.y += p.h / 2; p.w /= 2; p.h /= 2;
    L.say('tiny!'); L.shake(0.2, 0.2);
  });
  L.on(() => L.px > 24.5, () => {
    const p = L.player; p.y -= p.h; p.x -= p.w / 2; p.w *= 2; p.h *= 2;
    L.say('big again');
  });
  trap(L, 27.5, 15, 1, () => L.px > 26);
  L.door(30, 15);
}
