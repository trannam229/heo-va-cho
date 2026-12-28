// Wind, skis, effects and music are synthesised here (an original pentatonic tune on a bamboo-xylophone voice); only the spoken cues are recordings.
import { CLIPS as VOICE_VI } from './voice.js'; import { CLIPS as VOICE_EN } from './voice-en.js'; import { lang } from './lang.js';
let ac, master, music, tone, wind, windG, carve, carveG, noiseBuf, on = true, timer, step = 0, next = 0;
export const mood = { drums: 0, rush: 0, night: 0 };
const hz = (n) => 440 * 2 ** ((n - 69) / 12);

export function start() {
  if (ac) { ac.resume(); return; }
  ac = new (window.AudioContext || window.webkitAudioContext)();
  master = ac.createGain(); master.gain.value = on ? 0.8 : 0;
  const comp = ac.createDynamicsCompressor(); master.connect(comp).connect(ac.destination);
  tone = ac.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 16000; tone.connect(master);
  music = ac.createGain(); music.gain.value = level; music.connect(tone);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const b = noiseBuf.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
  const loop = (type, f, q) => { const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(master); s.start(); return [fl, g]; };
  [wind, windG] = loop('bandpass', 400, 0.6); [carve, carveG] = loop('bandpass', 2600, 0.8);
  next = ac.currentTime + 0.1; timer = setInterval(schedule, 60); loadVoice();
}
let level = 0.5; // how loud the music is when nobody talks
export function hush(on) { const v = on ? 0.05 : 0.5; if (v === level) return; level = v; if (music) { music.gain.cancelScheduledValues(ac.currentTime); music.gain.setTargetAtTime(v, ac.currentTime, on ? 0.04 : 0.25); } }
export const sleep = (s) => ac && (s ? ac.suspend() : ac.resume());
export function toggle() { on = !on; if (master) master.gain.setTargetAtTime(on ? 0.8 : 0, ac.currentTime, 0.05); return on; }
export function ride(speed, turn, air) {
  if (!ac) return; const t = ac.currentTime, v = Math.min(1, speed / 30);
  wind.frequency.setTargetAtTime(250 + v * 700 + (air ? 500 : 0), t, 0.15); windG.gain.setTargetAtTime(v * v * 0.16 + (air ? 0.06 : 0), t, 0.15);
  carveG.gain.setTargetAtTime(air ? 0 : v * (0.02 + 0.13 * Math.abs(turn)), t, 0.05); carve.frequency.setTargetAtTime(1900 + 1400 * Math.abs(turn), t, 0.08);
  tone.frequency.setTargetAtTime(air ? 700 : 16000, t, air ? 0.12 : 0.03);  // music dives under water in the air, opens on landing
}

