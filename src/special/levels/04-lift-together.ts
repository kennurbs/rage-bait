import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 5, 'Room for two. Not on top of each other.');
  L.block(0, 15, 32, 3);
  L.spike(17, 15, 15, 'up');
  L.block(15, 7, 17, 1);
  L.block(11, 3.5, 6, 1);
  L.spike(11, 4.5, 6, 'down');
  const lift = L.block(12, 14.4, 3, 0.6);
  let up = false, waitT = 0, hiccup = false;
  const target = () => (up ? 7 : 14.4);
  L.on(() => Math.abs(lift.y - target()) < 1e-6, () => {
    if (!waitT) waitT = L.t + 1.2;
    if (L.t >= waitT) { up = !up; waitT = 0; L.moveBlock(lift, 12, target(), 3); }
  }, { repeat: true });
  // halfway up, the lift changes its mind once
  L.on(() => up && lift.y < 10.5 && !hiccup, () => {
    hiccup = true; L.moveBlock(lift, 12, 12.5, 6); L.say('oops');
    L.wait(0.7, () => L.moveBlock(lift, 12, target(), 3));
  });
  // no jumping in the elevator
  L.onJump((p) => { if (p.ground === lift && up) { L.moveBlock(lift, 12, 14.4, 12); up = false; waitT = 0; L.say('NO JUMPING'); } });
  L.on(() => lift.y < 7.5, () => L.setRope(2.2));
  const s = L.spike(19, 7, 1, 'up', { hidden: true });
  L.on(() => lift.y < 7.5, () => s.pop());
  L.door(29, 7);
}
