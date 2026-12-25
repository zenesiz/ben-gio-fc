import { test } from 'node:test';
import assert from 'node:assert/strict';
import { even } from '../src/data/even.ts';
import { LADDER, RIVALS, SQUAD_BENGIO } from '../src/data/squads.ts';
import { read, SIZE, write, type Order } from '../src/net/frame.ts';
import { Lockstep } from '../src/net/lockstep.ts';
import { makeRng } from '../src/sim/math.ts';
import { digest, pack, unpack } from '../src/sim/match/copy.ts';
import { kickoff, secondHalf, stepMatch } from '../src/sim/match/match.ts';
import { startDuel } from '../src/sim/match/duel.ts';
import { startShot } from '../src/sim/match/shots.ts';
import { makeMatch, type Match, type Side } from '../src/sim/match/state.ts';
import type { Input } from '../src/sim/types.ts';
import { Bot } from '../tools/bot.ts';
import { record, replay } from '../tools/twin.ts';

const dt = 1 / 60, IDLE: Input = { mx: 0, mz: 0, sprint: false, shoot: false, pass: false };
const duo = (seed: number, half = 90, golden = true): Match => { const [home, away] = even(SQUAD_BENGIO, RIVALS[LADDER[seed % 5]!]); return makeMatch(seed, { human: 2, halfLen: half, home, away, golden }); };

test('khung nút bấm: gói rồi mở ra vẫn đúng nút, đúng lệnh, sai số cần dưới nửa phần trăm', () => {
  const r = makeRng(4), b = new Uint8Array(SIZE * 3);
  for (let k = 0; k < 400; k++) {
    const a = r() * 7, i: Input = { mx: r() * 2 - 1, mz: r() * 2 - 1, sprint: r() < 0.5, shoot: r() < 0.5, pass: r() < 0.5, through: r() < 0.5, lob: r() < 0.5, mod: r() < 0.5, curl: r() < 0.5, slide: r() < 0.5, swap: r() < 0.5, call: r() < 0.5, keeper: r() < 0.5, two: r() < 0.5, fx: Math.sin(a), fz: Math.cos(a), fn: k & 255 };
    const o: Order = { pick: Math.floor(r() * 5) - 1, tap: r() < 0.3 ? -1 : r(), skip: r() < 0.5, push: r() < 0.3 ? null : ([-1, 0, 1] as const)[Math.floor(r() * 3)]!, ready: r() < 0.5 };
    write(b, SIZE, i, o); const [j, q] = read(b, SIZE); for (const n of ['sprint', 'shoot', 'pass', 'through', 'lob', 'mod', 'curl', 'slide', 'swap', 'call', 'keeper', 'two', 'fn'] as const) assert.equal(j[n], i[n], n);
    assert.ok(Math.abs(j.mx - i.mx) < 0.005 && Math.abs(j.mz - i.mz) < 0.005 && Math.abs(j.fx! - i.fx!) < 0.03 && Math.abs(j.fz! - i.fz!) < 0.03); assert.equal(q.pick, o.pick); assert.equal(q.push, o.push); assert.equal(q.ready, o.ready); assert.equal(q.skip, o.skip); assert.ok(o.tap < 0 ? q.tap === -1 : Math.abs(q.tap - o.tap) < 0.003);
  }
});

test('đá đôi: ghi lại rồi đá lại từ nút bấm thì khớp từng bước, gặp trường nào cũng vậy', () => { LADDER.forEach((f, k) => { const T = record(300 + k, f, 60); assert.equal(replay(T), -1, f); assert.ok(T.ticks > 60 * 100); }); });

test('chép trận giữa chừng sang máy khác rồi đá tiếp: hai bên vẫn giống hệt', () => {
  for (let k = 0; k < 6; k++) {
    const a = duo(40 + k, 60), r = makeRng(k), bots = [new Bot(0.6, r, 0.7, 0), new Bot(0.6, r, 0.7, 1)]; kickoff(a, 0); const both = (): [Input, Input] => [{ ...bots[0]!.step(a, dt) }, { ...bots[1]!.step(a, dt) }], run = (m: Match, i: readonly [Input, Input]) => { m.ev.length = m.events.length = 0; stepMatch(m, i, dt); if (m.phase === 'half') secondHalf(m); };
    for (let t = 0; t < 900 + k * 777; t++) run(a, both()); const b = duo(40 + k, 60); unpack(b, pack(a)); assert.equal(digest(b), digest(a));
    for (let t = 0; t < 2400 && a.phase !== 'full'; t++) { const i = both(); for (const s of [0, 1] as const) { b.pads[s]!.pick = a.pads[s]!.pick; b.pads[s]!.tap = a.pads[s]!.tap; } run(a, i); run(b, i); assert.equal(digest(b), digest(a), `lệch sau ${t} bước`); }
  }
});

