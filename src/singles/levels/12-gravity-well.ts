import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 7, 'Up, down, repeat. Good luck.');
  L.block(0, 15, 8, 3);
  L.pad(5, 15, 2, -1);        // flip up
  L.block(0, 0, 10, 3);       // ceiling becomes floor
  L.pad(7, 3, 2, 1);          // flip back down
  L.block(10, 15, 6, 3);
  L.pad(13, 15, 2, -1);       // flip up again
  L.block(10, 0, 8, 3);
  L.pad(16, 3, 2, 1);         // flip down
  L.block(18, 15, 14, 3);
  // hidden spikes after each pad zone
  const s1 = L.spike(9, 3, 2, 'down', { hidden: true });
  const s2 = L.spike(17, 3, 2, 'down', { hidden: true });
  L.on(() => L.g < 0 && L.px > 7.4, () => s1.pop());
  L.on(() => L.g < 0 && L.px > 15.4, () => s2.pop());
  // door runs away once player gets close
  const d = L.door(28, 15);
  let fled = false;
  L.on(() => !fled && L.near(d, 3), () => { fled = true; L.moveDoor(d, 22, 15, 35); L.say('nope'); });
}
