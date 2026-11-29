import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 5, 'Three buttons. Sequential. No repeats.');
  L.block(0, 15, 32, 3);
  let stage = 0;
  const b1 = L.button(5, 15, 1.4, { color: 'green' });
  const b2 = L.button(14, 15, 1.4, { color: 'purple' });
  const b3 = L.button(21, 15, 1.4, { color: 'orange' });
  // pressing wrong order: saw punishes
  const saw1 = L.saw(10, 14.2, 0.75);
  const saw2 = L.saw(18, 14.2, 0.75);
  L.on(() => stage === 0 && b1.down, () => { stage = 1; L.say('1 of 3'); });
  L.on(() => stage === 1 && b2.down, () => { stage = 2; L.say('2 of 3'); });
  L.on(() => stage === 2 && b3.down, () => { stage = 3; L.say('unlocked!'); });
  // out of order triggers saws
  L.on(() => stage === 0 && (b2.down || b3.down), () => { saw1.vx = 8; saw2.vx = 8; L.say('wrong order!'); }, { repeat: true });
  L.on(() => stage === 1 && b3.down, () => { saw2.vx = 8; L.say('skip!'); }, { repeat: true });
  // gate only opens after all 3
  L.block(24, 0, 2, 4);
  const finalGate = L.block(24, 4, 2, 11);
  L.gate(finalGate, 0, -11, () => stage >= 3, { speed: 6, color: 'orange' });
  const sp = L.spike(27.5, 15, 1, 'up', { hidden: true });
  L.on(() => stage >= 3 && L.px > 26, () => sp.pop());
  L.door(29.8, 15);
}
