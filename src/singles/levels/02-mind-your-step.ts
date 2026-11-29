import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 6, 'No tricks this time. Promise.');
  L.block(0, 15, 32, 3);
  const s1 = L.spike(14, 15, 2, 'up', { hidden: true });
  const s2 = L.spike(5, 15, 1, 'up', { hidden: true });
  const d = L.door(28, 15);
  L.on(() => L.px > 12.2, () => s1.pop());
  L.on(() => L.near(d, 3.2), () => {
    L.moveDoor(d, 2.4, 15, 45);
    L.say('bye!');
    L.on(() => L.px < 8.2, () => s2.pop());
  });
}
