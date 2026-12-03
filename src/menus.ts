// The menus: title, settings, knights (profiles + leaderboard), naming a knight, mode select, level select, admin,
// and the end screen. Drawn with the stone panel() and the dimmed wall menuBg() from draw.ts.
import { AREAS, areaOf, art, MAP_NODES, MAP_SAWS, mapCurve } from './art';
import { C, P, TILE, VH, VW } from './constants';
import { BOSS_ART, D, drawBg, drawFx, drawPlayer, drawSaw, menuBg, panel, skullIcon, sn, text } from './draw';
import { type Gfx, LH, LW, PX } from './gfx';
import { clamp, GAME_MODES, LEVELS } from './helpers';
import type { Level } from './level';
import { KILLER } from './lines';
import { drawMobs } from './mobs';
import { dkey, type Knights, MAX_KNIGHTS } from './save';
import type { AdminState, Game, GameState, Mob, ModeId, SaveData } from './types';

const approach = (v: number, t: number, d: number): number => (v < t ? Math.min(v + d, t) : Math.max(v - d, t));
const course = (mode: ModeId): unknown[] => LEVELS[mode];

export interface MenuCtx {
  G: Gfx;
  game: Game;
  save: SaveData;
  admin: AdminState;
  knights: Knights;
  padCount(): number;
  touchShown(): boolean;
  knightName(): string;
  persist(): void;
  loadSave(id: number): SaveData;
  useKnight(id: number): void;
  deleteKnight(id: number): boolean;
  onKey(code: string): void;
  sfx: { click(): void; pop(): void; reveal(): void };
  // the 3D castle behind the title (cutscenes.ts), or null without WebGL / three.js
  titleFrame(t: number): HTMLCanvasElement | null;
}
let M!: MenuCtx;
export function initMenus(c: MenuCtx): void {
  M = c;
}
const R = (x: number, y: number, w: number, h: number, col: string): void => M.G.R(x, y, w, h, col);
export const hitR = (b: { x: number; y: number; w: number; h: number }, x: number, y: number): boolean => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;

// ---- title
export const TITLE_BTNS = [
  { label: 'PLAY', act(): void { M.game.state = 'mode'; } },
  { label: 'SETTINGS', act(): void { M.game.oSel = 0; M.game.state = 'settings'; } },
  { label: 'LEADERBOARD', act(): void { openKnights(); } },
  { label: 'CREDITS', act(): void { openCredits('title'); } },
  { label: 'EXIT', act(): void { try { window.close(); } catch { /* ignore */ } M.game.exitT = M.game.time; } },
];
export const titleBtn = (i: number): { x: number; y: number; w: number; h: number } => ({ x: 40, y: 174 + i * 54, w: 248, h: 44 });
export function drawTitle(t: number): void {
  const G = M.G, frame = M.titleFrame(t);
  if (frame) {
    G.frame(frame);
    return drawTitleText(t);
  }
  drawBg();
  // a little demo: the hero keeps getting got
  const cycle = t % 3.2, floorY = 10.5 * TILE;
  const gone = cycle > 1.6;
  G.fill(10 * TILE, floorY, 12 * TILE, 4, C.blockEdge);
  G.fill(10 * TILE, floorY + 4, 12 * TILE, TILE - 4, C.block);
  if (!gone) G.fill(18 * TILE, floorY, 2 * TILE, TILE, C.block);
  const px = 10.5 + Math.min(cycle, 1.6) * 5, fall = gone ? (cycle - 1.6) ** 2 * 40 : 0;
  if (fall < 8) drawPlayer({ x: px, y: 10.5 - P.h + fall, w: P.w, h: P.h, sx: 1, sy: 1, face: 1, dead: false }, { g: 1, invert: false });
  if (gone) G.fill(18 * TILE, floorY, 2 * TILE, TILE, C.bg1);
  drawTitleText(t);
}
function drawTitleText(t: number): void {
  const { game, save } = M;
  text('MASTER BAITER', VW / 2, 62, 80, C.player, 'center', null, '#1a0408');
  text('a platformer that does not like you', VW / 2, 112, 18, C.text, 'center', null, '#0a080c');
  TITLE_BTNS.forEach((b, i) => {
    const r = titleBtn(i), on = i === game.tSel;
    panel(r.x, r.y, r.w, r.h, on);
    text(b.label, r.x + r.w / 2, r.y + r.h / 2, 16, on ? C.portal : C.text);
  });
  const leaving = t - game.exitT < 3; // browsers only let a page close tabs it opened itself
  text(leaving ? 'the castle will not let you leave. close the tab.' : `${M.knightName()} · deaths so far: ${save.deaths}`, VW / 2, 474, 16, C.danger, 'center', null, '#0a080c');
  text('` admin', VW - 14, VH - 20, 12, C.dim, 'right', null, '#0a080c');
}

function padlock(cx: number, cy: number, col: string): void {
  R(cx - 6, cy - 10, 12, 2, col); R(cx - 6, cy - 10, 2, 8, col); R(cx + 4, cy - 10, 2, 8, col);
  R(cx - 10, cy - 2, 20, 14, col); R(cx - 2, cy + 2, 4, 6, '#0c080c');
}

