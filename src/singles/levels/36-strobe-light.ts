import type { LevelRuntime } from '../../types';
import { trap, lightsOut } from '../../helpers';

// pitch black with strobing lights, beams, reset tile, and mobs lurking on every island.
export default function build(L: LevelRuntime): void {
  L.spawn(1.8, 15);
  L.text(2, 5.5, 'Blink and you miss them.');
  L.spike(0, 18, 32, 'up');
  L.block(0, 15, 9, 3); L.block(11, 15, 10, 3); L.block(23, 15, 9, 3);
  L.block(25.5, 11.6, 3.5, 0.6);
  L.laser(14.8, 10, 0.3, 5, { on: 0.85, off: 1.0 });
  L.laser(26.8, 10, 0.3, 5, { on: 0.85, off: 1.0, phase: 0.5 });
  L.mob('slime', 6.2, 15, { minX: 4.5, maxX: 8.8 });
  L.mob('goblin', 19.2, 15, { minX: 18.2, maxX: 20.8, speed: 3.0 });
  L.mob('archer', 27.2, 11.6, { dir: -1, fireRate: 1.4, aggro: 13 });
  L.text(17.12, 14.65, '✕');
  L.on(() => L.player.grounded && Math.abs(L.player.y + L.player.h - 15) < 0.05 && L.player.x < 18 && L.player.x + L.player.w > 17, () => {
    const p = L.player; p.x = 1.6; p.y = 15 - p.h; p.vx = 0; p.vy = 0;
    L.say('back to start!'); L.shake(0.2, 0.2);
  }, { repeat: true });
  trap(L, 28.8, 15, 1, () => L.px > 27.2);
  L.door(30, 15);
  L.wait(1.2, () => lightsOut(L, 2.4));
}
