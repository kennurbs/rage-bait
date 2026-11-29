import type { LevelRuntime } from '../../types';
import { ferry } from '../../helpers';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 4, 'Two ferries. One tight chain.');
  L.spike(0, 18, 32, 'up');
  L.block(0, 15, 6, 3); L.block(18, 15, 4, 3); L.block(26.5, 7.5, 5.5, 1);
  ferry(L, L.block(6.5, 15, 3.5, 0.6), 14, 15, 4.5, 0.8);
  ferry(L, L.block(22.5, 14.4, 3.5, 0.6), 22.5, 7.5, 4.5, 0.8);
  L.on(() => L.py < 9, () => { L.setRope(1.8); L.mirror(); });
  L.door(29.8, 7.5);
}
