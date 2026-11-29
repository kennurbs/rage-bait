import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(8, 15);
  L.text(3, 5, 'Crates everywhere. Only one matters.');
  L.block(0, 11, 6, 7); L.block(6, 15, 26, 3);
  // two crates: one mimic, one real, and room to manoeuvre
  L.crate(1, 11, 1, { mimic: true });
  const realCrate = L.crate(4, 11);
  const btn = L.button(14, 15, 2.4, { color: 'orange' });
  const cage = [L.block(27, 10, 4.5, 0.5), L.block(27, 10.5, 0.5, 4.5), L.block(31, 10.5, 0.5, 4.5)];
  cage.forEach(c => L.gate(c, 0, -7, () => btn.down, { speed: 3, closeSpeed: 20, color: 'orange' }));
  L.on(() => L.players.some(p => p.done), () => L.wait(0.4, () => { realCrate.gone = true; L.say('crate broke'); L.wait(1.5, () => { realCrate.gone = false; }); }));
  const sp = L.spike(21, 15, 2, 'up', { hidden: true });
  L.on(() => realCrate.y > 13.5, () => sp.pop());
  L.door(28.65, 15);
}
