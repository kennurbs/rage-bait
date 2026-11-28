import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

// the exam: a 2.5x sprint through a beam, gravity pads over a spiked roof, inverted crumbling stones,
// and a portal on the floor that is fake. the real one hangs from the ceiling.
export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 2.6, 'Final exam. No notes.');
  L.speedMul = 2.5;
  L.spike(0, 18, 32, 'up');
  L.block(0, 15, 10, 3);
  L.laser(4.5, 10, 0.3, 5, { on: 0.7, off: 0.9 });
  L.on(() => L.px > 7.2, () => { L.speedMul = 1; L.player.vx = Math.min(L.player.vx, 8); });
  L.pad(8, 15, 1.8, -1);
  L.block(8, 0, 11, 3);
  L.spike(13, 3, 1, 'down');
  L.pad(16, 3, 1.8, 1);
  L.block(17, 15, 3, 3);
  for (let x = 20; x < 23; x++) L.block(x, 15, 1, 1, { crumble: 0.18 });
  const end = L.block(23, 15, 9, 3);
  L.on(() => L.px > 19, () => { L.invert = true; L.say('inverted!'); });
  L.on(() => L.px > 23.5, () => { L.invert = false; });
  L.pad(26, 15, 1.8, -1);
  L.block(24, 0, 8, 3);
  L.door(29.5, 4.6);
  const fake = L.door(29.5, 15, { fake: true });
  trap(L, 28, 15, 1.2, () => L.px > 27);
  L.on(() => L.touch(fake), () => {
    L.fakeWin();
    L.wait(1.1, () => { L.drop(end, 0); L.banner = { text: 'JK', sub: 'look up', t: 0, life: 1.8 }; });
  });
}
