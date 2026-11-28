import { registerMode } from '../helpers';
import { multiMode } from '../multi/mode';
import type { LevelBuild, LevelRuntime, ModeApi, Player } from '../types';

const ROPE = 4.2; // chain length in tiles (special mode)
const CHAIN_LINES = ['you dragged them, didn\'t you', 'til death do you part. so, now.', 'dead weight.'];
const loaders = import.meta.glob<{ default: LevelBuild }>('./levels/*.ts');

export function registerSpecialMode(): void {
  registerMode({
    id: 'special',
    name: 'SPECIAL',
    label: 'SPECIAL (CHAINED)',
    sub: '2 players · trust us',
    players: 2,
    chained: true,
    rope: ROPE,
    strikes: multiMode.strikes,
    hint: 'P1: A/D move, W jump   ·   P2: ←/→ move, ↑ jump',
    endSub: 'and you are STILL chained together.',
    loaders,
    levels: [
      ['01-tethered.ts', 'Tethered'],
      ['02-haul.ts', 'Haul'],
      ['03-counterweight.ts', 'Counterweight'],
      ['04-lift-together.ts', 'Lift Together'],
      ['05-leash.ts', 'Leash'],
      ['06-weight-limit.ts', 'Weight Limit'],
      ['07-up-is-down-together.ts', 'Up Is Down (Together)'],
      ['08-lift-off.ts', 'Lift Off'],
      ['09-crumble-run.ts', 'Crumble Run'],
      ['10-the-end-together.ts', 'The End (Together)'],
      ['11-short-leash.ts', 'Short Leash'],
      ['12-tandem-vault.ts', 'Tandem Vault'],
      ['13-inverse-tether.ts', 'Inverse Tether'],
      ['14-guillotine-run.ts', 'Guillotine Run'],
      ['15-slipknot.ts', 'Slipknot'],
      ['16-fragile-unity.ts', 'Fragile Unity'],
      ['17-twin-hazards.ts', 'Twin Hazards'],
      ['18-the-chasm-swing.ts', 'The Chasm Swing'],
      ['19-chaos-bond.ts', 'Chaos Bond'],
      ['20-eternal-bond.ts', 'Eternal Bond'],
      ['21-tug-of-war.ts', 'Tug of War'],
      ['22-pendulum-pit.ts', 'Pendulum Pit'],
      ['23-chain-ladder.ts', 'Chain Ladder'],
      ['24-anchor-drop.ts', 'Anchor Drop'],
      ['25-bungee-bounce.ts', 'Bungee Bounce'],
      ['26-speed-chain.ts', 'Speed Chain'],
      ['27-snag-alley.ts', 'Snag Alley'],
      ['28-crate-tether.ts', 'Crate Tether'],
      ['29-red-light-chain.ts', 'Red Light Chain'],
      ['30-elevator-snap.ts', 'Elevator Snap'],
      ['31-crusher-chain.ts', 'Crusher Chain'],
      ['32-double-invert.ts', 'Double Invert'],
      ['33-head-haul.ts', 'Head Haul'],
      ['34-glass-chain.ts', 'Glass Chain'],
      ['35-gravity-zigzag.ts', 'Gravity Zigzag'],
      ['36-saw-sandwich-ii.ts', 'Saw Sandwich II'],
      ['37-lag-tether.ts', 'Lag Tether'],
      ['38-flip-chase.ts', 'Flip Chase'],
      ['39-rising-tether.ts', 'Rising Tether'],
      ['40-bound-forever.ts', 'Bound Forever'],
    ],

    onStart(L: LevelRuntime): void {
      if (L.idx === 0) L.banner = { text: 'SURPRISE!', sub: "you're chained together. good luck.", t: 0, life: 2.4 };
    },

    onDoor(L: LevelRuntime): void {
      L.win();
    },

    onKill(L: LevelRuntime, p: Player, api: ModeApi): void {
      multiMode.onKill(L, p, api, CHAIN_LINES);
    },

    onWin: multiMode.onWin,
    drawHud: multiMode.drawHud,

    drawPreview(ctx: CanvasRenderingContext2D, cx: number, rY: number, t: number, api: ModeApi): void {
      const { C, text } = api;
      const wob = Math.sin(t * 5) * 0.12;
      ctx.save();
      ctx.translate(cx, rY + 85);
      ctx.rotate(wob);
      text('?', 0, 0, 96, C.portal);
      ctx.restore();
      for (let k = 0; k < 5; k++) {
        const a = t * 1.5 + k * 1.256;
        ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 6 + k);
        ctx.fillStyle = k % 2 ? C.player : C.spike;
        ctx.fillRect(cx + Math.cos(a) * 70 - 2, rY + 85 + Math.sin(a) * 40 - 2, 4, 4);
      }
      ctx.globalAlpha = 1;
    },
  });
}
