import { registerMode } from '../helpers';
import type { GameMode, LevelBuild, LevelRenderState, LevelRuntime, ModeApi, Player } from '../types';

const STRIKES = 3; // deaths in one level (2-player modes) before you get sent back
const TEAM_LINES = [
  'blame your partner.', 'teamwork makes the dream... die.', 'friendship ended.',
  'who was that?', 'that was NOT a team effort.', 'you both lose. together.',
];
// {v} = victim, {o} = the other player
const BLAME_LINES = [
  '{o}, this is on you.', '{v} is the weak link.', '{o} saw that coming.', '{v} trusted {o}. mistake.',
  'carried by {o}? not today.', '{v} needs a new partner.', '{o} is typing an apology...',
];
const MOCK_LINES = [
  '{l} died {n} times. {w} did the work.', '{w} carried. {l} was luggage.', '{l}: {n} deaths. legendary.',
  '{l} should hold the controller the right way up.', '{w} would like a refund on {l}.',
];

const loaders = import.meta.glob<{ default: LevelBuild }>('./levels/*.ts');

export const multiMode: GameMode = {
  id: 'multi',
  name: 'MULTIPLAYER',
  sub: '2 players · one keyboard',
  players: 2,
  strikes: STRIKES,
  hint: 'P1: A/D move, W jump   ·   P2: ←/→ move, ↑ jump',
  endSub: 'together. somehow.',
  loaders,
  levels: [
    ['01-hold-the-door.ts', 'Hold The Door'],
    ['02-boost.ts', 'Boost'],
    ['03-angry-plate.ts', 'Angry Plate'],
    ['04-two-keys.ts', 'Two Keys'],
    ['05-going-up.ts', 'Going Up'],
    ['06-two-lanes.ts', 'Two Lanes'],
    ['07-weight-limit.ts', 'Weight Limit'],
    ['08-swap-meet.ts', 'Swap Meet'],
    ['09-crate-expectations.ts', 'Crate Expectations'],
    ['10-trust-issues.ts', 'Trust Issues'],
    ['11-hot-potato.ts', 'Hot Potato'],
    ['12-switcheroo.ts', 'Switcheroo'],
    ['13-chain-reaction.ts', 'Chain Reaction'],
    ['14-gravity-split.ts', 'Gravity Split'],
    ['15-detonator.ts', 'Detonator'],
    ['16-the-see-saw.ts', 'The See-Saw'],
    ['17-mimic-city.ts', 'Mimic City'],
    ['18-rope-a-dope.ts', 'Rope-a-Dope'],
    ['19-the-big-push.ts', 'The Big Push'],
    ['20-no-way-out.ts', 'No Way Out'],
    ['21-laser-gate.ts', 'Laser Gate'],
    ['22-ladder-boost.ts', 'Ladder Boost'],
    ['23-crate-relay.ts', 'Crate Relay'],
    ['24-double-lift.ts', 'Double Lift'],
    ['25-speed-trap.ts', 'Speed Trap'],
    ['26-mirror-twins.ts', 'Mirror Twins'],
    ['27-ceiling-walk.ts', 'Ceiling Walk'],
    ['28-false-floor.ts', 'False Floor'],
    ['29-crusher-tag.ts', 'Crusher Tag'],
    ['30-red-light-duo.ts', 'Red Light Duo'],
    ['31-swap-elevator.ts', 'Swap Elevator'],
    ['32-mimic-gauntlet.ts', 'Mimic Gauntlet'],
    ['33-headstack-hotel.ts', 'Headstack Hotel'],
    ['34-lag-swap.ts', 'Lag Swap'],
    ['35-split-lanes-ii.ts', 'Split Lanes II'],
    ['36-bridge-collapse.ts', 'Bridge Collapse'],
    ['37-trapdoor-relay.ts', 'Trapdoor Relay'],
    ['38-fakeout-plaza.ts', 'Fakeout Plaza'],
    ['39-twin-saws.ts', 'Twin Saws'],
    ['40-co-op-finale.ts', 'Co-op Finale'],
  ],

  onDoor(L: LevelRuntime, p: Player, api: ModeApi): void {
    p.done = true;
    api.sfx.reveal();
    api.burst(p.x + p.w / 2, p.y + p.h / 2, api.SKINS[p.idx].main, 20, 7);
    L.cur = p;
    L.say('in!');
    if (!L.firstActive()) L.win();
  },

  onKill(L: LevelRuntime, p: Player, api: ModeApi, extraLines?: readonly string[]): void {
    const { SKINS, DEATH_LINES, pick, save, persist, game } = api;
    const v = SKINS[p.idx].name;
    const o = SKINS[1 - p.idx].name;
    save.shame[L.mode.id][p.idx]++;
    persist();
    game.runDeaths[p.idx]++;
    game.strikes++;
    const r = Math.random();
    const line = r < 0.4
      ? pick(BLAME_LINES).replace(/\{v\}/g, v).replace(/\{o\}/g, o)
      : `${v}: ${pick(extraLines && r < 0.7 ? extraLines : r < 0.85 ? TEAM_LINES : DEATH_LINES)}`;
    game.message = { text: line, t: 0 };
    if (game.strikes >= STRIKES) L.wait(0.9, () => game.strikeOut(STRIKES));
    else L.wait(0.75, () => game.restart());
  },

  onWin(L: LevelRuntime, api: ModeApi): void {
    const { SKINS, pick, game } = api;
    const [d0, d1] = game.runDeaths;
    if (L.banner) {
      if (d0 !== d1) {
        const li = d0 > d1 ? 0 : 1;
        L.banner.sub = pick(MOCK_LINES)
          .replace(/\{l\}/g, SKINS[li].name)
          .replace(/\{w\}/g, SKINS[1 - li].name)
          .replace(/\{n\}/g, String(Math.max(d0, d1)));
      } else if (d0 > 0) {
        L.banner.sub = `${d0} deaths each. equally bad.`;
      } else {
        L.banner.sub = 'first try?? suspicious.';
      }
    }
    L.wait(1.8, () => game.next());
  },

  drawHud(L: LevelRuntime, _ctx: CanvasRenderingContext2D, api: ModeApi): void {
    const { VW, C, text, save, game } = api;
    const sh = save.shame[L.mode.id];
    text(`${L.mode.label || L.mode.name}   strikes ${'✕'.repeat(game.strikes)}${'·'.repeat(Math.max(0, STRIKES - game.strikes))}`, VW / 2, 14, 12, C.portal);
    text(`shame: PINK ${sh[0]} · BLUE ${sh[1]}`, VW / 2, 28, 11, C.text, 'center', 'normal');
  },

  drawPreview(ctx: CanvasRenderingContext2D, cx: number, rY: number, t: number, api: ModeApi): void {
    const { TILE, P, drawPlayer } = api;
    const bob = (k: number): number => Math.abs(Math.sin(t * 3 + k)) * 0.5;
    const ay = rY + 105;
    const py = ay / TILE;
    const fakeL: LevelRenderState = { g: 1, invert: false };
    ctx.save();
    ctx.translate(cx, ay);
    ctx.scale(1.6, 1.6);
    ctx.translate(-cx, -ay);
    drawPlayer(ctx, { idx: 0, x: cx / TILE - 1.2, y: py - P.h - bob(0), w: P.w, h: P.h, sx: 1, sy: 1, face: 1 }, fakeL);
    drawPlayer(ctx, { idx: 1, x: cx / TILE + 0.4, y: py - P.h - bob(1.5), w: P.w, h: P.h, sx: 1, sy: 1, face: -1 }, fakeL);
    ctx.restore();
  },
};

export function registerMultiMode(): void {
  registerMode(multiMode);
}
