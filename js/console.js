"use strict";
(() => {
    'use strict';
    const BTN = {
        A: 0,
        B: 1,
        X: 2,
        Y: 3,
        SELECT: 8,
        START: 9,
        UP: 12,
        DOWN: 13,
        LEFT: 14,
        RIGHT: 15,
    };
    // what each logical button is printed as on each controller family (by position: A = bottom, B = right,
    // X = left, Y = top). The pixel font has × ○ □ △; ✕ is drawn as ×.
    const LABELS = {
        xbox: { A: 'A', B: 'B', X: 'X', Y: 'Y', START: 'start', SELECT: 'back' },
        ps: { A: '✕', B: '○', X: '□', Y: '△', START: 'options', SELECT: 'share' },
        nintendo: { A: 'B', B: 'A', X: 'Y', Y: 'X', START: '+', SELECT: '-' },
    };
    const DEADZONE_X = 0.35;
    const DEADZONE_Y = 0.5;
    function emptySnap() {
        return {
            left: false, right: false, up: false, down: false,
            jump: false, ok: false, back: false, aux: false, pause: false, sel: false,
        };
    }
    function clearSnap(s) {
        s.left = s.right = s.up = s.down = false;
        s.jump = s.ok = s.back = s.aux = s.pause = s.sel = false;
    }
    function detectFamily(id) {
        if (!id)
            return 'xbox';
        if (/playstation|dualshock|dualsense|sony|054c/i.test(id))
            return 'ps';
        if (/nintendo|switch|joy-con|pro controller|057e/i.test(id))
            return 'nintendo';
        return 'xbox';
    }
    class ConsoleInput {
        constructor() {
            this.pads = [
                { left: false, right: false, jump: false },
                { left: false, right: false, jump: false },
            ];
            this.count = 0;
            this.family = 'xbox';
            this.hadPad = false;
            this.curBuf = [emptySnap(), emptySnap()];
            this.prevBuf = [emptySnap(), emptySnap()];
            if (typeof addEventListener === 'function') {
                addEventListener('gamepadconnected', (e) => {
                    const ge = e;
                    if (ge.gamepad)
                        this.family = detectFamily(ge.gamepad.id);
                    this.refreshCount();
                });
                addEventListener('gamepaddisconnected', () => {
                    this.refreshCount();
                    if (this.count === 0)
                        this.clear();
                });
            }
        }
        refreshCount() {
            const raw = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : null;
            let n = 0;
            let firstId;
            if (raw) {
                for (let i = 0; i < raw.length; i++) {
                    const gp = raw[i];
                    if (gp) {
                        if (n === 0)
                            firstId = gp.id;
                        n++;
                    }
                }
            }
            this.count = n;
            if (n > 0)
                this.family = detectFamily(firstId);
        }
        clear() {
            for (let i = 0; i < 2; i++) {
                this.pads[i].left = false;
                this.pads[i].right = false;
                this.pads[i].jump = false;
                clearSnap(this.prevBuf[i]);
            }
        }
        poll(ctx) {
            const raw = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : null;
            let activeCount = 0;
            let firstId;
            if (raw) {
                for (let i = 0; i < raw.length; i++) {
                    const gp = raw[i];
                    if (gp) {
                        if (activeCount === 0)
                            firstId = gp.id;
                        activeCount++;
                    }
                }
            }
            this.count = activeCount;
            if (!activeCount) {
                if (!this.hadPad)
                    return false;
                this.hadPad = false;
                this.clear();
                return true;
            }
            this.hadPad = true;
            this.family = detectFamily(firstId);
            for (let i = 0; i < 2; i++) {
                this.pads[i].left = false;
                this.pads[i].right = false;
                this.pads[i].jump = false;
            }
            let idx = 0;
            for (let gi = 0; gi < raw.length && idx < 2; gi++) {
                const gp = raw[gi];
                if (!gp)
                    continue;
                const slot = ctx.multi ? idx : 0;
                const b = gp.buttons || [];
                const ax = gp.axes || [];
                const btn = (n) => !!(b[n] && (b[n].pressed || b[n].value > 0.5));
                const cur = this.curBuf[idx];
                const prev = this.prevBuf[idx];
                cur.left = btn(BTN.LEFT) || (ax[0] || 0) < -DEADZONE_X;
                cur.right = btn(BTN.RIGHT) || (ax[0] || 0) > DEADZONE_X;
                cur.up = btn(BTN.UP) || (ax[1] || 0) < -DEADZONE_Y;
                cur.down = btn(BTN.DOWN) || (ax[1] || 0) > DEADZONE_Y;
                cur.jump = btn(BTN.A) || btn(BTN.X) || btn(BTN.UP);
                cur.ok = btn(BTN.A) || btn(BTN.START);
                cur.back = btn(BTN.B);
                cur.aux = btn(BTN.Y);
                cur.pause = btn(BTN.START);
                cur.sel = btn(BTN.SELECT);
                if ((cur.left && !prev.left) || (cur.right && !prev.right) ||
                    (cur.up && !prev.up) || (cur.down && !prev.down) ||
                    (cur.jump && !prev.jump) || (cur.ok && !prev.ok) ||
                    (cur.back && !prev.back) || (cur.aux && !prev.aux) ||
                    (cur.pause && !prev.pause) || (cur.sel && !prev.sel)) {
                    ctx.audioOn();
                }
                if (ctx.state === 'play') {
                    if (cur.left)
                        this.pads[slot].left = true;
                    if (cur.right)
                        this.pads[slot].right = true;
                    if (cur.jump)
                        this.pads[slot].jump = true;
                    if (cur.jump && !prev.jump)
                        ctx.pressed[slot].add('jump');
                    if ((cur.aux && !prev.aux) || (cur.sel && !prev.sel))
                        ctx.onKey('KeyR');
                    else if (cur.pause && !prev.pause)
                        ctx.onKey('Escape');
                }
                else {
                    if (cur.left && !prev.left)
                        ctx.onKey('ArrowLeft');
                    if (cur.right && !prev.right)
                        ctx.onKey('ArrowRight');
                    if (cur.up && !prev.up)
                        ctx.onKey('ArrowUp');
                    if (cur.down && !prev.down)
                        ctx.onKey('ArrowDown');
                    if (cur.ok && !prev.ok)
                        ctx.onKey('Enter');
                    else if (cur.back && !prev.back)
                        ctx.onKey('Escape');
                    else if (cur.aux && !prev.aux && ctx.state === 'mode')
                        ctx.onKey('KeyL');
                    else if (ctx.menuKeys && ctx.menuKeys[ctx.state]) {
                        // extra per-screen shortcuts, e.g. { knights: { aux: 'KeyE' } }
                        const mk = ctx.menuKeys[ctx.state];
                        if (mk.aux && cur.aux && !prev.aux)
                            ctx.onKey(mk.aux);
                        else if (mk.sel && cur.sel && !prev.sel)
                            ctx.onKey(mk.sel);
                    }
                }
                prev.left = cur.left;
                prev.right = cur.right;
                prev.up = cur.up;
                prev.down = cur.down;
                prev.jump = cur.jump;
                prev.ok = cur.ok;
                prev.back = cur.back;
                prev.aux = cur.aux;
                prev.pause = cur.pause;
                prev.sel = cur.sel;
                idx++;
            }
            return true;
        }
        rumble(strong, weak, durationMs = 150) {
            if (this.count <= 0)
                return;
            const raw = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : null;
            if (!raw)
                return;
            for (let i = 0; i < raw.length; i++) {
                const gp = raw[i];
                const va = gp && gp.vibrationActuator;
                if (!va || typeof va.playEffect !== 'function')
                    continue;
                try {
                    const res = va.playEffect('dual-rumble', {
                        startDelay: 0,
                        duration: durationMs,
                        weakMagnitude: weak,
                        strongMagnitude: strong,
                    });
                    if (res && typeof res.catch === 'function') {
                        res.catch(() => { });
                    }
                }
                catch {
                    // ignore unsupported gamepad haptics
                }
            }
        }
        // how a logical button (A, B, X, Y, START, SELECT) is labelled on the connected controller
        label(btn) {
            return (LABELS[this.family] || LABELS.xbox)[btn] || btn;
        }
        hintPlay() {
            if (this.family === 'ps')
                return 'Stick/D-pad move · ✕/□ jump · △/Share restart · Options levels';
            if (this.family === 'nintendo')
                return 'Stick/D-pad move · B/Y jump · X/- restart · + levels';
            return 'Stick/D-pad move · A/X jump · Y/Select restart · Start levels';
        }
        hintMode() {
            if (this.family === 'ps')
                return '←/→ choose · ✕ play · △ pick level · ○ back';
            if (this.family === 'nintendo')
                return '←/→ choose · B play · X pick level · A back';
            return '←/→ choose · A play · Y pick level · B back';
        }
    }
    window.ConsoleInput = ConsoleInput;
})();
