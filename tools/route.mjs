// The rewrites of vercel.json, for the server on this computer and the tests: which file answers an address. Only what vercel.json uses: has with query or header, and { eq }.
import { readFileSync } from 'node:fs';
const { rewrites } = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
export const route = (url, headers) => rewrites.find((r) => r.source === url.pathname && (r.has ?? []).every((h) => (h.type === 'query' ? url.searchParams.get(h.key) : headers[h.key]) === h.value.eq))?.destination ?? url.pathname;
