import type { LevelRuntime } from '../../types';
import { lightsOut } from '../../helpers';

// a four-floor ladder maze, shown for 2 seconds, then lights out. ✕ tiles send you back to the start.
export default function build(L: LevelRuntime): void {
  L.spawn(1.5, 15);
  L.block(0, -1, 32, 1);                                 // ceiling
  L.block(0, 15, 32, 3);                                 // floor 0
  // floors 1-3, each with a ladder opening and a hole that drops you back down
  const floor = (y: number, gaps: Array<[number, number]>): void => {
    let x = 0;
    for (const [a, b] of gaps) { if (a > x) L.block(x, y, a - x, 1); x = b; }
    if (x < 32) L.block(x, y, 32 - x, 1);
  };
  floor(11, [[12, 13.5], [28, 29.5]]);
  floor(7, [[3, 4.5], [14, 15.5]]);
  floor(3, [[10, 11.5], [27.5, 29]]);
  L.ladder(28.2, 10.5, 1.1, 4.5);                        // floor 0 -> 1
  L.ladder(3.2, 6.5, 1.1, 4.5);                          // floor 1 -> 2
  L.ladder(27.7, 2.5, 1.1, 4.5);                         // floor 2 -> 3
  // low walls to hop
  L.block(9, 13.8, 0.6, 1.2);
  L.block(24, 9.8, 0.6, 1.2);
  L.block(9, 5.8, 0.6, 1.2);
  L.block(21, 1.8, 0.6, 1.2);
  L.door(2, 3);
  // teleport tiles: on the route and at the end of each dead end
  const start = { x: 1.5 - 0.4, y: 15 };
  for (const [x, y] of [[18, 15], [30.5, 15], [20, 11], [20, 7], [1, 7], [16, 3], [30.5, 3]]) {
    L.text(x + 0.12, y - 0.35, '✕');
    L.on(() => L.player.grounded && Math.abs(L.player.y + L.player.h - y) < 0.05 && L.player.x < x + 1 && L.player.x + L.player.w > x, () => {
      const p = L.player;
      p.x = start.x; p.y = start.y - p.h; p.vx = 0; p.vy = 0;
      L.say('back to start!'); L.shake(0.2, 0.2);
    }, { repeat: true });
  }
  L.banner = { text: "DON'T BLINK", sub: '', t: 0, life: 1.8 };
  L.wait(2, () => lightsOut(L, 1.5));
}
