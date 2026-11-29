import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 6, 'One holds the plate. One goes through.');
  L.block(0, 15, 32, 3);
  L.block(19, 0, 2, 3);
  const gate = L.block(19, 3, 2, 12);
  const a = L.button(13, 15, 1.4), b = L.button(25, 15, 1.4);
  L.gate(gate, 0, -6, () => a.down || b.down || L.players.some((p) => p.done), { speed: 10, closeSpeed: 30, color: 'orange' });
  const s = L.spike(22, 15, 2, 'up', { hidden: true });
  L.on(() => L.px > 20.6, () => s.pop());
  const d = L.door(29, 15);
  const s2 = L.spike(10.5, 15, 1, 'up', { hidden: true });
  L.on(() => L.near(d, 2.6), () => {
    L.moveDoor(d, 8, 15, 35); L.say('wrong side lol');
    L.wait(0.6, () => L.mirror());
    L.on(() => L.px < 12.5, () => s2.pop());
  });
}
