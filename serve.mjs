// node serve.mjs          -> http://localhost:5173 (this computer)
// node serve.mjs --phone  -> https on your Wi-Fi, because phones only allow the camera over https
import http from 'node:http'; import https from 'node:https'; import { readFile, mkdir, access } from 'node:fs/promises'; import { networkInterfaces, homedir } from 'node:os'; import { execFileSync } from 'node:child_process'; import path from 'node:path';
const root = import.meta.dirname, phone = process.argv.includes('--phone'), port = +process.env.PORT || (phone ? 5443 : 5173);
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const handler = async (req, res) => {
  try {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname), file = path.join(root, p === '/' ? 'index.html' : p), rel = path.relative(root, file);
    if (!['index.html', 'cung.html'].includes(rel) && !/^((js|test|js[\\/]party)[\\/][\w-]+\.js|audio[\\/][\w-]+\.mp3)$/.test(rel)) throw 0; // only the game is served, nothing else in this folder
    const body = await readFile(file); res.writeHead(200, { 'content-type': TYPE[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' }); res.end(body);
  } catch { res.writeHead(404); res.end('Not found'); }
};
if (!phone) http.createServer(handler).listen(port, '127.0.0.1', () => console.log(`Mở http://localhost:${port}`));
else {
  const ips = Object.values(networkInterfaces()).flat().filter((i) => i.family === 'IPv4' && !i.internal).map((i) => i.address), dir = path.join(homedir(), '.cache', 'veo-cert'), key = path.join(dir, 'key.pem'), cert = path.join(dir, 'cert.pem');
  await mkdir(dir, { recursive: true, mode: 0o700 });
  try { await access(cert); } catch { execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '90', '-keyout', key, '-out', cert, '-subj', '/CN=veo-game', '-addext', `subjectAltName=${['DNS:localhost', ...ips.map((i) => 'IP:' + i)].join(',')}`], { stdio: 'ignore' }); }
  https.createServer({ key: await readFile(key), cert: await readFile(cert) }, handler).listen(port, '0.0.0.0', () => { for (const ip of ips) console.log(`Trên điện thoại cùng Wi-Fi: https://${ip}:${port}`); console.log('Trình duyệt sẽ cảnh báo chứng chỉ tự ký: chọn Nâng cao, rồi Tiếp tục.'); });
}
