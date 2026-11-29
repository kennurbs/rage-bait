import type { LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 6, 'Buttons cut the beams. Don\'t drop yours early.');
  L.block(0, 15, 32, 3);
  L.block(13.7, 0, 0.9, 9); L.block(21.7, 0, 0.9, 9);
  const l1 = L.laser(14, 9, 0.3, 6, { on: 1e9, off: 1 });
  const l2 = L.laser(22, 9, 0.3, 6, { on: 1e9, off: 1 });
  const b1 = L.button(10, 15, 1.4, { color: 'orange' });
  const b2 = L.button(18, 15, 1.4, { color: 'green' });
  const b3 = L.button(26, 15, 1.4, { color: 'green', latch: true });
  L.on(() => true, () => {
    l1.y = (b1.down || b2.down || b3.down) ? -20 : 9;
    l2.y = (b2.down || b3.down) ? -20 : 9;
  }, { repeat: true });
  L.on(() => b3.down, () => { L.swap = true; L.say('swapped!'); });
  trap(L, 28, 15, 1, () => L.px > 26.8);
  L.door(29.8, 15);
}
