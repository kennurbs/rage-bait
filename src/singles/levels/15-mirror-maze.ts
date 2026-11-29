import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 6, 'Left is right. Then it isn\'t.');
  L.block(0, 15, 10, 3);
  L.block(12, 15, 8, 3);
  L.block(22, 15, 10, 3);
  L.on(() => L.px > 6, () => { L.mirror(); L.say('backwards!'); });
  const s1 = L.spike(13, 15, 2, 'up', { hidden: true });
  L.on(() => L.px > 11.5, () => s1.pop());
  L.on(() => L.px > 18, () => { L.mirror(false); L.say('normal again'); });
  L.on(() => L.px > 22, () => { L.invert = true; L.say('and inverted'); });
  const s2 = L.spike(26, 15, 1, 'up', { hidden: true });
  L.on(() => L.px > 24.5, () => s2.pop());
  L.on(() => L.px > 27, () => { L.invert = false; });
  // door sprints away once reached
  const d = L.door(29, 15);
  L.on(() => L.near(d, 2.5), () => { L.moveDoor(d, 2, 15, 50); L.say('see ya!'); L.mirror(); });
  L.on(() => L.near(d, 2) && d.x < 5, () => { L.say('gotcha'); });
}
