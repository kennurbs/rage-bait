import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(9, 7, 'Checkpoints save your progress.');
  L.block(0, 15, 8, 3);
  L.block(8, 15, 1, 3, { crumble: 0.22 });
  L.block(9, 15, 1, 3, { crumble: 0.22 });
  L.block(10, 15, 8, 3);
  const f = L.flag(14, 15);
  const sp = L.spike(10, 15, 8, 'up', { hidden: true });
  L.on(() => L.player.grounded && Math.abs(L.px - 14.5) < 1.3, () => {
    sp.pop();
    f.evil = true;
    L.say('checkpoint saved!');
  });
  for (let x = 18; x < 21; x++) L.block(x, 15, 1, 3, { crumble: 0.22 });
  L.block(21, 15, 11, 3);
  L.door(28, 15);
}
