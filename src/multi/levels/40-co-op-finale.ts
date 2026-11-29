import type { LevelRuntime } from '../../types';
import { trap, ferry } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(8.4, 15);
  L.text(8, 3.5, 'Final co-op test. Trust no exit.');
  L.block(0, 11.2, 7, 6.8); L.block(7, 15, 25, 3);
  L.crate(5, 11.2, 1, { mimic: true }); L.crate(2.5, 11.2);
  const b1 = L.button(11, 15, 2.0, { color: 'orange' });
  L.block(14.5, 0, 1.5, 3);
  const gate = L.block(14.5, 3, 1.5, 12);
  L.gate(gate, 0, -7, () => b1.down, { speed: 10, closeSpeed: 24, color: 'orange' });
  const lift = L.block(17, 14.4, 3, 0.6);
  L.on(() => b1.down, () => ferry(L, lift, 17, 7.5, 4, 1.0));
  L.block(21, 7.5, 11, 1);
  L.laser(24.5, 0, 0.3, 7.5, { on: 0.7, off: 1.1 });
  L.on(() => L.py < 8 && L.px > 22, () => L.mirror());
  trap(L, 27, 7.5, 1, () => L.py < 8 && L.px > 25.5);
  L.door(29.5, 7.5);
  const fake = L.door(29, 15, { fake: true });
  const trapSp = L.spike(27.5, 15, 4.5, 'up', { hidden: true });
  L.on(() => L.touch(fake), () => {
    L.fakeWin(); L.wait(1.1, () => { trapSp.pop(); L.banner = { text: 'JK', sub: 'take the lift up', t: 0, life: 1.8 }; });
  });
}
