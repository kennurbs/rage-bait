import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(11, 15);
  L.text(10, 5, 'Something heavy would help.');
  L.block(0, 11, 8, 7);
  L.block(8, 15, 24, 3);
  const crate = L.crate(3, 11);
  L.crate(6, 11, 1, { mimic: true });
  const btn = L.button(8.1, 15, 2.4, { color: 'orange' });
  const cage = [L.block(24, 10.5, 4.5, 0.5), L.block(24, 11, 0.5, 4), L.block(28, 11, 0.5, 4)];
  cage.forEach((c) => L.gate(c, 0, -7, () => btn.down, { speed: 3, closeSpeed: 20, color: 'orange' }));
  const s = L.spike(20, 15, 2, 'up', { hidden: true });
  L.on(() => crate.y > 13.5, () => s.pop());
  // the moment one of you is in, the crate gives up briefly (restores so partner can't softlock)
  L.on(() => L.players.some((p) => p.done), () => L.wait(0.4, () => { crate.gone = true; L.say('crate broke'); L.wait(1.5, () => { crate.gone = false; }); }));
  L.door(25.65, 15);
}
