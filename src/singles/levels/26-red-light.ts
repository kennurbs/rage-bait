import type { LevelRuntime } from '../../types';
import { redGreen } from '../../helpers';

// red light, green light over a two-tier parkour run. every light lasts at least 1.2 s.
// halfway up the rules flip: move on RED, freeze on GREEN. the saw only moves while you're
// frozen, and the crumbling bridge drops you if a light catches you standing on it.
export default function build(L: LevelRuntime): void {
  L.spawn(2, 15);
  L.text(3, 2.6, 'Move on GREEN. Freeze on RED.');
  const sign = L.texts[L.texts.length - 1];
  L.spike(0, 18, 32, 'up');
  // tier 1 (y 15), heading right
  L.block(0, 15, 6, 1);
  L.block(8, 15, 6, 1);
  L.spike(11.5, 15, 1, 'up');
  L.block(16, 15, 8, 1);
  L.block(25, 12.5, 2, 0.5);
  L.block(28, 10, 4, 1);
  // tier 2 (y 7.5), heading left
  L.block(17, 7.5, 10, 1);
  L.spike(21, 7.5, 1, 'up');
  for (let x = 9; x < 14; x++) L.block(x, 7.5, 1, 1, { crumble: 0.3, fall: 2.5 });
  L.block(4, 7.5, 5, 1);
  L.block(0.5, 5, 3, 1);
  L.door(1.2, 5);

  // the lights. L.go is the colour you may move on; L.lightEnds is when the current light changes
  const setGo = redGreen(L, [1.8, 1.5, 2.0, 1.6], [1.5, 1.8, 1.4, 1.7]);
  L.on(() => L.py < 7.6 && L.px < 27.2, () => { setGo('red'); sign.str = 'Move on RED. Freeze on GREEN.'; });
  // a half-buried saw that only moves while you're frozen
  const saw = L.saw(20, 15, 0.7, { buried: true });
  let dir = 1;
  L.on(() => true, () => {
    if (saw.x >= 22) dir = -1;
    if (saw.x <= 18) dir = 1;
    saw.vx = L.light !== L.go ? dir * 3 : 0;
  }, { repeat: true });
}
