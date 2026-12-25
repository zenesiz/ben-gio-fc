/** Máy chủ thử: trang đã dựng trong dist cùng phòng hai người, trên một cổng. node tools/serve.mjs [cổng] [thư mục] */
import http from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { WebSocketServer } from 'ws';
import { serve } from '../server/rooms.js';
const port = Number(process.argv[2] ?? 5300), root = process.argv[3] ?? new URL('../dist', import.meta.url).pathname;
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((q, r) => { const p = normalize(decodeURIComponent((q.url ?? '/').split('?')[0])), f = join(root, p === '/' ? 'index.html' : p); if (!f.startsWith(root) || !existsSync(f) || !statSync(f).isFile()) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPE[extname(f)] ?? 'application/octet-stream' }); createReadStream(f).pipe(r); });
new WebSocketServer({ server, path: '/api/ws', maxPayload: 65536 }).on('connection', serve);
server.listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}`));
