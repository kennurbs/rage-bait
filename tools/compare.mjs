// Pixel-compare scenes between the old plain-JS build (sanga-descent, opened from file://) and this one (dist/).
// Both games' loops are frozen and Math.random is seeded, so the same scene draws the same frame in each.
//   npm run build && node tools/compare.mjs /path/to/sanga-descent-checkout out-dir [scene-name ...]
// Writes old-*.png, new-*.png and diff-*.png into out-dir and prints, per scene, the largest difference in any colour
// channel (0-255; blending rounds, so 1-2 is a match) and how many pixels are off by more than 2%.
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { mkdirSync } from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [oldDir, outDir, ...only] = process.argv.slice(2);
if (!oldDir || !outDir) throw new Error('usage: node tools/compare.mjs <old checkout> <out dir> [scene ...]');
mkdirSync(outDir, { recursive: true });

// a scene: a menu (state) or a level (level, mode, keys held, steps), drawn at game time t
const SCENES = [
  { name: 'title', state: 'title', t: 2.5 },
  { name: 'cut-intro', cut: 'intro', t: 6 },
  { name: 'cut-area2', cut: 'area2', t: 5 },
  { name: 'cut-ending', cut: 'ending', t: 4 },
  { name: 'mode', state: 'mode', t: 1.3 },
  { name: 'select', state: 'select', t: 0.7 },
  { name: 'settings', state: 'settings', t: 0.4 },
  { name: 'admin', state: 'admin', t: 0.4 },
  { name: 'end', state: 'end', t: 2.1 },
  { name: 'L01', level: 1, steps: 40 },
  { name: 'L05', level: 5, steps: 60, right: 1 },
  { name: 'L13', level: 13, steps: 90 },
  { name: 'L17', level: 17, steps: 30 },
  { name: 'L23', level: 23, steps: 50 },
  { name: 'L26', level: 26, steps: 30 },
  { name: 'L29', level: 29, steps: 300 },
  { name: 'L31', level: 31, steps: 40 },
  { name: 'L36', level: 36, steps: 40 },
  { name: 'M09', level: 9, mode: 'multi', steps: 30 },
  { name: 'S12', level: 12, mode: 'special', steps: 60, right: 1 },
  { name: 'S23', level: 23, mode: 'special', steps: 30 },
  { name: 'L04-pads', level: 4, steps: 200, right: 1 },
  { name: 'L07-flag', level: 7, steps: 60 },
  { name: 'L15-mirror', level: 15, steps: 400, right: 1 },
  { name: 'L19-flip', level: 19, steps: 600, right: 1 },
  { name: 'L28-ghost', level: 28, steps: 40 },
  { name: 'L32-ladder', level: 32, steps: 60 },
  { name: 'L35-shrink', level: 35, steps: 500, right: 1 },
  { name: 'M01-gates', level: 1, mode: 'multi', steps: 200, right: 1 },
  { name: 'M17-mimic', level: 17, mode: 'multi', steps: 60 },
  { name: 'M23-crates', level: 23, mode: 'multi', steps: 60 },
  { name: 'B10-intro', level: 10, steps: 240 },
  { name: 'B10', level: 10, seen: 1, steps: 200 },
  { name: 'B20-p3', level: 20, seen: 1, phase: 3, steps: 300 },
  { name: 'B30', level: 30, seen: 1, steps: 250 },
  { name: 'B40-p2', level: 40, seen: 1, phase: 2, steps: 300 },
  { name: 'B40-p3', level: 40, seen: 1, phase: 3, steps: 400 },
].filter((s) => !only.length || only.includes(s.name));

// before any page script: freeze the loop and seed Math.random
const INIT = () => {
  window.requestAnimationFrame = (cb) => { window.__cb = cb; return 1; };
  let seed = 12345;
  Math.random = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
  window.__reseed = () => { seed = 12345; };
};

async function setup(page, s) {
  return page.evaluate(async (s) => {
    const R = window.__ragebait;
    await document.fonts.load('16px BoldPixels');
    if (!R.draw) { // the old build: draw by calling its frame with no time passing
      window.__cb(1000); window.__cb(1000);
      R.draw = () => window.__cb(1000);
    }
    window.__reseed();
    R.save.seen = s.seen ? { warden: 1, undertaker: 1, gnasher: 1, mimicBoss: 1 } : {};
    if (s.state) {
      R.game.setMode(s.mode || 'single');
      R.game.state = s.state;
    } else if (s.cut) {
      R.game.setMode(s.mode || 'single');
      R.playCut(s.cut, () => { R.game.state = 'title'; });
      if (R.game.cut) R.game.cut.t = s.t;
    } else {
      await R.load(s.level - 1, s.mode || 'single');
      if (s.phase) { R.game.ckpt = { k: String(s.level - 1), phase: s.phase }; R.game.restart(); }
      R.ctl[0].right = !!s.right;
      R.step(s.steps || 0);
      R.ctl[0].right = false;
    }
    R.game.time = s.t || 1;
    R.draw();
    return R.game.state;
  }, s);
}

const serve = (dir) => new Promise((ok) => {
  const srv = http.createServer(async (req, res) => {
    const rel = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, '') || 'index.html';
    const file = path.resolve(dir, rel);
    if (!file.startsWith(dir)) return res.writeHead(403).end();
    try {
      const ext = path.extname(file);
      const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.png': 'image/png', '.ttf': 'font/ttf' }[ext] || 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': type }).end(await readFile(file));
    } catch { res.writeHead(404).end(); }
  });
  srv.listen(0, '127.0.0.1', () => ok({ srv, url: `http://127.0.0.1:${srv.address().port}/index.html` }));
});

const { srv, url } = await serve(path.join(root, 'dist'));
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
const open = async (which) => {
  const page = await b.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => console.log(`  ${which} page error: ${e.message}`));
  await page.addInitScript(INIT);
  await page.goto(which === 'old' ? `file://${path.resolve(oldDir)}/index.html` : url);
  await page.waitForFunction(() => window.__ragebait && window.__cb, null, { polling: 100 });
  return page;
};
const pages = { old: await open('old'), new: await open('new') };
let worst = 0;
for (const s of SCENES) {
  for (const which of ['old', 'new']) {
    await setup(pages[which], s);
    await pages[which].locator('#game').screenshot({ path: `${outDir}/${which}-${s.name}.png` });
  }
  const [a, n] = [`${outDir}/old-${s.name}.png`, `${outDir}/new-${s.name}.png`];
  const magick = (args) => { try { return execFileSync('magick', args, { stdio: 'pipe' }).toString(); } catch (e) { return String(e.stderr); } };
  const max = magick([a, n, '-compose', 'difference', '-composite', '-separate', '-evaluate-sequence', 'max', '-format', '%[fx:round(maxima*255)]', 'info:']).trim();
  const off = Math.round(parseFloat(magick(['compare', '-metric', 'AE', '-fuzz', '2%', a, n, `${outDir}/diff-${s.name}.png`])) || 0);
  worst = Math.max(worst, off);
  console.log(`${s.name.padEnd(10)} max channel diff ${max.padStart(3)}   pixels off >2%: ${off}`);
}
await b.close();
srv.close();
process.exitCode = worst ? 1 : 0;