// ---- admin panel: act(d), d = 0 for ENTER/click, -1/+1 for left/right
const SPEEDS = [1, 0.5, 0.25];
export const ADMIN_ITEMS = [
  { label: (): string => `play any level:  < ${GAME_MODES[M.admin.mode].name} >`, act(d: number): void {
    const { admin, game } = M;
    if (d) { admin.mode = (admin.mode + d + GAME_MODES.length) % GAME_MODES.length; return; }
    admin.unlock = true; game.setMode(GAME_MODES[admin.mode].id);
    game.mapAnim = null; game.state = 'select'; game.sel = 0; updateSelectScroll(true);
  } },
  { label: (): string => `unlock all levels: ${M.admin.unlock ? 'ON  (N skips a level)' : 'off'}`, act(): void { M.admin.unlock = !M.admin.unlock; } },
  { label: (): string => `god mode (traps can't kill): ${M.admin.god ? 'ON' : 'off'}`, act(): void { M.admin.god = !M.admin.god; } },
  { label: (): string => `game speed: ${M.admin.speed}x`, act(d: number): void { const a = M.admin; a.speed = SPEEDS[(SPEEDS.indexOf(a.speed) + (d < 0 ? SPEEDS.length - 1 : 1)) % SPEEDS.length]; } },
  { label: (): string => (M.admin.confirmReset ? 'erase ALL progress + deaths? ENTER again' : 'reset save data'), act(d: number): void {
    if (d) return;
    if (!M.admin.confirmReset) { M.admin.confirmReset = true; return; }
    try { localStorage.removeItem('ragebait.save.v1'); } catch { /* ignore */ }
    location.reload();
  } },
];
export const ADMIN_ROW = { top: 200, h: 46 };
export function drawAdmin(t: number): void {
  menuBg(t || 0);
  text('ADMIN PANEL', VW / 2, 90, 48, C.danger, 'center', null, '#1a0408');
  text('this session only · not saved', VW / 2, 132, 14, C.dim);
  panel(VW / 2 - 330, ADMIN_ROW.top - 34, 660, ADMIN_ITEMS.length * ADMIN_ROW.h + 22);
  ADMIN_ITEMS.forEach((it, i) => {
    const on = i === M.admin.sel;
    text(on ? `> ${it.label()} <` : it.label(), VW / 2, ADMIN_ROW.top + i * ADMIN_ROW.h, 20, on ? C.portal : C.text);
  });
  text('↑/↓ choose · ←/→ or ENTER change · ESC back', VW / 2, VH - 30, 14, C.dim, 'center', null, '#0a080c');
}

// ---- settings
export const SETTINGS = [
  { label: (): string => `SOUND: ${M.save.muted ? 'OFF' : 'ON'}`, key: 'M', act(): void { M.save.muted = !M.save.muted; M.persist(); } },
  { label: (): string => `FLASHING: ${M.save.calm ? 'REDUCED' : 'ON'}`, key: 'F', act(): void { M.save.calm = !M.save.calm; M.persist(); } },
  { label: (): string => 'BACK', key: 'ESC', act(): void { M.game.state = 'title'; } },
];
export const settingsRow = (i: number): { x: number; y: number; w: number; h: number } => ({ x: VW / 2 - 200, y: 180 + i * 70, w: 400, h: 52 });
export function drawSettings(t: number): void {
  menuBg(t);
  text('SETTINGS', VW / 2, 80, 48, C.portal, 'center', null, '#2a0a0a');
  text(`saved for ${M.knightName()}`, VW / 2, 122, 14, C.dim);
  SETTINGS.forEach((it, i) => {
    const r = settingsRow(i), on = i === M.game.oSel;
    panel(r.x, r.y, r.w, r.h, on);
    text(it.label(), r.x + 24, r.y + r.h / 2, 16, on ? C.portal : C.text, 'left');
    text(it.key, r.x + r.w - 24, r.y + r.h / 2, 16, C.dim, 'right');
  });
  text(M.padCount() ? '↑/↓ choose · A change · B back' : '↑/↓ choose · ENTER change · ESC back', VW / 2, VH - 30, 14, C.dim, 'center', null, '#0a080c');
}

