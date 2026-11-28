import type { LevelRuntime } from '../../types';

// spike ceiling: a full jump kills, you have to tap. the exit is a lie: the portal is fake and
// the landing grows spikes. the ceiling spikes over the floor gap (x 19-22) are fake: a full jump
// there turns the ceiling see-through, shrinks you, and drops a ladder into a secret two-floor
// room. lower floor heading left (slot only a tiny player fits, pad up, tap over a roof spike,
// pad down), then a pad by the wall throws you to the upper floor, ceiling-walk right to the portal.
export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 5, 'Tap. Don\'t hold.');
  L.block(0, 15, 32, 3);
  const ceil = L.block(7, 0, 18, 11);
  L.spike(7, 11, 12, 'down');
  const fakeTop = L.spike(19, 11, 3, 'down', { fake: true });
  // the usual hidden-block shimmer among the fake spikes, right where the ladder will drop in
  const marker = L.block(20, 11, 1.5, 0.6, { hidden: true, solid: false });
  L.spike(22, 11, 3, 'down');
  L.spike(10, 15, 1, 'up');
  L.spike(14, 15, 1, 'up');
  L.spike(18, 15, 2, 'up');
  L.spike(21.5, 15, 1, 'up');
  const s = L.spike(25.5, 15, 1, 'up', { hidden: true });
  L.on(() => L.px > 23.8, () => s.pop());
  L.door(29.5, 15, { fake: true });
  const land = L.spike(26.6, 15, 5.4, 'up', { hidden: true });
  L.onJump(() => { if (L.px > 23 && L.py > 12) land.pop(); });
  L.on(() => L.player.y < 11.6 && L.px > 19 && L.px < 22, () => {
    ceil.solid = false; ceil.ghost = true; fakeTop.hide(); marker.gone = true;
    const p = L.player;   // shrink to half size, feet and centre stay put
    p.x += p.w / 4; p.y += p.h / 2; p.w /= 2; p.h /= 2;
    L.say('tiny!'); L.shake(0.2, 0.2);
    L.ladder(20, 10.5, 1.5, 4.5);
    L.block(7, 0, 18, 1.5);                          // ceiling
    L.block(7, 1.5, 0.5, 9);                         // left wall
    L.block(24.5, 1.5, 0.5, 9);                      // right wall
    L.block(9, 6, 15.5, 0.5);                        // divider (open at x 7.5-9)
    L.block(7, 10.5, 13, 0.5);                       // lower floor, ladder hole at x 20-21.5
    L.block(21.5, 10.5, 3, 0.5);
    L.block(16.5, 6.5, 1.5, 3.4);                    // 0.6-tall slot: tiny players only
    L.pad(14, 10.5, 1, -1);
    L.spike(9, 10.5, 5, 'up');
    L.spike(11, 6.5, 1, 'down');                     // on the divider's underside: tap, a full hop hits the floor spikes
    L.pad(9, 6.5, 1, 1);
    L.pad(7.5, 10.5, 1, -1);
    L.spike(12, 1.5, 1, 'down');
    L.spike(18, 1.5, 1, 'down');
    L.door(22.5, 3.1);                               // hangs from the ceiling
  });
}
