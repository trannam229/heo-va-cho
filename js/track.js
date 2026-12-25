// Counts plays for the admin page: which game, camera or keys, how long, played to the end or not. No name, no picture. Both pages use it.
const debug = new URLSearchParams(location.search).has('debug'), told = new Set();
let run = null; // the play that is going on; s: seconds not sent yet
const post = (o) => { if (!debug) navigator.sendBeacon?.('api/plays', JSON.stringify(o)); };
export function once(k) { // 'visit', 'play', 'camOk', 'camBad': each at most once per tab
  const key = 'veo-did-' + k; try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, 1); } catch { /* storage blocked: once per page */ } if (!told.has(k)) { told.add(k); post({ k }); }
}
function flush(d = false) { const s = Math.round(run.s); if (!s && !d) return; run.s -= s; post({ m: run.m, c: run.c, p: run.p, s, n: false, d }); }
export function start(m, camera, p, id) { // does nothing while a play is going on: the rounds of a tournament are one
  if (run) return; run = { m, c: camera ? 'cam' : matchMedia('(pointer: coarse)').matches ? 'tap' : 'key', p, s: 0 }; post({ ...run, n: true, d: false, id }); once('play');
}
export function time(dt) { if (run && (run.s += dt) >= 300) flush(); } // a crash loses five minutes at most
export function end(done) { if (run) { flush(done); run = null; } }
document.addEventListener('visibilitychange', () => { if (document.hidden && run) flush(); }); // may be the last thing this page can do
once('visit');
