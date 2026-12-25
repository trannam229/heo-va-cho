// "Trò ngẫu nhiên": every game that fits comes up once before any of them comes back. What has been played is remembered as long as the tab is open, on both pages.
const KEY = 'veo-played', read = () => { try { const l = JSON.parse(sessionStorage.getItem(KEY)); return Array.isArray(l) ? l : []; } catch { return []; } };
let played = null; globalThis.addEventListener?.('pageshow', (e) => { if (e.persisted) played = null; }); // the newest last
export function mark(id) { played = [...(played ?? read()).filter((x) => x !== id), id]; try { sessionStorage.setItem(KEY, JSON.stringify(played)); } catch { /* storage blocked: remembered until the page is left */ } }
export function next(pool, rand = Math.random) {
  played ??= read(); let left = pool.filter((id) => !played.includes(id)); if (!left.length) { const last = played.at(-1); played = [last]; left = pool.filter((id) => id !== last); } // all of them seen: start over, but not with the one that has just ended
  return left[Math.floor(rand() * left.length)];
}
