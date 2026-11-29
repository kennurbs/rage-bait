import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.jumpDelay = 0.18;
  L.spawn(2, 15);
  L.text(3, 6, 'Lag AND gravity. You\'re welcome.');
  L.block(0, 15, 6, 3);
  L.block(0, 0, 6, 3);
  L.pad(3, 15, 2, -1);
  L.block(8, 0, 6, 3);
  L.block(8, 13, 6, 5);
  L.spike(8, 13, 6, 'up');
  L.pad(11, 3, 2, 1);
  L.block(16, 15, 6, 3);
  L.block(16, 0, 6, 3);
  L.pad(19, 15, 2, -1);
  L.block(24, 0, 8, 3);
  L.pad(26, 3, 2, 1);
  L.block(28, 15, 4, 3);
  L.on(() => L.px > 29, () => { L.jumpDelay = 0; L.say('lag gone. too late.'); });
  const sp = L.spike(29, 15, 1, 'up', { hidden: true });
  L.on(() => L.px > 27.4, () => sp.pop());
  L.door(30, 15);
}
