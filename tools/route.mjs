// The rewrites of vercel.json, for the server on this computer and the tests: which file answers an address. Only what vercel.json uses: has with query and { eq }, and a list of words as in /:game(a|b).
import { readFileSync } from 'node:fs';
const { rewrites } = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
export const route = (url) => rewrites.find((r) => new RegExp(`^${r.source.replace(/:\w+(?=\()/g, '').replaceAll('.', '\\.')}$`).test(url.pathname) && (r.has ?? []).every((h) => url.searchParams.get(h.key) === h.value.eq))?.destination ?? url.pathname;