// ---- knights: local profiles, each with its own save, ranked on a leaderboard
export const BOARDS = [
  { id: 'single', label: 'SINGLE' }, { id: 'multi', label: 'MULTI' }, { id: 'special', label: 'SPECIAL' },
  { id: 'shame', label: 'SHAME' },
];
export const NAME_MAX = 12;
export const KROW = { x: 150, top: 186, h: 30 };
export const KBTN = { add: { x: 130, y: 446, w: 260, h: 38 }, ren: { x: 410, y: 446, w: 200, h: 38 }, del: { x: 630, y: 446, w: 200, h: 38 }, mode: { x: VW - 250, y: 12, w: 236, h: 36 } };
export const boardTab = (i: number): { x: number; y: number; w: number; h: number } => ({ x: VW / 2 - 2 * 164 + i * 164 + 4, y: 128, w: 156, h: 36 });
export const cleanName = (s: string, fallback: string): string => s.toUpperCase().replace(/[^A-Z0-9 ._'-]/g, '').trim().slice(0, NAME_MAX) || fallback;
// each knight with its save; sorted for the current board (furthest first, fewer deaths breaks ties; shame: most deaths)
export function knightRows(): Array<{ k: { id: number; name: string }; s: SaveData }> {
  const { game, knights, save } = M;
  const b = BOARDS[game.kTab].id;
  const rows = knights.list.map((k) => ({ k, s: k.id === knights.cur ? save : M.loadSave(k.id) }));
  if (b === 'shame') return rows.sort((p, q) => q.s.deaths - p.s.deaths);
  return rows.sort((p, q) => (q.s.best[b] || 1) - (p.s.best[b] || 1) || p.s.deaths - q.s.deaths);
}
function nemesis(s: SaveData): string {
  let top: string | null = null;
  for (const k in s.causes) if (KILLER[k] && (!top || s.causes[k] > s.causes[top])) top = k;
  return top ? KILLER[top] : '-';
}
export function openKnights(): void {
  const { game, knights } = M;
  game.kBack = game.state; game.kId = knights.cur; game.kConfirm = null; game.kNote = '';
  game.kTab = Math.max(0, BOARDS.findIndex((b) => b.id === game.mode));
  game.state = 'knights';
}
export function newKnight(): void {
  const { game, knights } = M;
  M.sfx.click();
  if (knights.list.length >= MAX_KNIGHTS) { game.kNote = `the roster is full (${MAX_KNIGHTS}). delete one first.`; return; }
  game.nameFor = null; game.name = `KNIGHT ${knights.next + 1}`; game.nameFresh = true; game.state = 'name';
  if (M.touchShown() && !M.padCount()) askName(); // no keyboard on a phone: use the system text box
}
// edit the selected knight's name in place (the cursor starts at the end, so backspace trims it)
export function renameKnight(): void {
  const { game, knights } = M;
  M.sfx.click(); game.kConfirm = null; game.kNote = '';
  game.nameFor = game.kId; game.name = knights.list.find((k) => k.id === game.kId)!.name; game.nameFresh = false; game.state = 'name';
  if (M.touchShown() && !M.padCount()) askName();
}
export function askName(): void {
  const { game } = M;
  const n = window.prompt(game.nameFor != null ? 'Rename your knight' : 'Name your knight', game.name);
  if (n === null) { game.state = 'knights'; return; }
  game.name = n; M.onKey('Enter');
}
export function drawKnights(t: number): void {
  const { game, knights } = M;
  menuBg(t);
  text('KNIGHTS', VW / 2, 64, 48, C.portal, 'center', null, '#2a0a0a');
  text(BOARDS[game.kTab].id === 'shame' ? 'most deaths · and the trap that got them most' : 'furthest level reached · deaths break ties', VW / 2, 104, 14, C.dim);
  BOARDS.forEach((b, i) => {
    const r = boardTab(i), on = i === game.kTab;
    panel(r.x, r.y, r.w, r.h, on, !on);
    text(b.label, r.x + r.w / 2, r.y + r.h / 2, 16, on ? C.portal : C.dim);
  });
  const board = BOARDS[game.kTab].id, rows = knightRows();
  panel(KROW.x - 10, KROW.top - 10, VW - 2 * KROW.x + 20, MAX_KNIGHTS * KROW.h + 20);
  rows.forEach((row, i) => {
    const y = KROW.top + i * KROW.h + KROW.h / 2, sel = row.k.id === game.kId, cur = row.k.id === knights.cur;
    if (sel) R(KROW.x, y - KROW.h / 2 + 2, VW - 2 * KROW.x, KROW.h - 4, 'rgba(255,174,53,0.16)');
    const col = sel ? C.portal : C.text;
    text(`${i + 1}.`, KROW.x + 34, y, 16, C.dim, 'right');
    text(row.k.name + (cur ? '  (you)' : ''), KROW.x + 50, y, 16, col, 'left');
    if (board === 'shame') {
      skullIcon(500, y - 5, C.danger);
      text(String(row.s.deaths), 520, y, 16, C.danger, 'left');
      text(nemesis(row.s), VW - KROW.x - 12, y, 16, C.dim, 'right');
    } else {
      const n = course(board as ModeId).length, best = Math.min(row.s.best[board] || 1, n + 1);
      text(best > n ? 'CLEARED' : `level ${best} / ${n}`, 500, y, 16, best > n ? C.flag : col, 'left');
      skullIcon(VW - KROW.x - 96, y - 5, C.dim);
      text(String(row.s.deaths), VW - KROW.x - 12, y, 16, C.dim, 'right');
    }
  });
  const full = knights.list.length >= MAX_KNIGHTS, delOn = game.kConfirm === game.kId;
  panel(KBTN.add.x, KBTN.add.y, KBTN.add.w, KBTN.add.h, false, full);
  text('+ NEW KNIGHT (N)', KBTN.add.x + KBTN.add.w / 2, KBTN.add.y + KBTN.add.h / 2, 16, full ? C.dim : C.text);
  panel(KBTN.ren.x, KBTN.ren.y, KBTN.ren.w, KBTN.ren.h);
  text('RENAME (E)', KBTN.ren.x + KBTN.ren.w / 2, KBTN.ren.y + KBTN.ren.h / 2, 16, C.text);
  panel(KBTN.del.x, KBTN.del.y, KBTN.del.w, KBTN.del.h, delOn, knights.list.length < 2);
  text(delOn ? 'SURE? (X)' : 'DELETE (X)', KBTN.del.x + KBTN.del.w / 2, KBTN.del.y + KBTN.del.h / 2, 16, delOn ? C.danger : C.text);
  if (game.kNote) text(game.kNote, VW / 2, 500, 14, C.danger);
  text(M.padCount() ? '←/→ board · ↑/↓ knight · A play as · X new · Y rename · SELECT delete · B back' : '←/→ board · ↑/↓ knight · ENTER play as · ESC back', VW / 2, VH - 16, 12, C.dim, 'center', null, '#0a080c');
}
export function drawName(t: number): void {
  const { game } = M;
  menuBg(t);
  text(game.nameFor != null ? 'RENAME KNIGHT' : 'NAME YOUR KNIGHT', VW / 2, 150, 36, C.portal, 'center', null, '#2a0a0a');
  panel(VW / 2 - 220, 220, 440, 80, true);
  const cursor = !game.nameFresh && Math.sin(t * 6) > 0 ? '_' : ' ';
  text(game.name + cursor, VW / 2, 260, 32, game.nameFresh ? C.dim : C.text);
  text(M.padCount() ? 'A ok · B cancel' : 'type a name · ENTER ok · ESC cancel', VW / 2, 350, 16, C.dim);
}

// ---- level select: winding isometric overworld for single-player, scrolling grid for 2-player modes
export const SEL = { cols: 5, w: 120, h: 86, gapX: 24, gapY: 14, viewTop: 116, viewBottom: 404 };
const MAP_BACK_BTN = { x: 14, y: 14, w: 96, h: 36 };
const AREA_TABS = [0, 1, 2, 3].map((i) => ({ x: 708 + i * 60, y: 14, w: 56, h: 36 }));
const MAP_BRAZIERS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [[28, 210], [132, 146], [296, 96], [408, 114]],
  [[78, 92], [184, 186], [240, 88], [374, 166]],
  [[82, 174], [140, 92], [234, 198], [344, 114]],
  [[76, 176], [182, 76], [320, 168], [398, 120]],
];
const TRAIL_COL = ['#e0453a', '#6cc8ff', '#4be8c0', '#ff7828'];
const BRAZIER_COL = [['#ff5a1a', '#ffae35'], ['#3a8cff', '#9bdcff'], ['#28b890', '#6ae0c0'], ['#ff4a10', '#ffd23f']];

export function selectAreaTabHit(x: number, y: number): number {
  if (M.game.mode !== 'single') return -1;
  return AREA_TABS.findIndex((r) => hitR(r, x, y));
}
export function selectBackHit(x: number, y: number): boolean {
  return M.game.mode === 'single' ? hitR(MAP_BACK_BTN, x, y) : y < 90;
}
const rowStep = (): number => SEL.h + SEL.gapY;
export function maxSelectScroll(): number {
  const totalRows = Math.ceil(course(M.game.mode).length / SEL.cols);
  const visibleRows = Math.floor((SEL.viewBottom - SEL.viewTop + SEL.gapY) / rowStep());
  return Math.max(0, totalRows - visibleRows) * rowStep();
}
function selectRect(i: number, scroll = 0): { x: number; y: number; w: number; h: number } {
  const totalW = SEL.cols * SEL.w + (SEL.cols - 1) * SEL.gapX, x0 = (VW - totalW) / 2;
  const row = Math.floor(i / SEL.cols), col = i % SEL.cols;
  return { x: x0 + col * (SEL.w + SEL.gapX), y: SEL.viewTop + row * rowStep() - scroll, w: SEL.w, h: SEL.h };
}
export function selectHit(x: number, y: number): number {
  if (M.game.mode === 'single') {
    if (y < 64 || y > VH - 56) return -1;
    const area = areaOf(M.game.sel), nodes = MAP_NODES[area];
    for (let i = 0; i < nodes.length; i++) {
      const dx = (x - nodes[i][0] * PX) / 34, dy = (y - nodes[i][1] * PX) / 24;
      if (dx * dx + dy * dy <= 1) return area * 10 + i;
    }
    return -1;
  }
  if (y < SEL.viewTop || y > SEL.viewBottom) return -1;
  for (let i = 0; i < course(M.game.mode).length; i++) if (hitR(selectRect(i, M.game.scrollY), x, y)) return i;
  return -1;
}
export function updateSelectScroll(instantly = false): void {
  const { game } = M;
  if (game.mode === 'single') return;
  const row = Math.floor(game.sel / SEL.cols), step = rowStep();
  const visibleRows = Math.floor((SEL.viewBottom - SEL.viewTop + SEL.gapY) / step);
  const curScrollRow = Math.round(game.targetScrollY / step);
  if (row < curScrollRow) game.targetScrollY = row * step;
  else if (row >= curScrollRow + visibleRows) game.targetScrollY = (row - visibleRows + 1) * step;
  game.targetScrollY = clamp(game.targetScrollY, 0, maxSelectScroll());
  if (instantly) game.scrollY = game.targetScrollY;
}
export function stepMapAnim(dt: number): void {
  const anim = M.game.mapAnim;
  if (!anim) return;
  anim.t += dt;
  const cross = areaOf(anim.from) !== areaOf(anim.to);
  const walkStart = cross ? 0 : 0.35, unlockAt = cross ? 0.85 : 1.15;
  const endAt = anim.fresh ? (cross ? 1.65 : 2.0) : (cross ? 1.35 : 1.55);
  if (anim.t > walkStart && anim.t < unlockAt) {
    const s = Math.floor(clamp((anim.t - walkStart) / (unlockAt - walkStart), 0, 1) * 5);
    if (s > anim.step) { anim.step = s; M.sfx.click(); }
  }
  if (anim.t >= unlockAt && anim.step < 99) {
    anim.step = 99;
    M.sfx.reveal();
    if (anim.fresh) M.sfx.pop();
  }
  if (anim.t >= endAt) {
    const to = anim.to;
    M.game.mapAnim = null;
    M.game.start(to);
  }
}
function drawOval(cx: number, cy: number, rx: number, ry: number, col: string): void {
  for (let dy = -ry; dy <= ry; dy += PX) {
    const k = dy / ry, hw = sn(rx * Math.sqrt(Math.max(0, 1 - k * k)));
    if (hw > 0) R(cx - hw, cy + dy, hw * 2, PX, col);
  }
}
function drawSingleSelect(t: number): void {
  const { game, save, G } = M, anim = game.mapAnim;
  const area = areaOf(game.sel), A = AREAS[area], nodes = MAP_NODES[area];
  const unlocked = game.unlocked();
  const cross = !!anim && areaOf(anim.from) !== areaOf(anim.to);
  const walkStart = cross ? 0 : 0.35, unlockAt = cross ? 0.85 : 1.15;
  const visibleUnlocked = anim && anim.fresh && anim.t < unlockAt ? Math.min(unlocked, anim.to) : unlocked;

  G.image(art.map[area], 0, 0, LW, LH, 0, 0, VW, VH);

  // spinning saws in cliff archways
  MAP_SAWS[area].forEach(([sx, sy], i) => {
    drawSaw({ x: (sx * PX) / TILE, y: (sy * PX) / TILE, r: 0.42, rot: t * (i % 2 ? -5 : 5) });
  });

  // flickering rampart braziers
  const [f0, f1] = BRAZIER_COL[area];
  MAP_BRAZIERS[area].forEach(([bx, by], i) => {
    const x = sn(bx * PX), y = sn(by * PX), fl = Math.floor(t * 9 + i * 1.7) % 3;
    R(x - 6, y, 12, 4, '#2a2430'); R(x - 4, y + 4, 8, 4, '#18141c'); R(x - 6, y - 2, 12, 2, '#6d6578');
    R(x - 4, y - 8 - fl * 2, 8, 6 + fl * 2, f0);
    R(x - 2, y - 10 - fl * 2, 4, 6, f1);
    if (fl === 1) R(x - 2, y - 14, 2, 2, '#ffffff');
  });

  // area-specific living details
  if (area <= 1) {
    for (let i = 0; i < 2; i++) {
      const bx = sn(((t * (28 + i * 12) + i * 240) % (VW + 80)) - 40);
      const by = sn(112 + i * 38 + Math.sin(t * 4 + i * 2) * 14);
      const wing = Math.floor(t * 10 + i * 3) % 2;
      R(bx - 4, by, 8, 4, '#241828');
      R(bx - 10, by + (wing ? -4 : 2), 6, 4, '#3a243e');
      R(bx + 4, by + (wing ? -4 : 2), 6, 4, '#3a243e');
      R(bx - 2, by, 2, 2, '#ff3b5c'); R(bx + 2, by, 2, 2, '#ff3b5c');
    }
  }
  if (area === 0 || area === 2) {
    const col = area === 0 ? '#4ed65c' : '#3ad6b0';
    for (const i of [2, 6]) {
      const sx = sn(nodes[i][0] * PX + (i === 2 ? -42 : 42)), sy = sn(nodes[i][1] * PX - 8 - Math.abs(Math.sin(t * 4 + i)) * 6);
      R(sx - 6, sy, 12, 8, '#0c080c'); R(sx - 4, sy + 2, 8, 6, col);
      R(sx - 2, sy + 4, 2, 2, '#0c080c'); R(sx + 2, sy + 4, 2, 2, '#0c080c');
    }
  }
  if (area === 2) {
    for (let i = 0; i < 4; i++) {
      const rx = sn(((i * 230 + t * 22) % (VW - 80)) + 40), ry = sn(310 + i * 44);
      G.alpha = 0.45; R(rx, ry, 28, 2, '#6ae0c0'); G.alpha = 1;
    }
  }
  if (area === 3) {
    for (let i = 0; i < 8; i++) {
      const u = (t * 0.45 + i * 0.13) % 1, ex = sn(((i * 119) % (VW - 80)) + 40), ey = sn(VH - 58 - u * 180);
      G.alpha = 1 - u; R(ex, ey, 4, 4, i % 2 ? '#ffb43a' : '#ff5a1a'); G.alpha = 1;
    }
    const cx = sn(nodes[9][0] * PX - 50), cy = sn(nodes[9][1] * PX - 22);
    R(cx - 10, cy - 8, 20, 14, '#0c080c'); R(cx - 8, cy - 6, 16, 10, '#8a5a2b');
    R(cx - 8, cy - 6, 16, 4, '#d89020'); R(cx - 2, cy - 2, 4, 4, '#ffe27a');
  }

  // dashed path connectors between nodes
  const trailCol = TRAIL_COL[area];
  for (let s = 0; s < nodes.length - 1; s++) {
    const targetIdx = area * 10 + s + 1;
    const walkSeg = !!anim && !cross && areaOf(anim.from) === area && anim.from === area * 10 + s;
    const segK = walkSeg ? clamp((anim.t - walkStart) / (unlockAt - walkStart), 0, 1) : 1;
    for (const u of [0.22, 0.36, 0.5, 0.64, 0.78]) {
      const [px, py] = mapCurve(area, s, u);
      const x = sn(px * PX), y = sn(py * PX);
      const lit = targetIdx < visibleUnlocked || (walkSeg && u <= segK + 0.05);
      R(x - 4, y - 3, 8, 6, '#0c080c');
      R(x - 2, y - 2, 4, 4, lit ? trailCol : '#18141e');
    }
  }

  // level medallions
  const beatenAll = (save.best.single || 1) > 40;
  for (let i = 0; i < nodes.length; i++) {
    const idx = area * 10 + i, cx = sn(nodes[i][0] * PX), cy = sn(nodes[i][1] * PX);
    const boss = i === 9, rx = boss ? 30 : 24, ry = boss ? 18 : 14;
    const open = idx < visibleUnlocked;
    const cleared = idx < visibleUnlocked - 1 || (idx === 39 && beatenAll);
    const on = idx === game.sel && !anim;
    const pulse = on && !save.calm ? Math.sin(t * 6) * 0.5 + 0.5 : 0;

    drawOval(cx, cy + 4, rx + 2, ry + 2, '#0c080c');
    if (on) drawOval(cx, cy, rx + 4, ry + 4, pulse > 0.5 ? '#ffe27a' : C.portal);
    const rim = on ? '#ffe27a' : cleared ? '#d89020' : open ? A.title : '#322c3c';
    drawOval(cx, cy, rx, ry, rim);
    drawOval(cx, cy - 2, rx - 4, ry - 4, open ? (cleared ? '#4a3d4a' : '#2e2736') : '#18141e');

    if (anim && anim.to === idx && anim.t >= unlockAt) {
      const u = clamp((anim.t - unlockAt) / 0.55, 0, 1);
      G.alpha = (1 - u) * (save.calm ? 0.5 : 1);
      drawOval(cx, cy, sn(rx + u * 26), sn(ry + u * 16), '#ffe27a');
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        R(sn(cx + Math.cos(a) * (rx + u * 24)) - 2, sn(cy + Math.sin(a) * (ry + u * 16)) - 2, 4, 4, '#ffe27a');
      }
      G.alpha = 1;
    }

    if (open) {
      text(String(idx + 1), cx, cy - 3, boss ? 18 : 16, on ? '#ffe27a' : cleared ? '#ffd23f' : C.text, 'center', null, '#0c080c');
      if (boss) { R(cx - 6, cy - ry - 4, 12, 4, '#ffd23f'); R(cx - 6, cy - ry - 6, 4, 2, '#ffd23f'); R(cx + 2, cy - ry - 6, 4, 2, '#ffd23f'); }
    } else {
      padlock(cx, cy - 2, '#4a4352');
    }
  }

  // knight avatar on current / marching node
  let kx = nodes[clamp(game.sel - area * 10, 0, 9)][0], ky = nodes[clamp(game.sel - area * 10, 0, 9)][1];
  let face = 1, vx = 0, dy = -Math.round(Math.abs(Math.sin(t * 3)) * 1.5);
  if (anim && areaOf(anim.to) === area) {
    const seg = cross ? -1 : anim.from - area * 10;
    if (anim.t < walkStart) {
      [kx, ky] = nodes[Math.max(0, anim.from - area * 10)];
      dy = 0;
    } else if (anim.t < unlockAt) {
      const u = clamp((anim.t - walkStart) / (unlockAt - walkStart), 0, 1);
      const eu = u * u * (3 - 2 * u);
      [kx, ky] = mapCurve(area, seg, eu);
      const [nx2] = mapCurve(area, seg, Math.min(1, eu + 0.04));
      face = nx2 >= kx ? 1 : -1;
      vx = 4;
      dy = -Math.abs(Math.sin(u * Math.PI * 3)) * 5;
    } else {
      [kx, ky] = nodes[anim.to - area * 10];
      const hopU = clamp((anim.t - unlockAt) / 0.35, 0, 1);
      dy = -Math.sin(hopU * Math.PI) * 8;
    }
  }
  drawPlayer(
    { idx: 0, x: (kx * PX) / TILE - P.w / 2, y: (ky * PX - 8 + dy * PX) / TILE - P.h, w: P.w, h: P.h, sx: 1, sy: 1, face, vx, grounded: dy === 0 },
    { g: 1, invert: false, t }
  );
  if (!anim) {
    const mx = sn(kx * PX), my = sn(ky * PX - 44 + Math.sin(t * 5) * 4);
    R(mx - 6, my, 12, 4, '#ffe27a'); R(mx - 4, my + 4, 8, 4, '#ffe27a'); R(mx - 2, my + 8, 4, 4, '#ffe27a');
  }

  // top & bottom bars
  G.fill(0, 0, VW, 64, 'rgba(10,8,12,0.86)');
  R(0, 62, VW, 2, A.stone[1]);
  panel(MAP_BACK_BTN.x, MAP_BACK_BTN.y, MAP_BACK_BTN.w, MAP_BACK_BTN.h);
  text('< ESC', MAP_BACK_BTN.x + MAP_BACK_BTN.w / 2, MAP_BACK_BTN.y + MAP_BACK_BTN.h / 2, 15, C.text);
  text(`STAGE ${area + 1} · ${A.name}`, 406, 32, 20, A.title, 'center', null, '#0a080c');
  AREA_TABS.forEach((r, i) => {
    const tabOpen = i * 10 < unlocked;
    panel(r.x, r.y, r.w, r.h, i === area, !tabOpen);
    text(['I', 'II', 'III', 'IV'][i], r.x + r.w / 2, r.y + r.h / 2, 14, i === area ? C.portal : tabOpen ? C.text : C.dim);
  });

  G.fill(0, VH - 56, VW, 56, 'rgba(10,8,12,0.88)');
  R(0, VH - 56, VW, 2, A.stone[1]);
  if (anim) {
    const def = LEVELS.single[anim.to];
    const msg = anim.t >= unlockAt
      ? (anim.fresh ? `UNLOCKED: ${anim.to + 1}. ${def.name.toUpperCase()}!` : `NEXT: ${anim.to + 1}. ${def.name.toUpperCase()}`)
      : `STAGE CLEAR · MARCHING TO LEVEL ${anim.to + 1}...`;
    text(msg, VW / 2, VH - 35, 18, anim.t >= unlockAt ? C.portal : C.text, 'center', null, '#0a080c');
    text('ENTER / CLICK continue · ESC stay on map', VW / 2, VH - 14, 12, C.dim);
  } else {
    const s = LEVELS.single[game.sel], ld = save.levelDeaths[dkey('single', game.sel)] || 0;
    text(`${game.sel + 1}. ${s ? s.name.toUpperCase() : ''}`, 24, VH - 35, 20, C.portal, 'left', null, '#0a080c');
    skullIcon(VW - 120, VH - 41, C.danger);
    text(String(ld), VW - 100, VH - 35, 16, C.danger, 'left');
    text(M.padCount() ? '←/→ pick · A play · B back' : '←/→ pick · Q/E stage · ENTER play · ESC back', VW / 2, VH - 14, 12, C.dim);
  }
}
export function drawSelect(t: number): void {
  const { game, save, G } = M;
  if (game.mode === 'single') return drawSingleSelect(t);
  menuBg(t, areaOf(game.sel));
  text('PICK YOUR POISON', VW / 2, 45, 36, C.player, 'center', null, '#1a0408');
  text(`${GAME_MODES.find((m) => m.id === game.mode)!.name} · ESC back · ↑/↓/Wheel to scroll`, VW / 2, 82, 13, C.dim, 'center', null, '#0a080c');
  game.scrollY = approach(game.scrollY, game.targetScrollY, 20); // smooth scroll
  G.clip(0, SEL.viewTop, VW, SEL.viewBottom - SEL.viewTop);
  for (let i = 0; i < course(game.mode).length; i++) {
    const r = selectRect(i, game.scrollY);
    if (r.y + r.h < SEL.viewTop - 5 || r.y > SEL.viewBottom + 5) continue;
    const open = i < game.unlocked(), on = i === game.sel;
    panel(r.x, r.y, r.w, r.h, on, !open);
    R(r.x + 4 * PX, r.y + 4 * PX, r.w - 8 * PX, PX, open ? AREAS[areaOf(i)].title : '#2a2430'); // which area it's in
    if (open) {
      text(String(i + 1), r.x + r.w / 2, r.y + 34, 30, on ? C.portal : C.text);
      const d = save.levelDeaths[dkey(game.mode, i)] || 0;
      const w = text(String(d), r.x + r.w / 2 + 10, r.y + 66, 13, C.danger);
      skullIcon(r.x + r.w / 2 + 10 - w / 2 - 20, r.y + 56, C.danger);
    } else padlock(r.x + r.w / 2, r.y + r.h / 2, '#4a4352');
  }
  G.unclip();
  // scrollbar
  const maxScroll = maxSelectScroll();
  if (maxScroll > 0) {
    const tx = VW - 30, ty = SEL.viewTop, th = SEL.viewBottom - SEL.viewTop;
    R(tx, ty, 6, th, '#16121c');
    const thumbH = Math.max(32, th * (th / (th + maxScroll)));
    R(tx, ty + (game.scrollY / maxScroll) * (th - thumbH), 6, thumbH, C.portal);
  }
  // the selected level's name and area
  const s = LEVELS[game.mode][game.sel];
  if (s) {
    text(s.name, VW / 2, VH - 64, 22, C.portal, 'center', null, '#0a080c');
    text(AREAS[areaOf(game.sel)].name, VW / 2, VH - 28, 13, AREAS[areaOf(game.sel)].text, 'center', null, '#0a080c');
  }
}

