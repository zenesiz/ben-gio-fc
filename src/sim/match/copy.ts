import type { Match } from './state.ts';

/** Những ô không cần gửi: dữ liệu cố định, hàng đợi sự kiện, và bí danh của `men`. */
const SKIP = new Set(['rng', 'players', 'squads', 'cap', 'ev', 'events', 'targets']);
/** Chép trọn trạng thái trận thành chữ, để máy kia dựng lại y hệt. Số thực viết ra rồi đọc lại không mất chữ số nào. */
export function pack(m: Match): string { return `${m.rng.s}|${JSON.stringify(m, (k, v: unknown) => (SKIP.has(k) ? undefined : v))}`; }
/** Đổ bản chép vào một trận có sẵn, cùng hai đội hình. */
export function unpack(m: Match, text: string): void {
  const at = text.indexOf('|'), o = JSON.parse(text.slice(at + 1)) as Match; m.rng.s = Number(text.slice(0, at));
  o.men.forEach((p, i) => Object.assign(m.men[i]!, p)); Object.assign(m.ball, o.ball); Object.assign(m.dog, o.dog);
  for (const k of Object.keys(o) as (keyof Match)[]) if (k !== 'men' && k !== 'ball' && k !== 'dog') (m as unknown as Record<string, unknown>)[k] = o[k];
}

const F = new Float64Array(1), U = new Uint32Array(F.buffer), PHASES = ['intro', 'kickoff', 'play', 'duel', 'shot', 'goal', 'dead', 'half', 'full', 'pens'];
/** Dấu vân tay của trận: lệch nhau một chữ số cuối cùng ở bất kỳ cầu thủ nào cũng ra số khác. */
export function digest(m: Match): number {
  let h = 0x811c9dc5; const add = (x: number): void => { F[0] = x === 0 ? 0 : x; h = Math.imul(h ^ U[0]!, 0x01000193); h = Math.imul(h ^ U[1]!, 0x01000193); };
  add(m.rng.s); add(m.clock); add(m.half); add(PHASES.indexOf(m.phase)); add(m.phaseT); add(m.tally[0] * 100 + m.tally[1]); add(m.spirit[0]); add(m.spirit[1]); add(m.cool); add(m.push[0] * 9 + m.push[1]);
  const b = m.ball; add(b.owner); for (const v of [b.x, b.y, b.z, b.vx, b.vy, b.vz, b.sx, b.sy, b.sz]) add(v);
  for (const p of m.men) { add(p.x); add(p.z); add(p.heading); add(p.speed); add(p.phase); add(p.stam); add(p.aiX); add(p.aiZ); add(p.aiLag); add(p.gag ? p.gag.t : -1); }
  const q = m.prank; if (q) { add(q.on ? q.t : -1); add(q.due); add(q.x); add(q.z); add(q.k); add(q.hits); }
  for (const p of m.men) add(p.book); const R = m.restart; if (R) { add(R.t); add(R.taker); add(R.x); add(R.z); add(R.foul ? R.foul.by * 100 + R.foul.on : -1); }
  const X = m.pens; if (X) { add(X.t); add(X.by); add(X.score[0] * 100 + X.score[1]); add(X.marks[0].length * 100 + X.marks[1].length); } for (const P of m.pads) if (P) { add(P.active); add(P.hold.t); add(P.heat); } return h >>> 0;
}
