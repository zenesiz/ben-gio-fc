import { ATK, BEATS, DEF, MOVES, PERSONA, type AtkCmd, type Cmd, type DefCmd, type Move, type MoveId, type MoveKind, type RingCmd } from '../../data/squads.ts';
import { stepLength, BALL_R } from '../constants.ts';
import { atan2, clamp, clamp01, cos, exp, hypot, lerp, sin, smooth } from '../math.ts';
import { dribble } from '../world.ts';
import { aimPass, doPass, levelOf, passLine } from './ai.ts';
import { foul } from './foul.ts';
import { cheer, dirOf, drop, foe, goalDist, isGk, rate, sits, startGag, type GagId, type Man, type Match, type Pad, type Seat } from './state.ts';

export const DUEL = { meet: 0.32, choose: 5, act: 1.15 };
/** Chiêu chuyền: chờ bấy nhiêu giây rồi bóng mới rời chân. */
const SHOW = 0.8;

export const moveOf = (m: Match, p: Man, kinds: MoveKind[]): Move | null => { for (const id of p.cap.moves) { const v = MOVES[id]; if (kinds.includes(v.kind) && m.spirit[p.side] >= v.cost) return v; } return null; };
/** Tuyệt chiêu mà cầu thủ có, kể cả khi chưa đủ khí thế (để hiện thẻ mờ). */
export const anyMove = (p: Man, kinds: MoveKind[]): Move | null => p.cap.moves.map((i) => MOVES[i]).find((v) => kinds.includes(v.kind)) ?? null;

export const draw = <T>(m: Match, a: readonly T[], w: readonly number[]): T => { let r = m.rng() * w.reduce((x, y) => x + y, 0); for (let i = 0; i < a.length; i++) { r -= w[i]!; if (r <= 0) return a[i]!; } return a[a.length - 1]!; };

/** Lần này máy có lật sổ xem thói quen của người chơi không: "mọt sách" hay lật, mức khó thì thỉnh thoảng. */
export function habits(m: Match, p: Man): Pad['habit'] | null {
  const H = m.pads[p.side] ? null : m.pads[foe(p.side)], read = p.cap.persona === 'mot' ? 0.55 : m.level === 'hard' && H ? 0.22 : 0; return H && m.rng() < read ? H.habit : null;
}

/** Máy chọn lệnh theo tính cách; "mọt sách" và mức khó thì nhìn thói quen của người chơi mà khắc. */
export function aiPick<C extends RingCmd>(m: Match, p: Man, own: readonly C[], w: readonly number[], theirs: readonly RingCmd[]): C {
  const H = habits(m, p);
  if (H) {
    let top: RingCmd | null = null, n = 1; for (const c of theirs) { const k = H[c] ?? 0; if (k > n) { n = k; top = c; } }
    const c = own.find((c) => BEATS[c] === top); if (c) return c;
  }
  return draw(m, own, w);
}

/** Câu "khịa" trước khi vào pha: thật hay dối tùy tính cách và độ khó. */
export function tellOf<C extends Cmd>(m: Match, p: Man, real: C | null, all: readonly C[]): { tell: C; honest: boolean } {
  const k = clamp(PERSONA[p.cap.persona].honest + (p.cap.persona === 'xao' ? 0 : levelOf(m, p.side).honest), 0.04, 0.96), honest = real !== null && m.rng() < k;
  if (honest) return { tell: real!, honest }; const rest = all.filter((c) => c !== real); return { tell: rest[Math.floor(m.rng() * rest.length)]!, honest: false };
}