// ---- mode select: three cards
const MCARD = { w: 300, h: 260, gap: 10, top: 140 };
function modeRect(i: number): { x: number; y: number; w: number; h: number } {
  const n = GAME_MODES.length, x0 = (VW - (n * MCARD.w + (n - 1) * MCARD.gap)) / 2;
  return { x: x0 + i * (MCARD.w + MCARD.gap), y: MCARD.top, w: MCARD.w, h: MCARD.h };
}
export function modeHit(x: number, y: number): number {
  return GAME_MODES.findIndex((_, i) => hitR(modeRect(i), x, y));
}
export function drawMode(t: number): void {
  const { game, save, G } = M;
  menuBg(t);
  text('CHOOSE YOUR SUFFERING', VW / 2, 80, 36, C.player, 'center', null, '#1a0408');
  panel(KBTN.mode.x, KBTN.mode.y, KBTN.mode.w, KBTN.mode.h);
  text(`${M.knightName()} · ${M.padCount() ? 'BACK' : 'P'}`, KBTN.mode.x + KBTN.mode.w / 2, KBTN.mode.y + KBTN.mode.h / 2, 16, C.portal);
  const fakeL = { g: 1, invert: false };
  GAME_MODES.forEach((m, i) => {
    const r = modeRect(i), on = i === game.modeSel, cx = r.x + r.w / 2;
    panel(r.x, r.y, r.w, r.h, on);
    // a little preview
    const bob = (k: number): number => Math.abs(Math.sin(t * 3 + k)) * 0.5;
    G.save(); G.translate(cx, r.y + 105); G.scale(1.6, 1.6); G.translate(-cx, -(r.y + 105));
    const py = (r.y + 105) / TILE;
    if (m.id === 'single') {
      drawPlayer({ idx: 0, x: cx / TILE - 0.4, y: py - P.h - bob(0), w: P.w, h: P.h, sx: 1, sy: 1, face: 1 }, fakeL);
    } else if (m.id === 'multi') {
      drawPlayer({ idx: 0, x: cx / TILE - 1.2, y: py - P.h - bob(0), w: P.w, h: P.h, sx: 1, sy: 1, face: 1 }, fakeL);
      drawPlayer({ idx: 1, x: cx / TILE + 0.4, y: py - P.h - bob(1.5), w: P.w, h: P.h, sx: 1, sy: 1, face: -1 }, fakeL);
    }
    G.restore();
    if (m.id === 'special') {
      const wob = Math.sin(t * 5) * 0.12;
      G.save(); G.translate(cx, r.y + 85); G.rotate(wob);
      text('?', 0, 0, 96, C.portal); G.restore();
      for (let k = 0; k < 5; k++) {
        const a = t * 1.5 + k * 1.256;
        G.alpha = 0.5 + 0.5 * Math.sin(t * 6 + k);
        G.fill(cx + Math.cos(a) * 70 - 2, r.y + 85 + Math.sin(a) * 40 - 2, 4, 4, k % 2 ? C.player : C.spike);
      }
      G.alpha = 1;
    }
    text(m.name, cx, r.y + 175, 22, on ? C.portal : C.text);
    text(m.sub, cx, r.y + 205, 14, C.dim);
    const lvl = Math.min(save.progress[m.id] || 1, course(m.id).length);
    text(`level ${lvl} / ${course(m.id).length}`, cx, r.y + 235, 13, C.danger, 'center', 'normal');
  });
  const m = GAME_MODES[game.modeSel], pads = M.padCount();
  text(pads ? `Controller${pads > 1 ? `s (${pads})` : ''} connected · Stick/D-pad move · A jump` : m.hint, VW / 2, MCARD.top + MCARD.h + 45, 15, C.portal, 'center', null, '#0a080c');
  if (m.players > 1 && matchMedia('(pointer: coarse)').matches && pads < 2) text('2-player modes need a keyboard or 2 controllers', VW / 2, MCARD.top + MCARD.h + 72, 13, C.danger, 'center', 'normal');
  text(pads ? '←/→ choose · A play · Y pick level · B back' : '←/→ choose · ENTER play · L pick level · ESC back', VW / 2, VH - 30, 14, C.dim, 'center', null, '#0a080c');
}

