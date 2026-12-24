import { add, len, sub, unit, type Skull, type V } from './groom.ts';
import { PART, type Piece } from './mesh.ts';

/** Nét riêng của một khuôn mặt, tính theo khuôn mặt gốc: 1 hoặc 0 là giữ nguyên. */
export interface Mold {
  /** Bề ngang hàm, độ dài cằm, má phính, bề ngang cả mặt. */ jaw?: number; chin?: number; cheek?: number; wide?: number; /** Cằm vuông hoặc tròn đầy thay vì nhọn. */ square?: number;
  /** Mắt: ngang, dọc, độ xếch (độ), khoảng cách, tròng mắt to nhỏ, mi trên sụp. */ eyeW?: number; eyeH?: number; tilt?: number; gap?: number; iris?: number; lid?: number;
  /** Mày: cao thấp, nghiêng (độ, dương là cau lại), dày, dài. */ browY?: number; browA?: number; browT?: number; browW?: number;
  /** Mũi: nhô, rộng. Miệng: rộng, cao thấp. Tai vểnh. */ nose?: number; noseW?: number; mouth?: number; mouthY?: number; ear?: number;
}
const sm = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const D = Math.PI / 180, EYE = [0.0425, 1.6085] as const, BROW = [0.041, 1.6395] as const;
/** Vùng tóc lót, mày, tròng mắt và đốm sáng trong ảnh đầu (điểm ảnh trên ảnh 1024). */
const box = (x0: number, y0: number, x1: number, y1: number) => (u: number, v: number): boolean => u >= x0 && u <= x1 && v >= y0 && v <= y1;
const isBrow = box(-1, 938, 258, 1006), isIris = box(-1, 643, 322, 806), isShine = box(514, 806, 638, 870);

/** Tách phần mặt và lớp tóc lót sát da đầu ra khỏi các lọn tóc của mẫu gốc. */
export function bald(head: Piece): { face: Piece; cap: Piece } {
  const cut = (keep: (i: number) => boolean, name: string): Piece => {
    const map = new Int32Array(head.n).fill(-1), list: number[] = []; for (let i = 0; i < head.n; i++) if (keep(i)) { map[i] = list.length; list.push(i); }
    const take = <T extends Float32Array | Int8Array | Uint8Array | Uint16Array>(a: T, k: number): T => { const o = new (a.constructor as new (n: number) => T)(list.length * k); list.forEach((i, q) => { for (let c = 0; c < k; c++) o[q * k + c] = a[i * k + c]!; }); return o; };
    const ext = take(head.ext, 4); if (head.bare) list.forEach((i, q) => { ext[q * 4 + 3] = head.bare![i]!; });
    const live: number[] = [], from: number[] = []; head.live.forEach((i, k) => { if (map[i]! >= 0) { live.push(map[i]!); from.push(k); } }); const expr: Record<string, Float32Array> = {};
    for (const [k, e] of Object.entries(head.expr)) { const o = new Float32Array(live.length * 3); from.forEach((q, i) => { for (let c = 0; c < 3; c++) o[i * 3 + c] = e[q * 3 + c]!; }); expr[k] = o; }
    return { name, n: list.length, joints: head.joints, pos: take(head.pos, 3), nor: take(head.nor, 4), uv: take(head.uv, 2), bone: take(head.bone, 4), wt: take(head.wt, 4), ext, lod: head.lod.map((l) => { const o: number[] = []; for (let t = 0; t < l.length; t += 3) if (map[l[t]!]! >= 0 && map[l[t + 1]!]! >= 0 && map[l[t + 2]!]! >= 0) o.push(map[l[t]!]!, map[l[t + 1]!]!, map[l[t + 2]!]!); return Uint16Array.from(o); }), live: Uint16Array.from(live), expr, ...(head.skull ? { skull: head.skull } : {}) };
  };
  return { face: cut((i) => head.ext[i * 4 + 2] !== PART.hair, `${head.name}-face`), cap: cut((i) => head.ext[i * 4 + 2] === PART.hair && !head.strand![i], `${head.name}-cap`) };
}

