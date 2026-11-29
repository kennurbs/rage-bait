// Screenshot the built game (dist/; run `npm run build` first), jumped straight to a screen, level or cutscene moment.
//   node tools/shot.mjs out.png "level=13"                     960x540 (the game at 2x)
//   node tools/shot.mjs out.png "cut=area2&t=6&mode=multi"
//   SIZE=844,390 DPR=3 node tools/shot.mjs phone.png "level=1&touch=1"
// Console errors and FLOW lines go to out.png.log. BUDGET = ms the game runs after the setup (default 2500).
// Query options:
//   state=title|mode|select|admin|end|settings   a menu screen   (&t=SECONDS sets the menu clock)
//   level=N[&mode=multi|special][&run=STEPS][&die=1][&phase=N]   a level (phase: start a boss there); run holds right
//     for STEPS ticks (120/s); at=X,Y puts the knight there (feet); wait=STEPS runs it with no input; tell=1 runs until
//     a boss's attack warning is up; laser=1 hands the knight the lazer
//   cut=intro|area1|area2|area3|ending&t=SECONDS[&mode=...]   a cutscene frame
//   win=N[&mode=...]   finish level N and log where the game goes next (FLOW ...)
//   seen=1 skip the boss intros   defeat=1[&t=SECONDS] a boss's defeat cutscene   qte=strike|mash a quick-time prompt
//   lose=1 lose a boss run's last life (the GAME OVER screen)   guide=1[&t=SECONDS] a boss's guide, held at that moment
//   state=knights&knights=1[&tab=0-3]   the leaderboard with demo knights (in memory only)
//   touch=1 show the touch buttons   calm=1 reduce flashing
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { serve } from './serve.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [out, query = ''] = process.argv.slice(2);
if (!out) throw new Error('usage: node tools/shot.mjs out.png "<query>"');
const [w, h] = (process.env.SIZE || '960,540').split(',').map(Number);
const log = [];

const { url, close } = await serve(path.join(root, 'dist'));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: Number(process.env.DPR || 1) });
page.on('console', (m) => { if (m.type() === 'error' || /^FLOW/.test(m.text())) log.push(m.text()); });
page.on('pageerror', (e) => log.push('PAGE ERROR ' + e.message));
const q = Object.fromEntries(new URLSearchParams(query));
// knights=1: demo knights, in an in-memory store so real saves are never touched
if (q.knights) {
  await page.addInitScript(() => {
    const m = {}, put = (k, v) => { m[k] = JSON.stringify(v); };
    put('ragebait.knights.v1', { cur: 0, next: 5, list: [{ id: 0, name: 'KNIGHT' }, { id: 1, name: 'SIR DIES-A-LOT' }, { id: 2, name: 'LANCE' }, { id: 3, name: 'GWEN' }, { id: 4, name: 'BOB' }] });
    put('ragebait.save.v1', { deaths: 57, progress: { single: 12 }, causes: { popped: 20, fell: 9 } });
    put('ragebait.save.v1:1', { deaths: 412, progress: { single: 9, multi: 4 }, causes: { laser: 88, sawMoving: 30 } });
    put('ragebait.save.v1:2', { deaths: 140, progress: { single: 40 }, best: { single: 41, multi: 22, special: 3 }, causes: { fakeFloor: 51 } });
    put('ragebait.save.v1:3', { deaths: 33, progress: { single: 25, special: 18 }, causes: { crusher: 12 } });
    put('ragebait.save.v1:4', { deaths: 2, causes: { mimic: 2 } });
    Object.defineProperty(window, 'localStorage', { value: { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } } });
  });
}
await page.goto(url);
await page.waitForFunction(() => window.__ragebait);
await page.evaluate(async (q) => {
  const R = window.__ragebait, mode = q.mode || 'single';
  if (q.touch) { document.getElementById('touch').hidden = false; dispatchEvent(new Event('resize')); }
  if (q.calm) R.save.calm = true;
  if (q.seen) R.save.seen = { warden: 1, undertaker: 1, gnasher: 1, mimicBoss: 1 };
  if (q.win) {
    await R.load(+q.win - 1, mode); R.game.level.win(); R.step(240);
    console.log('FLOW after win: ' + R.game.state + ' cut=' + (R.game.cut && R.game.cut.s.id));
    if (R.game.cut) R.game.cut.t = 99;
    setTimeout(() => console.log('FLOW after cut: ' + R.game.state + ' level ' + (R.game.level && R.game.level.idx)), 400);
    return;
  }
  if (q.cut) { R.game.setMode(mode); R.playCut(q.cut, () => { R.game.state = 'title'; }); if (R.game.cut) R.game.cut.t = +(q.t || 0); return; }
  if (q.state) { R.game.state = q.state; R.game.kTab = +(q.tab || 0); R.game.setMode(mode); if (q.t) R.game.time = +q.t; return; }
  await R.load(+(q.level || 1) - 1, mode);
  if (q.phase) { const i = +q.level - 1; R.game.ckpt = { k: mode === 'single' ? String(i) : `${mode}:${i}`, phase: +q.phase }; R.game.restart(); }
  const run = +(q.run || 0);
  if (run) { R.ctl[0].right = true; R.step(run); R.ctl[0].right = false; }
  if (q.at) { const [x, y] = q.at.split(',').map(Number), p = R.game.level.player; p.x = x - p.w / 2; p.y = y - p.h; p.vx = p.vy = 0; }
  if (q.wait) R.step(+q.wait);
  if (q.laser) R.game.level.player.laser = { a: -2.2, dir: 1 };
  if (q.tell) for (let n = 0; n < 6000 && R.game.level.bosses[0] && !(R.game.level.marks.length && R.game.level.marks[0].t > 0.15); n++) R.step(1);
  if (q.die) R.game.level.kill();
  if (q.lose) { const L = R.game.level, p = L.player; p.hurtT = 0; L.lives = 1; L.kill(p, 'boss', L.bosses[0]); }
  const L = R.game.level, boss = L.bosses[0];
  if (q.defeat && boss) { while (!boss.dead && !L.cine) { boss.inv = 0; boss.hidden = false; L.hitBoss(boss); } L.freezeT = 0; R.step(+(q.t || 0) * 120); }
  if (q.qte === 'strike') L.startQte({ keys: ['left', 'jump', 'right', 'right'], time: 1.6, label: 'STRIKE!' });
  if (q.qte === 'mash') { L.startQte({ mash: 9, time: 1.45, label: 'BREAK FREE!' }); L.qte.n = 4; }
  if (q.qte) { L.qte.i = q.qte === 'strike' ? 1 : 0; L.qte.t = 0.6; }
  if (q.guide) { L.openGuide(true); const t = +(q.t || 1); Object.defineProperty(L.guide, 't', { get: () => t, set() {} }); }
}, q);
await page.waitForTimeout(Number(process.env.BUDGET || 2500));
await page.screenshot({ path: out });
writeFileSync(out + '.log', log.join('\n') + (log.length ? '\n' : ''));
await b.close();
close();