function osc(type, f, t, len, vol, out = master, f2) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02);
}
function hiss(type, f, t, len, vol, out = master, f2) {
  const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(fl).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len);
}
const PENTA = [0, 2, 4, 7, 9];
const FX = {
  bell(t, n = 0) { const f = hz(79 + PENTA[n % 5] + 12 * Math.min(1, Math.floor(n / 5))); for (const [m, v, l] of [[1, 0.12, 0.7], [2.76, 0.05, 0.4], [5.4, 0.025, 0.2]]) osc('sine', f * m, t, l, v); },
  jump(t) { osc('triangle', 240, t, 0.22, 0.2, master, 620); hiss('highpass', 1500, t, 0.18, 0.12); },
  launch(t) { hiss('bandpass', 400, t, 0.9, 0.5, master, 3800); osc('sawtooth', 110, t, 0.7, 0.07, master, 520); },
  land(t) { osc('sine', 130, t, 0.28, 0.6, master, 42); hiss('lowpass', 2400, t, 0.35, 0.4, master, 300); },
  duck(t) { hiss('bandpass', 1800, t, 0.25, 0.2, master, 500); },
  hit(t, n = 1) { const k = song?.key ?? 69, up = [0, 7, 12, 19, 24][Math.min(4, Math.floor(n / 2) % 5)]; osc('triangle', hz(k + 12 + up), t, 0.28, 0.17); osc('sine', hz(k + 24 + up), t + 0.03, 0.4, 0.07); hiss('bandpass', 1900, t, 0.09, 0.26); osc('sine', 150, t, 0.12, 0.28, master, 60); }, // a clap plus a note of the song's own key, climbing with the streak
  trick(t, n = 0) { [0, 4, 7, 12].forEach((s, i) => osc('triangle', hz(72 + n * 2 + s), t + i * 0.055, 0.3, 0.13)); },
  crash(t) { hiss('lowpass', 3000, t, 0.5, 0.7, master, 200); osc('square', 320, t, 0.45, 0.09, master, 70); },
  tick(t) { osc('triangle', hz(76), t, 0.16, 0.25); }, go(t) { [76, 83, 88].forEach((n) => osc('triangle', hz(n), t, 0.6, 0.16)); },
  boom(t) { osc('sine', 90, t, 0.5, 0.35, master, 35); hiss('lowpass', 1800, t + 0.02, 0.9, 0.22, master, 200); hiss('highpass', 5000, t + 0.25, 0.6, 0.05); },
  rumble(t) { hiss('lowpass', 130, t, 1.8, 1.1); }, moo(t) { osc('sawtooth', 150, t, 0.9, 0.07, tone, 95); },
  pock(t, q = 0.6) { hiss('bandpass', 2600, t, 0.05, 0.5); osc('triangle', 520 + 260 * q, t, 0.09, 0.32, master, 240); osc('sine', 190, t, 0.07, 0.25, master, 90); }, // strings on cork
  smash(t) { hiss('highpass', 2200, t, 0.07, 0.75); osc('square', 420, t, 0.07, 0.16, master, 120); osc('sine', 170, t, 0.2, 0.6, master, 45); hiss('bandpass', 3400, t + 0.03, 0.32, 0.3, master, 700); },
  swish(t) { hiss('bandpass', 900, t, 0.17, 0.22, master, 2600); }, drop(t) { osc('sine', 150, t, 0.1, 0.3, master, 60); hiss('lowpass', 1200, t, 0.08, 0.25); },
  cheer(t, k = 1) { for (const [f, d] of [[900, 0], [1500, 0.08], [2300, 0.16]]) { hiss('bandpass', f, t + d, 1.1, 0.16 * k, master, f * 1.35); } for (let i = 0; i < 9 * k; i++) hiss('bandpass', 1500 + (i % 3) * 300, t + 0.1 + i * 0.07 + Math.random() * 0.04, 0.05, 0.16); },
  gong(t, n = 0) { const f = 150 * 1.12 ** Math.min(5, n); for (const [m, v, l] of [[1, 0.4, 1.4], [1.52, 0.16, 1], [2.31, 0.1, 0.7]]) osc('sine', f * m, t, l, v); hiss('lowpass', 900, t, 0.12, 0.5); },
  win(t) { [67, 71, 74, 79, 83, 86, 91].forEach((n, i) => osc('triangle', hz(n), t + i * 0.09, 0.8, 0.15)); },
};
// A sound a scene brings itself: synth((tone, noise, hz) => { ... }). tone(wave, hertz, start, length, volume, endHertz) and noise(filter, hertz, start, length, volume, endHertz), in seconds from now; hz(note) turns a MIDI note into hertz.
export const synth = (f) => { if (!ac || !on || ac.state !== 'running') return; const t = ac.currentTime + 0.005; f((w, a, at, len, vol, b) => osc(w, a, t + at, len, vol, master, b), (w, a, at, len, vol, b) => hiss(w, a, t + at, len, vol, master, b), hz); };
export const fx = (name, n) => { if (ac && on && ac.state === 'running') FX[name](ac.currentTime + 0.005, n); };

