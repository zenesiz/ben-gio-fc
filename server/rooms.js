/**
 * Phòng hai người, dùng chung cho hàm Vercel (api/ws.js) và máy chủ thử (tools/serve.mjs).
 * Việc của nó rất ít: cho hai máy gặp nhau bằng mã bốn số, rồi chuyền nguyên văn mọi thứ máy này gửi sang máy kia.
 * Hai máy nối thẳng được với nhau rồi thì nó chỉ còn ngồi chờ để nối lại khi rớt.
 */
const rooms = new Map();
const HOLD = 90_000; // chủ phòng rớt mạng thì giữ phòng thêm bấy nhiêu mili giây
export const HERE = Math.random().toString(36).slice(2, 8);

const tell = (s, o) => { if (s && s.readyState === 1) s.send(JSON.stringify(o)); };
const fresh = () => { for (let k = 0; k < 200; k++) { const c = String(1000 + Math.floor(Math.random() * 9000)); if (!rooms.has(c)) return c; } return null; };
const sweep = () => { const t = Date.now(); for (const [c, r] of rooms) if (!r.seat[0].s && !r.seat[1].s && t - r.at > HOLD) rooms.delete(c); };

/** Nhận một kết nối WebSocket mới. */
export function serve(s) {
  let room = null, me = 0; s.binaryType = 'nodebuffer'; s.alive = true; s.on('pong', () => { s.alive = true; });
  const other = () => (room ? room.seat[1 - me].s : null);
  const sit = (r, i, key) => {
    const old = r.seat[i].s; r.seat[i] = { s, key }; r.at = Date.now(); room = r; me = i; if (old && old !== s) { try { old.close(4000, 'thay'); } catch { /* đã đóng */ } }
    tell(s, { t: 'room', room: r.code, here: HERE }); const o = other(); if (o && o.readyState === 1) { tell(s, { t: 'peer', on: true }); tell(o, { t: 'peer', on: true }); }
  };
  s.on('message', (data, binary) => {
    if (binary) { const o = other(); if (o && o.readyState === 1 && o.bufferedAmount < 65536) o.send(data, { binary: true }); return; }
    const text = data.toString(); if (text.length > 32768) return; let m; try { m = JSON.parse(text); } catch { return; } const key = String(m.key ?? '').slice(0, 40);
    if (m.t === 'open' && !room) {
      sweep(); let code = /^\d{4}$/.test(m.room ?? '') ? m.room : fresh(); const had = rooms.get(code); if (had && had.seat[0].key !== key) code = m.room ? null : fresh(); if (!code || rooms.size > 2000) { tell(s, { t: 'none', here: HERE }); return; }
      const r = rooms.get(code) ?? { code, at: Date.now(), seat: [{ s: null, key: '' }, { s: null, key: '' }] }; rooms.set(code, r); sit(r, 0, key);
    } else if (m.t === 'join' && !room) {
      const r = rooms.get(String(m.room)); if (!r || !r.seat[0].key) { tell(s, { t: 'none', here: HERE }); return; } const g = r.seat[1]; if (g.key && g.key !== key && g.s && g.s.readyState === 1) { tell(s, { t: 'full' }); return; } sit(r, 1, key);
    } else if (m.t === 'ping') tell(s, { t: 'pong' });
    else if (room) { const o = other(); if (o && o.readyState === 1) o.send(text); }
  });
  s.on('close', () => { if (!room || room.seat[me].s !== s) return; room.seat[me].s = null; room.at = Date.now(); tell(other(), { t: 'peer', on: false }); if (me === 1 && !room.seat[0].s) return; });
  s.on('error', () => undefined);
}
