import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 5, 'Everything. All at once. Final level.');
  L.block(0, 15, 6, 3);
  // gravity flip zone
  L.block(0, 0, 6, 3);
  L.pad(4, 15, 2, -1);
  L.block(6, 0, 4, 3);
  L.pad(8, 3, 2, 1);
  // solid landing + crumble section
  L.block(9, 15, 4, 3);
  for (let x = 13; x < 18; x++) L.block(x, 15, 1, 1, { crumble: 0.22 });
  L.block(18, 15, 4, 3);
  // inverted controls hit on landing before the crumble stretch, cleared on solid ground after
  L.on(() => L.px > 10.5, () => { L.invert = true; L.say('and inverted'); });
  L.on(() => L.px > 18.4, () => { L.invert = false; L.say('you\'re welcome'); });
  // crusher: narrower, telegraphed, single trigger, sits over the island
  const crush = L.block(19, 0, 3, 7);
  let slamAt = -1, slamUntil = -1;
  L.on(() => L.px > 17.5, () => { slamAt = L.t + 0.7; slamUntil = slamAt + 0.6; });
  L.gate(crush, 0, 8, () => L.t >= slamAt && L.t < slamUntil, { speed: 30, closeSpeed: 6 });
  // lag for the final stretch
  L.block(22, 15, 10, 3);
  L.on(() => L.px > 22, () => { L.jumpDelay = 0.2; L.say('lag!'); });
  // dual saws (saw sandwich)
  const saw1 = L.saw(-2, 14.2, 0.75);
  const saw2 = L.saw(34, 14.2, 0.75);
  L.on(() => L.px > 8, () => { saw1.vx = 7; });
  L.on(() => L.px > 20, () => { saw2.vx = -7; });
  // single door that runs away to an elevated platform
  const portal = L.door(28, 15);
  L.block(25, 13, 2.5, 1, { hidden: true });
  L.block(28, 11, 2.5, 1, { hidden: true });
  L.block(29, 9.5, 3, 1);
  L.on(() => L.near(portal, 2.2), () => {
    L.moveDoor(portal, 29.5, 9.5, 14);
    L.say('not so fast');
  });
  L.on(() => L.px > 26, () => { L.jumpDelay = 0; });
}
