import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 6, 'Keep moving. Ice won\'t hold forever.');
  L.block(0, 15, 4, 3);
  // crumble bridge with fair reaction time and safe resting island
  for (let x = 4; x < 14; x++) L.block(x, 15, 1, 1, { crumble: 0.16 });
  L.block(14, 15, 2, 3); // safe island
  for (let x = 16; x < 26; x++) L.block(x, 15, 1, 1, { crumble: 0.16 });
  L.block(26, 15, 6, 3);
  // spikes below the bridge
  L.block(4, 17, 10, 1); L.block(16, 17, 10, 1);
  L.spike(4, 17, 10, 'up'); L.spike(16, 17, 10, 'up');
  // crusher with warning telegraph before dropping
  const crusher = L.block(9, 0, 4, 7);
  L.on(() => L.px > 8, () => L.drop(crusher, 0.4, { land: true }));
  // gentle saw from behind instead of a surprise head-on saw
  const saw = L.saw(-2, 14.2, 0.75);
  L.on(() => L.px > 15, () => { saw.vx = 5; });
  const sp = L.spike(29, 15, 1, 'up', { hidden: true });
  L.on(() => L.px > 27.5, () => sp.pop());
  L.door(30, 15);
}