test('pha dừng hình của hai người: chờ đủ hai thẻ mới lật, ai không chọn thì hết giờ tự bốc', () => {
  const at = (m: Match) => { kickoff(m, 0); m.phase = 'play'; m.ball.owner = 0; const a = m.men[0]!, d = m.men[13]!; a.x = 0; a.z = 0; d.x = 1.4; d.z = 0; startDuel(m, a, d, 2); const run = (s: number) => { for (let t = 0; t < s; t += dt) stepMatch(m, IDLE, dt); }; run(0.5); return run; };
  const m = duo(3), run = at(m); assert.equal(m.duel!.stage, 'choose'); m.pads[0]!.pick = 1; run(1); assert.equal(m.duel!.ac, 'meg'); assert.equal(m.duel!.stage, 'choose', 'còn một người chưa chọn'); m.pads[1]!.pick = 0; run(0.05); assert.equal(m.duel!.dc, 'slide'); assert.equal(m.duel!.stage, 'act');
  const n = duo(3), wait = at(n); wait(5.2); assert.equal(n.duel!.stage, 'act'); assert.ok(n.duel!.ac && n.duel!.dc);
  const s = duo(4); kickoff(s, 0); s.phase = 'play'; s.ball.owner = 0; s.men[0]!.x = 38; s.men[0]!.z = 2; startShot(s, s.men[0]!); for (let t = 0; t < 0.5; t += dt) stepMatch(s, IDLE, dt); s.pads[0]!.pick = 0; stepMatch(s, IDLE, dt); assert.equal(s.shot!.stage, 'choose'); s.pads[1]!.pick = 0; stepMatch(s, IDLE, dt); assert.equal(s.shot!.stage, 'wind');
  for (let t = 0; t < 0.4; t += dt) stepMatch(s, IDLE, dt); s.pads[0]!.tap = 0.8; stepMatch(s, IDLE, dt); assert.deepEqual(s.shot!.mark, ['perfect', 'none']); assert.equal(s.shot!.stage, 'wind', 'thủ môn chưa chạm thì bóng chưa đi'); s.pads[1]!.tap = 0.6; stepMatch(s, IDLE, dt); assert.deepEqual(s.shot!.mark, ['perfect', 'good']); assert.equal(s.shot!.stage, 'fly');
});

