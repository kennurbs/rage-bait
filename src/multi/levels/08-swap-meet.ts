import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 6, 'Your controls are yours. For now.');
  L.block(0, 15, 11, 3);
  L.block(13, 15, 5, 3);
  L.block(20, 15, 4, 3);
  L.block(26, 15, 6, 3);
  L.on(() => L.px > 7, () => { L.swap = true; L.say('swapped!'); });
  const s0 = L.spike(13, 15, 1, 'up', { hidden: true });
  L.on(() => L.px > 11, () => s0.pop());
  L.on(() => L.px > 21.5, () => { L.swap = false; L.say('unswapped!'); });
  const s = L.spike(29, 15, 1, 'up', { hidden: true });
  L.on(() => L.player.grounded && L.px > 26.3, () => { s.pop(); L.swap = true; L.say('jk, swapped'); });
  L.door(30.4, 15);
}
