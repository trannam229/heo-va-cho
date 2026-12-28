// The game's two languages. Vietnamese is written in the code as vi`...`; js/en.js holds the English for each of those texts and is loaded by the English pages only, before anything else.
// So the page decides: vi.html is Vietnamese, en.html and cung-en.html (made by tools/pages.mjs) are English. Which of them a visitor gets is decided in vercel.json: ?lang= first, then the country.
const EN = globalThis.EN, known = new Map();
export const lang = EN ? 'en' : 'vi', LOCALE = EN ? 'en-US' : 'vi-VN', comma = EN ? '.' : ','; // comma: what stands before the decimals
// {0} in an English text is the first value; {0|ring|rings} chooses by whether that value is 1
export const fill = (text, v) => text.replace(/\{(\d)(?:\|([^|}]*)\|([^}]*))?\}/g, (_, i, one, many) => (many === undefined ? v[i] : String(v[i]) === '1' ? one : many));
// vi`còn ${n} giây`, or vi(text) for a text that comes from a list. A text without English stays Vietnamese; test/lang.test.mjs finds those.
export function vi(s, ...v) {
  if (typeof s === 'string') return EN?.[s] ?? s;
  if (!EN) return s.reduce((a, x, i) => a + v[i - 1] + x);
  if (!known.has(s)) { const key = s.reduce((a, x, i) => `${a}{${i - 1}}${x}`); known.set(s, EN[key] ?? key); }
  return fill(known.get(s), v);
}
// Writes the language into the address, so that a copied link opens in the same one, also for the robots that make link previews, whatever country they ask from
export function stamp() { const u = new URL(location.href); if (u.searchParams.get('lang') !== lang) { u.searchParams.set('lang', lang); history.replaceState(null, '', u); } }
