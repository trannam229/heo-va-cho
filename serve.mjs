// node serve.mjs          -> http://localhost:5173 (this computer)
// Without ?lang= it answers as to a visitor from Vietnam; /?lang=en is the English game.
// node serve.mjs --phone  -> https on your Wi-Fi, because phones only allow the camera over https
import http from 'node:http'; import https from 'node:https'; import { readFile, mkdir, access } from 'node:fs/promises'; import { networkInterfaces, homedir } from 'node:os'; import { execFileSync } from 'node:child_process'; import path from 'node:path'; import { route } from './tools/route.mjs';
const root = import.meta.dirname, phone = process.argv.includes('--phone'), port = +process.env.PORT || (phone ? 5443 : 5173);
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.css': 'text/css; charset=utf-8', '.webp': 'image/webp', '.mp4': 'video/mp4' };
const handler = async (req, res) => {
  try {
    const p = decodeURIComponent(route(new URL(req.url, 'http://x'), { 'x-vercel-ip-country': 'VN', ...req.headers })), file = path.join(root, p), rel = path.relative(root, file);
    if (!/^(cung-)?(vi|en)\.html$/.test(rel) && !/^((js|test|js[\\/]party)[\\/][\w-]+\.js|audio[\\/][\w-]+\.mp3|guide[\\/](en[\\/])?[\w-]+\.(css|webp|mp4))$/.test(rel)) throw 0; // only the game is served, nothing else in this folder
    const body = await readFile(file), head = { 'content-type': TYPE[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache', 'accept-ranges': 'bytes' }, part = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
    if (part && +part[1] < body.length) { const from = +part[1], to = Math.min(part[2] ? +part[2] : Infinity, body.length - 1); res.writeHead(206, { ...head, 'content-range': `bytes ${from}-${to}/${body.length}` }); return void res.end(body.subarray(from, to + 1)); } // Safari plays a film only from a server that sends it in parts
    res.writeHead(200, head); res.end(body);
  } catch { res.writeHead(404); res.end('Not found'); }
};
if (!phone) http.createServer(handler).listen(port, '127.0.0.1', () => console.log(`Mở http://localhost:${port}`));
else {
  const ips = Object.values(networkInterfaces()).flat().filter((i) => i.family === 'IPv4' && !i.internal).map((i) => i.address), dir = path.join(homedir(), '.cache', 'veo-cert'), key = path.join(dir, 'key.pem'), cert = path.join(dir, 'cert.pem');
  await mkdir(dir, { recursive: true, mode: 0o700 });
  try { await access(cert); } catch { execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '90', '-keyout', key, '-out', cert, '-subj', '/CN=veo-game', '-addext', `subjectAltName=${['DNS:localhost', ...ips.map((i) => 'IP:' + i)].join(',')}`], { stdio: 'ignore' }); }
  https.createServer({ key: await readFile(key), cert: await readFile(cert) }, handler).listen(port, '0.0.0.0', () => { for (const ip of ips) console.log(`Trên điện thoại cùng Wi-Fi: https://${ip}:${port}`); console.log('Trình duyệt sẽ cảnh báo chứng chỉ tự ký: chọn Nâng cao, rồi Tiếp tục.'); });
}
