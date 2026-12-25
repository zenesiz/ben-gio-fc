/**
 * Ghi thao tác của hai người chơi giả trong vài trận đá đôi, rồi đá lại từ băng ghi. Dùng để chứng minh hai máy khác nhau ra cùng một trận.
 * record() chạy trên Node; replay() chạy được trên mọi bộ máy JavaScript.
 */
import { RIVALS, SQUAD_BENGIO, type RivalId } from '../src/data/squads.ts';
import { none, obey, read, SIZE, write } from '../src/net/frame.ts';
import { makeRng } from '../src/sim/math.ts';
import { digest } from '../src/sim/match/copy.ts';
import { kickoff, secondHalf, stepMatch } from '../src/sim/match/match.ts';
import { makeMatch, type Match } from '../src/sim/match/state.ts';
import { Bot } from './bot.ts';

export interface Tape { seed: number; foe: RivalId; half: number; data: number[]; marks: number[]; tally: [number, number]; ticks: number }
const open = (t: Pick<Tape, 'seed' | 'foe' | 'half'>): Match => { const m = makeMatch(t.seed, { human: 2, halfLen: t.half, home: SQUAD_BENGIO, away: RIVALS[t.foe], golden: true }); kickoff(m, 0); return m; };
function step(m: Match, b: Uint8Array): void { const [i, o] = read(b, 0), [j, q] = read(b, SIZE); m.ev.length = m.events.length = 0; obey(m, 0, o); obey(m, 1, q); stepMatch(m, [i, j], 1 / 60); if (m.phase === 'half') secondHalf(m); }

export function record(seed: number, foe: RivalId, half: number, skill = 0.6, pro = 0.6): Tape {
  const T: Tape = { seed, foe, half, data: [], marks: [], tally: [0, 0], ticks: 0 }, m = open(T), r = makeRng(seed + 1), bots = [new Bot(skill, r, pro, 0), new Bot(skill, r, pro, 1)], b = new Uint8Array(SIZE * 2);
  while (m.phase !== 'full' && T.ticks < half * 60 * 12) {
    for (const s of [0, 1] as const) { const P = m.pads[s]!; P.pick = P.tap = -1; const i = bots[s]!.step(m, 1 / 60), o = none(); o.pick = P.pick; o.tap = P.tap; P.pick = P.tap = -1; o.skip = r() < 0.01; if (r() < 0.002) o.push = r() < 0.5 ? 1 : -1; write(b, s * SIZE, i, o); }
    for (const v of b) T.data.push(v); step(m, b); T.ticks++; if (T.ticks % 300 === 0) T.marks.push(digest(m));
  }
  T.tally = m.tally; return T;
}
/** Đá lại băng ghi; trả về bước đầu tiên bị lệch, hoặc -1 nếu khớp từ đầu tới cuối. */
export function replay(T: Tape): number {
  const m = open(T), b = Uint8Array.from(T.data); for (let k = 0; k < T.ticks; k++) { step(m, b.subarray(k * SIZE * 2, (k + 1) * SIZE * 2)); if ((k + 1) % 300 === 0 && digest(m) !== T.marks[(k + 1) / 300 - 1]) return k; } return m.tally[0] === T.tally[0] && m.tally[1] === T.tally[1] ? -1 : T.ticks;
}
