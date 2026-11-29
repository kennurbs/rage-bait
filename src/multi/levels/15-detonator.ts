import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 5, 'Hold it too long and it blows.');
  L.block(0, 15, 32, 3);
  // three buttons that explode (spawn saws) if held more than 1.5 s
  const b1 = L.button(7, 15, 1.4, { color: 'red' });
  const b2 = L.button(16, 15, 1.4, { color: 'red' });
  const b3 = L.button(25, 15, 1.4, { color: 'red' });
  // gates require short taps
  L.block(11, 0, 2, 4);
  const g1 = L.block(11, 4, 2, 11);
  L.block(20, 0, 2, 4);
  const g2 = L.block(20, 4, 2, 11);
  L.gate(g1, 0, -5, () => b1.down || b2.down || L.players.some((p) => p.done), { speed: 12, closeSpeed: 10, color: 'red' });
  L.gate(g2, 0, -5, () => b2.down || b3.down || L.players.some((p) => p.done), { speed: 12, closeSpeed: 10, color: 'red' });
  // overheld: a saw spawns
  let saw1 = false, saw2 = false, saw3 = false;
  L.on(() => !saw1 && b1.held > 2.0, () => { saw1 = true; const s = L.saw(7, -1, 0.7); s.vy = 12; L.say('held too long!'); });
  L.on(() => !saw2 && b2.held > 2.0, () => { saw2 = true; const s = L.saw(16, -1, 0.7); s.vy = 12; L.say('release!'); });
  L.on(() => !saw3 && b3.held > 2.0, () => { saw3 = true; const s = L.saw(25, -1, 0.7); s.vy = 12; L.say('oops'); });
  const sp = L.spike(29, 15, 1, 'up', { hidden: true });
  L.on(() => L.px > 27.5, () => sp.pop());
  L.door(30, 15);
}
