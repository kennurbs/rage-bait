import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 5, 'Too tall for one. Not for two.');
  L.block(0, 15, 14, 3);
  L.block(14, 11, 12, 7);
  for (let x = 26; x < 28; x++) L.block(x, 11, 1, 7, { crumble: 0.12 });
  L.block(28, 11, 4, 7);
  const step = L.block(-3, 12, 3, 0.6);
  const btn = L.button(18, 11, 1.4, { color: 'green' });
  let until = -1;
  L.on(() => btn.down, () => { until = L.t + 1.5; }, { repeat: true });
  L.gate(step, 13, 0, () => L.t < until, { speed: 14, color: 'green' });
  // whoever is up top must not jump while the step is out
  L.onJump((p) => { if (p.y < 11 && L.t < until) { until = -1; L.say('you shook it loose'); } });
  L.on(() => L.all((p) => p.y < 11), () => { L.swap = true; L.say('swapped!'); L.wait(2.5, () => { L.swap = false; }); });
  const s = L.spike(22, 11, 2, 'up', { hidden: true });
  L.on(() => L.py < 11 && L.px > 20.4, () => s.pop());
  const d = L.door(29.4, 11);
  L.on(() => L.near(d, 2.4), () => { L.moveDoor(d, 24.2, 11, 30); L.say('missed me'); });
}