/** Nặn lại khuôn mặt bằng một trường biến dạng trơn, nên da, mắt, mi, mày, miệng và mọi biểu cảm đi cùng nhau. */
export function mold(face: Piece, m: Mold): Piece {
  const wide = m.wide ?? 1, jaw = m.jaw ?? 1, ew = m.eyeW ?? 1, eh = m.eyeH ?? 1, ir = m.iris ?? Math.sqrt(ew * Math.max(0.86, eh)), out: Piece = { ...face, pos: face.pos.slice(), expr: {} };
  const kind = (i: number): 0 | 1 | 2 => { const p = face.ext[i * 4 + 2]!, u = (face.uv[i * 2]! / 65535) * 1024, v = (face.uv[i * 2 + 1]! / 65535) * 1024; return p === PART.lash && isBrow(u, v) ? 1 : p === PART.eye && (isIris(u, v) || isShine(u, v)) ? 2 : 0; };
  const F = (x: number, y: number, z: number, k: 0 | 1 | 2, o: Float64Array, axis = 0): void => {
    const s = x < 0 ? -1 : 1; let X = Math.abs(x), Y = y, Z = z; const front = sm(-0.03, 0.035, z);
    if (k === 1) {
      // Mày là một dải mỏng nằm trên da: xoay, kéo dài, làm dày quanh chính nó
      const thick = m.browT ?? 1, bow = axis - BROW[1], dx = (X - BROW[0]) * (m.browW ?? 1), dy = (Y - axis) * thick + bow * (1 - Math.min(0.6, Math.max(0, thick - 1) * 0.45)); const a = -(m.browA ?? 0) * D, c = Math.cos(a), q = Math.sin(a); X = BROW[0] + dx * c + dy * q + (m.gap ?? 0) * 0.6; Y = BROW[1] - dx * q + dy * c + (m.browY ?? 0) + (eh - 1) * 0.008; Z += 0.0006 + Math.max(0, (m.browT ?? 1) - 1) * 0.0008;
    } else {
      const dx = X - EYE[0], dy = Y - EYE[1], r = Math.hypot(dx / 1.3, dy), w = 1 - sm(0.021, 0.04, r);
      if (w > 0) {
        const sx = k === 2 ? ir : ew, sy = k === 2 ? ir : eh; let a = (m.tilt ?? 0) * D * w; if (k === 2) a *= 0.3; const c = Math.cos(a), q = Math.sin(a), ex = dx * (1 + (sx - 1) * w), ey0 = dy * (1 + (sy - 1) * w), ey = k === 0 && m.lid && dy > 0.002 ? ey0 - m.lid * w * sm(0.002, 0.012, dy) * (1 - sm(0.016, 0.03, dy)) * 0.011 : ey0;
        X = EYE[0] + ex * c - ey * q + (m.gap ?? 0) * w; Y = EYE[1] + ex * q + ey * c;
      }
      const n = Math.exp(-((x * x) / 0.00028 + (y - 1.574) ** 2 / 0.00032)) * sm(0.05, 0.075, z); if (n > 0.01) { Z += ((m.nose ?? 1) - 1) * 0.016 * n; X *= 1 + ((m.noseW ?? 1) - 1) * n; }
      const b = (1 - sm(0.012, 0.034, Math.hypot(X / 1.7, y - 1.546))) * sm(0.02, 0.045, z); if (b > 0) { X *= 1 + ((m.mouth ?? 1) - 1) * b; Y += (m.mouthY ?? 0) * b; }
    }
    // Hàm, cằm, má; phần giáp cổ và gáy đứng yên để không hở
    const low = sm(1.6, 1.525, y) * front; X *= 1 + (jaw - 1) * low; if (m.square) { const q = sm(1.588, 1.506, y) ** 1.25 * front; X *= 1 + m.square * q; Y -= m.square * 0.011 * q * sm(0.004, 0.034, Math.abs(x)); } Y -= (m.chin ?? 0) * 0.01 * sm(1.556, 1.505, y) * sm(0.015, 0.05, z);
    if (m.cheek) { const g = Math.exp(-(((Math.abs(x) - 0.056) / 0.03) ** 2 + ((y - 1.567) / 0.031) ** 2)) * front; X += m.cheek * 0.011 * g; Z += m.cheek * 0.006 * g; Y -= m.cheek * 0.002 * g; }
    if (m.ear && Math.abs(x) > 0.086 && y < 1.67) X += m.ear * 0.35 * (Math.abs(x) - 0.086);
    X *= 1 + (wide - 1) * front; o[0] = X * s; o[1] = Y; o[2] = Z;
  };
  const K = new Uint8Array(face.n), a = new Float64Array(3), b = new Float64Array(3), axis = new Float32Array(face.n), brow: number[] = []; for (let i = 0; i < face.n; i++) if ((K[i] = kind(i)) === 1) brow.push(i);
  // Đường giữa của mày theo chiều ngang, để làm dày mà không kéo cao vòm mày
  const S = new Float64Array(7), fit = brow.map((i) => [Math.abs(face.pos[i * 3]!) - BROW[0], face.pos[i * 3 + 1]! - BROW[1]] as const); for (const [x, y] of fit) { S[0]! += 1; S[1]! += x; S[2]! += x * x; S[3]! += x ** 3; S[4]! += x ** 4; S[5]! += y; S[6]! += x * y; } const T2 = fit.reduce((q, [x, y]) => q + x * x * y, 0);
  { const [n, s1, s2, s3, s4, t0, t1] = S as unknown as number[] as [number, number, number, number, number, number, number], det = n * (s2 * s4 - s3 * s3) - s1 * (s1 * s4 - s3 * s2) + s2 * (s1 * s3 - s2 * s2), c0 = (t0 * (s2 * s4 - s3 * s3) - s1 * (t1 * s4 - s3 * T2) + s2 * (t1 * s3 - s2 * T2)) / det, c1 = (n * (t1 * s4 - T2 * s3) - t0 * (s1 * s4 - s3 * s2) + s2 * (s1 * T2 - t1 * s2)) / det, c2 = (n * (s2 * T2 - s3 * t1) - s1 * (s1 * T2 - s2 * t1) + t0 * (s1 * s3 - s2 * s2)) / det; for (const i of brow) { const x = Math.abs(face.pos[i * 3]!) - BROW[0]; axis[i] = BROW[1] + c0 + c1 * x + c2 * x * x; } }
  for (let i = 0; i < face.n; i++) { F(face.pos[i * 3]!, face.pos[i * 3 + 1]!, face.pos[i * 3 + 2]!, K[i] as 0, a, axis[i]!); for (let c = 0; c < 3; c++) out.pos[i * 3 + c] = a[c]!; }
  for (const [name, e] of Object.entries(face.expr)) { const o = new Float32Array(e.length); for (let q = 0; q < face.live.length; q++) { const i = face.live[q]!, x = face.pos[i * 3]!, y = face.pos[i * 3 + 1]!, z = face.pos[i * 3 + 2]!; const w = axis[i]!; F(x, y, z, K[i] as 0, a, w); F(x + e[q * 3]!, y + e[q * 3 + 1]!, z + e[q * 3 + 2]!, K[i] as 0, b, w); for (let c = 0; c < 3; c++) o[q * 3 + c] = b[c]! - a[c]!; } out.expr[name] = o; }
  return out;
}

