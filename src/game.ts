// Boot, input, the game controller and the main loop.
import { AREAS, areaOf, buildArt } from './art';
import { audioOn, bindAudioSave, music, sfx } from './audio';
import { ConsoleInput } from './console';
import { BOSSES } from './bosses'; // also registers the bosses' art and death lines
import { SKINS, STEP, VH, VW } from './constants';
import { clearFx, cutUI, drawLevel, GUIDE_BTN, initDraw, RETRY_BTN, skipButton, spawnFx, updateFx } from './draw';
import { Gfx } from './gfx';
import { clamp, GAME_MODE_MAP, GAME_MODES, LEVELS } from './helpers';
import { GAME_OVER_GRACE, GUIDE_GRACE, Level, type LevelEnv } from './level';
import {
  ADMIN_ITEMS, ADMIN_ROW, askName, BOARDS, boardTab, cleanName, drawAdmin, drawCredits, drawEnd, drawKnights, drawMode, drawName, drawSelect,
  drawSettings, drawTitle, hitR, initMenus, KBTN, knightRows, KROW, loadCredits, maxSelectScroll, modeHit, NAME_MAX, newKnight, openCredits, openKnights,
  parseCredits, renameKnight, SEL, selectAreaTabHit, selectBackHit, selectHit, SETTINGS, settingsRow, stepCredits, stepMapAnim, TITLE_BTNS, titleBtn,
  updateSelectScroll,
} from './menus';
import { registerMultiMode } from './multi/mode';
import { loadKnights, loadSave, persistKnights, persistSave, removeSave } from './save';
import { clearParticles, initSim, stepParticles, tellArt } from './sim/bridge';
import { registerSinglesMode } from './singles/mode';
import { registerSpecialMode } from './special/mode';
import type { AdminState, ControlState, Game, LevelDef, ModeId } from './types';


