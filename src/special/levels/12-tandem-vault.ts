import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 6, 'One stands below, one launches up.');
  L.block(0, 15, 10, 3);
  L.block(10, 11, 4, 7);
  L.block(16, 7, 4, 11);
  L.block(22, 15, 10, 3);
  // whenever climber jumps, yanks lower partner
  L.onJump((p) => {
    const o = L.players.find((q) => q !== p);
    if (o && p.y < o.y - 3) { L.yank(o, 0, -11 * L.g); L.say('pull!'); }
  });
  const s1 = L.spike(12, 11, 1, 'up', { hidden: true });
  const s2 = L.spike(18, 7, 1, 'up', { hidden: true });
  L.on(() => L.py < 11 && L.px > 10.5, () => s1.pop());
  L.on(() => L.py < 7 && L.px > 16.5, () => s2.pop());
  const saw = L.saw(-2, 14.2, 0.8);
  L.on(() => L.px > 5, () => { saw.vx = 4.5; });
  L.door(29, 15);
}
