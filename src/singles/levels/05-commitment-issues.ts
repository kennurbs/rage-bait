import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(20, 5, 'Almost there!');
  L.block(0, 15, 32, 3);
  L.block(8, 12, 3, 1);
  L.block(13, 9.5, 6, 1);
  const d = L.door(28, 15);
  const spots = [[2.6, 15], [15.4, 9.5]];
  const lines = ['nope', 'not ready'];
  let stage = 0;
  L.on(() => stage < spots.length && !d.tween && L.near(d, 2.7), () => {
    L.moveDoor(d, spots[stage][0], spots[stage][1], 40);
    L.say(lines[stage]);
    stage++;
  }, { repeat: true });
}
