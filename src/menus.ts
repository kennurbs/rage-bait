import { C, P, TILE, VH, VW } from './constants';
import { GAME_MODES, GAME_MODE_MAP, LEVELS } from './helpers';
import type { GameRenderer } from './renderer';
import { clearSaveStorage, dkey } from './save';
import type { AdminState, ConsoleInputApi, GameController, ModeApi, Rect, SaveData } from './types';

export interface MenuCtx {
  renderer: GameRenderer;
  game: GameController;
  save: SaveData;
  admin: AdminState;
  consoleInput: ConsoleInputApi;
  modeApi: ModeApi;
}

export interface AdminItem {
  label: () => string;
  act: (d?: number) => void;
}

export const ADMIN_ROW = { top: 200, h: 46 };
export const SEL = { cols: 5, w: 120, h: 86, gapX: 24, gapY: 14, viewTop: 116, viewBottom: 404 };
const MCARD = { w: 270, h: 260, gap: 30, top: 140 };
const SPEEDS = [1, 0.5, 0.25];

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
const approach = (v: number, t: number, d: number): number => (v < t ? Math.min(v + d, t) : Math.max(v - d, t));

export function rowStep(): number {
  return SEL.h + SEL.gapY;
}

export function maxSelectScroll(ctx: MenuCtx): number {
  const totalLevels = LEVELS[ctx.game.mode].length;
  const totalRows = Math.ceil(totalLevels / SEL.cols);
  const visibleRows = Math.floor((SEL.viewBottom - SEL.viewTop + SEL.gapY) / rowStep());
  return Math.max(0, totalRows - visibleRows) * rowStep();
}

export function updateSelectScroll(ctx: MenuCtx, instantly = false): void {
  const row = Math.floor(ctx.game.sel / SEL.cols);
  const step = rowStep();
  const visibleRows = Math.floor((SEL.viewBottom - SEL.viewTop + SEL.gapY) / step);
  const maxScroll = maxSelectScroll(ctx);
  const curScrollRow = Math.round(ctx.game.targetScrollY / step);
  if (row < curScrollRow) ctx.game.targetScrollY = row * step;
  else if (row >= curScrollRow + visibleRows) ctx.game.targetScrollY = (row - visibleRows + 1) * step;
  ctx.game.targetScrollY = clamp(ctx.game.targetScrollY, 0, maxScroll);
  if (instantly) ctx.game.scrollY = ctx.game.targetScrollY;
}

function selectRect(i: number, scroll = 0): Rect {
  const totalW = SEL.cols * SEL.w + (SEL.cols - 1) * SEL.gapX;
  const x0 = (VW - totalW) / 2;
  const row = Math.floor(i / SEL.cols);
  const col = i % SEL.cols;
  return { x: x0 + col * (SEL.w + SEL.gapX), y: SEL.viewTop + row * rowStep() - scroll, w: SEL.w, h: SEL.h };
}

export function selectHit(ctx: MenuCtx, x: number, y: number): number {
  if (y < SEL.viewTop || y > SEL.viewBottom) return -1;
  const list = LEVELS[ctx.game.mode];
  for (let i = 0; i < list.length; i++) {
    const r = selectRect(i, ctx.game.scrollY);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i;
  }
  return -1;
}

function modeRect(i: number): Rect {
  const x0 = (VW - (GAME_MODES.length * MCARD.w + (GAME_MODES.length - 1) * MCARD.gap)) / 2;
  return { x: x0 + i * (MCARD.w + MCARD.gap), y: MCARD.top, w: MCARD.w, h: MCARD.h };
}

export function modeHit(x: number, y: number): number {
  for (let i = 0; i < GAME_MODES.length; i++) {
    const r = modeRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i;
  }
  return -1;
}

export function buildAdminItems(ctx: MenuCtx): AdminItem[] {
  return [
    {
      label: () => `play any level:  < ${GAME_MODES[ctx.admin.mode].name} >`,
      act(d = 0) {
        if (d) {
          ctx.admin.mode = (ctx.admin.mode + d + GAME_MODES.length) % GAME_MODES.length;
          return;
        }
        ctx.admin.unlock = true;
        ctx.game.setMode(GAME_MODES[ctx.admin.mode].id);
        ctx.game.state = 'select';
        ctx.game.sel = 0;
        updateSelectScroll(ctx, true);
      },
    },
    {
      label: () => `unlock all levels: ${ctx.admin.unlock ? 'ON  (N skips a level)' : 'off'}`,
      act() {
        ctx.admin.unlock = !ctx.admin.unlock;
      },
    },
    {
      label: () => `god mode (traps can't kill): ${ctx.admin.god ? 'ON' : 'off'}`,
      act() {
        ctx.admin.god = !ctx.admin.god;
      },
    },
    {
      label: () => `game speed: ${ctx.admin.speed}x`,
      act(d = 1) {
        ctx.admin.speed = SPEEDS[(SPEEDS.indexOf(ctx.admin.speed) + (d < 0 ? SPEEDS.length - 1 : 1)) % SPEEDS.length];
      },
    },
    {
      label: () => (ctx.admin.confirmReset ? 'erase ALL progress + deaths? ENTER again' : 'reset save data'),
      act(d = 0) {
        if (d) return;
        if (!ctx.admin.confirmReset) {
          ctx.admin.confirmReset = true;
          return;
        }
        clearSaveStorage();
        location.reload();
      },
    },
  ];
}

