import type { LevelRuntime } from '../../types';

// the course changes every death: the floor trap, the trap that punishes jumping, and which
// of the two portals is real all swap sides. a saw bobs up and down in the pit.
export default function build(L: LevelRuntime): void {
  const odd = L.deaths % 2 === 1;
  const trapX = odd ? 22 : 9, roofX = odd ? 9 : 22;
  L.spawn(2, 15);
  L.text(3, 5, L.deaths ? 'Same as last time. Promise.' : 'Nothing new here.');
  L.spike(0, 18, 32, 'up');
  L.block(0, 15, 14.5, 3);
  L.block(16, 15, 16, 3);
  // two identical low ceilings. over the jump trap it's real and hangs just above your head, so
  // even a small hop meets its spikes; over the floor trap it's a ghost you can jump through
  L.block(7.5, 11.92, 4, 1, { solid: roofX === 9 });
  L.block(20.5, 11.92, 4, 1, { solid: roofX === 22 });
  const s = L.spike(trapX, 15, 1, 'up', { hidden: true });
  L.on(() => L.px > trapX - 2.4, () => s.pop());
  const roof = L.spike(roofX - 1.5, 12.92, 4, 'down', { hidden: true });
  L.on(() => !L.player.grounded && L.py > 11.9 && L.px > roofX - 1.5 && L.px < roofX + 2.5, () => { roof.pop(); L.say('why jump?'); });
  // the pit saw
  const saw = L.saw(15.25, 14, 0.7);
  L.on(() => true, () => { saw.y = 14 + 3 * Math.sin(L.t * 2.4); }, { repeat: true });
  // two portals, one above the other; the real one swaps with every death. the fake one kills:
  // the low one pops spikes under you, the high one drops you onto a spiked shelf
  L.block(27, 13, 2, 0.5);
  const top = L.block(29.5, 10, 2.5, 1, { fall: 2.5 });
  const high = L.door(30.5, 10, { fake: odd });
  const low = L.door(30.5, 15, { fake: !odd });
  const floorSpikes = L.spike(28.5, 15, 3.5, 'up', { hidden: true });
  const fake = odd ? high : low;
  L.on(() => L.touch(fake), () => {
    L.banner = { text: 'Trolled lol', sub: '', t: 0, color: '#ff3b5c' };
    if (fake === low) floorSpikes.pop();
    else { L.drop(top, 0); L.block(29.5, 12.6, 2.5, 0.4); L.spike(29.5, 12.6, 2.5, 'up'); }
  });
}
