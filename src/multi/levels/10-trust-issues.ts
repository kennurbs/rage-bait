import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 4, 'Last one. Two portals. Choose wisely.');
  L.block(0, 15, 22, 3);
  const trap = L.block(22, 15, 10, 3);
  L.block(19, 6, 13, 1);
  const lift = L.block(14, 14.4, 3, 0.6);
  const b1 = L.button(6, 15, 1.4, { color: 'blue' }), b2 = L.button(24, 6, 1.4, { color: 'blue' });
  let hic = -1;
  L.gate(lift, 0, -8.4, () => L.t >= hic && (b1.down || b2.down), { speed: 4.5, color: 'blue' });
  L.on(() => lift.y < 10, () => { hic = L.t + 0.8; L.say('oops'); });
  const s = L.spike(19, 6, 2, 'up', { hidden: true });
  L.on(() => L.py < 7 && L.px < 18, () => s.pop());
  const d = L.door(29, 6);
  L.on(() => L.near(d, 2.6), () => { L.moveDoor(d, 25, 15, 30); L.say('catch me down there'); L.mirror(); });
  const fake = L.door(28, 15, { fake: true });
  L.on(() => L.touch(fake), () => {
    L.fakeWin();
    L.wait(1.1, () => { L.drop(trap, 0); L.banner = { text: 'JK', sub: 'did you really think...', t: 0, life: 1.5 }; });
  });
}
