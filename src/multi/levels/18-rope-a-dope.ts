import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 5, 'Controls trade hands. Again. And again.');
  L.block(0, 15, 8, 3);
  L.block(10, 15, 6, 3);
  L.block(18, 15, 6, 3);
  L.block(26, 15, 6, 3);
  // controls swap every few seconds
  let swapTimer = 0;
  L.on(() => { swapTimer += 1 / 120; if (swapTimer > 2.8 && L.px > 5) { swapTimer = 0; L.swap = !L.swap; L.say(L.swap ? 'swapped!' : 'back!'); } return false; }, () => { }, { repeat: true });
  const s1 = L.spike(10, 15, 1, 'up', { hidden: true });
  const s2 = L.spike(18, 15, 1, 'up', { hidden: true });
  const s3 = L.spike(26, 15, 1, 'up', { hidden: true });
  L.on(() => L.px > 8.6, () => s1.pop());
  L.on(() => L.px > 16.6, () => s2.pop());
  L.on(() => L.px > 24.6, () => s3.pop());
  const saw = L.saw(-2, 14.2, 0.85);
  L.on(() => L.px > 6, () => { saw.vx = 7; });
  L.door(30, 15);
}
