import type { Block, LevelRuntime } from '../../types';

// the brutal climb up top leads to a fake portal; of the three "death holes" by spawn, the middle one
// drops you into a bonus room with the real one
export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  // three identical holes over lava; only the middle one is a way through
  L.block(0, 15, 3.5, 3);
  L.block(5.5, 15, 1.5, 3);
  L.block(9, 15, 1.5, 3);
  L.block(12, 15, 20, 3);
  L.spike(0, 18, 12, 'up');
  // fall through the middle hole: wipe the level and drop in from the top of an empty room
  L.on(() => L.py > 16.5 && L.px > 7 && L.px < 9, () => {
    L.blocks = []; L.spikes = []; L.saws = []; L.doors = []; L.texts = [];
    L.triggers.length = 0; L.jumpHooks.length = 0;
    L.player.y = -1;
    L.block(0, 15, 32, 3);
    L.text(9, 6, 'Reverse REVERSE Psychology???');
    L.door(24, 15);
    L.shake(0.3, 0.3);
  });

  // the decoy climb
  L.spike(12, 15, 20, 'up');
  const step = L.block(12, 12.5, 2, 0.6);
  const lift1 = L.block(15, 10, 2, 0.6);
  L.block(22, 8, 2, 0.6);
  const lift2 = L.block(25, 8.5, 1.5, 0.6);
  const top = L.block(27.5, 4, 4.5, 1);
  const fake = L.door(29.5, 4, { fake: true });
  const shuttle = (b: Block, x2: number, y2: number, speed: number): void => {
    const a: [number, number] = [b.x, b.y], z: [number, number] = [x2, y2];
    let to = z;
    L.moveBlock(b, to[0], to[1], speed);
    L.on(() => b.x === to[0] && b.y === to[1], () => { to = to === z ? a : z; L.moveBlock(b, to[0], to[1], speed); }, { repeat: true });
  };
  shuttle(lift1, 19.5, 10, 3);
  shuttle(lift2, 25, 5, 2.5);
  // two saws orbiting the platform route in opposite directions
  const orbit = (cx: number, cy: number, r: number, w: number): void => {
    const s = L.saw(cx, cy, 0.7);
    L.on(() => true, () => { s.x = cx + r * Math.cos(L.t * w); s.y = cy + r * Math.sin(L.t * w); }, { repeat: true });
  };
  orbit(18, 7.5, 2.4, 1.6);
  orbit(24.5, 4.5, 1.8, -2.1);
  // hidden spikes pop wherever your jump is headed to land
  const traps = [[12, 12.5], [13, 12.5], [22, 8], [23, 8], [28, 4], [31, 4]].map(([x, y]) => L.spike(x, y, 1, 'up', { hidden: true }));
  L.onJump((p) => {
    const tx = L.px + p.vx * 0.6;
    const s = traps.filter((t) => t.target === 0 && t.y > L.py && Math.abs(t.x + 0.5 - tx) < 1)
      .sort((a, b) => Math.abs(a.x + 0.5 - tx) - Math.abs(b.x + 0.5 - tx))[0];
    if (s) s.pop();
  });
  // the first one also pops when you just stand on its tile
  L.on(() => L.player.ground === step && L.player.x < 13 && L.player.x + L.player.w > 12, () => traps[0].pop());
  L.on(() => L.touch(fake), () => {
    L.fakeWin();
    L.wait(0.9, () => { L.drop(top, 0); L.banner = { text: 'NOPE', sub: '', t: 0 }; });
  });
}