// Three original dance tracks. 8-bar loops of 16 steps; melody numbers are semitones above `key`; drum rows: x = hit.
const D = (s) => s.replace(/ /g, '');
const TRACKS = {
  cho: { bpm: 100, key: 69, voice: 'reed', root: [45, 45, 43, 43, 41, 41, 40, 45], kick: D('x... ..x. x... ....'), clap: D('.... x... .... x..x'), hat: D('..x. ..x. ..x. ..xx'), bass: D('x..x ..x. x..x ..x.'),
    tune: ['0..3 5..7 5.3. 0...', '0..3 5.7. 10.7. 5...', '7..5 3..5 3.0. -2...', '0.3. 5.3. 0... ....', '12..10 7..10 12.10. 7...', '5..7 10..7 5.3. 5...', '3.5. 7.5. 3.0. -2.0.', '0... 0.3. 0... ....'] },
  trong: { bpm: 116, key: 62, voice: 'wood', root: [38, 38, 41, 41, 36, 36, 43, 38], kick: D('x..x ..x. x..x ....'), clap: D('.... x... .... x.x.'), hat: D('x.xx x.xx x.xx x.xx'), bass: D('x.x. ..x. x.x. .xx.'), tom: D('.... ..xx .x.. ..xx'),
    tune: ['12.12 .10 12... 7...', '12.12 .15 12.10. 7...', '10.10 .7 10... 5...', '7.10. 7.5. 3... 0...', '0.3. 5.7. 10.7. 5.3.', '5.7. 10.12. 15.12. 10.7.', '12..12 10..10 7..7 5.3.', '0.0. 3.5. 12... ....'] },
  den: { bpm: 132, key: 67, voice: 'pluck', root: [43, 39, 46, 41, 43, 39, 41, 38], kick: D('x... x... x... x...'), clap: D('.... x... .... x...'), hat: D('..x. ..x. ..x. ..x.'), bass: D('..x. ..x. ..x. ..xx'),
    tune: ['0.7. 12.7. 10.7. 3.5.', '3.7. 10.7. 12.10. 7.5.', '3.5. 10.5. 7.5. 3.0.', '5.7. 12.10. 7... 5...', '12.15. 12.10. 12.7. 10...', '15.12. 10.7. 10.12. 15...', '12.10. 7.5. 7.10. 12.10.', '7.5. 3.5. 0... ....'] },
};
for (const t of Object.values(TRACKS)) t.tune = t.tune.map((bar) => [...bar.match(/-?\d+|\./g), ...Array(16).fill('.')].slice(0, 16));
let song = null, from = 0;
// quiet: bars where the music stops. Returns nothing; read songTime() for the clock everything else follows.
export function play(id, { quiet = [], bars = Infinity, loud = [] } = {}) { if (!id && !song) return; song = id ? { ...TRACKS[id], quiet: new Set(quiet), loud: new Set(loud), bars } : null; step = 0; if (ac) { from = next = ac.currentTime + 0.12; tone.frequency.setTargetAtTime(16000, next, 0.02); } }
export const songTime = () => (ac && song && ac.state === 'running' ? ac.currentTime - from - (ac.outputLatency || 0) : null);
const lead = {
  reed: (n, t, v) => { osc('square', hz(n), t, 0.3, v * 0.28, music); osc('sawtooth', hz(n) * 1.004, t, 0.34, v * 0.3, music); },
  wood: (n, t, v) => wood(n, t, v), pluck: (n, t, v) => { osc('sawtooth', hz(n), t, 0.2, v * 0.4, music); osc('triangle', hz(n + 12), t + 0.02, 0.35, v * 0.35, music); },
};
function band(t, s16) {
  const bar = Math.floor(step / 16), i = step % 16, S = song, m = bar % 8, hit = (row) => row?.[i] === 'x'; if (bar >= S.bars || S.quiet.has(bar)) return;
  const intro = bar < 2, big = S.loud.has(bar), root = S.root[m];
  if (hit(S.kick)) osc('sine', 140, t, 0.22, 0.75, music, 42); if (hit(S.clap)) { hiss('bandpass', 1500, t, 0.14, 0.42, music); hiss('highpass', 4200, t, 0.07, 0.16, music); }
  if (hit(S.hat)) hiss('highpass', 7800, t, 0.045, 0.13, music); if (hit(S.tom)) osc('sine', 210 - (i % 4) * 28, t, 0.17, 0.4, music, 85);
  if (intro) { if (i % 4 === 0) osc('triangle', hz(S.key + 12), t, 0.07, 0.12, music); if (bar === 1 && i > 7) hiss('bandpass', 1800, t, 0.06, 0.05 * (i - 6), music); return; }
  if (hit(S.bass)) { osc('sawtooth', hz(root), t, s16 * 1.8, 0.2, music); osc('sine', hz(root), t, s16 * 2, 0.34, music); }
  if (i === 0 || i === 6 || (big && i === 10)) for (const k of [12, 19, 24]) osc('sawtooth', hz(root + k), t, s16 * 3, 0.04, music);
  const v = S.tune[m][i]; if (v !== '.') { lead[S.voice](S.key + +v, t, 0.24); if (big || bar % 16 > 9) lead[S.voice](S.key + 12 + +v, t, 0.1); }
  if (big && i === 0) hiss('highpass', 5200, t, 0.7, 0.2, music);
}

// 8 bars of 16 steps, G pentatonic; numbers are semitones above G4, '.' rests
const TUNE = ['0..2 4..7 9.7. 4...', '7..4 2..4 0... ....', '9..7 9.12. 9.7. 4...', '7.4. 2.4. 7... ....', '12..9 7..9 12.14. 12...', '9..7 4..7 2... ....', '0.2. 4.7. 9..7 4.2.', '0... 7... 12... ....']
  .map((bar) => bar.match(/\d+|\./g).slice(0, 16));