async function startGame(): Promise<void> {
  const cv = document.getElementById('game') as HTMLCanvasElement;
  const G = new Gfx(cv);
  await initSim();
  // the pixel font must be in before any text is cached
  try { await Promise.race([document.fonts.load('16px BoldPixels'), new Promise((r) => setTimeout(r, 3000))]); } catch { /* fall back */ }
  await buildArt(G);
  tellArt(); // where the art is, for Rust's renderer
  void loadCredits();
  // the 3D cutscenes are their own chunk (three.js); null without WebGL, and then every cutscene is skipped
  const CUT = await import('./cutscenes').then((m) => m.Cutscenes, (e) => { console.error(e); return null; });

  const course = (mode: ModeId): LevelDef[] => LEVELS[mode];
  const knights = loadKnights();
  const save = loadSave(knights.cur);
  bindAudioSave(save);
  const persist = (): void => persistSave(save, knights.cur);
  const knightName = (): string => (knights.list.find((k) => k.id === knights.cur) || knights.list[0]).name;
  // swap the live save object's contents, so everything holding `save` sees the new knight
  function useKnight(id: number): void {
    knights.cur = id;
    persistKnights(knights);
    Object.assign(save, loadSave(id));
  }
  function addKnight(name: string): void {
    const id = knights.next++;
    knights.list.push({ id, name });
    useKnight(id);
    persist();
  }
  function deleteKnight(id: number): boolean {
    if (knights.list.length < 2) return false;
    knights.list = knights.list.filter((k) => k.id !== id);
    removeSave(id);
    if (knights.cur === id) useKnight(knights.list[0].id);
    else persistKnights(knights);
    return true;
  }
  // admin panel settings: session only, never saved
  const admin: AdminState = { unlock: false, god: false, speed: 1, mode: 0, sel: 0, confirmReset: false, back: 'title' };

  // ---------------------------------------------------------------- input
  // ctl[i] is what player i is holding; pressed[i] holds fresh jump / fire presses.
  const ctl: [ControlState, ControlState] = [
    { left: false, right: false, jump: false, fire: false },
    { left: false, right: false, jump: false, fire: false },
  ];
  const pressed: [Set<string>, Set<string>] = [new Set(), new Set()];
  const down = new Set<string>();
  const touch: Record<'left' | 'right' | 'jump' | 'fire', boolean> = { left: false, right: false, jump: false, fire: false };
  const consoleInput = new ConsoleInput();
  const KEYMAP: Record<string, keyof ControlState> = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', KeyZ: 'jump', KeyK: 'jump',
    ArrowDown: 'fire', KeyS: 'fire', // fires the lazer (boss pickup)
  };
  const P2_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
  // in 2-player modes the arrow keys belong to player 2; everything else is player 1
  const owner = (code: string): 0 | 1 => (GAME_MODE_MAP[game.mode].players > 1 && P2_KEYS.has(code) ? 1 : 0);
  function syncCtl(): void {
    for (const c of ctl) c.left = c.right = c.jump = c.fire = false;
    for (const code of down) { const k = KEYMAP[code]; if (k) ctl[owner(code)][k] = true; }
    for (const k of ['left', 'right', 'jump', 'fire'] as const) if (touch[k]) ctl[0][k] = true;
    for (let i = 0; i < 2; i++) {
      if (consoleInput.pads[i].left) ctl[i].left = true;
      if (consoleInput.pads[i].right) ctl[i].right = true;
      if (consoleInput.pads[i].jump) ctl[i].jump = true;
    }
  }
  function pollPads(): void {
    if (consoleInput.poll({ multi: GAME_MODE_MAP[game.mode].players > 1, state: game.state, pressed, onKey, audioOn })) syncCtl();
  }
  addEventListener('keydown', (e: KeyboardEvent) => {
    audioOn();
    if (game.state === 'name') { // typing: keys are letters here, not controls
      e.preventDefault();
      if (e.key === 'Backspace') { game.name = game.nameFresh ? '' : game.name.slice(0, -1); game.nameFresh = false; }
      else if (e.key.length === 1 && /[a-z0-9 ._'-]/i.test(e.key) && (game.nameFresh || game.name.length < NAME_MAX)) {
        game.name = (game.nameFresh ? '' : game.name) + e.key.toUpperCase(); game.nameFresh = false;
      } else if (!e.repeat && (e.code === 'Enter' || e.code === 'Escape')) onKey(e.code);
      return;
    }
    const k = KEYMAP[e.code];
    if (k) {
      if (!down.has(e.code)) { down.add(e.code); if (k === 'jump' || k === 'fire') pressed[owner(e.code)].add(k); }
      syncCtl();
      e.preventDefault();
    }
    if (!e.repeat) onKey(e.code);
  });
  addEventListener('keyup', (e: KeyboardEvent) => { down.delete(e.code); syncCtl(); });
  addEventListener('blur', () => {
    down.clear();
    touch.left = touch.right = touch.jump = touch.fire = false;
    consoleInput.clear();
    syncCtl();
  });

  // touch buttons (always player 1)
  const touchEl = document.getElementById('touch') as HTMLElement, fireBtn = touchEl.querySelector('[data-key="fire"]') as HTMLElement | null;
  if (matchMedia('(pointer: coarse)').matches) touchEl.hidden = false;
  touchEl.querySelectorAll<HTMLButtonElement>('button').forEach((btn) => {
    const k = btn.dataset.key as 'left' | 'right' | 'jump' | 'fire' | 'restart' | 'menu';
    const on = (e: PointerEvent): void => {
      e.preventDefault(); audioOn(); btn.classList.add('on');
      if (k === 'restart') { onKey('KeyR'); return; }
      if (k === 'menu') { onKey('Escape'); return; }
      if (!touch[k] && (k === 'jump' || k === 'fire')) pressed[0].add(k);
      touch[k] = true; syncCtl();
      if (k === 'jump' && game.state !== 'play') onKey('Enter');
    };
    const off = (e: PointerEvent): void => {
      e.preventDefault(); btn.classList.remove('on');
      if (k !== 'restart' && k !== 'menu') { touch[k] = false; syncCtl(); }
    };
    btn.addEventListener('pointerdown', on);
    btn.addEventListener('pointerup', off);
    btn.addEventListener('pointercancel', off);
    btn.addEventListener('pointerleave', off);
  });
  const resize = (): void => G.resize(!touchEl.hidden);
  addEventListener('resize', resize);
  resize();

  // ---------------------------------------------------------------- cutscenes (cutscenes.ts; skipped without WebGL)
  function playCut(id: string, then: () => void): void {
    if (!CUT) return then();
    const m = GAME_MODE_MAP[game.mode];
    let s;
    try { s = CUT.make(id, { players: m.players, chained: !!m.chained, skins: SKINS, areas: AREAS, deaths: save.deaths, sfx, calm: save.calm }); }
    catch (e) { console.error(e); return then(); }
    game.cut = { s, t: 0, then }; game.state = 'cutscene'; game.clearInput(); clearParticles(); clearFx();
  }
  function endCut(): void {
    const c = game.cut;
    if (!c) return;
    game.cut = null;
    CUT!.end(c.s);
    c.then();
  }

  // ---------------------------------------------------------------- level loading (each level is its own chunk)
  const pendingLoads = new Map<string, Promise<LevelDef>>();
  function loadLevel(modeId: ModeId, idx: number): Promise<LevelDef> {
    const def = course(modeId)?.[idx];
    if (!def) return Promise.reject(new Error(`Missing level ${modeId} #${idx + 1}`));
    if (def.build) return Promise.resolve(def);
    const key = `${modeId}:${idx}`;
    const existing = pendingLoads.get(key);
    if (existing) return existing;
    const p = def.load().then(
      (mod) => { pendingLoads.delete(key); def.build = mod.default; return def; },
      (err) => { pendingLoads.delete(key); throw err; }
    );
    pendingLoads.set(key, p);
    return p;
  }
  const preloadNext = (modeId: ModeId, idx: number): void => {
    const list = course(modeId);
    if (idx + 1 < list.length && !list[idx + 1].build) loadLevel(modeId, idx + 1).catch(() => {});
  };

  // ---------------------------------------------------------------- game state
  const game: Game & { enter(idx: number, keepMessage: boolean): void } = {
    ckpt: null,
    state: 'title',
    tSel: 0, oSel: 0, exitT: -9,
    kTab: 0, kId: 0, kBack: 'title', kConfirm: null, kNote: '', name: '', nameFresh: false, nameFor: null,
    mode: 'single', modeSel: 0,
    level: null, idx: 0, sel: 0, scrollY: 0, targetScrollY: 0, message: null, streak: null, time: 0, strikes: 0, runDeaths: [0, 0],
    loadToken: 0, cut: null, mapAnim: null, creditsT: 0, creditsBack: 'title',
    reached() { return Math.min(save.progress[this.mode] || 1, course(this.mode).length); },
    unlocked() { return admin.unlock ? course(this.mode).length : this.reached(); },
    clearInput() { pressed[0].clear(); pressed[1].clear(); },
    setMode(id: ModeId) { this.mode = id; syncCtl(); },
    enter(idx: number, keepMessage: boolean) {
      this.ckpt = null; // a fresh visit starts a boss from phase 1
      this.idx = idx;
      this.level = new Level(idx, this.mode, env);
      this.state = 'play';
      clearParticles(); clearFx(); this.clearInput();
      if (!keepMessage) this.message = null;
      this.strikes = 0; this.runDeaths = [0, 0];
      if (GAME_MODE_MAP[this.mode].chained && idx === 0) this.level.banner = { text: 'SURPRISE!', sub: "you're chained together. good luck.", t: 0, life: 2.4 };
      preloadNext(this.mode, idx);
    },
    start(idx: number, keepMessage = false) {
      const modeId = this.mode, token = ++this.loadToken, def = course(modeId)[idx];
      if (def && def.build) return this.enter(idx, keepMessage);
      loadLevel(modeId, idx).then(
        () => { if (this.loadToken === token && this.mode === modeId) this.enter(idx, keepMessage); },
        () => { if (this.loadToken === token) { this.message = { text: 'failed to load level', t: 0 }; if (this.state === 'cutscene') this.state = 'mode'; } }
      );
    },
    restart() { this.level = new Level(this.idx, this.mode, env); this.clearInput(); },
    // too many deaths in one level: back one level, and that level's unlock is gone
    strikeOut() {
      const back = Math.max(0, this.idx - 1), from = this.idx;
      save.progress[this.mode] = back + 1;
      persist();
      this.start(back, true);
      const banner = { text: '3 STRIKES', t: 0, life: 2.6, sub: from === 0 && back === 0 ? 'back to level 1. again.' : `back to level ${back + 1}. progress deleted.` };
      if (this.level && this.idx === back) this.level.banner = banner;
    },
    next(fresh = false) {
      const from = this.idx, n = from + 1;
      if (n >= course(this.mode).length) playCut('ending', () => { this.state = 'end'; sfx.win(); });
      else if (this.mode === 'single') {
        const goMap = (): void => {
          this.sel = n;
          this.mapAnim = { from, to: n, t: 0, fresh, step: 0 };
          this.state = 'select';
          this.clearInput();
          preloadNext(this.mode, from);
        };
        if (n % 10 === 0) playCut('area' + n / 10, goMap);
        else goMap();
      } else if (n % 10 === 0) playCut('area' + n / 10, () => this.start(n)); // down into the next area
      else this.start(n);
    },
  };
  const rumble = (strong: number, weak: number, ms?: number): void => consoleInput.rumble(strong, weak, ms);
  const env: LevelEnv = { save, persist, ctl, pressed, admin, game, rumble, spawnFx };
  const padCount = (): number => consoleInput.count;
  const touchShown = (): boolean => !touchEl.hidden;
  initDraw({ G, save, admin, game, padCount, touchShown });
  let titleScene: unknown = null;
  function titleFrame(t: number): HTMLCanvasElement | null {
    if (!CUT) return null;
    try { titleScene = titleScene || CUT.make('title', {}); return CUT.render(titleScene, t); }
    catch (e) { console.error(e); return null; }
  }
  initMenus({
    G, game, save, admin, knights, padCount, touchShown, knightName, persist, loadSave, useKnight, deleteKnight, onKey, sfx,
    titleFrame,
  });

  function onKey(code: string): void {
    const go = code === 'Enter' || code === 'Space' || code === 'KeyZ';
    if (code === 'KeyM') { save.muted = !save.muted; persist(); return; }
    if (code === 'KeyF' && (game.state === 'title' || game.state === 'mode' || game.state === 'settings')) { save.calm = !save.calm; persist(); sfx.click(); return; }
    if (code === 'Backquote' && (game.state === 'title' || game.state === 'mode')) {
      sfx.click(); admin.back = game.state; game.state = 'admin'; return;
    }
    if (code === 'KeyP' && (game.state === 'title' || game.state === 'mode')) { sfx.click(); openKnights(); return; }
    if (game.state === 'title') {
      const n = TITLE_BTNS.length, was = game.tSel;
      if (code === 'ArrowRight' || code === 'KeyD' || code === 'ArrowDown' || code === 'KeyS') game.tSel = (game.tSel + 1) % n;
      if (code === 'ArrowLeft' || code === 'KeyA' || code === 'ArrowUp' || code === 'KeyW') game.tSel = (game.tSel + n - 1) % n;
      if (game.tSel !== was) sfx.click();
      if (go) { sfx.click(); TITLE_BTNS[game.tSel].act(); }
    } else if (game.state === 'settings') {
      const n = SETTINGS.length, was = game.oSel;
      if (code === 'ArrowDown' || code === 'KeyS') game.oSel = (game.oSel + 1) % n;
      if (code === 'ArrowUp' || code === 'KeyW') game.oSel = (game.oSel + n - 1) % n;
      if (game.oSel !== was) sfx.click();
      if (go || code === 'ArrowLeft' || code === 'ArrowRight' || code === 'KeyA' || code === 'KeyD') { sfx.click(); SETTINGS[game.oSel].act(); }
      if (code === 'Escape') game.state = 'title';
    } else if (game.state === 'knights') {
      const rows = knightRows(), at = Math.max(0, rows.findIndex((r) => r.k.id === game.kId)), was = game.kId;
      if (code === 'ArrowDown' || code === 'KeyS') game.kId = rows[Math.min(rows.length - 1, at + 1)].k.id;
      if (code === 'ArrowUp' || code === 'KeyW') game.kId = rows[Math.max(0, at - 1)].k.id;
      if (code === 'ArrowRight' || code === 'KeyD') { game.kTab = (game.kTab + 1) % BOARDS.length; sfx.click(); }
      if (code === 'ArrowLeft' || code === 'KeyA') { game.kTab = (game.kTab + BOARDS.length - 1) % BOARDS.length; sfx.click(); }
      if (game.kId !== was) { game.kConfirm = null; game.kNote = ''; sfx.click(); }
      if (go) { sfx.click(); useKnight(game.kId); game.state = 'mode'; }
      if (code === 'KeyN') newKnight();
      if (code === 'KeyE') renameKnight();
      if (code === 'KeyX' || code === 'Delete' || code === 'Backspace') {
        sfx.click();
        if (game.kConfirm !== game.kId) { game.kConfirm = game.kId; game.kNote = ''; }
        else { game.kConfirm = null; game.kNote = deleteKnight(game.kId) ? '' : 'you need at least one knight'; game.kId = knights.cur; }
      }
      if (code === 'Escape') { game.kConfirm = null; game.state = game.kBack; }
    } else if (game.state === 'name') {
      if (code === 'Enter') {
        sfx.click();
        const k = knights.list.find((q) => q.id === game.nameFor);
        if (k) { k.name = cleanName(game.name, k.name); persistKnights(knights); }
        else { addKnight(cleanName(game.name, `KNIGHT ${knights.next + 1}`)); game.kId = knights.cur; }
        game.state = 'knights';
      }
      if (code === 'Escape') game.state = 'knights';
    } else if (game.state === 'admin') {
      const n = ADMIN_ITEMS.length, it = ADMIN_ITEMS[admin.sel], was = admin.sel;
      if (code === 'ArrowDown' || code === 'KeyS') admin.sel = (admin.sel + 1) % n;
      if (code === 'ArrowUp' || code === 'KeyW') admin.sel = (admin.sel + n - 1) % n;
      if (admin.sel !== was) { admin.confirmReset = false; sfx.click(); }
      if (code === 'ArrowLeft' || code === 'KeyA') { sfx.click(); it.act(-1); }
      if (code === 'ArrowRight' || code === 'KeyD') { sfx.click(); it.act(1); }
      if (go) { sfx.click(); it.act(0); }
      if (code === 'Escape' || code === 'Backquote') { admin.confirmReset = false; game.state = admin.back; }
    } else if (game.state === 'mode') {
      if (code === 'ArrowRight' || code === 'KeyD' || code === 'ArrowDown' || code === 'KeyS') { game.modeSel = Math.min(GAME_MODES.length - 1, game.modeSel + 1); sfx.click(); }
      if (code === 'ArrowLeft' || code === 'KeyA' || code === 'ArrowUp' || code === 'KeyW') { game.modeSel = Math.max(0, game.modeSel - 1); sfx.click(); }
      if (go) {
        sfx.click(); game.setMode(GAME_MODES[game.modeSel].id);
        const i = game.reached() - 1;
        if (i === 0) { loadLevel(game.mode, 0).catch(() => {}); playCut('intro', () => game.start(0)); } else game.start(i); // a fresh run opens at the castle
      }
      if (code === 'KeyL') {
        sfx.click(); game.setMode(GAME_MODES[game.modeSel].id);
        game.mapAnim = null; game.state = 'select'; game.sel = game.reached() - 1; updateSelectScroll(true);
      }
      if (code === 'Escape') game.state = 'title';
    } else if (game.state === 'select') {
      if (game.mapAnim) {
        if (code === 'Escape') { game.mapAnim = null; sfx.click(); }
        else if (go && game.mapAnim.t > 0.35) { const to = game.mapAnim.to; game.mapAnim = null; sfx.click(); game.start(to); }
        return;
      }
      const n = game.unlocked(), prevSel = game.sel;
      if (game.mode === 'single') {
        if (code === 'ArrowRight' || code === 'KeyD' || code === 'ArrowUp' || code === 'KeyW') game.sel = Math.min(n - 1, game.sel + 1);
        if (code === 'ArrowLeft' || code === 'KeyA' || code === 'ArrowDown' || code === 'KeyS') game.sel = Math.max(0, game.sel - 1);
        if (code === 'KeyE' || code === 'BracketRight') { const nextA = Math.min(3, areaOf(game.sel) + 1) * 10; if (nextA < n) game.sel = nextA; }
        if (code === 'KeyQ' || code === 'BracketLeft') game.sel = Math.max(0, (areaOf(game.sel) - 1) * 10);
        if (game.sel !== prevSel) sfx.click();
      } else {
        if (code === 'ArrowRight' || code === 'KeyD') game.sel = Math.min(n - 1, game.sel + 1);
        if (code === 'ArrowLeft' || code === 'KeyA') game.sel = Math.max(0, game.sel - 1);
        if (code === 'ArrowDown' || code === 'KeyS') game.sel = Math.min(n - 1, game.sel + SEL.cols);
        if (code === 'ArrowUp' || code === 'KeyW') game.sel = Math.max(0, game.sel - SEL.cols);
        if (game.sel !== prevSel) { sfx.click(); updateSelectScroll(); }
      }
      if (go) { sfx.click(); game.start(game.sel); }
      if (code === 'Escape') game.state = 'mode';
    } else if (game.state === 'play' && game.level && game.level.cine) {
      if (game.level.cine.t > 0.5 && (go || code === 'Escape')) game.level.endCine();
    } else if (game.state === 'play' && game.level && game.level.guide) {
      if (code === 'Escape' || code === 'KeyH' || (go && game.level.guide.t > GUIDE_GRACE)) game.level.closeGuide();
    } else if (game.state === 'play' && game.level) {
      const L = game.level;
      if (L.gameOver) { if ((go || code === 'KeyR') && L.gameOver.t > GAME_OVER_GRACE) game.restart(); } // RETRY
      else {
        if (code === 'KeyH' && L.bosses.length && !L.qte && !L.over && !L.won) L.openGuide(false);
        if (code === 'KeyR' && !L.won) { if (L.mode.players > 1) game.restart(); else L.kill(); }
        if (code === 'KeyN' && admin.unlock && !L.won && !L.over) L.win();
      }
      if (code === 'Escape') { game.mapAnim = null; game.state = 'select'; game.sel = game.idx; updateSelectScroll(true); }
    } else if (game.state === 'cutscene') {
      if (game.cut && game.cut.t > 0.5 && (go || code === 'Escape')) endCut(); // a short grace so a held jump doesn't skip it
    } else if (game.state === 'end') {
      if (go) { sfx.click(); openCredits('mode'); }
      else if (code === 'Escape') game.state = 'mode';
    } else if (game.state === 'credits') {
      if (go || code === 'Escape') { sfx.click(); game.state = game.creditsBack; }
    }
  }

  // clicks / taps on menus & wheel scrolling
  cv.addEventListener('pointerdown', (e: PointerEvent) => {
    audioOn();
    const r = cv.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * VW, y = ((e.clientY - r.top) / r.height) * VH;
    if (game.state === 'knights') {
      const tab = BOARDS.findIndex((_, i) => hitR(boardTab(i), x, y)), row = Math.floor((y - KROW.top) / KROW.h), rows = knightRows();
      if (tab >= 0) { game.kTab = tab; sfx.click(); }
      else if (hitR(KBTN.add, x, y)) onKey('KeyN');
      else if (hitR(KBTN.ren, x, y)) onKey('KeyE');
      else if (hitR(KBTN.del, x, y)) onKey('KeyX');
      else if (x > KROW.x && x < VW - KROW.x && row >= 0 && row < rows.length) { game.kId = rows[row].k.id; onKey('Enter'); }
      else if (y < 90) onKey('Escape');
      return;
    }
    if (game.state === 'name') { askName(); return; }
    if (game.state === 'mode' && hitR(KBTN.mode, x, y)) { onKey('KeyP'); return; }
    if (game.state === 'title') {
      const i = TITLE_BTNS.findIndex((_, j) => hitR(titleBtn(j), x, y));
      if (i >= 0) { game.tSel = i; onKey('Enter'); } else if (y > VH - 44 && x > VW - 120) onKey('Backquote');
    } else if (game.state === 'settings') {
      const i = SETTINGS.findIndex((_, j) => hitR(settingsRow(j), x, y));
      if (i >= 0) { game.oSel = i; onKey('Enter'); } else if (y < 90) onKey('Escape');
    } else if (game.state === 'admin') {
      const i = Math.floor((y - ADMIN_ROW.top + ADMIN_ROW.h / 2) / ADMIN_ROW.h);
      if (i >= 0 && i < ADMIN_ITEMS.length) { if (admin.sel !== i) admin.confirmReset = false; admin.sel = i; onKey('Enter'); }
      else if (y < 90) onKey('Escape');
    } else if (game.state === 'mode') {
      const i = modeHit(x, y);
      if (i >= 0) { game.modeSel = i; onKey('Enter'); }
      else if (y > VH - 70) onKey('KeyL');
      else if (y < 90) onKey('Escape');
    } else if (game.state === 'select') {
      if (game.mapAnim) {
        if (selectBackHit(x, y)) { game.mapAnim = null; sfx.click(); }
        else if (game.mapAnim.t > 0.35) { const to = game.mapAnim.to; game.mapAnim = null; sfx.click(); game.start(to); }
        return;
      }
      const tab = selectAreaTabHit(x, y);
      if (tab >= 0 && tab * 10 < game.unlocked()) { game.sel = tab * 10; sfx.click(); }
      else {
        const i = selectHit(x, y);
        if (i >= 0 && i < game.unlocked()) { game.sel = i; updateSelectScroll(); onKey('Enter'); }
        else if (selectBackHit(x, y)) onKey('Escape');
      }
    } else if (game.state === 'cutscene') { if (x > VW - 150 && y < 36) onKey('Enter'); }
    else if (game.state === 'play' && game.level && game.level.gameOver) { if (hitR(RETRY_BTN, x, y)) onKey('Enter'); }
    else if (game.state === 'play' && game.level && game.level.cine) onKey('Enter');
    else if (game.state === 'play' && game.level && game.level.guide) { if (game.level.guide.t > GUIDE_GRACE) game.level.closeGuide(); }
    else if (game.state === 'play' && game.level && game.level.bosses.length && !game.level.qte && !game.level.over && !game.level.won && hitR(GUIDE_BTN, x, y)) game.level.openGuide(false);
    else if (game.state === 'end' || game.state === 'credits') onKey('Enter');
  });
  cv.addEventListener('wheel', (e: WheelEvent) => {
    if (game.state === 'select') {
      e.preventDefault();
      if (game.mode === 'single') {
        if (game.mapAnim) return;
        const dir = Math.sign(e.deltaY);
        if (dir) {
          const nextA = clamp(areaOf(game.sel) + dir, 0, Math.floor((game.unlocked() - 1) / 10)) * 10;
          if (nextA !== areaOf(game.sel) * 10) { game.sel = nextA; sfx.click(); }
        }
      } else {
        game.targetScrollY = clamp(game.targetScrollY + Math.sign(e.deltaY) * 60, 0, maxSelectScroll());
      }
    }
  }, { passive: false });

  // ---------------------------------------------------------------- main loop
  function drawCut(c: NonNullable<Game['cut']>): void {
    let img: HTMLCanvasElement;
    try { img = CUT!.render(c.s, c.t); } catch (e) { console.error(e); endCut(); return; }
    G.frame(img);
    c.s.overlay(c.t, cutUI);
    skipButton(c.t); // the skip button, top right, always there
  }
  let last = performance.now(), acc = 0;
  function frame(now: number): void {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.time += dt;
    pollPads();
    if (game.state === 'play' && game.level) {
      acc += dt * admin.speed;
      while (acc >= STEP) { game.level.step(STEP); acc -= STEP; }
    }
    stepParticles(dt);
    updateFx(dt);
    if (game.message) { game.message.t += dt; if (game.message.t > 1.6) game.message = null; }
    if (game.state === 'cutscene' && game.cut) { game.cut.t += dt; if (game.cut.t >= game.cut.s.dur) endCut(); }
    if (game.state === 'select' && game.mapAnim) stepMapAnim(dt);
    if (game.state === 'credits') stepCredits(dt);
    const L = game.level;
    music.want(game.state === 'play' && L ? (L.bosses.some((b) => !b.dead) ? 'boss' + areaOf(game.idx) : 'area' + areaOf(game.idx)) : game.state === 'select' && game.mode === 'single' ? 'area' + areaOf(game.sel) : game.state === 'cutscene' && game.cut ? ({ intro: 'title', ending: 'ending' } as Record<string, string>)[game.cut.s.id] || 'area' + game.cut.s.id.slice(4) : game.state === 'end' ? 'win' : game.state === 'credits' ? 'credits' : 'title');

    render();
    const fire = game.state === 'play' && !!L && !!L.players[0].laser; // the touch FIRE button, only while you hold the lazer
    if (fireBtn && fireBtn.hidden === fire) fireBtn.hidden = !fire;
    requestAnimationFrame(frame);
  }
  function render(): void {
    const L = game.level;
    G.begin();
    if (game.state === 'title') drawTitle(game.time);
    else if (game.state === 'mode') drawMode(game.time);
    else if (game.state === 'select') drawSelect(game.time);
    else if (game.state === 'admin') drawAdmin(game.time);
    else if (game.state === 'knights') drawKnights(game.time);
    else if (game.state === 'settings') drawSettings(game.time);
    else if (game.state === 'name') drawName(game.time);
    else if (game.state === 'play' && L) drawLevel(L);
    else if (game.state === 'cutscene' && game.cut) drawCut(game.cut);
    else if (game.state === 'credits') drawCredits(game.time);
    else if (game.state === 'end') drawEnd(game.time);
    G.flush();
  }
  requestAnimationFrame(frame);

  // deterministic hooks for automated tests (no effect on normal play)
  window.__ragebait = {
    game, save, knights, key: onKey, useKnight, addKnight, deleteKnight, playCut, stepMapAnim, parseCredits, stepCredits, titleBtn, TITLE_BTNS,
    keys: ctl[0], pressed: pressed[0], ctl, pressedAll: pressed, pollPads, consoleInput,
    levels: LEVELS, modes: GAME_MODES, bosses: BOSSES, sim: 'wasm', renderer: 'webgl2', gfx: G,
    // draw one frame now (the tests read its pixels)
    draw: render,
    async preload(onlyMode?: ModeId | null, level1Based?: number | null) {
      const jobs: Promise<LevelDef>[] = [];
      for (const m of onlyMode ? [onlyMode] : GAME_MODES.map((q) => q.id)) {
        const list = course(m);
        if (level1Based) jobs.push(loadLevel(m, level1Based - 1));
        else for (let i = 0; i < list.length; i++) jobs.push(loadLevel(m, i));
      }
      await Promise.all(jobs);
    },
    async load(i: number, mode: ModeId = 'single') {
      game.setMode(mode);
      if (!course(mode)[i]?.build) await loadLevel(mode, i); // already loaded: starts right away (tests rely on it)
      game.start(i);
    },
    step(n = 1) { if (game.level) for (let i = 0; i < n; i++) game.level.step(STEP); },
    STEP,
  };
}

registerSinglesMode();
registerMultiMode();
registerSpecialMode();

startGame().catch((err) => {
  console.error('Failed to boot Master Baiter:', err);
  // no WebGL2 (or a broken boot): say so on the page instead of a black screen
  const msg = document.createElement('p');
  msg.textContent = /WebGL2/.test(String(err)) ? 'Master Baiter needs WebGL2, which this browser does not have.' : 'Master Baiter failed to start. Reload to try again.';
  msg.style.cssText = 'position:fixed;inset:0;margin:auto;height:2em;text-align:center;color:#e0453a;font:16px BoldPixels,monospace';
  document.body.append(msg);
});
