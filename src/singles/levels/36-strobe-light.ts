import type { LevelRuntime } from '../../types';
import { trap, lightsOut } from '../../helpers';

// pitch black with strobing lights, two pits, two beams, and an x tile that sends you home
export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 6, 'Blink and you miss it.');
  L.spike(0, 18, 32, 'up');
  L.block(0, 15, 9, 3); L.block(11, 15, 10, 3); L.block(23, 15, 9, 3);
  L.laser(15, 10, 0.3, 5, { on: 0.8, off: 1.0 });
  L.laser(27, 10, 0.3, 5, { on: 0.8, off: 1.0, phase: 0.5 });
  L.text(17.12, 14.65, '✕');
  L.on(() => L.player.grounded && Math.abs(L.player.y + L.player.h - 15) < 0.05 && L.player.x < 18 && L.player.x + L.player.w > 17, () => {
    const p = L.player; p.x = 1.6; p.y = 15 - p.h; p.vx = 0; p.vy = 0;
    L.say('back to start!'); L.shake(0.2, 0.2);
  }, { repeat: true });
  trap(L, 28.8, 15, 1, () => L.px > 27.2);
  L.door(30, 15);
  L.wait(1.2, () => lightsOut(L, 2.2));
}
