"use strict";
(() => {
    'use strict';
    const ROPE = 4.2; // chain length in tiles (special mode)
    const CHAIN_LINES = ['you dragged them, didn\'t you', 'til death do you part. so, now.', 'dead weight.'];
    const snagPt = { x: 0, y: 0, w: 0.1, h: 0.1 };
    const base = window.GAME_MODE_MAP.multi;
    // Special mode: keep the two players within ROPE of each other. Whoever stands on solid
    // ground is the heavier anchor, and a player dangling from an anchored partner may jump.
    function chain(L, api) {
        const [a, b] = L.players;
        a.taut = b.taut = false;
        if (a.dead || b.dead)
            return;
        const ax = a.x + a.w / 2;
        const ay = a.y + a.h / 2;
        const bx = b.x + b.w / 2;
        const by = b.y + b.h / 2;
        const dx = bx - ax;
        const dy = by - ay;
        const d = Math.hypot(dx, dy);
        snagCheck(L, ax, ay, bx, by, api);
        if (d <= L.rope || d === 0)
            return;
        const nx = dx / d;
        const ny = dy / d;
        const ex = d - L.rope;
        let wa = a.grounded ? 0.2 : 1;
        let wb = b.grounded ? 0.2 : 1;
        const sum = wa + wb;
        wa /= sum;
        wb /= sum;
        a.x += nx * ex * wa;
        a.y += ny * ex * wa;
        b.x -= nx * ex * wb;
        b.y -= ny * ex * wb;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel > 0) {
            a.vx += nx * rel * wa;
            a.vy += ny * rel * wa;
            b.vx -= nx * rel * wb;
            b.vy -= ny * rel * wb;
        }
        a.taut = b.taut = true;
        unstick(L, a, api);
        unstick(L, b, api);
        if (!a.grounded && b.grounded)
            a.hang = api.P.coyote;
        if (!b.grounded && a.grounded)
            b.hang = api.P.coyote;
    }
    // the chain catches on popped spikes and saws: both players get yanked toward each other
    function snagCheck(L, ax, ay, bx, by, api) {
        if (L.t < L.snagT)
            return;
        const { C, overlap, spikeBox, sfx, burst, rumble } = api;
        for (let i = 1; i < 10; i++) {
            const x = ax + ((bx - ax) * i) / 10;
            const y = ay + ((by - ay) * i) / 10;
            snagPt.x = x - 0.05;
            snagPt.y = y - 0.05;
            let hit = false;
            for (let j = 0; j < L.spikes.length; j++) {
                const s = L.spikes[j];
                if (!s.fake && s.out > 0.6 && overlap(snagPt, spikeBox(s))) {
                    hit = true;
                    break;
                }
            }
            if (!hit) {
                for (let j = 0; j < L.saws.length; j++) {
                    const s = L.saws[j];
                    if (Math.hypot(s.x - x, s.y - y) < s.r) {
                        hit = true;
                        break;
                    }
                }
            }
            if (!hit)
                continue;
            const [a, b] = L.players;
            const dir = Math.sign(bx - ax) || 1;
            L.yank(a, dir * 7, -9 * L.g);
            L.yank(b, -dir * 7, -9 * L.g);
            L.snagT = L.t + 1;
            L.cur = a;
            L.say('chain snagged!');
            sfx.thud();
            L.shake(0.15, 0.2);
            rumble(0.4, 0.2, 100);
            burst(x, y, C.saw, 10, 5);
            return;
        }
    }
    function unstick(L, p, api) {
        const { COLS, clamp, overlap, solid } = api;
        for (let i = 0; i < L.blocks.length; i++) {
            const b = L.blocks[i];
            if (!solid(b) || !overlap(p, b))
                continue;
            L.reveal(b);
            const l = p.x + p.w - b.x;
            const r = b.x + b.w - p.x;
            const u = p.y + p.h - b.y;
            const dn = b.y + b.h - p.y;
            const m = Math.min(l, r, u, dn);
            if (m === l) {
                p.x -= l;
                p.vx = Math.min(p.vx, 0);
            }
            else if (m === r) {
                p.x += r;
                p.vx = Math.max(p.vx, 0);
            }
            else if (m === u) {
                p.y -= u;
                if (p.vy > 0)
                    p.vy = 0;
                if (L.g > 0) {
                    p.grounded = true;
                    p.ground = b;
                }
            }
            else {
                p.y += dn;
                if (p.vy < 0)
                    p.vy = 0;
                if (L.g < 0) {
                    p.grounded = true;
                    p.ground = b;
                }
            }
        }
        p.x = clamp(p.x, 0, COLS - p.w);
    }
    registerMode({
        id: 'special',
        name: 'SPECIAL',
        label: 'SPECIAL (CHAINED)',
        sub: '2 players · trust us',
        players: 2,
        chained: true,
        rope: ROPE,
        strikes: base.strikes,
        hint: 'P1: A/D move, W jump   ·   P2: ←/→ move, ↑ jump',
        endSub: 'and you are STILL chained together.',
        dir: 'js/multi/chained/levels',
        levels: [
            ['01-tethered.js', 'Tethered'],
            ['02-haul.js', 'Haul'],
            ['03-counterweight.js', 'Counterweight'],
            ['04-lift-together.js', 'Lift Together'],
            ['05-leash.js', 'Leash'],
            ['06-weight-limit.js', 'Weight Limit'],
            ['07-up-is-down-together.js', 'Up Is Down (Together)'],
            ['08-lift-off.js', 'Lift Off'],
            ['09-crumble-run.js', 'Crumble Run'],
            ['10-the-end-together.js', 'The End (Together)'],
            ['11-short-leash.js', 'Short Leash'],
            ['12-tandem-vault.js', 'Tandem Vault'],
            ['13-inverse-tether.js', 'Inverse Tether'],
            ['14-guillotine-run.js', 'Guillotine Run'],
            ['15-slipknot.js', 'Slipknot'],
            ['16-fragile-unity.js', 'Fragile Unity'],
            ['17-twin-hazards.js', 'Twin Hazards'],
            ['18-the-chasm-swing.js', 'The Chasm Swing'],
            ['19-chaos-bond.js', 'Chaos Bond'],
            ['20-eternal-bond.js', 'Eternal Bond'],
            ['21-tug-of-war.js', 'Tug of War'],
            ['22-pendulum-pit.js', 'Pendulum Pit'],
            ['23-chain-ladder.js', 'Chain Ladder'],
            ['24-anchor-drop.js', 'Anchor Drop'],
            ['25-bungee-bounce.js', 'Bungee Bounce'],
            ['26-speed-chain.js', 'Speed Chain'],
            ['27-snag-alley.js', 'Snag Alley'],
            ['28-crate-tether.js', 'Crate Tether'],
            ['29-red-light-chain.js', 'Red Light Chain'],
            ['30-elevator-snap.js', 'Elevator Snap'],
            ['31-crusher-chain.js', 'Crusher Chain'],
            ['32-double-invert.js', 'Double Invert'],
            ['33-head-haul.js', 'Head Haul'],
            ['34-glass-chain.js', 'Glass Chain'],
            ['35-gravity-zigzag.js', 'Gravity Zigzag'],
            ['36-saw-sandwich-ii.js', 'Saw Sandwich II'],
            ['37-lag-tether.js', 'Lag Tether'],
            ['38-flip-chase.js', 'Flip Chase'],
            ['39-rising-tether.js', 'Rising Tether'],
            ['40-bound-forever.js', 'Bound Forever'],
        ],
        onStart(L) {
            if (L.idx === 0)
                L.banner = { text: 'SURPRISE!', sub: "you're chained together. good luck.", t: 0, life: 2.4 };
        },
        onDoor(L) {
            L.win();
        },
        onStep(L, _dt, api) {
            chain(L, api);
        },
        onKill(L, p, api) {
            base.onKill(L, p, api, CHAIN_LINES);
        },
        onWin: base.onWin,
        drawHud: base.drawHud,
        drawOverlay(L, ctx, api) {
            const [a, b] = L.players;
            if (a.dead || b.dead)
                return;
            const { TILE, C } = api;
            const ax = (a.x + a.w / 2) * TILE;
            const ay = (a.y + a.h / 2) * TILE;
            const bx = (b.x + b.w / 2) * TILE;
            const by = (b.y + b.h / 2) * TILE;
            const d = Math.hypot(bx - ax, by - ay) / TILE;
            const sag = Math.max(0, L.rope - d) * 0.55 * TILE * L.g;
            const mx = (ax + bx) / 2;
            const my = (ay + by) / 2 + sag;
            const n = 16;
            for (let i = 0; i <= n; i++) {
                const t = i / n;
                const u = 1 - t;
                const x = u * u * ax + 2 * u * t * mx + t * t * bx;
                const y = u * u * ay + 2 * u * t * my + t * t * by;
                ctx.strokeStyle = a.taut ? C.danger : C.saw;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.ellipse(x, y, 3.2, 2.2, Math.atan2(by - ay, bx - ax) + (i % 2 ? Math.PI / 2 : 0), 0, Math.PI * 2);
                ctx.stroke();
            }
        },
        drawPreview(ctx, cx, rY, t, api) {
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
})();
