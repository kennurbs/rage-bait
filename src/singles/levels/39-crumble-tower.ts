import type { LevelRuntime } from '../../types';
import { ferry } from '../../helpers';

// stones that crumble under you climb to a ledge, and the portal flees across a ferry
export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 2.6, 'Everything crumbles eventually.');
  L.spike(0, 18, 32, 'up');
  L.block(0, 15, 5, 3);
  [[7, 13.5], [12, 11.5], [17, 9.5], [22, 7.5]].forEach(([x, y]) => L.block(x, y, 2.5, 0.6, { crumble: 0.45 }));
  L.block(26, 5.5, 6, 1); L.block(0, 5.5, 6, 1);
  ferry(L, L.block(22, 5.5, 3, 0.6), 8, 5.5, 5, 1.5);
  const d = L.door(29.5, 5.5);
  L.on(() => L.near(d, 2.5), () => { L.moveDoor(d, 2, 5.5, 45); L.mirror(); L.say('see ya!'); });
}
