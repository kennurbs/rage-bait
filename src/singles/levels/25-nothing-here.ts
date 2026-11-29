import type { LevelRuntime } from '../../types';

// "Nothing Here", backwards. walking is safe and jumping kills... until the last obstacle, a real
// spike strip you have to jump. then the portal runs back to the start, the strip retracts,
// fresh (fake) spikes rise for the walk back, and jumping kills again.
export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 5, 'Just walk. Seriously.');
  L.text(12, 7, 'jump for a surprise');
  L.block(0, 15, 14, 3);
  L.block(14, 15, 3, 3, { hidden: true });               // the "pit" has an invisible floor
  L.block(17, 15, 15, 3);
  L.spike(0, 18, 32, 'up');
  L.spike(6, 15, 1.5, 'up', { fake: true });
  L.spike(20, 15, 1, 'up', { fake: true });
  const crusher = L.block(2.5, 8, 2, 3);
  L.drop(crusher, 1e9);                                  // shakes forever, never falls
  for (const [lo, hi, f] of [[8, 12, 1.1], [18, 23, 1.7]]) {
    const saw = L.saw(lo, 12.6, 0.7);
    L.on(() => true, () => { saw.x = lo + (hi - lo) * (0.5 + 0.5 * Math.sin(L.t * f)); }, { repeat: true });
  }
  // the one jump you need: a real strip right before the portal
  const real = L.spike(26.5, 15, 1, 'up');
  const door = L.door(29.5, 15);
  let back = false;
  const floor = L.spike(0, 15, 32, 'up', { hidden: true });
  L.onJump(() => { if (back || L.px < 24) L.wait(0.3, () => { floor.pop(); L.say('told you'); }); });
  L.on(() => L.px > 27.3, () => {
    back = true;
    L.moveDoor(door, 1.2, 15, 40);
    real.hide();
    for (const [x, w] of [[3, 1.5], [10, 1], [22, 1.5]]) L.spike(x, 15, w, 'up', { fake: true, hidden: true }).pop();
  });
}
