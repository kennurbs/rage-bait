import type { ConsoleFamily, ConsoleInputApi, ConsolePollContext, ControlState } from './types';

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
} as const;

const DEADZONE_X = 0.35;
const DEADZONE_Y = 0.5;

interface PadSnapshot {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jump: boolean;
  ok: boolean;
  back: boolean;
  aux: boolean;
  pause: boolean;
  sel: boolean;
  x: boolean;
}

interface RumbleActuator {
  playEffect?: (
    type: string,
    opts: { startDelay: number; duration: number; weakMagnitude: number; strongMagnitude: number }
  ) => unknown;
}

function emptySnap(): PadSnapshot {
  return {
    left: false, right: false, up: false, down: false,
    jump: false, ok: false, back: false, aux: false, pause: false, sel: false, x: false,
  };
}

function clearSnap(s: PadSnapshot): void {
  s.left = s.right = s.up = s.down = false;
  s.jump = s.ok = s.back = s.aux = s.pause = s.sel = s.x = false;
}

function detectFamily(id: string | undefined): ConsoleFamily {
  if (!id) return 'xbox';
  if (/playstation|dualshock|dualsense|sony|054c/i.test(id)) return 'ps';
  if (/nintendo|switch|joy-con|pro controller|057e/i.test(id)) return 'nintendo';
  return 'xbox';
}

export class ConsoleInput implements ConsoleInputApi {
  readonly pads: [ControlState, ControlState] = [
    { left: false, right: false, jump: false },
    { left: false, right: false, jump: false },
  ];
  count = 0;
  family: ConsoleFamily = 'xbox';

  private hadPad = false;
  private readonly curBuf: [PadSnapshot, PadSnapshot] = [emptySnap(), emptySnap()];
  private readonly prevBuf: [PadSnapshot, PadSnapshot] = [emptySnap(), emptySnap()];

  constructor() {
    if (typeof addEventListener === 'function') {
      addEventListener('gamepadconnected', (e: Event) => {
        const ge = e as GamepadEvent;
        if (ge.gamepad) this.family = detectFamily(ge.gamepad.id);
        this.refreshCount();
      });
      addEventListener('gamepaddisconnected', () => {
        this.refreshCount();
        if (this.count === 0) this.clear();
      });
    }
  }

  private refreshCount(): void {
    const raw = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : null;
    let n = 0;
    let firstId: string | undefined;
    if (raw) {
      for (let i = 0; i < raw.length; i++) {
        const gp = raw[i];
        if (gp) {
          if (n === 0) firstId = gp.id;
          n++;
        }
      }
    }
    this.count = n;
    if (n > 0) this.family = detectFamily(firstId);
  }

  clear(): void {
    for (let i = 0; i < 2; i++) {
      this.pads[i].left = false;
      this.pads[i].right = false;
      this.pads[i].jump = false;
      clearSnap(this.prevBuf[i]);
    }
  }

