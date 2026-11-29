import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(4, 7, 'Right is right. Usually.');
  L.block(0, 15, 11, 3);
  L.block(13, 15, 6, 3);
  L.block(21, 15, 11, 3);
  L.on(() => L.px > 5, () => { L.invert = true; L.say('?!'); });
  L.on(() => L.px > 22.5, () => { L.invert = false; L.say('fixed :)'); });
  L.spike(26, 15, 1, 'up');
  L.door(29, 15);
}