// ---- the bottom of the castle: braziers, a stone tablet with your record
export function drawEnd(t: number): void {
  const { game, save, G } = M;
  drawBg(3);
  G.fill(0, 0, VW, VH, 'rgba(5,4,8,0.35)');
  drawFx('brazier', t, 2.4 * TILE, VH - 6); drawFx('brazier', t + 1.3, VW - 2.4 * TILE, VH - 6);
  panel(VW / 2 - 290, 110, 580, 290, true);
  text('YOU WIN.', VW / 2, 170, 80, C.portal, 'center', null, '#2a0a0a');
  text(GAME_MODES.find((m) => m.id === game.mode)!.endSub, VW / 2, 230, 18, C.text);
  text(`total deaths: ${save.deaths}`, VW / 2, 290, 30, C.danger);
  const rank = save.deaths < 25 ? 'suspiciously good' : save.deaths < 60 ? 'respectable suffering' : save.deaths < 120 ? 'certified rager' : 'controller is in the wall';
  text(`rank: ${rank}`, VW / 2, 345, 18, C.text);
  if (Math.sin(t * 4) > -0.3) text(M.padCount() ? 'press A for credits' : 'press SPACE for credits', VW / 2, 450, 20, C.player, 'center', null, '#0a080c');
}

// ---- credits: loaded from public/credits.txt, scrolling over a live dungeon parade
export interface CreditItem { kind: 'head' | 'line' | 'gap'; text: string; y: number }
const FALLBACK_CREDITS = '# MASTER BAITER\nA Dungeon Platformer That Does Not Like You\n\nTHANK YOU FOR PLAYING!';
const CREDITS_SPEED = 42;
export function parseCredits(raw: string): { items: CreditItem[]; height: number } {
  const items: CreditItem[] = [];
  let y = 0;
  if (!raw.trim()) return { items, height: 0 };
  for (const rawLine of raw.replace(/\r/g, '').trimEnd().split('\n')) {
    const trimmed = rawLine.trim();
    if (!trimmed) { items.push({ kind: 'gap', text: '', y }); y += 20; continue; }
    const head = trimmed.startsWith('#');
    items.push({ kind: head ? 'head' : 'line', text: head ? trimmed.slice(1).trim() : trimmed, y });
    y += head ? 36 : 26;
  }
  return { items, height: y };
}
let creditList = parseCredits(FALLBACK_CREDITS);
export async function loadCredits(): Promise<void> {
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}credits.txt`, { cache: 'no-cache' });
    if (res.ok) creditList = parseCredits(await res.text());
  } catch { /* keep fallback */ }
}
export function openCredits(back: GameState): void {
  M.game.creditsBack = back;
  M.game.creditsT = 0;
  M.game.state = 'credits';
  void loadCredits();
}
export function stepCredits(dt: number): void {
  M.game.creditsT += dt;
  if (M.game.creditsT * CREDITS_SPEED > creditList.height + VH - 10) {
    M.game.state = M.game.creditsBack;
  }
}
export function drawCredits(t: number): void {
  const { game, G } = M;
  const span = 40; // wraps entities smoothly across [-4, 36] tiles
  const wrap = (x0: number, speed: number): number => ((((x0 + t * speed) % span) + span) % span) - 4;
  const phase = (t / 9) % 4, area = Math.floor(phase), nextArea = (area + 1) % 4;
  const fade = clamp((phase - area - 0.82) / 0.18, 0, 1);
  const bgScroll = (t * 22) % VW, floorScroll = (t * 54) % VW;

  G.pattern(art.bg[area], 0, 0, VW, VH, -bgScroll, 0);
  if (fade > 0) { G.alpha = fade; G.pattern(art.bg[nextArea], 0, 0, VW, VH, -bgScroll, 0); G.alpha = 1; }
  G.fill(0, 0, VW, VH, 'rgba(5,4,8,0.48)');

  // scrolling torches & ambient embers along the back wall
  for (let i = 0; i < 3; i++) {
    const tx = (((i * 340 - t * 28) % (VW + 120)) + (VW + 120)) % (VW + 120) - 60;
    drawFx('torch', t + i * 0.7, tx, 11.8 * TILE);
  }
  for (let i = 0; i < 10; i++) {
    const u = (t * 0.35 + i * 0.11) % 1;
    G.alpha = 1 - u;
    R(sn(((i * 107 + t * 18) % (VW - 40)) + 20), sn(15 * TILE - u * 220), 4, 4, i % 2 ? '#ffae35' : '#ff5a1a');
  }
  G.alpha = 1;

  // scrolling dungeon stone floor
  const floorTile = 15, floorY = floorTile * TILE;
  G.pattern(art.face[area], 0, floorY, VW, VH - floorY, -floorScroll, floorY);
  G.pattern(art.top[area], 0, floorY, VW, art.top[area].h * PX, -floorScroll, floorY);

  // moving mobs (slimes, goblins, archers), bosses, and the knights themselves
  const mkMob = (kind: Mob['kind'], x: number, y: number, w: number, h: number, vx: number, face: number, grounded: boolean): Mob =>
    ({ kind, x, y, w, h, vx, vy: 0, face, grounded, dead: false, deadT: 0, t, speed: Math.abs(vx), minX: -6, maxX: 38, aggro: 0, hop: 0, hopT: 0, fireRate: 0, drawTime: 0, arrowSpeed: 0, fireT: 0, drawT: 0, aim: null, edge: false });
  const slimeH = (i: number): number => Math.abs(Math.sin(t * 3.8 + i * 1.9)) * 1.15;
  const mobs: Mob[] = [
    mkMob('slime', wrap(4, 2.5), floorTile - 0.7 - slimeH(0), 0.9, 0.7, 2.5, 1, slimeH(0) < 0.08),
    mkMob('slime', wrap(26, -2.1), floorTile - 0.7 - slimeH(1), 0.9, 0.7, -2.1, -1, slimeH(1) < 0.08),
    mkMob('goblin', wrap(12, 3.4), floorTile - 0.95, 0.85, 0.95, 3.4, 1, true),
    mkMob('goblin', wrap(20, 2.9), floorTile - 0.95, 0.85, 0.95, 2.9, 1, true),
    mkMob('archer', wrap(31, 2.0), floorTile - 0.95, 0.85, 0.95, 2.0, 1, true),
  ];
  const gnasher = { id: 'gnasher', x: wrap(8, 2.4), y: 11.2 + Math.sin(t * 2.6) * 0.5, w: 1.6, h: 1.2, face: 1, state: 'swim', under: false, jaw: 0.25 + 0.25 * Math.sin(t * 6), inv: 0, dead: false };
  const hz = [1, 2, 3].map((k) => ({ boss: gnasher, atk: 'body', r: 0.45, live: true, rot: t * 8, x: gnasher.x - k * 0.85, y: gnasher.y + 0.6 + Math.sin(t * 5 + k) * 0.14 }));
  const fakeL = { blocks: [], hz, dark: false, t, mobs } as unknown as Level;
  drawMobs(fakeL, D);

  const warden = { id: 'warden', x: wrap(18, 1.6), y: floorTile - 2.6, w: 2.2, h: 2.6, face: 1, state: 'walk', hasHalberd: true, archers: [], inv: 0, dead: false };
  const undertaker = { id: 'undertaker', x: wrap(30, -1.9), y: 10.6 + Math.sin(t * 2.3) * 0.45, w: 1.4, h: 2.6, face: -1, state: 'wait', scytheOut: true, coffins: [], inv: 0, dead: false };
  const mimic = { id: 'mimicBoss', x: wrap(24, -2.2), y: 11.8 + Math.sin(t * 3.4) * 0.45, w: 1.8, h: 1.4, face: -1, state: 'walk', legs: 1, wings: 1, eyes: true, lid: 0.35 + 0.35 * Math.abs(Math.sin(t * 5)), decoys: [], inv: 0, dead: false };
  BOSS_ART.warden?.draw(warden, fakeL, t, D);
  BOSS_ART.undertaker?.lit?.(undertaker, fakeL, t, D);
  BOSS_ART.gnasher?.draw(gnasher, fakeL, t, D);
  BOSS_ART.mimicBoss?.draw(mimic, fakeL, t, D);

  for (const [idx, off] of [[0, 0], [1, -1.5]] as const) {
    const hop = Math.max(0, Math.sin(t * 2.4 + idx * 1.4)) * 1.1;
    drawPlayer({ idx, x: wrap(2 + off, 3.2), y: floorTile - P.h - hop, w: P.w, h: P.h, sx: 1, sy: 1, face: 1, vx: 4, grounded: hop < 0.05 }, { g: 1, invert: false, t });
  }

  // scrolling credits text
  const topY = VH - 80 - game.creditsT * CREDITS_SPEED;
  G.clip(0, 12, VW, floorY - 18);
  for (const item of creditList.items) {
    if (item.kind === 'gap') continue;
    const y = topY + item.y;
    if (y < -30 || y > floorY + 20) continue;
    if (item.kind === 'head') text(item.text, VW / 2, y, 26, C.portal, 'center', null, '#0a080c');
    else text(item.text, VW / 2, y, 16, C.text, 'center', null, '#0a080c');
  }
  G.unclip();

  text(M.padCount() ? 'A / B back' : 'SPACE / ESC back', VW / 2, VH - 20, 13, C.dim, 'center', null, '#0a080c');
}

