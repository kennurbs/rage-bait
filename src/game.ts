import { audioOn, bindAudioSave, sfx } from './audio';
import { ConsoleInput } from './console';
import { C, DEATH_LINES, FONT, P, SKINS, STEP, TILE, VH, VW } from './constants';
import { GAME_MODES, GAME_MODE_MAP, LEVELS } from './helpers';
import { Level, type LevelEnv } from './level';
import {
  ADMIN_ROW,
  buildAdminItems,
  drawAdmin,
  drawEnd,
  drawMode,
  drawSelect,
  drawTitle,
  maxSelectScroll,
  type MenuCtx,
  modeHit,
  SEL,
  selectHit,
  updateSelectScroll,
} from './menus';
import { GameRenderer } from './renderer';
import { registerMultiMode } from './multi/mode';
import { dkey, loadSave, persistSave } from './save';
import { burstParticles, clearParticles, initSim, stepParticles } from './sim/bridge';
import { registerSinglesMode } from './singles/mode';
import { registerSpecialMode } from './special/mode';
import type { AdminState, Banner, ControlState, GameController, LevelDef, ModeApi, ModeId } from './types';

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const pick = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];

async function startGame(): Promise<void> {
  await initSim();

  const course = (mode: ModeId): LevelDef[] => LEVELS[mode];
  const save = loadSave();
  bindAudioSave(save);
  const persist = (): void => persistSave(save);
  const admin: AdminState = { unlock: false, god: false, speed: 1, mode: 0, sel: 0, confirmReset: false, back: 'title' };

  // ---------------------------------------------------------------- input
  const ctl: [ControlState, ControlState] = [
    { left: false, right: false, jump: false },
    { left: false, right: false, jump: false },
  ];
  const pressed: [Set<string>, Set<string>] = [new Set(), new Set()];
  const down = new Set<string>();
  const touch: ControlState = { left: false, right: false, jump: false };
  const consoleInput = new ConsoleInput();
  const KEYMAP: Record<string, keyof ControlState> = {
    ArrowLeft: 'left',
    KeyA: 'left',
    ArrowRight: 'right',
    KeyD: 'right',
    ArrowUp: 'jump',
    KeyW: 'jump',
    Space: 'jump',
    KeyZ: 'jump',
    KeyK: 'jump',
  };
  const P2_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp']);
  function owner(code: string): 0 | 1 {
    return GAME_MODE_MAP[game.mode].players > 1 && P2_KEYS.has(code) ? 1 : 0;
  }
  function syncCtl(): void {
    for (const c of ctl) c.left = c.right = c.jump = false;
    for (const code of down) {
      const k = KEYMAP[code];
      if (k) ctl[owner(code)][k] = true;
    }
    if (touch.left) ctl[0].left = true;
    if (touch.right) ctl[0].right = true;
    if (touch.jump) ctl[0].jump = true;
    for (let i = 0; i < 2; i++) {
      if (consoleInput.pads[i].left) ctl[i].left = true;
      if (consoleInput.pads[i].right) ctl[i].right = true;
      if (consoleInput.pads[i].jump) ctl[i].jump = true;
    }
  }
  function pollPads(): void {
    if (consoleInput.poll({ multi: GAME_MODE_MAP[game.mode].players > 1, state: game.state, pressed, onKey, audioOn })) {
      syncCtl();
    }
  }
  addEventListener('keydown', (e: KeyboardEvent) => {
    audioOn();
    const k = KEYMAP[e.code];
    if (k) {
      if (!down.has(e.code)) {
        down.add(e.code);
        if (k === 'jump') pressed[owner(e.code)].add('jump');
      }
      syncCtl();
      e.preventDefault();
    }
    if (!e.repeat) onKey(e.code);
  });
  addEventListener('keyup', (e: KeyboardEvent) => {
    down.delete(e.code);
    syncCtl();
  });
  addEventListener('blur', () => {
    down.clear();
    touch.left = touch.right = touch.jump = false;
    consoleInput.clear();
    syncCtl();
  });

  const touchEl = document.getElementById('touch') as HTMLElement;
  if (matchMedia('(pointer: coarse)').matches) touchEl.hidden = false;
  touchEl.querySelectorAll<HTMLButtonElement>('button').forEach((btn) => {
    const k = btn.dataset.key as 'left' | 'right' | 'jump' | 'restart';
    const on = (e: PointerEvent): void => {
      e.preventDefault();
      audioOn();
      btn.classList.add('on');
      if (k === 'restart') {
        onKey('KeyR');
        return;
      }
      if (!touch[k] && k === 'jump') pressed[0].add('jump');
      touch[k] = true;
      syncCtl();
      if (k === 'jump' && game.state !== 'play') onKey('Enter');
    };
    const off = (e: PointerEvent): void => {
      e.preventDefault();
      btn.classList.remove('on');
      if (k !== 'restart') {
        touch[k] = false;
        syncCtl();
      }
    };
    btn.addEventListener('pointerdown', on);
    btn.addEventListener('pointerup', off);
    btn.addEventListener('pointercancel', off);
    btn.addEventListener('pointerleave', off);
  });

  // ---------------------------------------------------------------- renderer, loader & game state
  const renderer = new GameRenderer();
  const pendingLoads = new Map<string, Promise<LevelDef>>();
  function loadLevel(modeId: ModeId, idx: number): Promise<LevelDef> {
    const list = course(modeId);
    const def = list && list[idx];
    if (!def) return Promise.reject(new Error(`Missing level ${modeId} #${idx + 1}`));
    if (def.build) return Promise.resolve(def);
    const key = `${modeId}:${idx}`;
    const existing = pendingLoads.get(key);
    if (existing) return existing;
    const p = def.load().then(
      (mod) => {
        pendingLoads.delete(key);
        def.build = mod.default;
        return def;
      },
      (err) => {
        pendingLoads.delete(key);
        throw err;
      }
    );
    pendingLoads.set(key, p);
    return p;
  }
  function preloadNext(modeId: ModeId, idx: number): void {
    const list = course(modeId);
    if (idx + 1 < list.length && !list[idx + 1].build) loadLevel(modeId, idx + 1).catch(() => {});
  }

  const game: GameController & { _enterLevel(idx: number, keepMessage: boolean, banner: Banner | null): void } = {
    state: 'title',
    mode: 'single',
    modeSel: 0,
    level: null,
    idx: 0,
    sel: 0,
    scrollY: 0,
    targetScrollY: 0,
    message: null,
    time: 0,
    strikes: 0,
    runDeaths: [0, 0],
    loadToken: 0,
    reached() {
      return Math.min(save.progress[this.mode] || 1, course(this.mode).length);
    },
    unlocked() {
      return admin.unlock ? course(this.mode).length : this.reached();
    },
    clearInput() {
      pressed[0].clear();
      pressed[1].clear();
    },
    setMode(id: ModeId) {
      this.mode = id;
      syncCtl();
    },
    _enterLevel(idx: number, keepMessage: boolean, banner: Banner | null) {
      this.idx = idx;
      this.level = new Level(idx, this.mode, levelEnv);
      this.state = 'play';
      clearParticles();
      this.clearInput();
      if (!keepMessage) this.message = null;
      this.strikes = 0;
      this.runDeaths = [0, 0];
      if (this.level.mode.onStart) this.level.mode.onStart(this.level, modeApi);
      if (banner) this.level.banner = banner;
      preloadNext(this.mode, idx);
    },
    start(idx: number, keepMessage = false, banner: Banner | null = null) {
      const modeId = this.mode;
      const token = ++this.loadToken;
      const def = course(modeId)[idx];
      if (def && def.build) {
        this._enterLevel(idx, keepMessage, banner);
        return;
      }
      loadLevel(modeId, idx).then(
        () => {
          if (this.loadToken !== token || this.mode !== modeId) return;
          this._enterLevel(idx, keepMessage, banner);
        },
        () => {
          if (this.loadToken !== token) return;
          this.message = { text: 'failed to load level', t: 0 };
        }
      );
    },
    restart() {
      this.level = new Level(this.idx, this.mode, levelEnv);
      this.clearInput();
    },
    strikeOut(strikes = 3) {
      const back = Math.max(0, this.idx - 1);
      save.progress[this.mode] = back + 1;
      persist();
      const banner: Banner = {
        text: `${strikes} STRIKES`,
        t: 0,
        life: 2.6,
        sub: this.idx === 0 && back === 0 ? 'back to level 1. again.' : `back to level ${back + 1}. progress deleted.`,
      };
      this.start(back, true, banner);
    },
    next() {
      if (this.idx + 1 < course(this.mode).length) this.start(this.idx + 1);
      else {
        this.state = 'end';
        sfx.win();
      }
    },
  };

  const rumble = (strong: number, weak: number, durationMs?: number): void => consoleInput.rumble(strong, weak, durationMs);
  const modeApi: ModeApi = {
    TILE,
    VW,
    P,
    C,
    SKINS,
    DEATH_LINES,
    pick,
    sfx,
    burst: burstParticles,
    rumble,
    text: (str, x, y, size, color, align, weight) => renderer.text(str, x, y, size, color, align, weight),
    drawPlayer: (ctx, p, L) => renderer.drawPlayer2D(ctx, p, L),
    save,
    persist,
    game,
  };
  const levelEnv: LevelEnv = { save, persist, ctl, pressed, admin, modeApi, rumble };
  const menuCtx: MenuCtx = { renderer, game, save, admin, consoleInput, modeApi };
  const adminItems = buildAdminItems(menuCtx);

  function onKey(code: string): void {
    const go = code === 'Enter' || code === 'Space' || code === 'KeyZ';
    if (code === 'KeyM') {
      save.muted = !save.muted;
      persist();
      return;
    }
    if (code === 'Backquote' && (game.state === 'title' || game.state === 'mode')) {
      sfx.click();
      admin.back = game.state;
      game.state = 'admin';
      return;
    }
    if (game.state === 'title') {
      if (go) {
        sfx.click();
        game.state = 'mode';
      }
    } else if (game.state === 'admin') {
      const n = adminItems.length;
      const it = adminItems[admin.sel];
      const was = admin.sel;
      if (code === 'ArrowDown' || code === 'KeyS') admin.sel = (admin.sel + 1) % n;
      if (code === 'ArrowUp' || code === 'KeyW') admin.sel = (admin.sel + n - 1) % n;
      if (admin.sel !== was) {
        admin.confirmReset = false;
        sfx.click();
      }
      if (code === 'ArrowLeft' || code === 'KeyA') {
        sfx.click();
        it.act(-1);
      }
      if (code === 'ArrowRight' || code === 'KeyD') {
        sfx.click();
        it.act(1);
      }
      if (go) {
        sfx.click();
        it.act(0);
      }
      if (code === 'Escape' || code === 'Backquote') {
        admin.confirmReset = false;
        game.state = admin.back;
      }
    } else if (game.state === 'mode') {
      if (code === 'ArrowRight' || code === 'KeyD' || code === 'ArrowDown' || code === 'KeyS') {
        game.modeSel = Math.min(GAME_MODES.length - 1, game.modeSel + 1);
        sfx.click();
      }
      if (code === 'ArrowLeft' || code === 'KeyA' || code === 'ArrowUp' || code === 'KeyW') {
        game.modeSel = Math.max(0, game.modeSel - 1);
        sfx.click();
      }
      if (go) {
        sfx.click();
        game.setMode(GAME_MODES[game.modeSel].id);
        game.start(game.reached() - 1);
      }
      if (code === 'KeyL') {
        sfx.click();
        game.setMode(GAME_MODES[game.modeSel].id);
        game.state = 'select';
        game.sel = game.reached() - 1;
        updateSelectScroll(menuCtx, true);
      }
      if (code === 'Escape') {
        game.loadToken++;
        game.state = 'title';
      }
    } else if (game.state === 'select') {
      const n = game.unlocked();
      const prevSel = game.sel;
      if (code === 'ArrowRight' || code === 'KeyD') game.sel = Math.min(n - 1, game.sel + 1);
      if (code === 'ArrowLeft' || code === 'KeyA') game.sel = Math.max(0, game.sel - 1);
      if (code === 'ArrowDown' || code === 'KeyS') game.sel = Math.min(n - 1, game.sel + SEL.cols);
      if (code === 'ArrowUp' || code === 'KeyW') game.sel = Math.max(0, game.sel - SEL.cols);
      if (game.sel !== prevSel) {
        sfx.click();
        updateSelectScroll(menuCtx);
      }
      if (go) {
        sfx.click();
        game.start(game.sel);
      }
      if (code === 'Escape') {
        game.loadToken++;
        game.state = 'mode';
      }
    } else if (game.state === 'play') {
      const L = game.level;
      if (!L) return;
      if (code === 'KeyR' && !L.won) {
        if (L.mode.players > 1) game.restart();
        else L.kill();
      }
      if (code === 'KeyN' && admin.unlock && !L.won && !L.over) L.win();
      if (code === 'Escape') {
        game.loadToken++;
        game.state = 'select';
        game.sel = game.idx;
        updateSelectScroll(menuCtx, true);
      }
    } else if (game.state === 'end') {
      if (go || code === 'Escape') game.state = 'mode';
    }
  }

  {
    const stage = document.getElementById('stage') as HTMLElement;
    stage.addEventListener('pointerdown', (e: PointerEvent) => {
      audioOn();
      const r = stage.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * VW;
      const y = ((e.clientY - r.top) / r.height) * VH;
      if (game.state === 'title') onKey(y > VH - 40 && x > VW - 120 ? 'Backquote' : 'Enter');
      else if (game.state === 'admin') {
        const i = Math.floor((y - ADMIN_ROW.top + ADMIN_ROW.h / 2) / ADMIN_ROW.h);
        if (i >= 0 && i < adminItems.length) {
          if (admin.sel !== i) admin.confirmReset = false;
          admin.sel = i;
          onKey('Enter');
        } else if (y < 90) onKey('Escape');
      } else if (game.state === 'mode') {
        const i = modeHit(x, y);
        if (i >= 0) {
          game.modeSel = i;
          onKey('Enter');
        } else if (y > VH - 70) onKey('KeyL');
        else if (y < 90) onKey('Escape');
      } else if (game.state === 'select') {
        const i = selectHit(menuCtx, x, y);
        if (i >= 0 && i < game.unlocked()) {
          game.sel = i;
          updateSelectScroll(menuCtx);
          onKey('Enter');
        } else if (y < 90) onKey('Escape');
      } else if (game.state === 'end') onKey('Enter');
    });

    stage.addEventListener(
      'wheel',
      (e: WheelEvent) => {
        if (game.state === 'select') {
          e.preventDefault();
          game.targetScrollY = clamp(game.targetScrollY + Math.sign(e.deltaY) * 60, 0, maxSelectScroll(menuCtx));
        }
      },
      { passive: false }
    );
  }

  function drawLevel(L: Level): void {
    const { sx, sy } = renderer.drawGameplayWorld(L);
    const ctx = renderer.hud;
    if (renderer.kind !== 'webgl2') return;

    ctx.save();
    if (sx || sy) ctx.translate(sx, sy);
    if (L.view.mirror) {
      ctx.translate(VW, 0);
      ctx.scale(-1, 1);
    }
    if (L.view.flip) {
      ctx.translate(0, VH);
      ctx.scale(1, -1);
    }
    if (L.texts.length) {
      ctx.save();
      if (L.dark > 0) {
        const lp = L.cur;
        ctx.beginPath();
        ctx.arc((lp.x + lp.w / 2) * TILE, (lp.y + lp.h / 2) * TILE, L.dark * TILE, 0, Math.PI * 2);
        ctx.clip();
      }
      ctx.font = `normal 18px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(20,20,43,0.78)';
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.fillStyle = 'rgba(232,230,240,0.52)';
      for (let i = 0; i < L.texts.length; i++) {
        const tx = L.texts[i];
        ctx.strokeText(tx.str, tx.x * TILE, tx.y * TILE);
        ctx.fillText(tx.str, tx.x * TILE, tx.y * TILE);
      }
      ctx.restore();
    }
    for (let i = 0; i < L.bubbles.length; i++) renderer.drawBubble(L.bubbles[i], L);
    ctx.restore();

    ctx.fillStyle = 'rgba(13,12,29,0.82)';
    ctx.fillRect(0, 0, VW, 34);
    renderer.text(`${String(L.idx + 1).padStart(2, '0')} / ${course(L.mode.id).length}  ${L.def.name.toUpperCase()}`, 14, 18, 15, C.text, 'left');
    const ld = save.levelDeaths[dkey(L.mode.id, L.idx)] || 0;
    renderer.text(`deaths here ${ld}   total ${save.deaths}`, VW - 14, 18, 15, C.danger, 'right');
    if (L.mode.drawHud) L.mode.drawHud(L, ctx, modeApi);

    if (L.light) {
      const warn = L.lightEnds && L.lightEnds - L.t < 0.45;
      const col = warn ? C.spike : L.light === 'green' ? C.flag : C.danger;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(VW / 2 - 74, 52, 7, 0, Math.PI * 2);
      ctx.fill();
      renderer.text(warn ? 'CHANGE!' : `${L.light.toUpperCase()} · ${L.light === L.go ? 'MOVE' : 'FREEZE'}`, VW / 2 + 12, 52, 15, col);
    }

    if (L.banner) {
      let k = Math.min(1, L.banner.t * 6);
      if (L.banner.life) k = Math.min(k, clamp((L.banner.life - L.banner.t) / 0.3, 0, 1));
      ctx.fillStyle = `rgba(13,12,29,${0.6 * k})`;
      ctx.fillRect(0, VH / 2 - 60, VW, 120);
      renderer.text(L.banner.text, VW / 2, VH / 2 - 10, 54 * (0.6 + 0.4 * k), L.banner.color || C.portal);
      if (L.banner.sub) renderer.text(L.banner.sub, VW / 2, VH / 2 + 34, 16, C.text, 'center', 'normal');
    }
    if (game.message) {
      const m = game.message;
      ctx.globalAlpha = clamp((1.6 - m.t) / 0.3, 0, 1);
      renderer.text(m.text, VW / 2, 80, 26, C.danger);
      ctx.globalAlpha = 1;
    }
    ctx.fillStyle = 'rgba(13,12,29,0.72)';
    ctx.fillRect(0, VH - 22, VW, 22);
    const hint = consoleInput.count ? consoleInput.hintPlay() : `${L.mode.hint} · R restart · ESC levels · M mute`;
    renderer.text(hint, VW / 2, VH - 11, 12, 'rgba(232,230,240,0.68)', 'center', 'normal');
    if (admin.unlock || admin.god || admin.speed !== 1) {
      let tagStr = 'ADMIN:';
      if (admin.unlock) tagStr += ' N skip';
      if (admin.god) tagStr += (admin.unlock ? ' · ' : ' ') + 'GOD';
      if (admin.speed !== 1) tagStr += (admin.unlock || admin.god ? ' · ' : ' ') + `${admin.speed}x`;
      renderer.text(tagStr, 14, VH - 11, 12, C.danger, 'left');
    }
  }

  let last = performance.now();
  let acc = 0;
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      last = performance.now();
      acc = 0;
    }
  });

  function frame(now: number): void {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.time += dt;
    pollPads();
    if (game.state === 'play' && game.level) {
      acc += dt * admin.speed;
      while (acc >= STEP) {
        game.level.step(STEP);
        acc -= STEP;
      }
    }
    stepParticles(dt);
    if (game.message) {
      game.message.t += dt;
      if (game.message.t > 1.6) game.message = null;
    }

    renderer.beginFrame();
    if (game.state === 'title') drawTitle(menuCtx, game.time);
    else if (game.state === 'mode') drawMode(menuCtx, game.time);
    else if (game.state === 'select') drawSelect(menuCtx);
    else if (game.state === 'admin') drawAdmin(menuCtx, adminItems);
    else if (game.state === 'play' && game.level) drawLevel(game.level as Level);
    else drawEnd(menuCtx, game.time);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  window.__ragebait = {
    game,
    save,
    keys: ctl[0],
    pressed: pressed[0],
    ctl,
    pressedAll: pressed,
    pollPads,
    consoleInput,
    levels: LEVELS,
    modes: GAME_MODES,
    sim: 'wasm',
    renderer: renderer.kind,
    async preload(onlyMode?: ModeId | null, level1Based?: number | null) {
      const modes: readonly ModeId[] = onlyMode ? [onlyMode] : GAME_MODES.map((m) => m.id);
      const jobs: Promise<LevelDef>[] = [];
      for (const m of modes) {
        const list = course(m);
        if (!list) continue;
        if (level1Based) jobs.push(loadLevel(m, level1Based - 1));
        else for (let i = 0; i < list.length; i++) jobs.push(loadLevel(m, i));
      }
      await Promise.all(jobs);
    },
    async load(i: number, mode: ModeId = 'single') {
      game.setMode(mode);
      const def = course(mode)[i];
      if (def && !def.build) await loadLevel(mode, i);
      game.start(i);
    },
    step(n = 1) {
      if (!game.level) return;
      for (let i = 0; i < n; i++) game.level.step(STEP);
    },
    STEP,
  };
}

registerSinglesMode();
registerMultiMode();
registerSpecialMode();

startGame().catch((err) => {
  console.error('Failed to boot Master Baiter:', err);
});
