import type { Block, LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(19.5, 6, 'Bridge capacity: 1 person.');
  L.block(0, 15, 7, 3);
  const bridge: Block[] = [];
  for (let x = 8; x < 19; x++) bridge.push(L.block(x, 15, 1, 1));
  L.block(20, 15, 12, 6);
  L.block(9, 0, 9, 12.9);
  L.spike(9, 12.9, 9, 'down');
  L.on(() => L.count((p) => p.ground !== null && bridge.includes(p.ground)) >= 2, () => {
    bridge.forEach((b, i) => L.drop(b, i * 0.02));
    L.say('too heavy!');
  });
  const s = L.spike(25, 15, 2, 'up', { hidden: true });
  L.on(() => L.all((p) => p.x > 20 && p.y < 15 && p.grounded), () => {
    L.flipView();
    L.on(() => L.px > 23.3, () => s.pop());
  });
  L.door(29, 15);
}
