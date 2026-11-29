import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 5, 'Mirrored view, lag, and chained. Total harmony.');
  L.jumpDelay = 0.16;
  L.block(0, 15, 9, 3);
  L.block(12, 15, 6, 3);
  L.block(21, 15, 11, 3);
  L.on(() => L.px > 6, () => { L.mirror(); L.say('mirrored!'); });
  L.on(() => L.px > 14, () => { L.mirror(false); L.say('back!'); });
  L.on(() => L.px > 23, () => { L.jumpDelay = 0; L.say('lag cleared!'); });
  const s1 = L.spike(12, 15, 1, 'up', { hidden: true });
  const s2 = L.spike(21, 15, 1, 'up', { hidden: true });
  const s3 = L.spike(27, 15, 1, 'up', { hidden: true });
  L.on(() => L.px > 10.5, () => s1.pop());
  L.on(() => L.px > 19.5, () => s2.pop());
  L.on(() => L.px > 25.5, () => s3.pop());
  L.door(30, 15);
}
