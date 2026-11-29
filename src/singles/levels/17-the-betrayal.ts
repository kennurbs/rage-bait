import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 6, 'The flag saves you. Trust the flag.');
  L.block(0, 15, 10, 3);
  L.block(22, 15, 10, 3);
  // a "checkpoint" flag that is EVIL
  const f = L.flag(16, 15);
  // big gap that opens up
  const bridge = L.block(10, 15, 12, 3);
  L.on(() => L.player.grounded && Math.abs(L.px - 16.5) < 1.3, () => {
    f.evil = true;
    L.say('checkpoint saved!');
    L.wait(0.3, () => L.drop(bridge, 0));
  });
  // spikes hidden everywhere
  const s1 = L.spike(5, 15, 3, 'up', { hidden: true });
  const s2 = L.spike(22, 15, 4, 'up', { hidden: true });
  L.on(() => L.px > 3.5, () => s1.pop());
  L.on(() => L.px > 20.5, () => s2.pop());
  // door is a fake, real one is behind a hidden block
  const fake = L.door(28, 15, { fake: true });
  L.block(21, 13.5, 2, 1, { hidden: true });
  L.block(25, 12, 2, 1, { hidden: true });
  L.door(25, 12);
  L.on(() => L.touch(fake), () => {
    L.fakeWin();
    L.wait(1.2, () => { L.banner = { text: 'JK', sub: 'jump to the hidden platform', t: 0, life: 1.8 }; });
  });
}