/** Đọc thẻ người chơi vừa bấm. Hết giờ mà chưa chọn thì bốc theo trọng số `late`; `ban` là thẻ đang khóa. */
export function choice(m: Match, P: Pad, p: Man, list: readonly Cmd[], kinds: MoveKind[], late: readonly number[] | null, ban = -1): { cmd: Cmd; move: MoveId | null } | null {
  const k = P.pick; let out: { cmd: Cmd; move: MoveId | null } | null = null; P.pick = -1;
  if (k >= 0 && k < 3 && k !== ban) out = { cmd: list[k]!, move: null }; else if (k === 3) { const v = moveOf(m, p, kinds); if (v) out = { cmd: 'move', move: v.id }; }
  if (!out && late) out = { cmd: draw(m, list, late), move: null }; if (out && out.cmd !== 'move') P.habit[out.cmd] = (P.habit[out.cmd] ?? 0) + 1; return out;
}

export function startDuel(m: Match, a: Man, d: Man, user: Seat): void {
  let ux = d.x - a.x, uz = d.z - a.z; const n = hypot(ux, uz) || 1; ux /= n; uz /= n;
  // Nghiêng trục đối mặt theo hướng chạy của người có bóng để không quay ngoắt
  ux = ux * 0.6 + sin(a.heading) * 0.4; uz = uz * 0.6 + cos(a.heading) * 0.4; const k = hypot(ux, uz) || 1; ux /= k; uz /= k;
  const cx = clamp((a.x + d.x) / 2, -49, 49), cz = clamp((a.z + d.z) / 2, -31.5, 31.5), T = PERSONA[d.cap.persona], A = PERSONA[a.cap.persona];
  const ac = sits(user, a.side) ? null : aiPick(m, a, ATK, A.atk, DEF), dc = sits(user, d.side) ? null : aiPick(m, d, DEF, T.def, ATK);
  // Hai người thật thì khỏi cần máy nói khích giùm
  const say = user === 2 ? { tell: ATK[0]!, honest: false } : user === a.side ? tellOf(m, d, dc, DEF) : tellOf(m, a, ac, ATK);
  m.duel = { a: a.id, d: d.id, user, stage: 'meet', t: 0, wait: 0, ac, dc, am: null, dm: null, ...say, p: 0.5, win: 'a', ux, uz, ax: cx - ux * 0.95, az: cz - uz * 0.95, dx: cx + ux * 0.95, dz: cz + uz * 0.95, side: m.rng() < 0.5 ? 1 : -1, mate: -1, fired: false };
  m.phase = 'duel'; m.phaseT = 0; drop(m); for (const P of m.pads) if (P) P.pick = -1; a.trick = d.trick = null; a.tackle = d.tackle = null; a.wind = d.wind = 0; m.stats[a.side].duels++; m.stats[d.side].duels++; if (user >= 0) m.stops++;
  for (const [p, s] of [[a, 1], [d, -1]] as const) { p.act = 'move'; p.kick = null; p.gag = null; p.aiX = atan2(ux * s, uz * s); }
  // Máy dùng chiêu khi đủ khí thế; "Mọt sách" thì để dành
  for (const [p, mine] of [[a, true], [d, false]] as const) {
    if (sits(user, p.side)) continue; const v = moveOf(m, p, mine ? ['dribble', 'pass'] : ['guard']); if (!v || m.rng() > levelOf(m, p.side).move * (p.cap.persona === 'mot' ? 0.6 : 0.8)) continue;
    if (mine) { m.duel.ac = 'move'; m.duel.am = v.id; } else { m.duel.dc = 'move'; m.duel.dm = v.id; }
  }
  m.ev.push({ type: 'duel', user: user >= 0 });
}

