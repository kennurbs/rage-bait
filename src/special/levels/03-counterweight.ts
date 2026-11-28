import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(1, 15);
  L.text(2, 6, 'The chain is short. The crate is not chained.');
  L.block(0, 15, 10, 3);
  L.block(10, 17.5, 3, 0.5);
  L.block(13, 15, 19, 3);
  const btn = L.button(10.6, 17.5, 1.6, { color: 'orange' });
  L.crate(4, 15, 1, { mimic: true });
  const crate = L.crate(7, 15);
  L.block(21, 0, 1, 3);
  const gate = L.block(21, 3, 1, 12);
  L.gate(gate, 0, -6, () => btn.down, { speed: 8, closeSpeed: 30, color: 'orange' });
  L.on(() => L.px > 22.5, () => L.wait(0.3, () => { crate.gone = true; L.say('the crate broke'); L.wait(1.8, () => { crate.gone = false; }); }));
  const s = L.spike(26, 15, 1, 'up', { hidden: true });
  L.on(() => L.px > 24.2, () => s.pop());
  L.door(29, 15);
}
