// Films the little guide clips from the real games, without a window:  node tools/clips.mjs im        (every clip in tools/clips/im.js)
//                                                                      node tools/clips.mjs im im-2   (just that one)
// Each clip becomes guide/<name>.mp4 (640 x 400, no sound) and guide/<name>.webp (one still of it). SHEET=folder: also six frames on one picture, to judge it by eye.
// EN=1: films the English game, into guide/en (only the films in WORDS of js/slides.js need it).
// Needs ffmpeg, cwebp and a Chromium (CHROME=path). SITE=folder: film another copy of the site.
// still: true  makes only the picture. crop: [x, y, size]  cuts a square of 128 x 128 out of it.
// A clip: { secs, speed = 1, poster = secs / 2, seed = 1, page = '', crf = 29 (higher: a smaller, coarser film, for moving water), async setup() {…}, each(second) {…} }. setup and each run in the page at /?debug with test/show.js loaded; the dice are seeded, so a clip always comes out the same.
import { spawn, execFileSync } from 'node:child_process'; import { mkdirSync, rmSync, writeFileSync, mkdtempSync } from 'node:fs'; import { tmpdir } from 'node:os'; import path from 'node:path';
const ROOT = path.join(import.meta.dirname, '..'), SITE = process.env.SITE ?? ROOT, FPS = 20, W = 640, H = 400, [file, ...only] = process.argv.slice(2);
const all = (await import(path.join(import.meta.dirname, 'clips', file + '.js'))).default, names = Object.keys(all).filter((n) => !only.length || only.includes(n)); if (!names.length) throw new Error('no such clip');
const chrome = process.env.CHROME ?? execFileSync('sh', ['-c', 'find ~/Library/Caches/ms-playwright/chromium-* -maxdepth 5 -path "*.app/Contents/MacOS/*" -type f | sort -r | head -1']).toString().trim(); if (!chrome) throw new Error('no Chromium: set CHROME');
// three at a time on one computer: every clip file waits for a free place
const slots = path.join(tmpdir(), 'veo-clips'); mkdirSync(slots, { recursive: true }); let slot; const free = () => { for (const i of [0, 1, 2]) { const d = path.join(slots, String(i)); try { mkdirSync(d); writeFileSync(path.join(d, 'pid'), String(process.pid)); return d; } catch { try { process.kill(+execFileSync('cat', [path.join(d, 'pid')], { stdio: ['ignore', 'pipe', 'ignore'] }), 0); } catch (e) { if (e.code === 'ESRCH') rmSync(d, { recursive: true, force: true }); } } } };
while (!(slot = free())) await new Promise((r) => setTimeout(r, 400));
const port = 20000 + (process.pid % 20000), work = mkdtempSync(path.join(tmpdir(), 'veo-film-')), kids = [spawn('node', [path.join(SITE, 'serve.mjs')], { env: { ...process.env, PORT: port }, stdio: 'ignore' }), spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${work}/profile`, '--no-first-run', '--mute-audio', '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--force-device-scale-factor=1', '--window-size=1280,800', '--hide-scrollbars', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })];
const done = () => { kids.forEach((k) => k.kill()); rmSync(slot, { recursive: true, force: true }); try { rmSync(work, { recursive: true, force: true, maxRetries: 5 }); } catch { /* the browser is still closing */ } }; process.on('exit', done); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));
const base = await new Promise((ok) => { let s = ''; kids[1].stderr.on('data', (d) => { const m = /ws:\/\/([^/]+)\//.exec((s += d)); if (m) ok(m[1]); }); });
let bad = 0; for (const name of names) {
  const c = { speed: 1, seed: 1, page: '', ...all[name] }, dir = path.join(work, name); mkdirSync(dir); const tab = await (await fetch(`http://${base}/json/new?about:blank`, { method: 'PUT' })).json(), ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  let n = 0; const wait = new Map(), send = (method, params = {}) => new Promise((ok, no) => { wait.set(++n, [ok, no]); ws.send(JSON.stringify({ id: n, method, params })); }), errors = [];
  ws.onmessage = ({ data }) => { const m = JSON.parse(data); if (m.id) { const [ok, no] = wait.get(m.id); wait.delete(m.id); m.error ? no(new Error(m.error.message)) : ok(m.result); } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); };
  const run = async (code) => { const r = await send('Runtime.evaluate', { expression: code, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
  try {
    await send('Runtime.enable'); await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `{ let s = ${c.seed} >>> 0; Math.random = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }` });
    await send('Page.navigate', { url: `http://localhost:${port}/${c.page}?debug&lang=${process.env.EN ? 'en' : 'vi'}` });
    for (let i = 0; ; i++) { if (await run('!!(window.veo ?? window.phap) && document.readyState === "complete"').catch(() => false)) break; if (i > 150) throw new Error('the page does not start: ' + errors.join(' | ')); await new Promise((r) => setTimeout(r, 100)); }
    if (!c.page) await run(`import('/test/show.js').then(() => { veo.quality = 2; })`); else await run('phap.quality = 2');
    await run(`(async () => { const q = { ${/^(async\s+)?(setup|function|\()/.test(c.setup.toString()) ? c.setup.toString().replace(/^(async\s+)?(function\s*\w*|setup)?\s*\(/, 'async setup(') : ''} }; await q.setup(); })()`);
    const count = Math.round(c.secs * FPS), each = c.each ? `({ ${c.each.toString().replace(/^each|^function\s*\w*/, 'each')} }).each` : 'null';
    await run(`{ const c = Object.assign(document.createElement('canvas'), { width: ${W}, height: ${H} }), x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; window.film = (i) => { film.each?.(i / ${FPS}); const g = window.veo, dt = ${c.speed / FPS}; g ? g.go(dt, dt / 2) : phap.go(dt / 2, 2); x.drawImage((g ?? phap).renderer.domElement, 0, 0, ${W}, ${H}); return c.toDataURL('image/jpeg', 0.93).slice(23); }; film.each = ${each}; }`);
    for (let i = 0; i < count; i += 10) (await run(`(() => { const l = []; for (let i = ${i}; i < ${Math.min(count, i + 10)}; i++) l.push(film(i)); return l; })()`)).forEach((b, k) => writeFileSync(path.join(dir, String(i + k).padStart(4, '0') + '.jpg'), Buffer.from(b, 'base64')));
    const out = path.join(ROOT, process.env.EN ? 'guide/en' : 'guide', name), ff = (...a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a]), src = ['-framerate', String(FPS), '-i', path.join(dir, '%04d.jpg')]; mkdirSync(path.dirname(out), { recursive: true });
    if (!c.still) ff(...src, '-c:v', 'libx264', '-preset', 'veryslow', '-tune', 'animation', '-crf', String(c.crf ?? 29), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', out + '.mp4');
    execFileSync('cwebp', ['-quiet', '-q', '74', ...(c.crop ? ['-crop', c.crop[0], c.crop[1], c.crop[2], c.crop[2], '-resize', '128', '128'].map(String) : []), path.join(dir, String(Math.min(count - 1, Math.round((c.poster ?? c.secs / 2) * FPS))).padStart(4, '0') + '.jpg'), '-o', out + '.webp']);
    if (process.env.SHEET) ff(...src, '-vf', `select='not(mod(n\\,${Math.max(1, Math.floor(count / 6))}))',scale=480:-1,tile=3x2`, '-frames:v', '1', path.join(process.env.SHEET, name + '.jpg'));
    console.log(`${name}: ${count} frames, ${Math.round(execFileSync('stat', ['-f', '%z', out + (c.still ? '.webp' : '.mp4')]) / 1024)} KB${errors.length ? '  page errors: ' + errors.slice(0, 2).join(' | ').slice(0, 400) : ''}`);
  } catch (e) { bad++; console.log(`${name}: FAILED ${String(e.message).slice(0, 600)}`); }
  await fetch(`http://${base}/json/close/${tab.id}`); ws.close();
}
process.exit(bad ? 1 : 0);