const ROOT = [43, 43, 40, 40, 36, 36, 38, 38];
const wood = (n, t, v) => { osc('sine', hz(n), t, 0.38, v, music); osc('sine', hz(n) * 3.95, t, 0.09, v * 0.45, music); hiss('bandpass', 2500, t, 0.02, v * 0.6, music); };
function schedule() {
  if (ac.state !== 'running') return;
  if (song) { const s16 = 60 / song.bpm / 4; while (next < ac.currentTime - 0.05) { next += s16; step++; } while (next < ac.currentTime + 0.18) { band(next, s16); next += s16; step++; } return; }
  if (next < ac.currentTime - 0.3) next = ac.currentTime + 0.05;
  const s16 = 60 / (118 + mood.rush * 22) / 4;
  while (next < ac.currentTime + 0.18) {
    const bar = Math.floor(step / 16) % 8, i = step % 16, t = next, note = TUNE[bar][i];
    if (note && note !== '.') { const n = 67 + +note + (mood.rush ? -12 : 0); wood(n, t, 0.2); if (mood.night) osc('sine', hz(n + 12), t + s16 * 2, 0.7, 0.045, music); }
    if (i % 8 === 0) for (const k of [12, 19, 24]) osc('triangle', hz(ROOT[bar] + k), t, s16 * 8, 0.035, music);
    if (mood.drums) {
      if ([0, 6, 8, 14].includes(i)) osc('triangle', hz(ROOT[bar] + (i === 14 ? 7 : 0)), t, 0.28, 0.34, music);
      if (i % 4 === 0) osc('sine', 135, t, 0.2, 0.5, music, 45);
      if (i % 8 === 4) hiss('bandpass', 1700, t, 0.15, 0.26, music);
      if (i % 2 === 0) hiss('highpass', 7500, t, i % 4 === 2 ? 0.09 : 0.035, 0.09, music);
      if (mood.rush && [2, 3, 7, 10, 11, 15].includes(i)) osc('sine', 190 - (i % 3) * 30, t, 0.14, 0.35, music, 70);
    }
    next += s16; step++;
  }
}

// Recorded effects: one file, cut by a map of name -> [[start, length], ...] in seconds. Repeats rotate through the takes.
let bank, cuts; const turn = {};
export async function loadBank(url, map) { if (bank) return; try { const r = await fetch(url); if (r.ok) { cuts = map; bank = await ac.decodeAudioData(await r.arrayBuffer()); } } catch { /* the game plays on without them */ } }
export function sample(name, { vol = 1, rate = 1, pan = 0 } = {}) {
  if (!bank || !on || ac.state !== 'running') return null;
  const takes = cuts[name], [from, len] = takes[(turn[name] = ((turn[name] ?? -1) + 1) % takes.length)], s = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner();
  s.buffer = bank; s.playbackRate.value = rate; g.gain.value = vol; p.pan.value = Math.max(-1, Math.min(1, pan)); s.connect(g).connect(p).connect(master); s.start(0, from, len);
  return () => { g.gain.setTargetAtTime(0, ac.currentTime, 0.03); s.stop(ac.currentTime + 0.15); };
}

// Spoken cues, recorded with VieNeu-TTS (Kokoro in English): they help when the player stands far from the screen. One file, one line at a time.
let lines, speaking, waiting;
const CLIPS = lang === 'en' ? VOICE_EN : VOICE_VI, file = fetch(lang === 'en' ? 'audio/voice-en.mp3' : 'audio/voice.mp3', { priority: 'low' }).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null); // no voice: every cue is also on screen
async function loadVoice() { try { const b = await file; if (b) lines = await ac.decodeAudioData(b); } catch { return; } if (waiting && ac.currentTime - waiting.t < 0.4) say(waiting.text); }
export function say(text) {
  const c = CLIPS[text]; if (!c || !on || !ac) return; if (!lines) { waiting = { text, t: ac.currentTime }; return; } if (ac.state !== 'running') return; const t = ac.currentTime, s = ac.createBufferSource(), g = ac.createGain();
  speaking?.stop(); speaking = s; s.buffer = lines; g.gain.value = 1.5; s.connect(g).connect(master); s.start(t, c[0], c[1] + 0.05);
  music.gain.cancelScheduledValues(t); music.gain.setTargetAtTime(level * 0.48, t, 0.03); music.gain.setTargetAtTime(level, t + c[1], 0.15); // the band steps back while someone talks
}