/** Hai máy thật sự: mỗi máy một đồng hồ, một nhịp vẽ, thỉnh thoảng khựng; giữa hai máy là mạng có trễ, giật, mất gói, đảo thứ tự. */
interface Air { ms: number; jitter: number; loss: number; hitch: number; drift: number }
function play(seed: number, air: Air, half = 45, spoil = false) {
  const r = makeRng(seed * 31 + 7), air1: { at: number; to: number; b: Uint8Array }[] = []; let clock = 0;
  const peer = (side: Side) => {
    const m = duo(seed, half, false), bot = new Bot(0.6, makeRng(seed * 3 + side), 0.6, side), rate = 1 + (side ? air.drift : -air.drift), sums = new Map<number, number>(), P = { m, side, sums, next: r() * 16, acc: 0, last: 0, idle: 0, steps: 0, drifts: 0, net: null as unknown as Lockstep, ready: false };
    const net = (P.net = new Lockstep(side, seed, 3, (b) => { if (r() >= air.loss) air1.push({ at: clock + air.ms + r() * air.jitter, to: 1 - side, b: b.slice() }); }, () => clock * rate + 5000)); kickoff(m, 0);
    net.onGate = () => { P.ready = false; secondHalf(m); }; net.onMark = (t, d) => { sums.set(t, d); air1.push({ at: clock + 60, to: 2 + 1 - side, b: Uint8Array.of(0) }); peers[1 - side]!.net.mark(t, d); }; net.onDrift = () => { P.drifts++; if (side === 1) { const text = peers[0]!.net.save(peers[0]!.m); let k = net.load(m, text); assert.ok(k >= 0, 'không nạp lại được'); while (k-- > 0 && net.ready) { m.ev.length = m.events.length = 0; net.step(m); } } };
    return Object.assign(P, { frame() {
      const real = Math.min(0.1, (clock - P.last) / 1000) * rate; P.last = clock; for (const s of [0, 1] as const) if (s !== side) { /* bot chỉ được đọc trận của máy mình */ } const pad = m.pads[side]!, keep = [pad.pick, pad.tap]; pad.pick = pad.tap = -1; const i = bot.step(m, real); if (pad.pick >= 0) net.give({ pick: pad.pick }); if (pad.tap >= 0) net.give({ tap: pad.tap }); [pad.pick, pad.tap] = keep as [number, number];
      if (m.phase === 'half') P.ready = true; net.give({ ready: P.ready }); net.watch(i); P.acc = Math.min(0.12, P.acc + real * net.pace(1, P.acc * 60)); while (P.acc >= dt) { if (!net.ready) { P.idle += 1; P.acc = Math.min(P.acc, dt); break; } P.acc -= dt; m.ev.length = m.events.length = 0; net.step(m); P.steps++; if (spoil && side === 1 && P.steps === 1500) m.men[5]!.x += 1e-9; } net.flush();
    } });
  };
  const peers: ReturnType<typeof peer>[] = []; peers.push(peer(0)); peers.push(peer(1));
  while (clock < half * 14000 && !(peers[0]!.m.phase === 'full' && peers[1]!.m.phase === 'full')) {
    clock += 1; for (let k = air1.length - 1; k >= 0; k--) if (air1[k]!.at <= clock) { const [p] = air1.splice(k, 1); if (p!.to < 2) peers[p!.to]!.net.receive(p!.b); }
    for (const P of peers) if (clock >= P.next) { P.next = clock + 16.67 + (r() < air.hitch ? 60 + r() * 160 : 0); P.frame(); }
  }
  const [a, b] = peers as [typeof peers[0], typeof peers[0]]; let same = 0;
  // Lúc dừng, một máy có thể đi trước máy kia vài bước: cho máy sau chạy bù tới cùng một bước rồi mới so
  const lo = a!.net.tick < b!.net.tick ? a! : b!, hi = lo === a ? b! : a!; while (lo.net.tick < hi.net.tick && lo.net.ready) { lo.m.ev.length = lo.m.events.length = 0; lo.net.step(lo.m); } assert.equal(lo.net.tick, hi.net.tick); for (const [t, d] of a!.sums) if (b!.sums.has(t)) { if (!spoil) assert.equal(b!.sums.get(t), d, `lệch ở bước ${t}`); same++; }
  return { a: a!, b: b!, same, clock, wait: (a!.idle + b!.idle) / (a!.steps + b!.steps) };
}

test('hai máy nối qua Wi-Fi: trận khớp từng bước, gần như không phải chờ, nút bấm trễ dưới 6 nhịp', () => {
  for (let k = 0; k < 3; k++) { const o = play(70 + k, { ms: 3, jitter: 8, loss: 0.01, hitch: 0.002, drift: 0.0004 }); assert.equal(o.a.m.phase, 'full'); assert.equal(digest(o.a.m), digest(o.b.m)); assert.ok(o.same > 20); assert.ok(o.wait < 0.03, `chờ ${(o.wait * 100).toFixed(1)}%`); assert.ok(o.a.net.delay <= 6 && o.b.net.delay <= 6, `trễ ${o.a.net.delay} và ${o.b.net.delay}`); assert.ok(o.a.net.rtt > 3 && o.a.net.rtt < 60, `khứ hồi ${o.a.net.rtt}`); }
});
test('mạng xấu: trễ 90 ms, giật 60 ms, mất một phần mười số gói, máy hay khựng: trận vẫn khớp và đá hết', () => {
  const o = play(90, { ms: 90, jitter: 60, loss: 0.1, hitch: 0.01, drift: 0.002 }); assert.equal(o.a.m.phase, 'full'); assert.equal(digest(o.a.m), digest(o.b.m)); assert.ok(o.wait < 0.2, `chờ ${(o.wait * 100).toFixed(1)}%`); assert.ok(o.a.net.delay <= 16);
});
test('một máy bị lệch một phần tỉ mét: phát hiện được và tự nắn lại theo máy chủ phòng', () => { const o = play(95, { ms: 5, jitter: 5, loss: 0, hitch: 0, drift: 0 }, 45, true); assert.ok(o.a.drifts + o.b.drifts >= 1, 'không phát hiện lệch'); assert.equal(o.a.m.phase, 'full'); assert.equal(digest(o.a.m), digest(o.b.m)); });
