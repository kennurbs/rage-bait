import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 4, 'Two doors. One real. One isn\'t. Neither is obvious.');
  L.block(0, 15, 24, 3);
  const trap = L.block(24, 15, 8, 3);
  L.block(17, 6, 15, 1);
  // lift needs cooperative button presses
  const lift = L.block(14, 14.4, 3, 0.6);
  const b1 = L.button(5, 15, 1.4, { color: 'blue' });
  const b2 = L.button(26, 6, 1.4, { color: 'blue' });
  let hic = -1;
  L.gate(lift, 0, -8.4, () => L.t >= hic && (b1.down || b2.down || (L.players.some((p) => p.done) && (L.t % 5) < 2.5)), { speed: 4, color: 'blue' });
  L.on(() => lift.y < 10, () => { hic = L.t + 1; L.say('careful'); });
  // spikes at top platform after reaching it
  const st = L.spike(17, 6, 2, 'up', { hidden: true });
  L.on(() => L.py < 7 && L.px < 20, () => st.pop());
  // fake door visible, real door up top past the second button
  const fake = L.door(28, 15, { fake: true });
  L.door(29, 6);
  L.on(() => L.touch(fake), () => {
    L.fakeWin();
    L.wait(1.2, () => { L.drop(trap, 0); L.mirror(); L.banner = { text: 'JK', sub: 'platform above has the real door', t: 0, life: 2 }; });
  });
}