export function drawTitle(ctx: MenuCtx, t: number): void {
  const { renderer, save } = ctx;
  renderer.drawBgOnly();
  const hud = renderer.hud;
  const cycle = t % 3.2;
  const floorY = 10.5 * TILE;
  const gone = cycle > 1.6;
  hud.fillStyle = C.blockEdge;
  hud.fillRect(10 * TILE, floorY, 12 * TILE, 4);
  hud.fillStyle = C.block;
  hud.fillRect(10 * TILE, floorY + 4, 12 * TILE, TILE - 4);
  if (!gone) hud.fillRect(18 * TILE, floorY, 2 * TILE, TILE);
  const px = 10.5 + Math.min(cycle, 1.6) * 5;
  const fall = gone ? (cycle - 1.6) ** 2 * 40 : 0;
  if (fall < 8) {
    renderer.drawPlayer2D(hud, { idx: 0, x: px, y: 10.5 - P.h + fall, w: P.w, h: P.h, sx: 1, sy: 1, face: 1, dead: false }, { g: 1, invert: false });
  }
  if (gone) hud.clearRect(18 * TILE, floorY, 2 * TILE, TILE);

  renderer.text('MASTER BAITER', VW / 2, 150, 80, C.player);
  renderer.text('a platformer that does not like you', VW / 2, 215, 18, C.text, 'center', 'normal');
  if (Math.sin(t * 4) > -0.3) renderer.text('press SPACE / tap to play', VW / 2, VH * 0.74, 22, C.portal);
  renderer.text(`deaths so far: ${save.deaths}`, VW / 2, VH * 0.82, 16, C.danger);
  renderer.text(save.muted ? 'sound off (M)' : 'sound on (M)', VW / 2, VH - 20, 12, C.dim, 'center', 'normal');
  renderer.text('` admin', VW - 14, VH - 20, 12, C.dim, 'right', 'normal');
}

export function drawAdmin(ctx: MenuCtx, items: AdminItem[]): void {
  const { renderer, admin } = ctx;
  renderer.drawBgOnly();
  renderer.text('ADMIN PANEL', VW / 2, 90, 48, C.danger);
  renderer.text('this session only · not saved', VW / 2, 132, 14, C.dim, 'center', 'normal');
  items.forEach((it, i) => {
    const on = i === admin.sel;
    renderer.text(on ? `> ${it.label()} <` : it.label(), VW / 2, ADMIN_ROW.top + i * ADMIN_ROW.h, 20, on ? C.portal : C.text, 'center', on ? undefined : 'normal');
  });
  renderer.text('↑/↓ choose · ←/→ or ENTER change · ESC back', VW / 2, VH - 30, 14, C.dim, 'center', 'normal');
}

