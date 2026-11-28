import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 5, 'Crumbling bridges with 0.18 s jump lag.');
  L.jumpDelay = 0.18;
  L.spike(0, 18, 32, 'up');
  L.block(0, 15, 7, 3);
  for (let x = 7; x < 13; x++) L.block(x, 15, 1, 1, { crumble: 0.25 });
  L.block(13, 15, 6, 3);
  for (let x = 19; x < 25; x++) L.block(x, 15, 1, 1, { crumble: 0.25 });
  L.block(25, 15, 7, 3);
  L.on(() => L.px > 8, () => L.setRope(2.0));
  L.on(() => L.px > 25, () => { L.jumpDelay = 0; L.say('lag cleared!'); });
  trap(L, 15.5, 15, 1, () => L.px > 14);
  trap(L, 27.5, 15, 1, () => L.px > 26);
  L.door(29.8, 15);
}