export function stepDuel(m: Match, dt: number): void {
  const D = m.duel!, a = m.men[D.a]!, d = m.men[D.d]!; D.t += dt;
  if (D.stage !== 'act') {
    // Hai người áp vào vị trí đối mặt, bóng nằm dưới chân người tấn công
    const k = 1 - exp(-14 * dt);
    a.x += (D.ax - a.x) * k; a.z += (D.az - a.z) * k; d.x += (D.dx - d.x) * k; d.z += (D.dz - d.z) * k;
    for (const [p, s] of [[a, 1], [d, -1]] as const) { p.speed *= exp(-12 * dt); p.turn = 0; p.accel = 0; const h = atan2(D.ux * s, D.uz * s); let q = h - p.heading; q = atan2(sin(q), cos(q)); p.heading += q * k; }
    dribble(m, a, dt);
    if (D.stage === 'meet') { if (D.t >= DUEL.meet) { D.stage = 'choose'; D.t = 0; } return; }
    D.wait = D.t;
    if (D.user >= 0) {
      for (const [p, mine] of [[a, true], [d, false]] as const) {
        const P = m.pads[p.side]; if (!P || !sits(D.user, p.side) || (mine ? D.ac : D.dc)) continue; const T = PERSONA[p.cap.persona];
        const c = choice(m, P, p, mine ? ATK : DEF, mine ? ['dribble', 'pass'] : ['guard'], D.t >= DUEL.choose ? (mine ? T.atk : T.def) : null); if (!c) continue;
        if (mine) { D.ac = c.cmd; D.am = c.move; } else { D.dc = c.cmd; D.dm = c.move; }
      }
      if (!D.ac || !D.dc) return;
    }
    settle(m, a, d); return;
  }
  act(m, a, d, dt);
}

export function odds(a: Man, d: Man, ac: Cmd, dc: Cmd, am: MoveId | null, dm: MoveId | null): number {
  // Gần khung thành thì đông chân hơn, khó qua hơn
  const base = 0.5 + (rate(a, 'dri') * 0.72 + rate(a, 'pas') * 0.28 - rate(d, isGk(d) ? 'gk' : 'def')) / 130 - (goalDist(a) < 24 ? 0.07 : 0);
  if (ac === 'move' && dc === 'move') return 0.5; if (ac === 'move') { const v = MOVES[am!]; return v.k - (v.weak?.cmd === dc ? v.weak.by : 0); } if (dc === 'move') return 1 - MOVES[dm!].k;
  const c = BEATS[ac as RingCmd] === dc ? 0.32 : BEATS[dc as RingCmd] === ac ? -0.32 : 0; return clamp(base + c, 0.08, 0.92);
}

function settle(m: Match, a: Man, d: Man): void {
  const D = m.duel!, r = m.rng(); D.p = odds(a, d, D.ac!, D.dc!, D.am, D.dm);
  D.win = m.tutor ? (BEATS[D.ac as RingCmd] === D.dc ? 'a' : 'd') : r < D.p ? 'a' : D.ac !== 'move' && D.dc !== 'move' && r > 1 - (1 - D.p) * 0.24 ? 'loose' : 'd';
  if (D.am) cheer(m, a.side, -MOVES[D.am].cost); if (D.dm) cheer(m, d.side, -MOVES[D.dm].cost);
  // Chiêu chuyền: tìm sẵn người nhận ở phía trên
  if (D.am && MOVES[D.am].kind === 'pass' && D.win === 'a') { let best = -1, bs = -1e9; const s = dirOf(a.side); for (const q of m.men) { if (q.side !== a.side || q === a || isGk(q)) continue; const o = passLine(m, a, q, false), k = ((q.x - a.x) * s) / 18 + clamp(o.open, -2, 2) * 0.12 - Math.abs(o.d - 18) * 0.03; if (o.d > 5 && o.d < 36 && k > bs) { bs = k; best = q.id; } } D.mate = best; }
  D.stage = 'act'; D.t = 0; D.fired = false; m.ev.push({ type: 'clash', user: D.user >= 0 });
}

