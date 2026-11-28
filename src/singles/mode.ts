import { registerMode } from '../helpers';
import type { LevelBuild, LevelRuntime, ModeApi } from '../types';

const loaders = import.meta.glob<{ default: LevelBuild }>('./levels/*.ts');

export function registerSinglesMode(): void {
  registerMode({
    id: 'single',
    name: 'SINGLE PLAYER',
    sub: 'just you vs. the level',
    players: 1,
    hint: '←/→ or A/D move · SPACE / ↑ / W jump',
    endSub: 'for real this time.',
    loaders,
    levels: [
      ['01-just-walk-right.ts', 'Just Walk Right'],
      ['02-mind-your-step.ts', 'Mind Your Step'],
      ['03-low-ceiling.ts', 'Low Ceiling'],
      ['04-up-is-down.ts', 'Up Is Down'],
      ['05-commitment-issues.ts', 'Commitment Issues'],
      ['06-wrong-way.ts', 'Wrong Way'],
      ['07-safe-spot.ts', 'Safe Spot'],
      ['08-behind-you.ts', 'Behind You'],
      ['09-input-lag.ts', 'Input Lag'],
      ['10-the-end.ts', 'The End'],
      ['11-groundwork.ts', 'Groundwork'],
      ['12-gravity-well.ts', 'Gravity Well'],
      ['13-saw-alley.ts', 'Saw Alley'],
      ['14-flip-flop.ts', 'Flip Flop'],
      ['15-mirror-maze.ts', 'Mirror Maze'],
      ['16-thin-ice.ts', 'Thin Ice'],
      ['17-the-betrayal.ts', 'The Betrayal'],
      ['18-crusher-gauntlet.ts', 'Crusher Gauntlet'],
      ['19-chaos-engine.ts', 'Chaos Engine'],
      ['20-the-reckoning.ts', 'The Reckoning'],
      ['21-leap-of-faith.ts', 'Leap of Faith'],
      ['22-gotta-go-fast.ts', 'Gotta Go Fast'],
      ['23-floor-is-lava.ts', 'Floor Is Lava'],
      ['24-short-hop.ts', 'Short Hop'],
      ['25-nothing-here.ts', 'Nothing Here'],
      ['26-red-light.ts', 'Red Light'],
      ['27-elevator-pitch.ts', 'Elevator Pitch'],
      ['28-deja-vu.ts', 'Deja Vu'],
      ['29-lights-out.ts', 'Lights Out'],
      ['30-the-undoing.ts', 'The Undoing'],
      ['31-laser-tag.ts', 'Laser Tag'],
      ['32-ladder-lie.ts', 'Ladder Lie'],
      ['33-glass-floor.ts', 'Glass Floor'],
      ['34-gravity-pinball.ts', 'Gravity Pinball'],
      ['35-shrink-ray.ts', 'Shrink Ray'],
      ['36-strobe-light.ts', 'Strobe Light'],
      ['37-double-cross.ts', 'Double Cross'],
      ['38-sawtooth.ts', 'Sawtooth'],
      ['39-crumble-tower.ts', 'Crumble Tower'],
      ['40-final-exam.ts', 'Final Exam'],
    ],

    onDoor(L: LevelRuntime): void {
      L.win();
    },

    onKill(L: LevelRuntime, _p, api: ModeApi): void {
      api.game.message = { text: api.pick(api.DEATH_LINES), t: 0 };
      L.wait(0.75, () => api.game.restart());
    },

    onWin(L: LevelRuntime, api: ModeApi): void {
      L.wait(1.0, () => api.game.next());
    },

    drawPreview(ctx: CanvasRenderingContext2D, cx: number, rY: number, t: number, api: ModeApi): void {
      const { TILE, P, drawPlayer } = api;
      const bob = Math.abs(Math.sin(t * 3)) * 0.5;
      const ay = rY + 105;
      const py = ay / TILE;
      ctx.save();
      ctx.translate(cx, ay);
      ctx.scale(1.6, 1.6);
      ctx.translate(-cx, -ay);
      drawPlayer(ctx, { idx: 0, x: cx / TILE - 0.4, y: py - P.h - bob, w: P.w, h: P.h, sx: 1, sy: 1, face: 1 }, { g: 1, invert: false });
      ctx.restore();
    },
  });
}
