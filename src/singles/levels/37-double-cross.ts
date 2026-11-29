import type { LevelRuntime } from '../../types';
import { retract } from '../../helpers';

// shifts on every death: which crusher falls, which mobs guard the hall, which debuff hits, and which portal is real.
export default function build(L: LevelRuntime): void {
  const odd = L.deaths % 2 === 1;
  L.spawn(2, 15);
  L.text(3, 4.5, odd ? 'Different guards this time?' : 'Same hall. Worse company.');
  L.block(0, 15, 32, 3);
  const c1 = L.block(9, 0, 3, 8), c2 = L.block(19, 0, 3, 8);
  const [real, fake] = odd ? [c2, c1] : [c1, c2];
  L.on(() => L.px > real.x - 1.5, () => L.drop(real, 0.45, { land: true }));
  retract(L, real);
  L.drop(fake, 1e9);
  L.block(14, 11.2, 3, 0.6);
  L.mob(odd ? 'goblin' : 'slime', 6.8, 15, { minX: 4.8, maxX: 8.8 });
  L.mob(odd ? 'slime' : 'goblin', 15.2, 15, { minX: 12.2, maxX: 18.8 });
  L.mob('archer', 15.1, 11.2, { dir: -1, fireRate: 1.4, aggro: 13 });
  L.on(() => L.px > 14.5, () => { if (odd) L.jumpDelay = 0.16; else L.invert = true; });
  L.on(() => L.px > 22.5, () => { L.invert = false; L.jumpDelay = 0; });
  L.block(25, 13.2, 2.5, 0.5);
  const ledge = L.block(28, 11.5, 4, 0.6);
  const hi = L.door(29, 11.5, { fake: odd }), lo = L.door(29, 15, { fake: !odd });
  const bad = L.spike(28.3, 15, 3.5, 'up', { hidden: true });
  L.on(() => L.touch(odd ? hi : lo), () => {
    bad.pop(); if (odd) L.drop(ledge, 0);
    L.banner = { text: 'Trolled lol', sub: '', t: 0, color: '#ff3b5c' };
  });
}