export function drawSelect(ctx: MenuCtx): void {
  const { renderer, game, save } = ctx;
  renderer.drawBgOnly();
  const hud = renderer.hud;
  renderer.text('PICK YOUR POISON', VW / 2, 45, 36, C.player);
  renderer.text(`${GAME_MODE_MAP[game.mode].name} · ESC back · ↑/↓/Wheel to scroll`, VW / 2, 82, 13, C.dim, 'center', 'normal');
  game.scrollY = approach(game.scrollY, game.targetScrollY, 20);

  hud.save();
  hud.beginPath();
  hud.rect(0, SEL.viewTop, VW, SEL.viewBottom - SEL.viewTop);
  hud.clip();
  const list = LEVELS[game.mode];
  for (let i = 0; i < list.length; i++) {
    const r = selectRect(i, game.scrollY);
    if (r.y + r.h < SEL.viewTop - 5 || r.y > SEL.viewBottom + 5) continue;
    const open = i < game.unlocked();
    const on = i === game.sel;
    hud.fillStyle = on ? 'rgba(255,79,139,0.25)' : 'rgba(232,230,240,0.06)';
    renderer.roundRect(r.x, r.y, r.w, r.h, 10);
    hud.fill();
    hud.strokeStyle = on ? C.player : open ? C.blockEdge : 'rgba(232,230,240,0.15)';
    hud.lineWidth = on ? 3 : 1.5;
    hud.stroke();
    renderer.text(open ? String(i + 1) : '?', r.x + r.w / 2, r.y + 32, 30, open ? C.text : C.dim);
    const d = save.levelDeaths[dkey(game.mode, i)] || 0;
    renderer.text(open ? `☠ ${d}` : 'locked', r.x + r.w / 2, r.y + 65, 13, open ? C.danger : C.dim, 'center', 'normal');
  }
  hud.restore();

  const maxScroll = maxSelectScroll(ctx);
  if (maxScroll > 0) {
    const barTrackX = VW - 30;
    const barTrackY = SEL.viewTop;
    const barTrackH = SEL.viewBottom - SEL.viewTop;
    hud.fillStyle = 'rgba(255,255,255,0.06)';
    renderer.roundRect(barTrackX, barTrackY, 5, barTrackH, 2.5);
    hud.fill();
    const totalH = barTrackH + maxScroll;
    const thumbH = Math.max(32, barTrackH * (barTrackH / totalH));
    const thumbY = barTrackY + (game.scrollY / maxScroll) * (barTrackH - thumbH);
    hud.fillStyle = C.portal;
    renderer.roundRect(barTrackX, thumbY, 5, thumbH, 2.5);
    hud.fill();
  }
  const s = list[game.sel];
  if (s) renderer.text(s.name, VW / 2, VH - 50, 22, C.portal);
}

export function drawMode(ctx: MenuCtx, t: number): void {
  const { renderer, game, save, consoleInput, modeApi } = ctx;
  renderer.drawBgOnly();
  const hud = renderer.hud;
  renderer.text('CHOOSE YOUR SUFFERING', VW / 2, 80, 36, C.player);
  GAME_MODES.forEach((m, i) => {
    const r = modeRect(i);
    const on = i === game.modeSel;
    const cx = r.x + r.w / 2;
    hud.fillStyle = on ? 'rgba(255,79,139,0.22)' : 'rgba(232,230,240,0.06)';
    renderer.roundRect(r.x, r.y, r.w, r.h, 14);
    hud.fill();
    hud.strokeStyle = on ? C.player : C.blockEdge;
    hud.lineWidth = on ? 3 : 1.5;
    hud.stroke();
    if (m.drawPreview) m.drawPreview(hud, cx, r.y, t, modeApi);
    renderer.text(m.name, cx, r.y + 175, 22, on ? C.text : C.blockEdge);
    renderer.text(m.sub, cx, r.y + 205, 14, C.dim, 'center', 'normal');
    const lvl = Math.min(save.progress[m.id] || 1, LEVELS[m.id].length);
    renderer.text(`level ${lvl} / ${LEVELS[m.id].length}`, cx, r.y + 235, 13, C.danger, 'center', 'normal');
  });
  const m = GAME_MODES[game.modeSel];
  renderer.text(
    consoleInput.count
      ? `Controller${consoleInput.count > 1 ? `s (${consoleInput.count})` : ''} connected · Stick/D-pad move · jump to play`
      : m.hint,
    VW / 2,
    MCARD.top + MCARD.h + 45,
    15,
    C.portal,
    'center',
    'normal'
  );
  if (m.players > 1 && matchMedia('(pointer: coarse)').matches && consoleInput.count < 2) {
    renderer.text('2-player modes need a keyboard or 2 controllers', VW / 2, MCARD.top + MCARD.h + 72, 13, C.danger, 'center', 'normal');
  }
  renderer.text(consoleInput.count ? consoleInput.hintMode() : '←/→ choose · ENTER play · L pick level · ESC back', VW / 2, VH - 30, 14, C.dim, 'center', 'normal');
}

export function drawEnd(ctx: MenuCtx, t: number): void {
  const { renderer, game, save } = ctx;
  renderer.drawBgOnly();
  renderer.text('YOU WIN.', VW / 2, 170, 80, C.portal);
  renderer.text(GAME_MODE_MAP[game.mode].endSub || '', VW / 2, 230, 18, C.text, 'center', 'normal');
  renderer.text(`total deaths: ${save.deaths}`, VW / 2, 300, 30, C.danger);
  const rank = save.deaths < 25 ? 'suspiciously good' : save.deaths < 60 ? 'respectable suffering' : save.deaths < 120 ? 'certified rager' : 'controller is in the wall';
  renderer.text(`rank: ${rank}`, VW / 2, 345, 18, C.text, 'center', 'normal');
  if (Math.sin(t * 4) > -0.3) renderer.text('press SPACE', VW / 2, 430, 20, C.player);
}
