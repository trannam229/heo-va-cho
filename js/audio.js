// All sound is synthesised here: wind, skis, effects and an original pentatonic tune on a bamboo-xylophone voice.
let ac, master, music, tone, wind, windG, carve, carveG, noiseBuf, on = true, timer, step = 0, next = 0;
export const mood = { drums: 0, rush: 0, night: 0 };
const hz = (n) => 440 * 2 ** ((n - 69) / 12);

export function start() {
  if (ac) { ac.resume(); return; }
  ac = new (window.AudioContext || window.webkitAudioContext)();
  master = ac.createGain(); master.gain.value = on ? 0.8 : 0;
  const comp = ac.createDynamicsCompressor(); master.connect(comp).connect(ac.destination);
  tone = ac.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 16000; tone.connect(master);
  music = ac.createGain(); music.gain.value = 0.5; music.connect(tone);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const b = noiseBuf.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
  const loop = (type, f, q) => { const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(master); s.start(); return [fl, g]; };
  [wind, windG] = loop('bandpass', 400, 0.6); [carve, carveG] = loop('bandpass', 2600, 0.8);
  next = ac.currentTime + 0.1; timer = setInterval(schedule, 60);
}
export const sleep = (s) => ac && (s ? ac.suspend() : ac.resume());
export function toggle() { on = !on; if (master) master.gain.setTargetAtTime(on ? 0.8 : 0, ac.currentTime, 0.05); if (!on) window.speechSynthesis?.cancel(); return on; }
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
  trick(t, n = 0) { [0, 4, 7, 12].forEach((s, i) => osc('triangle', hz(72 + n * 2 + s), t + i * 0.055, 0.3, 0.13)); },
  crash(t) { hiss('lowpass', 3000, t, 0.5, 0.7, master, 200); osc('square', 320, t, 0.45, 0.09, master, 70); },
  tick(t) { osc('triangle', hz(76), t, 0.16, 0.25); }, go(t) { [76, 83, 88].forEach((n) => osc('triangle', hz(n), t, 0.6, 0.16)); },
  boom(t) { osc('sine', 90, t, 0.5, 0.35, master, 35); hiss('lowpass', 1800, t + 0.02, 0.9, 0.22, master, 200); hiss('highpass', 5000, t + 0.25, 0.6, 0.05); },
  rumble(t) { hiss('lowpass', 130, t, 1.8, 1.1); }, moo(t) { osc('sawtooth', 150, t, 0.9, 0.07, tone, 95); },
  win(t) { [67, 71, 74, 79, 83, 86, 91].forEach((n, i) => osc('triangle', hz(n), t + i * 0.09, 0.8, 0.15)); },
};
export const fx = (name, n) => { if (ac && on && ac.state === 'running') FX[name](ac.currentTime + 0.005, n); };

// 8 bars of 16 steps, G pentatonic; numbers are semitones above G4, '.' rests
const TUNE = ['0..2 4..7 9.7. 4...', '7..4 2..4 0... ....', '9..7 9.12. 9.7. 4...', '7.4. 2.4. 7... ....', '12..9 7..9 12.14. 12...', '9..7 4..7 2... ....', '0.2. 4.7. 9..7 4.2.', '0... 7... 12... ....']
  .map((bar) => bar.match(/\d+|\./g).slice(0, 16));
const ROOT = [43, 43, 40, 40, 36, 36, 38, 38];
const wood = (n, t, v) => { osc('sine', hz(n), t, 0.38, v, music); osc('sine', hz(n) * 3.95, t, 0.09, v * 0.45, music); hiss('bandpass', 2500, t, 0.02, v * 0.6, music); };
function schedule() {
  if (ac.state !== 'running') return; if (next < ac.currentTime - 0.3) next = ac.currentTime + 0.05;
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

let voice;
const findVoice = () => (voice = window.speechSynthesis?.getVoices().find((v) => v.lang.replace('_', '-').startsWith('vi')));
findVoice(); window.speechSynthesis?.addEventListener?.('voiceschanged', findVoice);
export function say(text) { // spoken cues help when the player stands far from the screen; silent without a Vietnamese voice
  if (!voice || !on || !ac) return; speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.voice = voice; u.lang = voice.lang; u.rate = 1.25; u.volume = 0.9; speechSynthesis.speak(u);
}
