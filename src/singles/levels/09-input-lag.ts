import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.jumpDelay = 0.22;
  L.spawn(2, 15);
  L.text(3, 6, 'Is it just me, or is this laggy?');
  L.block(0, 15, 7, 3);
  L.block(10, 15, 4, 3);
  L.block(17, 15, 4, 3);
  L.block(23, 15, 9, 3);
  L.on(() => L.px > 24.5, () => { L.jumpDelay = 0; L.say('lag fixed!'); });
  const s = L.spike(27, 15, 1, 'up', { hidden: true });
  L.on(() => L.px > 25.2, () => s.pop());
  L.door(29.6, 15);
}