/** Người thắng làm gì thì người thua "diễn" theo đúng kiểu đó. */
function loserGag(D: NonNullable<Match['duel']>): [GagId, number] {
  if (D.win === 'a') {
    switch (D.am) { case 'vochuoi': return ['slip', 2.5]; case 'bongma': return ['shiver', 2.4]; case 'cheodo': return ['row', 2.4]; case 'tausuot': return ['spin', 2.3]; case 'thutay': case 'chuyentau': return ['read', 2.8];
      case 'suongsom': return ['grope', 2.6]; case 'rottra': return ['sip', 2.8]; case 'xegoong': return ['flip', 2]; case 'xucthan': return ['cough', 2.6]; case 'thamdo': return ['bow', 2.3]; case 'sankhau': case 'compa': return ['spin', 2.5]; case 'dovai': return ['clap', 2.6]; case 'thuocke': return ['count', 2.6]; }
    if (D.ac === 'meg') return ['split', 2.1]; if (D.ac === 'flick') return D.dc === 'slide' ? ['slide', 1.9] : ['bum', 1.9]; return D.dc === 'clamp' ? ['spin', 2] : D.dc === 'slide' ? ['slide', 1.8] : ['face', 2];
  }
  switch (D.dm) { case 'noinhieu': return ['sleep', 2.8]; case 'cuacuon': return ['bounce', 2.3]; case 'xinmieng': return ['pack', 2.4]; case 'dungluat': return ['bow', 2.2]; case 'giuco': case 'suyt': return ['tiptoe', 2.5]; case 'soatve': return ['ticket', 2.6];
    case 'moitra': return ['sip', 2.8]; case 'haiche': return ['dream', 2.5]; case 'khoithan': return ['cough', 2.6]; case 'sapham': return ['bounce', 2.3]; case 'denmu': return ['blind', 2.5]; case 'chuphinh': return ['pose', 2.7]; case 'xinchuky': return ['sign', 2.7]; case 'giaitoan': return ['count', 2.8]; }
  return D.dc === 'slide' ? ['flip', 1.9] : D.dc === 'clamp' ? ['dream', 2.4] : ['bounce', 1.9];
}

const walk = (p: Man, x: number, z: number, dt: number): void => { const vx = (x - p.x) / dt, vz = (z - p.z) / dt, v = hypot(vx, vz); p.x = x; p.z = z; if (v > 0.6) p.heading = atan2(vx, vz); p.accel = 0; p.speed = Math.min(v, 9); p.phase = (p.phase + (p.speed * dt) / (2 * stepLength(p.speed))) % 1; };