  poll(ctx: ConsolePollContext): boolean {
    const raw = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : null;
    let activeCount = 0;
    let firstId: string | undefined;
    if (raw) {
      for (let i = 0; i < raw.length; i++) {
        const gp = raw[i];
        if (gp) {
          if (activeCount === 0) firstId = gp.id;
          activeCount++;
        }
      }
    }
    this.count = activeCount;
    if (!activeCount) {
      if (!this.hadPad) return false;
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
    for (let gi = 0; gi < raw!.length && idx < 2; gi++) {
      const gp = raw![gi];
      if (!gp) continue;
      const slot = ctx.multi ? idx : 0;
      const b = gp.buttons || [];
      const ax = gp.axes || [];
      const btn = (n: number): boolean => !!(b[n] && (b[n].pressed || b[n].value > 0.5));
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
      cur.x = btn(BTN.X);

      if (
        (cur.left && !prev.left) || (cur.right && !prev.right) ||
        (cur.up && !prev.up) || (cur.down && !prev.down) ||
        (cur.jump && !prev.jump) || (cur.ok && !prev.ok) ||
        (cur.back && !prev.back) || (cur.aux && !prev.aux) ||
        (cur.pause && !prev.pause) || (cur.sel && !prev.sel)
      ) {
        ctx.audioOn();
      }

      if (ctx.state === 'play') {
        if (cur.left) this.pads[slot].left = true;
        if (cur.right) this.pads[slot].right = true;
        if (cur.jump) this.pads[slot].jump = true;
        if (cur.jump && !prev.jump) ctx.pressed[slot].add('jump');
        if (cur.down && !prev.down) ctx.pressed[slot].add('fire'); // the lazer (boss pickup)
        if ((cur.aux && !prev.aux) || (cur.sel && !prev.sel)) ctx.onKey('KeyR');
        else if (cur.pause && !prev.pause) ctx.onKey('Escape');
        if (cur.back && !prev.back) ctx.onKey('KeyH'); // boss guide
      } else {
        if (cur.left && !prev.left) ctx.onKey('ArrowLeft');
        if (cur.right && !prev.right) ctx.onKey('ArrowRight');
        if (cur.up && !prev.up) ctx.onKey('ArrowUp');
        if (cur.down && !prev.down) ctx.onKey('ArrowDown');
        if (cur.ok && !prev.ok) ctx.onKey('Enter');
        else if (cur.back && !prev.back) ctx.onKey('Escape');
        else if (cur.aux && !prev.aux && ctx.state === 'mode') ctx.onKey('KeyL');
        else if (cur.sel && !prev.sel && ctx.state === 'mode') ctx.onKey('KeyP'); // the knights screen
        else if (cur.aux && !prev.aux && ctx.state === 'knights') ctx.onKey('KeyE'); // rename
        else if (cur.x && !prev.x && ctx.state === 'knights') ctx.onKey('KeyN'); // new knight
        else if (cur.sel && !prev.sel && ctx.state === 'knights') ctx.onKey('KeyX'); // delete (press twice)
      }

      prev.left = cur.left; prev.right = cur.right; prev.up = cur.up; prev.down = cur.down;
      prev.jump = cur.jump; prev.ok = cur.ok; prev.back = cur.back; prev.aux = cur.aux;
      prev.pause = cur.pause; prev.sel = cur.sel; prev.x = cur.x;
      idx++;
    }
    return true;
  }

  rumble(strong: number, weak: number, durationMs = 150): void {
    if (this.count <= 0) return;
    const raw = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : null;
    if (!raw) return;
    for (let i = 0; i < raw.length; i++) {
      const gp = raw[i] as (Gamepad & { vibrationActuator?: RumbleActuator }) | null;
      const va = gp && gp.vibrationActuator;
      if (!va || typeof va.playEffect !== 'function') continue;
      try {
        const res = va.playEffect('dual-rumble', {
          startDelay: 0,
          duration: durationMs,
          weakMagnitude: weak,
          strongMagnitude: strong,
        });
        if (res && typeof (res as Promise<unknown>).catch === 'function') {
          (res as Promise<unknown>).catch(() => {});
        }
      } catch {
        // ignore unsupported gamepad haptics
      }
    }
  }

  hintPlay(): string {
    if (this.family === 'ps') return 'Stick/D-pad move · ✕/□ jump · △/Share restart · ○ guide · Options levels';
    if (this.family === 'nintendo') return 'Stick/D-pad move · B/Y jump · X/- restart · A guide · + levels';
    return 'Stick/D-pad move · A/X jump · Y/Select restart · B guide · Start levels';
  }

  hintMode(): string {
    if (this.family === 'ps') return '←/→ choose · ✕ play · △ pick level · ○ back';
    if (this.family === 'nintendo') return '←/→ choose · B play · X pick level · A back';
    return '←/→ choose · A play · Y pick level · B back';
  }
}
