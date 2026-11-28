import type { Block, LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(8, 5, 'Bridge capacity: 1 person.');
  L.block(0, 15, 9, 3);
  const bridge: Block[] = [];
  for (let x = 9; x < 23; x++) bridge.push(L.block(x, 15, 1, 1, x === 15 || x === 16 ? { crumble: 0.35 } : {}));
  L.block(23, 15, 9, 3);
  L.block(9, 8.3, 14, 3);
  L.spike(9, 11.3, 14, 'down');
  L.on(() => L.count((p) => p.ground !== null && bridge.includes(p.ground)) >= 2, () => {
    bridge.forEach((b, i) => L.drop(b, i * 0.02));
    L.say('too heavy!');
  });
  const saw = L.saw(-2, 14.2, 0.8);
  // the first one across gets sent back to the start
  L.on(() => L.px > 23.5, () => { L.swapPlaces(); saw.vx = 6.5; });
  L.door(29, 15);
}