/** Soi gương kiểu tóc: rẽ ngôi bên kia. */
export function flip(p: Piece, on?: boolean): Piece { if (!on) return p; const pos = p.pos.slice(), nor = p.nor.slice(); for (let i = 0; i < p.n; i++) { pos[i * 3]! *= -1; nor[i * 4]! *= -1; } return { ...p, pos, nor, lod: p.lod.map((l) => { const o = l.slice(); for (let t = 0; t < o.length; t += 3) { o[t + 1] = l[t + 2]!; o[t + 2] = l[t + 1]!; } return o; }) }; }

/** Nét mặt mặc định theo tính cách: pha sẵn một phần biểu cảm vào mặt lúc đứng yên, tách riêng miệng và mắt. */
export interface Mood { mouth?: Partial<Record<string, number>>; eyes?: Partial<Record<string, number>> }
export function temper(face: Piece, m: Mood): Piece {
  const n = face.live.length, off = new Float32Array(n * 3), low = new Float32Array(n), pos = face.pos.slice(), expr: Record<string, Float32Array> = {};
  for (let q = 0; q < n; q++) { const i = face.live[q]!, w = (low[q] = 1 - sm(1.574, 1.592, face.pos[i * 3 + 1]!)); for (const [set, k] of [[m.mouth, w], [m.eyes, 1 - w]] as const) for (const [name, a] of Object.entries(set ?? {})) for (let c = 0; c < 3; c++) off[q * 3 + c]! += (face.expr[name]?.[q * 3 + c] ?? 0) * a! * k; for (let c = 0; c < 3; c++) pos[i * 3 + c]! += off[q * 3 + c]!; }
  // Chớp mắt hay cau mày thì miệng vẫn giữ nét riêng; cười, hét, buồn thì thay cả mặt
  for (const [name, e] of Object.entries(face.expr)) { const o = e.slice(), keep = name === 'blink' || name === 'focus'; for (let q = 0; q < n; q++) for (let c = 0; c < 3; c++) o[q * 3 + c]! -= off[q * 3 + c]! * (keep ? 1 - low[q]! : 1); expr[name] = o; } return { ...face, pos, expr };
}

