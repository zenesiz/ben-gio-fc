import http from 'node:http';
import { WebSocketServer } from 'ws';
import { HERE, serve } from '../server/rooms.js';

const server = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify({ ok: true, here: HERE })); });
const wss = new WebSocketServer({ server, maxPayload: 65536 });
wss.on('connection', serve);

export const config = { maxDuration: 300 };
export default server;
