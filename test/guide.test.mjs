// Every game has its picture, its line on the card and its slides; the words are short, the films exist and are small.
import assert from 'node:assert/strict'; import { existsSync, statSync, readFileSync, readdirSync } from 'node:fs'; import path from 'node:path';
import { SLIDES, WORDS } from '../js/slides.js'; import { IDS } from '../js/party/list.js'; import { SONGS } from '../js/dance.js';
const dir = path.join(import.meta.dirname, '..', 'guide'), size = (f) => { const p = path.join(dir, f); assert.ok(existsSync(p), `${f} is missing`); return statSync(p).size / 1024; }, used = new Set(['heo.webp', 'cho-coc.webp', 'voi.webp', 'gau.webp', 'unicorn.webp', 'guide.css']);
const html = readFileSync(path.join(dir, '..', 'vi.html'), 'utf8'); for (const f of ['heo', 'cho-coc', 'voi', 'gau', 'unicorn']) { size(f + '.webp'); assert.ok(html.includes(`guide/${f}.webp`)); }
assert.deepEqual(Object.keys(SLIDES).sort(), ['classic', 'flags', 'walls', ...Object.keys(SONGS), 'nho', 'giai', 'doi', 'ben', 'bia', 'cung', 'hoi', ...IDS].sort());
for (const [id, g] of Object.entries(SLIDES)) {
  assert.ok(g.note.length <= 26, `${id}: "${g.note}"`); assert.ok(g.slides.length >= 2 && g.slides.length <= 4, `${id} has ${g.slides.length} slides`); if (g.still) { size(g.still + '.webp'); used.add(g.still + '.webp'); }
  for (const s of g.slides) {
    assert.ok(size(s.clip + '.mp4') > 10 && size(s.clip + '.mp4') < 300, `${s.clip}.mp4 is ${size(s.clip + '.mp4') | 0} KB`); assert.ok(size(s.clip + '.webp') < 70); used.add(s.clip + '.mp4').add(s.clip + '.webp');
    for (const w of [s.cam, s.key, s.tap, s.two?.cam, s.two?.key]) if (w) { assert.ok(w.length <= 38, `${s.clip}: "${w}" is ${w.length} long`); assert.ok(!w.endsWith('.'), w); }
    assert.ok(s.cam && s.key); for (const c of s.caps + (s.two?.caps ?? '')) assert.ok('←→↑↓␣'.includes(c)); for (const p of [...(s.figs ?? []), ...(s.two?.figs ?? [])]) assert.ok([p.l, p.r].every((a) => a.length === 2 && a.every(Number.isFinite)));
  }
}
const spare = readdirSync(dir).filter((f) => f !== 'en' && !used.has(f)); assert.deepEqual(spare, [], 'nothing in guide/ that no slide shows');
assert.deepEqual(readdirSync(path.join(dir, 'en')).sort(), WORDS.flatMap((w) => [w + '.mp4', w + '.webp']).sort()); for (const w of WORDS) assert.ok(used.has(w + '.mp4') && size(`en/${w}.mp4`) < 300, w);
console.log('guide ok', Math.round(readdirSync(dir, { recursive: true }).reduce((a, f) => a + statSync(path.join(dir, f)).size, 0) / 1024 / 1024 * 10) / 10, 'MB');