/** Tóc nở theo bề ngang khuôn mặt, để da không chòi ra khỏi chân tóc. */
export function widen(p: Piece, wide: number): Piece { if (wide === 1) return p; const pos = p.pos.slice(); for (let i = 0; i < p.n; i++) pos[i * 3]! *= 1 + (wide - 1) * sm(-0.03, 0.035, pos[i * 3 + 2]!); return { ...p, pos }; }

/** Lớp tóc sát da đầu: độ phồng, chân tóc trán hạ xuống bao nhiêu độ, chỏm nhọn giữa trán. */
export interface Scalp { h: number; drop?: number; peak?: number; shade?: number }
export function scalp(cap: Piece, s: Skull, o: Scalp): Piece {
  const pos = cap.pos.slice(), nor = cap.nor.slice(), ext = cap.ext.slice();
  for (let i = 0; i < cap.n; i++) {
    const d = [0, 1, 2].map((k) => pos[i * 3 + k]! - s.c[k]!) as V, l = len(d), th = Math.atan2(d[0], d[2]) / D, ph = Math.asin(d[1] / l) / D, a = Math.abs(th), front = 1 - sm(38, 78, a), low = (o.drop ?? 0) * front * (1 - sm(34, 78, ph)) + (o.peak ?? 0) * Math.exp(-((a / 9) ** 2)) * (1 - sm(34, 62, ph));
    // Chỗ dời xuống bám lại theo hộp sọ; chỗ khác chỉ nhô ra theo hướng cũ
    const p = low > 0.05 ? s.on(th, ph - low, Math.max(0.0012, l - s.at(unit(d))) + o.h) : add(s.c, unit(d), l + o.h); for (let k = 0; k < 3; k++) pos[i * 3 + k] = p[k]!;
    const n = unit(add(unit([nor[i * 4]!, nor[i * 4 + 1]!, nor[i * 4 + 2]!]), unit(sub(p, s.c)), 2)); for (let k = 0; k < 3; k++) nor[i * 4 + k] = Math.round(n[k]! * 127); ext[i * 4 + 3] = Math.min(ext[i * 4 + 3]!, o.shade ?? 255);
  }
  return { ...cap, pos, nor, ext };
}
/** Thân dùng cho người tóc ngắn: gáy và vai không còn chìm trong bóng mái tóc dài của mẫu gốc. */
export function openNeck(body: Piece): Piece { if (!body.bare) return body; const ext = body.ext.slice(); for (let i = 0; i < body.n; i++) ext[i * 4 + 3] = body.bare[i]!; return { ...body, ext }; }