function act(m: Match, a: Man, d: Man, dt: number): void {
  const D = m.duel!, b = m.ball, t = D.t, { ux, uz, side } = D, nx = uz * side, nz = -ux * side, T = DUEL.act;
  if (D.win === 'a') {
    const pass = D.am && MOVES[D.am].kind === 'pass';
    if (pass && D.mate >= 0) {
      // Nạn nhân sập bẫy trước, bóng đi sau một nhịp để kịp thấy trò đùa
      if (t <= dt * 1.5) { const [g, s] = loserGag(D); startGag(d, g, s + SHOW, 0, 0, side); }
      if (!D.fired) { dribble(m, a, dt); if (t < SHOW) return; D.fired = true; doPass(m, a, { ...passLine(m, a, m.men[D.mate]!, false), open: 9 }, D.am); a.immune = 1; }
      if (t < SHOW + 0.42) { dribble(m, a, dt); return; } finish(m, a, d, a); return;
    }
    // Lướt qua đối thủ theo một đường cong, riêng "bóng ma" thì đi thẳng xuyên người
    const k = clamp01(t / T), f = 6.1 * (0.55 * k + 0.45 * k * k), lat = D.am === 'bongma' || D.am === 'suongsom' || D.am === 'xegoong' ? 0 : sin(Math.PI * Math.min(1, k * 1.25)) * (D.ac === 'meg' || D.ac === 'flick' ? 0.85 : 1.15);
    walk(a, clamp(D.ax + ux * f + nx * lat, -51.5, 51.5), clamp(D.az + uz * f + nz * lat, -33, 33), dt);
    if (D.ac === 'meg' || D.ac === 'flick') {
      // Bóng đi đường riêng: chui giữa hai chân hoặc vòng qua đầu, người chạy vòng đón lại
      const q = clamp01(t / 0.8), up = D.ac === 'flick' ? 2.75 * 4 * q * (1 - q) : 0, g = 0.5 + q * 5.2, ox = b.x, oz = b.z;
      b.x = D.ax + ux * g; b.z = D.az + uz * g; b.y = BALL_R + up; b.vx = (b.x - ox) / dt; b.vz = (b.z - oz) / dt; b.vy = 0; b.sx = b.vz / BALL_R; b.sz = -b.vx / BALL_R; m.ballDir = a.heading; if (q >= 1) dribble(m, a, dt);
    } else dribble(m, a, dt);
    if (!D.fired && t > (D.ac === 'flick' ? 0.3 : 0.2)) { D.fired = true; const [g, s] = loserGag(D), slide = g === 'slide'; startGag(d, g, s, slide ? -ux * 7.5 : 0, slide ? -uz * 7.5 : 0, side); }
    if (t >= T) finish(m, a, d, a); return;
  }
  if (D.win === 'd') {
    if (!D.fired) {
      if (D.dc === 'slide') { d.gag ??= { id: 'slide', t: 0, dur: 0.85, vx: -ux * 5.2, vz: -uz * 5.2, side }; } else if (D.dc !== 'move') d.gag ??= { id: D.dc === 'clamp' ? 'clamp' : 'stand', t: 0, dur: 0.95, vx: 0, vz: 0, side };
      const go = D.dc === 'stand' || D.dm === 'cuacuon' || D.dm === 'sapham' ? 1.15 : 0.5; walk(a, D.ax + ux * go * smooth(0, 0.3, t) , D.az + uz * go * smooth(0, 0.3, t), dt); dribble(m, a, dt);
      if (t > 0.3) { D.fired = true; const [g, s] = loserGag(D), back = g === 'bounce' ? -6.4 : g === 'flip' ? 3.4 : g === 'dream' ? 5.4 : 0; startGag(a, g, s, ux * back, uz * back, side); b.owner = d.id; m.ballDir = d.heading; m.ev.push({ type: 'gain', id: d.id, from: 'steal' }); }
    } else {
      // Bóng lăn từ chân người thua sang người thắng
      const k = 1 - exp(-16 * dt), hx = d.x + sin(d.heading) * 0.5, hz = d.z + cos(d.heading) * 0.5; b.x += (hx - b.x) * k; b.z += (hz - b.z) * k; b.y = lerp(b.y, BALL_R, k); b.vx = b.vz = b.vy = 0;
    }
    if (t >= (D.dm ? 1.85 : 1)) { d.gag = null; finish(m, a, d, d); } return;
  }
  // Hòa: hai cái trán gặp nhau, bóng nảy lên trời
  if (t < 0.24) { const k = smooth(0, 0.24, t) * 0.62; walk(a, D.ax + ux * k, D.az + uz * k, dt); walk(d, D.dx - ux * k, D.dz - uz * k, dt); d.heading = atan2(-ux, -uz); a.heading = atan2(ux, uz); dribble(m, a, dt); return; }
  if (!D.fired) { D.fired = true; startGag(a, 'bonk', 1.15, -ux * 2.6, -uz * 2.6, side); startGag(d, 'bonk', 1.15, ux * 2.6, uz * 2.6, side); b.owner = -1; b.y = 1.2; b.vy = 6.6; const w = (m.rng() - 0.5) * 5; b.vx = nx * 2.6 + ux * w; b.vz = nz * 2.6 + uz * w; b.sx = b.sy = b.sz = 0; b.live = true; m.freeT = 0; m.passTo = -1; }
  if (t > 0.85) finish(m, a, d, null);
}

