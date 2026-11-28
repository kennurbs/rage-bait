import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 5, 'Press it, then hop on. Both of you.');
  L.block(0, 15, 32, 3);
  L.block(18, 6, 14, 1);
  L.block(18, 7, 1, 8);
  L.block(11, 3.5, 7, 1);
  L.spike(11, 4.5, 7, 'down');
  const pillar = L.block(15, 14.4, 3, 0.6);
  const btn = L.button(8, 15, 1.4, { color: 'green' });
  const lie = L.spike(15, 14.4, 3, 'up', { hidden: true });
  // the first press is a lie: spikes on the pillar. Press again for real.
  let presses = 0, goAt: number | null = null, hic = -1, was = false;
  L.on(() => { const fire = btn.down && !was; was = btn.down; return fire; }, () => {
    presses++;
    if (presses === 1) { lie.pop(); L.say('psych'); L.wait(1.5, () => lie.hide()); }
    else if (goAt === null) { goAt = L.t + 1.4; L.say('hop on!'); }
  }, { repeat: true });
  L.on(() => pillar.y < 10, () => { hic = L.t + 0.6; L.say('almost'); });
  L.gate(pillar, 0, -8.4, () => { lie.y = pillar.y; return goAt !== null && L.t >= goAt && L.t >= hic; }, { speed: 3.5, color: 'green' });
  const s = L.spike(22, 6, 2, 'up', { hidden: true });
  L.on(() => L.py < 7 && L.px > 19.5, () => s.pop());
  L.door(29, 6);
}
