"use strict";
(() => {
    'use strict';
    registerMode({
        id: 'single',
        name: 'SINGLE PLAYER',
        sub: 'just you vs. the level',
        players: 1,
        hint: '←/→ or A/D move · SPACE / ↑ / W jump',
        endSub: 'for real this time.',
        dir: 'js/singles/levels',
        levels: [
            ['01-just-walk-right.js', 'Just Walk Right'],
            ['02-mind-your-step.js', 'Mind Your Step'],
            ['03-low-ceiling.js', 'Low Ceiling'],
            ['04-up-is-down.js', 'Up Is Down'],
            ['05-commitment-issues.js', 'Commitment Issues'],
            ['06-wrong-way.js', 'Wrong Way'],
            ['07-safe-spot.js', 'Safe Spot'],
            ['08-behind-you.js', 'Behind You'],
            ['09-input-lag.js', 'Input Lag'],
            ['10-the-end.js', 'The End'],
            ['11-groundwork.js', 'Groundwork'],
            ['12-gravity-well.js', 'Gravity Well'],
            ['13-saw-alley.js', 'Saw Alley'],
            ['14-flip-flop.js', 'Flip Flop'],
            ['15-mirror-maze.js', 'Mirror Maze'],
            ['16-thin-ice.js', 'Thin Ice'],
            ['17-the-betrayal.js', 'The Betrayal'],
            ['18-crusher-gauntlet.js', 'Crusher Gauntlet'],
            ['19-chaos-engine.js', 'Chaos Engine'],
            ['20-the-reckoning.js', 'The Reckoning'],
            ['21-leap-of-faith.js', 'Leap of Faith'],
            ['22-gotta-go-fast.js', 'Gotta Go Fast'],
            ['23-floor-is-lava.js', 'Floor Is Lava'],
            ['24-short-hop.js', 'Short Hop'],
            ['25-nothing-here.js', 'Nothing Here'],
            ['26-red-light.js', 'Red Light'],
            ['27-elevator-pitch.js', 'Elevator Pitch'],
            ['28-deja-vu.js', 'Deja Vu'],
            ['29-lights-out.js', 'Lights Out'],
            ['30-the-undoing.js', 'The Undoing'],
            ['31-laser-tag.js', 'Laser Tag'],
            ['32-ladder-lie.js', 'Ladder Lie'],
            ['33-glass-floor.js', 'Glass Floor'],
            ['34-gravity-pinball.js', 'Gravity Pinball'],
            ['35-shrink-ray.js', 'Shrink Ray'],
            ['36-strobe-light.js', 'Strobe Light'],
            ['37-double-cross.js', 'Double Cross'],
            ['38-sawtooth.js', 'Sawtooth'],
            ['39-crumble-tower.js', 'Crumble Tower'],
            ['40-final-exam.js', 'Final Exam'],
        ],
        onDoor(L) {
            L.win();
        },
        onKill(L, _p, api) {
            api.game.message = { text: api.pick(api.DEATH_LINES), t: 0 };
            L.wait(0.75, () => api.game.restart());
        },
        onWin(L, api) {
            L.wait(1.0, () => api.game.next());
        },
        drawPreview(ctx, cx, rY, t, api) {
            const { TILE, P, drawPlayer } = api;
            const bob = Math.abs(Math.sin(t * 3)) * 0.5;
            const ay = rY + 105;
            const py = ay / TILE;
            ctx.save();
            ctx.translate(cx, ay);
            ctx.scale(1.6, 1.6);
            ctx.translate(-cx, -ay);
            drawPlayer({ idx: 0, x: cx / TILE - 0.4, y: py - P.h - bob, w: P.w, h: P.h, sx: 1, sy: 1, face: 1 }, { g: 1, invert: false });
            ctx.restore();
        },
    });
})();
