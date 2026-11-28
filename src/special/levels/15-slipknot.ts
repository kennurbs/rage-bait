import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 6, 'Controls swap mid-air. Don\'t yank each other into the pit.');
  L.block(0, 15, 8, 3);
  L.block(11, 15, 5, 3);
  L.block(19, 15, 5, 3);
  L.block(26, 15, 6, 3);
  L.on(() => L.px > 4.5, () => { L.swap = true; L.say('controls swapped!'); });
  L.on(() => L.px > 12.2, () => { L.swap = false; L.say('swapped back!'); });
  L.on(() => L.px > 20.5, () => { L.swap = true; L.say('swapped again!'); });
  const s1 = L.spike(11, 15, 1, 'up', { hidden: true });
  const s2 = L.spike(19, 15, 1, 'up', { hidden: true });
  L.on(() => L.px > 9.5, () => s1.pop());
  L.on(() => L.px > 17.5, () => s2.pop());
  const saw = L.saw(-2, 14.2, 0.8);
  L.on(() => L.px > 5, () => { saw.vx = 6.5; });
  L.door(30, 15);
}
