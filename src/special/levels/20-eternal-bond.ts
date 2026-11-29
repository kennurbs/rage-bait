import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 5, 'The ultimate chained test. Every trap combined.');
  L.block(0, 15, 6, 3);
  // crumble section with shortening rope
  for (let x = 6; x < 14; x++) L.block(x, 15, 1, 1, { crumble: 0.14 });
  L.block(14, 15, 4, 3);
  // overhead crusher
  const c = L.block(14, 0, 4, 8);
  L.on(() => L.px > 12, () => L.drop(c, 0.85, { land: true }));
  // gravity pad section
  L.block(18, 15, 6, 3);
  L.block(18, 0, 6, 3);
  L.pad(19, 15, 2, -1);
  L.pad(21, 3, 2, 1);
  L.block(24, 15, 8, 3);
  // saw chase
  const saw = L.saw(-2, 14.2, 0.85);
  L.on(() => L.px > 5, () => { saw.vx = 7.5; });
  L.on(() => L.px > 10, () => L.setRope(2.0));
  // fake door and real door trick
  const fake = L.door(28, 15, { fake: true });
  L.block(21, 13, 2, 1, { hidden: true });
  L.block(25, 11, 2, 1, { hidden: true });
  L.door(25, 11);
  L.on(() => L.touch(fake), () => {
    L.fakeWin();
    L.wait(1.1, () => {
      L.flipView();
      L.banner = { text: 'JK', sub: 'exit is above on the ledge', t: 0, life: 2 };
    });
  });
}
