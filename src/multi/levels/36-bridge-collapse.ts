import type { Block, LevelRuntime } from '../../types';
import { trap } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 5, 'One at a time on the bridge. Watch the archer.');
  L.spike(0, 18, 32, 'up');
  L.block(0, 15, 7, 3);
  const bridge: Block[] = [];
  for (let x = 7; x < 19; x++) bridge.push(L.block(x, 15, 1, 1));
  L.block(19, 15, 13, 3);
  L.block(8, 0, 10, 12.2); L.spike(8, 12.2, 10, 'down');
  L.laser(13, 12.2, 0.3, 2.8, { on: 0.7, off: 1.1 });
  L.block(20.8, 11.2, 3.2, 0.6);
  L.mob('slime', 5.4, 15, { minX: 4.2, maxX: 6.8, hop: 0, speed: 1.8 });
  L.mob('goblin', 20.2, 15, { minX: 19.2, maxX: 24.8 });
  L.mob('archer', 22.2, 11.2, { dir: -1, fireRate: 1.45, aggro: 14 });
  L.on(() => L.count((p) => p.ground !== null && bridge.includes(p.ground)) >= 2, () => {
    bridge.forEach((b, i) => L.drop(b, i * 0.02)); L.say('too heavy!');
  });
  L.on(() => L.px > 19.5, () => { L.swap = true; L.say('swapped!'); });
  L.block(25, 0, 2, 3);
  const gate = L.block(25, 3, 2, 12);
  const b1 = L.button(22, 15, 1.4, { color: 'red', latch: true });
  L.gate(gate, 0, -7, () => b1.down, { speed: 10, color: 'red' });
  trap(L, 27.5, 15, 1, () => L.px > 26.2);
  L.door(30, 15);
}
