// The menus: title, settings, knights (profiles + leaderboard), naming a knight, mode select, level select, admin,
// and the end screen. Drawn with the stone panel() and the dimmed wall menuBg() from draw.ts.
import { AREAS, areaOf } from './art';
import { C, P, TILE, VH, VW } from './constants';
import { drawBg, drawFx, drawPlayer, menuBg, panel, skullIcon, sn, text } from './draw';
import { type Gfx, PX } from './gfx';
import { GAME_MODES, LEVELS } from './helpers';
import { KILLER } from './lines';
import { dkey, type Knights, MAX_KNIGHTS } from './save';
import type { AdminState, Game, ModeId, SaveData } from './types';

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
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
  sfx: { click(): void };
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
  { label: 'EXIT', act(): void { try { window.close(); } catch { /* ignore */ } M.game.exitT = M.game.time; } },
];
export const titleBtn = (i: number): { x: number; y: number; w: number; h: number } => ({ x: VW / 2 - 2 * 222 + i * 222 + 6, y: 384, w: 210, h: 46 });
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
  text(leaving ? 'the castle will not let you leave. close the tab.' : `${M.knightName()} · deaths so far: ${save.deaths}`, VW / 2, 458, 16, C.danger, 'center', null, '#0a080c');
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
    game.state = 'select'; game.sel = 0; updateSelectScroll(true);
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
  text(M.padCount() ? '←/→ board · ↑/↓ knight · A play as · Y rename · B back' : '←/→ board · ↑/↓ knight · ENTER play as · ESC back', VW / 2, VH - 16, 12, C.dim, 'center', null, '#0a080c');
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

// ---- level select: a scrolling grid
export const SEL = { cols: 5, w: 120, h: 86, gapX: 24, gapY: 14, viewTop: 116, viewBottom: 404 };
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
  if (y < SEL.viewTop || y > SEL.viewBottom) return -1;
  for (let i = 0; i < course(M.game.mode).length; i++) if (hitR(selectRect(i, M.game.scrollY), x, y)) return i;
  return -1;
}
export function updateSelectScroll(instantly = false): void {
  const { game } = M;
  const row = Math.floor(game.sel / SEL.cols), step = rowStep();
  const visibleRows = Math.floor((SEL.viewBottom - SEL.viewTop + SEL.gapY) / step);
  const curScrollRow = Math.round(game.targetScrollY / step);
  if (row < curScrollRow) game.targetScrollY = row * step;
  else if (row >= curScrollRow + visibleRows) game.targetScrollY = (row - visibleRows + 1) * step;
  game.targetScrollY = clamp(game.targetScrollY, 0, maxSelectScroll());
  if (instantly) game.scrollY = game.targetScrollY;
}
export function drawSelect(t: number): void {
  const { game, save, G } = M;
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
  if (Math.sin(t * 4) > -0.3) text('press SPACE', VW / 2, 450, 20, C.player, 'center', null, '#0a080c');
}

export { sn };
