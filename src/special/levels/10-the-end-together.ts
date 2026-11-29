import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 5, 'Final level. You both made it!');
  L.block(0, 15, 22, 3);
  const trap = L.block(22, 15, 10, 3);
  L.block(17, 6, 8, 1);
  const d = L.door(21.5, 6);
  L.block(9, 12, 2, 1, { hidden: true });
  L.block(13, 9, 2, 1, { hidden: true });
  L.on(() => L.near(d, 2.2), () => { L.moveDoor(d, 13.4, 9, 25); L.say('nope'); });
  const fake = L.door(28, 15, { fake: true });
  L.on(() => L.touch(fake), () => { L.fakeWin(); L.wait(1.1, () => { L.drop(trap, 0); L.banner = { text: 'JK', sub: 'that one was fake', t: 0 }; }); });
}
