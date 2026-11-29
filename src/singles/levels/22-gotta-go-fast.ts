import type { LevelRuntime, Spike } from '../../types';

// three-floor zigzag: 5x speed zones with timed lasers, a normal-speed platform hop,
// then a corridor whose spikes chase you, and a pop-up spike right before the portal
export default function build(L: LevelRuntime): void {
  L.spawn(1.5, 16);
  L.text(0.4, 2.6, 'Gotta go fast.');
  // floor 1 (y 12-16), runs right, 3.5x until x 24
  L.block(0, 16, 32, 2);
  L.laser(6.85, 12, 0.3, 4, { on: 0.8, off: 0.8 });
  L.spike(11.5, 16, 4.5, 'up');
  L.laser(22.85, 12, 0.3, 4, { on: 0.8, off: 0.8, phase: 0.4 });
  L.block(28.5, 13.5, 3.5, 0.5);
  // floor 2 (y 6-11), runs left: normal-speed platforms over spikes, then 3.5x from x 12 to 4.5
  L.block(0, 11, 27, 1);
  L.spike(14, 11, 10, 'up');
  L.block(21, 9.5, 1.5, 0.5);
  L.block(16.5, 9.5, 1.5, 0.5);
  L.laser(19.35, 6, 0.3, 5, { on: 1.1, off: 1.1 });
  L.spike(9, 11, 1, 'up');
  L.laser(6.35, 6, 0.3, 5, { on: 0.7, off: 0.7, phase: 0.35 });
  L.block(1, 8, 2, 0.5);
  // floor 3 (y 0-5): a crawl-height corridor, then the portal
  L.block(4, 5, 28, 1);
  L.block(7, 0, 21, 3.6);
  L.door(30.8, 5);

  const fast = () => (L.py > 12 && L.px < 24) || (L.py > 6 && L.py < 11 && L.px > 4.5 && L.px < 12);
  L.on(() => fast() !== (L.speedMul > 1), () => {
    L.speedMul = fast() ? 3.5 : 1;
    L.say(L.speedMul > 1 ? '3.5x SPEED' : 'normal');
    L.player.vx = Math.max(-8, Math.min(8, L.player.vx)); // don't keep 3.5x momentum
  }, { repeat: true });

  // corridor spikes rise behind you at just under full run speed
  const chase: Spike[] = [];
  for (let x = 7; x < 28; x++) chase.push(L.spike(x, 5, 1, 'up', { hidden: true }));
  L.on(() => L.py < 5 && L.px > 8, () => {
    const t0 = L.t;
    L.on(() => true, () => { const front = 7 + (L.t - t0) * 7.2; for (const s of chase) if (s.x + 1 <= front) s.pop(); }, { repeat: true });
  });
  const last = L.spike(29.5, 5, 1, 'up', { hidden: true });
  L.on(() => L.py < 5 && L.px > 27.5, () => last.pop());
}
