import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 6, 'One climbs. One gets dragged.');
  L.block(0, 15, 12, 3);
  L.block(12, 11, 12, 7);
  for (let x = 24; x < 26; x++) L.block(x, 11, 1, 7, { crumble: 0.12 });
  L.block(26, 11, 6, 7);
  // the climber jumping yanks whoever is still down there
  L.onJump((p) => { const o = L.players.find((q) => q !== p); if (o && p.y < 11 && o.y > 11.5) { L.yank(o, 0, 12); L.say('ow'); } });
  L.on(() => L.all((p) => p.y < 11 && p.grounded), () => { L.swapPlaces(); L.setRope(3); });
  const s = L.spike(20, 11, 2, 'up', { hidden: true });
  L.on(() => L.py < 11 && L.px > 18.4, () => s.pop());
  L.door(29, 11);
}