function finish(m: Match, a: Man, d: Man, win: Man | null): void {
  const D = m.duel!; m.duel = null; m.phase = 'play'; m.phaseT = 0; m.cool = levelOf(m, foe(a.side)).rest * (win === a ? 0.42 + m.rng() * 0.3 : 0.75 + m.rng() * 0.6); m.freeT = 0;
  if (!win) { m.passTo = -1; return; }
  const lose = win === a ? d : a; win.immune = D.am === 'bongma' || D.am === 'suongsom' ? 3.6 : 1.8; win.lockout = 0; win.held = 0.3; lose.lockout = Math.max(lose.lockout, 0.5); m.stats[win.side].won++; cheer(m, win.side, 7); cheer(m, lose.side, 2);
  if (m.ball.owner === win.id) { m.passTo = -1; m.lastSide = win.side; m.lastBy = win.id; if (win.speed < 3) win.speed = 3; }
}

/** Pha tranh chấp nhanh, không dừng hình: dùng khi không có người thật tham gia. */
export function quickDuel(m: Match, a: Man, d: Man): void {
  const am = moveOf(m, a, ['dribble', 'pass']), dm = moveOf(m, d, ['guard']), k = levelOf(m, a.side).move * 0.5, kd = levelOf(m, d.side).move * 0.5;
  const ac: Cmd = am && m.rng() < k ? 'move' : aiPick(m, a, ATK, PERSONA[a.cap.persona].atk, DEF), dc: Cmd = dm && m.rng() < kd ? 'move' : aiPick(m, d, DEF, PERSONA[d.cap.persona].def, ATK);
  const p = odds(a, d, ac, dc, ac === 'move' ? am!.id : null, dc === 'move' ? dm!.id : null) + (m.pads[a.side] ? -levelOf(m, d.side).edge + (a.speed < 4.4 ? 0.06 : a.speed > 7 ? -0.03 : 0) - (a.trick ? 0.1 : 0) : m.pads[d.side] ? levelOf(m, a.side).edge : 0), r = m.rng(), side = m.rng() < 0.5 ? 1 : -1, win = r < p ? 'a' : r > 1 - (1 - p) * 0.28 ? 'loose' : 'd', b = m.ball;
  if (ac === 'move') cheer(m, a.side, -am!.cost); if (dc === 'move') cheer(m, d.side, -dm!.cost); m.stats[a.side].duels++; m.stats[d.side].duels++;
  // Cú xoạc trong pha tranh nhanh cũng có lúc quét nhầm chân
  if (win === 'd' && dc === 'slide' && !isGk(d) && m.rng() < 0.12) { m.cool = 3; foul(m, d, a, false); return; }
  if (win === 'a') { startGag(d, ac === 'meg' ? 'split' : ac === 'flick' ? 'bum' : 'spin', 1.5, 0, 0, side); a.immune = 1.8; cheer(m, a.side, 4); m.stats[a.side].won++; }
  else if (win === 'd') { startGag(a, dc === 'slide' ? 'flip' : dc === 'clamp' ? 'dream' : 'bounce', 1.6, sin(a.heading) * (dc === 'stand' ? -4 : 3), cos(a.heading) * (dc === 'stand' ? -4 : 3), side); b.owner = d.id; m.ballDir = d.heading; d.immune = 1.8; d.held = 0; cheer(m, d.side, 4); m.stats[d.side].won++; m.lastSide = d.side; m.lastBy = d.id; m.passTo = -1; m.ev.push({ type: 'gain', id: d.id, from: 'steal' }); }
  else { startGag(a, 'bonk', 0.9, 0, 0, side); startGag(d, 'bonk', 0.9, 0, 0, side); b.owner = -1; b.vy = 4.6; b.y = 0.5; b.vx = (m.rng() - 0.5) * 6; b.vz = (m.rng() - 0.5) * 6; m.passTo = -1; m.freeT = 0; }
  m.cool = levelOf(m, foe(a.side)).rest * (win === 'a' ? 0.45 + m.rng() * 0.3 : 0.7 + m.rng() * 0.6); m.ev.push({ type: 'quick', a: a.id, d: d.id, win }); void aimPass;
}
export type { AtkCmd, DefCmd };
