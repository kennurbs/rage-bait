import type { LevelRuntime } from '../../types';

  // Elevator Pitch's bonus room: one platform carries you all the way into the portal. everything
  // on the way pretends it's about to kill you so you'll jump or step off, and that is what kills you.
  function bonus(L: LevelRuntime): void {
    L.blocks = []; L.spikes = []; L.saws = []; L.doors = []; L.texts = []; L.lasers = [];
    L.triggers.length = 0; L.jumpHooks.length = 0; L.timers.length = 0;
    L.banner = { text: 'BONUS ROOM', sub: '', t: 0, life: 1.8 };
    L.spike(0, 18, 32, 'up');
    const P = L.block(1, 16.5, 2.5, 0.5);
    const p = L.player;
    p.x = P.x + 0.85; p.y = P.y - p.h; p.vx = 0; p.vy = 0;
    L.invert = false;
    // decoy: a "safe" ledge with a portal. both fake
    L.text(7.2, 4.6, 'JUMP! →');
    L.block(9, 6.5, 3, 0.5, { solid: false });
    L.door(10, 6.5, { fake: true });
    // a saw at head height that dodges at the last second
    const s1 = L.saw(13.8, 9.55, 0.7);
    L.on(() => P.x + 2.5 > s1.x - 1.5, () => { s1.vy = -14; });
    L.on(() => s1.y <= 6, () => { s1.vy = 0; });
    // a low saw that skims just over your head
    L.saw(17.5, 8.35, 0.7);
    // a laser across the path that cuts out at the last second
    const beam = L.laser(19.6, 0, 0.3, 9.6, { on: 1e9, off: 1 });
    L.on(() => P.x > 16.7, () => { L.lasers.splice(L.lasers.indexOf(beam), 1); L.say('zzt'); });
    // a spiked crusher in the way that lifts just in time
    const K = L.block(24.3, 10.5, 2, 1.5);
    const ks = L.spike(24.3, 12, 2, 'down');
    let lifted = false;
    L.gate(K, 0, -3.5, () => { ks.y = K.y + K.h; return lifted; }, { speed: 16 });
    L.on(() => P.y > 12.9 && P.x + 2.5 > 23.6, () => { lifted = true; });
    L.door(29.4, 7);
    // the ride: [x, y, speed, pause after, what happens on arrival]
    const path: Array<[number, number, number, number, (() => void)?]> = [
      [1, 10, 5, 0.3],
      [21, 10, 4, 0, () => L.say('uh oh')],
      [21, 13, 14, 0.5],
      [27, 13, 4, 1.3, () => { P.pending = true; P.shakeT = 99; L.say('creak...'); L.wait(1.2, () => { P.pending = false; }); }],
      [27, 7, 4, 0.2],
      [31, 7, 3, 0],
    ];
    const go = (i: number): void => {
      if (i >= path.length) return;
      const [x, y, speed, pause, fn] = path[i];
      L.moveBlock(P, x, y, speed);
      L.on(() => P.x === x && P.y === y, () => { if (fn) fn(); L.wait(pause, () => go(i + 1)); });
    };
    go(0);
  }

  // three rides, three betrayals: the lift stops short and drops, the shuttle turns back halfway,
  // and the portal on the top ledge is a fake that kills you. the real way on is the last lift:
  // ride it "into" the ceiling spikes (fake too) up to a bonus room where you must trust the platform.
  export default function build(L: LevelRuntime): void {
    L.spawn(2, 15);
    L.text(3, 5, 'Take the lift. It\'s safe.');
    L.spike(0, 18, 32, 'up');
    L.block(0, 15, 6, 3);
    const lift = L.block(6.5, 15, 2.5, 0.5, { fall: 2.5 });
    L.block(11, 6, 5, 1);                                  // ledge A
    const shuttle = L.block(16.5, 6, 2.5, 0.5);
    L.block(25, 6, 4.5, 1);                                // ledge B
    const lift2 = L.block(29.5, 6, 2.5, 0.5);
    L.block(28.5, -0.5, 3.5, 0.7, { solid: false });       // the ceiling over the last lift... isn't
    L.spike(28.5, 0.2, 3.5, 'down', { fake: true });
    L.block(29.5, 0.8, 2.5, 1, { hidden: true, solid: false });   // shimmer hint: the way to the bonus room
    L.block(27, 2.5, 2.3, 1);                              // ledge C, with the fake portal
    const fakeDoor = L.door(27.2, 2.5, { fake: true });
    const ledgeTrap = L.spike(27, 2.5, 2.3, 'up', { hidden: true });
    L.on(() => L.touch(fakeDoor), () => { ledgeTrap.pop(); L.banner = { text: 'FAKE', sub: '', t: 0, life: 1.6 }; });
    // ride 1: stops short, shakes, drops
    L.on(() => L.player.ground === lift, () => { L.moveBlock(lift, 6.5, 8.5, 3); L.say('going up!'); });
    L.on(() => lift.y <= 8.501, () => { L.say('brb'); L.drop(lift, 0.3); });
    const s1 = L.spike(13.5, 6, 1, 'up', { hidden: true });
    L.on(() => L.py < 6 && L.px > 12 && L.px < 16, () => s1.pop());
    // ride 2: the shuttle heads right, then remembers it forgot something
    L.on(() => L.player.ground === shuttle, () => { L.moveBlock(shuttle, 21, 6, 3.5); L.say('all aboard'); });
    L.on(() => shuttle.x >= 20, () => {
      L.say('oops, forgot something');
      L.wait(0.45, () => L.moveBlock(shuttle, 16.5, 6, 9));
    });
    // ride 3: stops level with the fake portal's ledge and shakes like ride 1 did (step off!)... then
    // carries on straight up through the ceiling
    L.on(() => L.player.ground === lift2, () => { L.moveBlock(lift2, 29.5, 2.5, 2.5); L.say('top floor!'); });
    L.on(() => lift2.y <= 2.501, () => {
      lift2.pending = true; lift2.shakeT = 99; L.say('brb');
      L.wait(0.6, () => { lift2.pending = false; L.moveBlock(lift2, 29.5, -2, 2.5); });
    });
    L.on(() => L.py < 0.3, () => bonus(L));
  }
