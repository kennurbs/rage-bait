import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(9, 15); L.spawn2(22, 15);
  L.text(9, 5, 'Both plates. Same time.');
  L.block(0, 15, 6, 3);
  L.block(6, 15, 1, 3, { crumble: 0.15 }); L.block(7, 15, 1, 3, { crumble: 0.15 });
  L.block(8, 15, 16, 3);
  L.block(24, 15, 1, 3, { crumble: 0.15 }); L.block(25, 15, 1, 3, { crumble: 0.15 });
  L.block(26, 15, 6, 3);
  const a = L.button(2.5, 15, 1.4, { color: 'purple' }), b = L.button(28, 15, 1.4, { color: 'purple' });
  let open = false;
  const cage = [L.block(13.5, 10.5, 4.5, 0.5), L.block(13.5, 11, 0.5, 4), L.block(17.5, 11, 0.5, 4)];
  cage.forEach((c) => L.gate(c, 0, -7, () => open, { speed: 8, color: 'purple' }));
  const sa = L.spike(1, 15, 4, 'up', { hidden: true }), sb = L.spike(27, 15, 4, 'up', { hidden: true });
  L.on(() => a.down && b.down, () => { open = true; L.say('unlocked. now run.'); L.wait(0.5, () => { sa.pop(); sb.pop(); }); });
  // one plate alone for too long: a saw drops on the slacker
  L.on(() => !open && (a.held > 1 || b.held > 1) && !(a.down && b.down), () => {
    const slacker = L.players.find((p) => !(a.down && Math.abs(p.x + 0.4 - 3.2) < 1) && !(b.down && Math.abs(p.x + 0.4 - 28.7) < 1));
    if (slacker) { const sw = L.saw(slacker.x + 0.4, -1, 0.8); sw.vy = 16; L.say('too slow'); }
  });
  L.on(() => open && Math.abs(L.px - 15.75) < 3.2, () => L.swapPlaces());
  L.door(15.15, 15);
}
