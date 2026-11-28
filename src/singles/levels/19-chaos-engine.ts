import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.jumpDelay = 0.14;
  L.spawn(2, 15);
  L.text(3, 5, 'Lag. Invert. Mirror. All of it.');
  L.block(0, 15, 8, 3);
  L.block(10, 15, 6, 3);
  L.block(18, 15, 6, 3);
  L.block(26, 15, 6, 3);
  // controls randomly scramble
  L.on(() => L.px > 5, () => { L.invert = true; L.say('inverted!'); });
  L.on(() => L.px > 10, () => { L.mirror(); L.say('and mirrored'); });
  L.on(() => L.px > 16, () => { L.invert = false; L.say('less inverted'); });
  L.on(() => L.px > 22, () => { L.mirror(false); L.invert = true; L.say('still inverted lol'); });
  L.on(() => L.px > 28, () => { L.invert = false; L.jumpDelay = 0; L.say('you\'re free'); });
  const s1 = L.spike(10, 15, 1, 'up', { hidden: true });
  const s2 = L.spike(18, 15, 1, 'up', { hidden: true });
  const s3 = L.spike(26, 15, 1, 'up', { hidden: true });
  L.on(() => L.px > 8.6, () => s1.pop());
  L.on(() => L.px > 16.6, () => s2.pop());
  L.on(() => L.px > 24.6, () => s3.pop());
  const saw = L.saw(-2, 14.2, 0.9);
  L.on(() => L.px > 7, () => { saw.vx = 9; });
  L.door(30, 15);
}
