import type { LevelRuntime } from '../../types';

export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(2, 5, 'Blue plates call the lift.');
  L.block(0, 15, 32, 3);
  L.block(16, 6.4, 13, 1);
  L.block(16, 7.4, 1, 7.6);
  const lift = L.block(12, 14.4, 3, 0.6);
  const b1 = L.button(5, 15, 1.4, { color: 'blue' }), b2 = L.button(22, 6.4, 1.4, { color: 'blue' });
  let hic = -1;
  L.gate(lift, 0, -8, () => L.t >= hic && (b1.down || b2.down), { speed: 4, color: 'blue' });
  L.on(() => lift.y < 10, () => { hic = L.t + 0.8; L.say('oops'); });
  // jumping on the shelf while your partner rides makes the lift slip
  L.onJump((p) => { if (p.y < 7.5 && L.players.some((q) => q !== p && q.ground === lift)) { hic = L.t + 0.5; L.say('you rocked the lift'); } });
  const s = L.spike(17, 6.4, 2, 'up', { hidden: true });
  L.on(() => L.py < 7 && L.px > 12 && L.px < 15.5, () => s.pop());
  const d = L.door(26, 6.4);
  L.on(() => L.near(d, 2.6), () => {
    L.moveDoor(d, 23, 15, 30); L.say('down here now');
    L.flipView(); L.wait(3, () => L.flipView(false));
  });
}
