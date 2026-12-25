import { Link, type Via } from './link.ts';

/** Trang thử mạng (mang.html): đóng cả hai vai trong một phòng, mười lượt liền, rồi kể lại từng lượt. */
const ROUNDS = 10, $ = (id: string): HTMLElement => document.getElementById(id)!, now = (): number => performance.now(), sleep = (ms: number): Promise<void> => new Promise((ok) => { setTimeout(ok, ms); });
const until = async (f: () => boolean, ms: number): Promise<boolean> => { const t = now(); while (!f()) { if (now() - t > ms) return false; await sleep(15); } return true; };
const url = new URL('api/ws', location.href); url.protocol = url.protocol === 'http:' ? 'ws:' : 'wss:';

interface Round { ok: boolean; why: string; room: number; meet: number; relay: number; straight: number; same: boolean }
async function round(): Promise<Round> {
  const r: Round = { ok: false, why: '', room: -1, meet: -1, relay: -1, straight: -1, same: true }; let words = 0, packets = 0; let bad = ''; const via: { a: Via | null } = { a: null }, t0 = now();
  const a = new Link(url.href, { state: (_s, why) => { if (why) bad = why; }, packet: () => { packets++; }, word: () => { words++; }, via: (v) => { via.a = v; } }), b = new Link(url.href, { state: (_s, why) => { if (why) bad = why; }, packet: () => { packets++; }, word: () => { words++; } });
  try {
    a.create(); if (!(await until(() => a.state === 'waiting' || a.state === 'lost', 12000)) || a.state !== 'waiting') { r.why = `không tạo được phòng (${bad || 'quá giờ'})`; return r; } r.room = now() - t0;
    const t1 = now(); b.join(a.code); if (!(await until(() => (a.state === 'on' && b.state === 'on') || b.state === 'lost', 12000)) || b.state !== 'on') { r.why = `không vào được phòng (${bad || 'quá giờ'})`; return r; } r.meet = now() - t1; r.same = a.here === b.here;
    a.tell({ hi: 1 }); b.tell({ hi: 2 }); a.send(new Uint8Array([9, 1])); b.send(new Uint8Array([9, 2])); if (!(await until(() => words >= 2, 5000))) { r.why = 'vào phòng rồi mà lời nhắn không tới'; return r; }
    await until(() => (via.a === 'relay' && a.rtt >= 0) || (via.a !== null && via.a !== 'relay'), 1500); if (via.a === 'relay') r.relay = a.rtt; if (await until(() => via.a !== null && via.a !== 'relay' && a.rtt >= 0, 6000)) r.straight = a.rtt; r.ok = packets > 0 || words >= 2; return r;
  } finally { a.close(); b.close(); }
}

async function run(): Promise<void> {
  const rows = $('rows'), sum = $('sum'), all: Round[] = []; rows.textContent = ''; ($('again') as HTMLButtonElement).disabled = true;
  for (let k = 0; k < ROUNDS; k++) {
    sum.textContent = `Lượt ${k + 1} trên ${ROUNDS}…`; const r = await round(); all.push(r); const li = document.createElement('li'); if (!r.ok) li.className = 'bad';
    li.textContent = r.ok ? `tạo phòng ${r.room.toFixed(0)} ms, gặp nhau ${r.meet.toFixed(0)} ms${r.same ? '' : ' (hai bản máy chủ khác nhau)'}, ${r.straight >= 0 ? `nối thẳng ${r.straight.toFixed(0)} ms` : 'chưa nối thẳng được'}${r.relay >= 0 ? `, đi vòng ${r.relay.toFixed(0)} ms` : ''}` : r.why; rows.append(li); await sleep(150);
  }
  const good = all.filter((r) => r.ok), direct = good.filter((r) => r.straight >= 0), mid = (a: number[]): string => (a.length ? a.sort((p, q) => p - q)[a.length >> 1]!.toFixed(0) : '?');
  sum.textContent = good.length ? `Vào phòng được ${good.length}/${ROUNDS} lượt, thường mất ${mid(good.map((r) => r.meet))} ms. Nối thẳng ${direct.length}/${good.length}.` : 'Không vào được phòng lượt nào.'; document.body.dataset.done = `${good.length}/${ROUNDS}`; ($('again') as HTMLButtonElement).disabled = false;
}
$('again').addEventListener('click', () => { void run(); }); void run();
