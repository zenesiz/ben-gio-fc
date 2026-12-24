import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import sharp from 'sharp';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { MeshoptSimplifier } from 'meshoptimizer';
import { BENGIO, type Look } from '../../src/character/look.ts';
import { readVrm, type Kind, type Prim, type Vrm } from './gltf.ts';

/**
 * Đổi mô hình VRoid (.vrm) thành tệp gọn cho game:
 *   node tools/vrm/convert.ts <vào.vrm> <mã nhân vật> [thư mục ra]
 * Ra hai phần tách rời: thân (dùng chung cho cả đội) và đầu (riêng từng người).
 */
const [src, id, out = 'public/char'] = process.argv.slice(2) as [string, string, string?];
const D = Math.PI / 180;
const vrm = readVrm(src);
await MeshoptSimplifier.ready;
const look: Look | undefined = BENGIO.find((l) => l.id === id);

const BODY = new Set<Kind>(['skin', 'top', 'bottom', 'shoe', 'sock']);
/** Mã phần, trùng với PART trong src/character/mesh.ts */
const PART: Record<Kind, number> = { top: 0, bottom: 8, sock: 1, skin: 1, face: 2, hair: 3, hairback: 3, white: 4, iris: 4, shine: 4, lash: 5, brow: 5, mouth: 6, shoe: 7, other: 0 };

// ---------- Khớp xương: gom khung VRoid về 21 khớp của game ----------
const H = ['hips', 'spine', 'chest', 'neck', 'head',
  'leftShoulder', 'leftUpperArm', 'leftLowerArm', 'leftHand', 'rightShoulder', 'rightUpperArm', 'rightLowerArm', 'rightHand',
  'leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'leftToes', 'rightUpperLeg', 'rightLowerLeg', 'rightFoot', 'rightToes'];
const at = (n: number): [number, number, number] => { const w = vrm.nodes[n]!.world; return [w[12]!, w[13]!, w[14]!]; };
const bind = H.map((h) => at(vrm.human[h]!));
const toBone = new Map<number, number>();
H.forEach((h, i) => toBone.set(vrm.human[h]!, i));
if (vrm.human.upperChest !== undefined) toBone.set(vrm.human.upperChest, 2);
// Xương phụ của quần áo (ống tay, ống quần, tà áo) đi theo khúc tay chân cùng tên
const ALIAS: [RegExp, string][] = [[/upperarm/i, 'UpperArm'], [/lowerarm/i, 'LowerArm'], [/upperleg/i, 'UpperLeg'], [/lowerleg/i, 'LowerLeg'], [/shoulder/i, 'Shoulder'], [/_hand/i, 'Hand'], [/toebase/i, 'Toes'], [/_foot/i, 'Foot']];
const boneOf = (n: number): number => {
  if (toBone.has(n)) return toBone.get(n)!;
  const name = vrm.nodes[n]!.name, side = /_L_/.test(name) ? 'left' : /_R_/.test(name) ? 'right' : '';
  let k = n; while (k >= 0 && !toBone.has(k)) k = vrm.nodes[k]!.parent;
  let b = k < 0 ? 0 : toBone.get(k)!;
  const hit = side && ALIAS.find(([re]) => re.test(name)); if (hit) b = toBone.get(vrm.human[side + hit[1]]!)!;
  toBone.set(n, b); return b;
};

// ---------- Tay thả lỏng thay cho bàn tay xòe chữ T ----------
relaxHands(vrm);

function relaxHands(v: Vrm): void {
  type M = [number, number, number, number, number, number, number, number, number];
  const rot = (ax: 'x' | 'y' | 'z', a: number): M => { const c = Math.cos(a), s = Math.sin(a); return ax === 'x' ? [1, 0, 0, 0, c, -s, 0, s, c] : ax === 'y' ? [c, 0, s, 0, 1, 0, -s, 0, c] : [c, -s, 0, s, c, 0, 0, 0, 1]; };
  const mm = (a: M, b: M): M => { const o = [] as number[]; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o.push(a[r * 3]! * b[c]! + a[r * 3 + 1]! * b[3 + c]! + a[r * 3 + 2]! * b[6 + c]!); return o as unknown as M; };
  const ap = (m: M, p: number[]): number[] => [m[0] * p[0]! + m[1] * p[1]! + m[2] * p[2]!, m[3] * p[0]! + m[4] * p[1]! + m[5] * p[2]!, m[6] * p[0]! + m[7] * p[1]! + m[8] * p[2]!];
  const I: M = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const move = new Map<number, { r: M; o: number[]; n: number[] }>();
  for (const [side, s] of [['left', 1], ['right', -1]] as const) {
    const curl: [string, number[]][] = [['Index', [26, 34, 20]], ['Middle', [32, 40, 24]], ['Ring', [36, 44, 26]], ['Little', [40, 44, 26]]];
    for (const [f, deg] of curl) {
      let r = I, from = null as number[] | null, to = null as number[] | null;
      ['Proximal', 'Intermediate', 'Distal'].forEach((seg, i) => {
        const n = v.human[`${side}${f}${seg}`]; if (n === undefined) return;
        const p = at(n), q = from ? ap(r, [p[0] - from[0]!, p[1] - from[1]!, p[2] - from[2]!]).map((x, k) => x + to![k]!) : p;
        r = mm(r, rot('z', -s * deg[i]! * D)); move.set(n, { r, o: p, n: q }); from = p; to = q;
      });
    }
    let r = I, from = null as number[] | null, to = null as number[] | null;
    [[`${side}ThumbMetacarpal`, 14, 10], [`${side}ThumbProximal`, 12, 10], [`${side}ThumbIntermediate`, 12, 10], [`${side}ThumbDistal`, 22, 6]].forEach(([k, yaw, dip]) => {
      const n = v.human[k as string]; if (n === undefined) return;
      const p = at(n), q = from ? ap(r, [p[0] - from[0]!, p[1] - from[1]!, p[2] - from[2]!]).map((x, i) => x + to![i]!) : p;
      r = mm(mm(r, rot('y', s * (yaw as number) * D)), rot('z', -s * (dip as number) * D)); move.set(n, { r, o: p, n: q }); from = p; to = q;
    });
  }
  const near = (n: number): { r: M; o: number[]; n: number[] } | null => { let k = n; while (k >= 0) { const m = move.get(k); if (m) return m; k = v.nodes[k]!.parent; } return null; };
  const memo = new Map<number, ReturnType<typeof near>>();
  for (const p of v.prims) {
    if (!BODY.has(p.kind)) continue;
    for (let i = 0; i < p.pos.length / 3; i++) {
      let hit = false; const P = [p.pos[i * 3]!, p.pos[i * 3 + 1]!, p.pos[i * 3 + 2]!], N = [p.nor[i * 3]!, p.nor[i * 3 + 1]!, p.nor[i * 3 + 2]!], a = [0, 0, 0], b = [0, 0, 0]; let sum = 0;
      for (let k = 0; k < 4; k++) {
        const w = p.weight[i * 4 + k]!; if (!w) continue; sum += w;
        const j = p.joint[i * 4 + k]!; if (!memo.has(j)) memo.set(j, near(j)); const m = memo.get(j);
        if (!m) { for (let c = 0; c < 3; c++) { a[c]! += w * P[c]!; b[c]! += w * N[c]!; } continue; }
        hit = true; const q = ap(m.r, [P[0]! - m.o[0]!, P[1]! - m.o[1]!, P[2]! - m.o[2]!]), g = ap(m.r, N);
        for (let c = 0; c < 3; c++) { a[c]! += w * (q[c]! + m.n[c]!); b[c]! += w * g[c]!; }
      }
      if (!hit) continue; const l = Math.hypot(b[0]!, b[1]!, b[2]!) || 1;
      for (let c = 0; c < 3; c++) { p.pos[i * 3 + c] = a[c]! / sum; p.nor[i * 3 + c] = b[c]! / l; }
    }
  }
}

// ---------- May đo: quần ngắn gọn, áo không bị quần đội lên, giày ôm chân như giày đá bóng ----------
tailor(vrm);

function tailor(v: Vrm): void {
  const get = (k: Kind): Prim[] => v.prims.filter((p) => p.kind === k), used = (p: Prim): Set<number> => new Set(p.idx);
  const span = (ps: Prim[]): { lo: number[]; hi: number[] } => { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const p of ps) for (const i of used(p)) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c]!, p.pos[i * 3 + c]!); hi[c] = Math.max(hi[c]!, p.pos[i * 3 + c]!); } return { lo, hi }; };
  const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const top = span(get('top')), hem = top.lo[1]!, hipY = bind[13]![1], kneeY = bind[14]![1], ankle = bind[15]!, sh = bind[6]![0];
  const cut = (p: Prim, drop: (x: number, y: number, z: number) => boolean): void => {
    const keep: number[] = [];
    for (let t = 0; t < p.idx.length; t += 3) if (![0, 1, 2].every((k) => { const i = p.idx[t + k]! * 3; return drop(p.pos[i]!, p.pos[i + 1]!, p.pos[i + 2]!); })) keep.push(p.idx[t]!, p.idx[t + 1]!, p.idx[t + 2]!);
    p.idx = Uint32Array.from(keep);
  };
  // Quần: gấu cao hơn đầu gối một gang, phần nằm trong áo thu nhỏ lại rồi bỏ hẳn
  let shorts = hipY;
  for (const p of get('bottom')) {
    const lo = span([p]).lo[1]!, want = kneeY + (hipY - kneeY) * 0.27, k = (hipY - want) / (hipY - lo);
    for (const i of used(p)) {
      const y = p.pos[i * 3 + 1]!; if (y < hipY) p.pos[i * 3 + 1] = hipY - (hipY - y) * k;
      const s = 1 - 0.1 * smooth(hem - 0.05, hem + 0.04, p.pos[i * 3 + 1]!); p.pos[i * 3]! *= s; p.pos[i * 3 + 2] = (p.pos[i * 3 + 2]! - bind[0]![2]) * s + bind[0]![2];
    }
    shorts = Math.min(shorts, want); cut(p, (_, y) => y > hem + 0.07);
  }
  for (const p of get('top')) for (const i of used(p)) {
    const y = p.pos[i * 3 + 1]!, x = p.pos[i * 3]!; if (Math.abs(x) > sh + 0.06 || y > hem + 0.2) continue;
    const s = 1 + 0.07 * smooth(hem + 0.2, hem, y); p.pos[i * 3]! *= s; p.pos[i * 3 + 2] = (p.pos[i * 3 + 2]! - bind[0]![2]) * s + bind[0]![2];
  }
  // Vạt áo chuyển động theo phần quần nằm ngay dưới nó, nhờ vậy khi nhấc đùi quần không lòi ra ngoài áo
  const under = get('bottom').flatMap((p) => [...used(p)].map((i) => ({ p, i })));
  for (const p of get('top')) for (const i of used(p)) {
    const x = p.pos[i * 3]!, y = p.pos[i * 3 + 1]!, z = p.pos[i * 3 + 2]!; if (Math.abs(x) > sh + 0.08) continue;
    const t = smooth(hipY + 0.13, hem + 0.02, y); if (t <= 0) continue;
    const near = under.map((u) => ({ u, d: (u.p.pos[u.i * 3]! - x) ** 2 + (u.p.pos[u.i * 3 + 1]! - y) ** 2 * 0.6 + (u.p.pos[u.i * 3 + 2]! - z) ** 2 })).sort((a, b) => a.d - b.d).slice(0, 4);
    const acc = new Map<number, number>(); let sum = 0;
    for (const { u, d } of near) { const w = 1 / (d + 1e-5); sum += w; for (let k = 0; k < 4; k++) { const j = u.p.joint[u.i * 4 + k]!, v2 = u.p.weight[u.i * 4 + k]! * w; if (v2) acc.set(j, (acc.get(j) ?? 0) + v2); } }
    for (const [j, w] of acc) acc.set(j, (w / sum) * t);
    for (let k = 0; k < 4; k++) { const w = p.weight[i * 4 + k]! * (1 - t); if (w) acc.set(p.joint[i * 4 + k]!, (acc.get(p.joint[i * 4 + k]!) ?? 0) + w); }
    const best = [...acc].sort((a, b) => b[1] - a[1]).slice(0, 4), all = best.reduce((a, b) => a + b[1], 0);
    for (let k = 0; k < 4; k++) { p.joint[i * 4 + k] = best[k]?.[0] ?? 0; p.weight[i * 4 + k] = (best[k]?.[1] ?? 0) / all; }
  }
  // Khoang miệng lùi vào trong một chút để lúc ngậm miệng không lộ răng
  for (const p of get('mouth')) for (const i of used(p)) p.pos[i * 3 + 2]! -= 0.0035;
  // Giày: thon ngang và thấp hơn giày bóng rổ gốc
  for (const p of get('shoe')) for (const i of used(p)) {
    const s = Math.sign(p.pos[i * 3]!), cx = s * ankle[0], y = p.pos[i * 3 + 1]!, slim = 0.86 + 0.06 * smooth(0.07, 0.16, y);
    p.pos[i * 3] = cx + (p.pos[i * 3]! - cx) * slim; p.pos[i * 3 + 2] = ankle[2] + (p.pos[i * 3 + 2]! - ankle[2]) * 0.93;
  }
  // Da: bỏ những phần không bao giờ thấy được
  const cuff = top.hi[0]!, neck = top.hi[1]!;
  for (const p of get('skin')) {
    cut(p, (x, y, z) => (y > shorts + 0.09 && y < neck - 0.05 && Math.abs(x) < cuff - 0.07 && !(y > neck - 0.1 && Math.abs(x) < 0.1)) || (y < 0.12 && z > ankle[2] - 0.09) || (Math.abs(x) < sh && y > shorts + 0.09 && y < neck - 0.1));
  }
}

// ---------- Biểu cảm: trộn sẵn từ các hình khối của VRoid ----------
const EXPR: Record<string, Record<string, number>> = {
  focus: { Fcl_BRW_Angry: 0.85, Fcl_EYE_Angry: 0.6, Fcl_MTH_Small: 0.35 },
  shout: { Fcl_BRW_Angry: 1, Fcl_EYE_Angry: 0.4, Fcl_MTH_A: 1, Fcl_MTH_Large: 0.45, Fcl_MTH_Down: 0.25 },
  happy: { Fcl_BRW_Joy: 0.9, Fcl_BRW_Sorrow: 0.6, Fcl_EYE_Joy: 1, Fcl_MTH_Joy: 1 },
  blink: { Fcl_EYE_Close: 1 },
  sad: { Fcl_BRW_Sorrow: 1, Fcl_EYE_Sorrow: 0.8, Fcl_MTH_Sorrow: 0.8 },
  grin: { Fcl_BRW_Fun: 0.6, Fcl_EYE_Fun: 0.3, Fcl_MTH_Fun: 1 },
};

// ---------- Gom mảnh ----------
interface Bag { pos: number[]; nor: number[]; uv: number[]; bone: number[]; wt: number[]; ext: number[]; idx: number[]; expr: number[][]; kind: Kind[] }
const names = Object.keys(EXPR);
const bag = (): Bag => ({ pos: [], nor: [], uv: [], bone: [], wt: [], ext: [], idx: [], expr: names.map(() => []), kind: [] });

type Rect = { x: number; y: number; w: number; h: number; u0: number; v0: number; du: number; dv: number };

async function pack(prims: Prim[], size: [number, number], place: Partial<Record<Kind, [number, number, number, number]>>, file: string): Promise<Map<Prim, Rect>> {
  const rects = new Map<Prim, Rect>(), layers: sharp.OverlayOptions[] = [];
  for (const p of prims) {
    const box = place[p.kind]; if (!box) continue;
    let u0 = 1, v0 = 1, u1 = 0, v1 = 0;
    for (const i of p.idx) { const u = wrap(p.uv[i * 2]!), v = wrap(p.uv[i * 2 + 1]!); u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const [x, y, w, h] = box, im = sharp(vrm.images[p.image]!.data), m = await im.metadata(), W = m.width!, Hh = m.height!;
    const px = Math.max(0, Math.floor(u0 * W) - 2), py = Math.max(0, Math.floor(v0 * Hh) - 2), pw = Math.min(W - px, Math.ceil((u1 - u0) * W) + 4), ph = Math.min(Hh - py, Math.ceil((v1 - v0) * Hh) + 4);
    const cut = await tint(p.kind, await im.ensureAlpha().extract({ left: px, top: py, width: pw, height: ph }).resize(w, h, { fit: 'fill' }).raw().toBuffer(), w, h);
    layers.push({ input: await sharp(cut, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer(), left: x, top: y });
    rects.set(p, { x: x / size[0], y: y / size[1], w: w / size[0], h: h / size[1], u0: px / W, v0: py / Hh, du: pw / W, dv: ph / Hh });
  }
  await sharp({ create: { width: size[0], height: size[1], channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite(layers).webp({ quality: 90, alphaQuality: 90, effort: 6 }).toFile(file);
  return rects;
}
/** Tô lại theo bảng màu trong look.ts: VRoid chỉ lo hình khối, màu da, tóc, mắt nằm trong mã. */
async function tint(kind: Kind, d: Buffer, w: number, h: number): Promise<Buffer> {
  if (!look) return d;
  const lum = (k: number): number => (d[k * 4]! * 0.3 + d[k * 4 + 1]! * 0.55 + d[k * 4 + 2]! * 0.15) / 255;
  const pct = (q: number): number => { const a: number[] = []; for (let k = 0; k < w * h; k += 7) if (d[k * 4 + 3]! > 128) a.push(lum(k)); a.sort((x, y) => x - y); return a[Math.floor((a.length - 1) * q)] ?? 0.5; };
  if (kind === 'face') {
    // Màu da gốc là màu gặp nhiều nhất; mọi nét vẽ trên mặt giữ tỉ lệ so với nó
    const mid = [0, 1, 2].map((c) => { const a: number[] = []; for (let k = 0; k < w * h; k += 11) if (d[k * 4 + 3]! > 128) a.push(d[k * 4 + c]!); a.sort((x, y) => x - y); return a[a.length >> 1]! / 255; });
    for (let k = 0; k < w * h; k++) for (let c = 0; c < 3; c++) { const r = d[k * 4 + c]! / 255 / (mid[c]! || 1); d[k * 4 + c] = Math.min(255, r ** (r < 1 ? 2.6 : 1) * look.skin[c]! * 255); }
  } else if (kind === 'hair' || kind === 'hairback') {
    const a = pct(0.05), b = Math.max(a + 0.05, pct(0.95));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = y * w + x, t = Math.min(1, Math.max(0, (lum(k) - a) / (b - a))), g = kind === 'hair' ? Math.min(1, Math.max(0, (y / h - 0.5) / 0.45)) : 0;
      for (let c = 0; c < 3; c++) { const m = look.hairColor[c]! + (look.hairTip[c]! - look.hairColor[c]!) * g * g * (3 - 2 * g); d[k * 4 + c] = Math.min(255, m * (0.86 + 0.24 * t) * 255); }
    }
  } else if (kind === 'brow') {
    const n = parseInt(look.brow.slice(1), 16), q = [n >> 16, (n >> 8) & 255, n & 255];
    for (let k = 0; k < w * h; k++) for (let c = 0; c < 3; c++) d[k * 4 + c] = q[c]!;
  } else if (kind === 'mouth') {
    // Khoang miệng đỏ sẫm, lưỡi hồng, răng trắng: đọc rõ cả khi mặt chỉ cao vài chục điểm ảnh
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const k = (y * w + x) * 4, hi = Math.max(d[k]!, d[k + 1]!, d[k + 2]!), lo = Math.min(d[k]!, d[k + 1]!, d[k + 2]!); if ((hi - lo) / hi < 0.14) continue;
      const deep = y > h * 0.5, q = deep ? [0.4, 0.1, 0.13] : [0.82, 0.34, 0.33], m = deep ? 1 : 0.8 + 0.25 * (hi / 255); for (let c = 0; c < 3; c++) d[k + c] = Math.min(255, q[c]! * m * 255);
    }
  } else if (kind === 'iris') {
    // Giữ độ sáng tối của tròng mắt, thay sắc
    const n = parseInt(look.iris.slice(1), 16), q = [n >> 16, (n >> 8) & 255, n & 255], hi = Math.max(0.2, pct(0.97));
    for (let k = 0; k < w * h; k++) { const t = Math.min(1, lum(k) / hi); for (let c = 0; c < 3; c++) d[k * 4 + c] = Math.min(255, t < 0.55 ? (q[c]! * t) / 0.55 : q[c]! + (255 - q[c]!) * (t - 0.55) * 0.95); }
  }
  return d;
}
const wrap = (x: number): number => { const f = x - Math.floor(x); return x > 0 && f === 0 ? 1 : f; };

const outlineMask = await (async () => {
  const k = vrm.images.findIndex((i) => /face.*outline/i.test(i.name)); if (k < 0) return null;
  const { data, info } = await sharp(vrm.images[k]!.data).greyscale().raw().toBuffer({ resolveWithObject: true });
  return (u: number, v: number): number => data[(Math.min(info.height - 1, Math.floor(wrap(v) * info.height)) * info.width + Math.min(info.width - 1, Math.floor(wrap(u) * info.width))) * info.channels]! / 255;
})();

function add(b: Bag, p: Prim, r: Rect | undefined): void {
  // Gộp đỉnh trùng để lưới gọn và giản lược được
  const key = new Map<string, number>(), remap = new Map<number, number>();
  const E = names.map((n) => Object.entries(EXPR[n]!).map(([m, w]) => [p.morph.get(m), w] as const));
  const headC = bind[4]!, skullY = headC[1] + 0.1;
  for (const i of p.idx) {
    if (remap.has(i)) { b.idx.push(remap.get(i)!); continue; }
    const P = [p.pos[i * 3]!, p.pos[i * 3 + 1]!, p.pos[i * 3 + 2]!], N = [p.nor[i * 3]!, p.nor[i * 3 + 1]!, p.nor[i * 3 + 2]!];
    if (p.kind === 'face') {
      // Mặt tô mảng cần bề mặt trơn: pha pháp tuyến thật với một hình trụ bầu để mũi, má không đổ bóng lốm đốm
      const q = [P[0]!, (P[1]! - headC[1] - 0.07) * 0.45, P[2]! - headC[2] + 0.02], l = Math.hypot(...q), m = 0.72;
      for (let c = 0; c < 3; c++) N[c] = N[c]! * (1 - m) + (q[c]! / l) * m; const n = Math.hypot(...N); for (let c = 0; c < 3; c++) N[c]! /= n;
    }
    const u = wrap(p.uv[i * 2]!), v = wrap(p.uv[i * 2 + 1]!);
    const k = [...P.map((x) => Math.round(x * 2e4)), ...N.map((x) => Math.round(x * 12)), Math.round(u * 4096), Math.round(v * 4096)].join();
    let j = key.get(k);
    if (j === undefined) {
      j = b.pos.length / 3; key.set(k, j);
      b.pos.push(...P); b.nor.push(...N); b.kind.push(p.kind);
      b.uv.push(...(r ? [r.x + ((u - r.u0) / r.du) * r.w, r.y + ((v - r.v0) / r.dv) * r.h] : [0, 0]));
      const acc = new Map<number, number>();
      for (let q = 0; q < 4; q++) { const w = p.weight[i * 4 + q]!; if (w > 0) { const o = boneOf(p.joint[i * 4 + q]!); acc.set(o, (acc.get(o) ?? 0) + w); } }
      const top = [...acc].sort((x, y) => y[1] - x[1]).slice(0, 4), s = top.reduce((x, y) => x + y[1], 0) || 1;
      let left = 255; const w8 = top.map(([, w], q) => { const z = q === 0 ? 0 : Math.round((w / s) * 255); left -= z; return z; }); w8[0] = left;
      for (let q = 0; q < 4; q++) { b.bone.push(top[q]?.[0] ?? 0); b.wt.push(w8[q] ?? 0); }
      // Viền mực, độ đung đưa, mã phần, phần dự trữ
      const part = PART[p.kind], line = part === 2 ? (outlineMask ? outlineMask(p.uv[i * 2]!, p.uv[i * 2 + 1]!) : 1) : part >= 4 && part <= 6 ? 0 : 1;
      const d = Math.hypot(P[0]! - headC[0], P[1]! - skullY, P[2]! - headC[2] - 0.01);
      const sway = part === 3 ? Math.min(1, Math.max(0, (d - 0.11) / 0.16)) : 0;
      b.ext.push(Math.round(line * 255), Math.round(sway * 255), part, 0);
      E.forEach((list, e) => { const o = [0, 0, 0]; for (const [m, w] of list) if (m) for (let c = 0; c < 3; c++) o[c]! += m[i * 3 + c]! * w; b.expr[e]!.push(...o); });
    }
    remap.set(i, j); b.idx.push(j);
  }
}

// ---------- Lọn tóc chép gương có thể bị lật mặt: quay tam giác lại cho khớp pháp tuyến ----------
function rewind(b: Bag): number {
  let k = 0; const p = b.pos, q = b.nor;
  for (let t = 0; t < b.idx.length; t += 3) {
    const [i, j, l] = [b.idx[t]! * 3, b.idx[t + 1]! * 3, b.idx[t + 2]! * 3], e = [0, 1, 2].map((c) => p[j + c]! - p[i + c]!), f = [0, 1, 2].map((c) => p[l + c]! - p[i + c]!);
    const g = [e[1]! * f[2]! - e[2]! * f[1]!, e[2]! * f[0]! - e[0]! * f[2]!, e[0]! * f[1]! - e[1]! * f[0]!];
    if ([0, 1, 2].reduce((a, c) => a + g[c]! * (q[i + c]! + q[j + c]! + q[l + c]!), 0) < 0) { const x = b.idx[t + 1]!; b.idx[t + 1] = b.idx[t + 2]!; b.idx[t + 2] = x; k++; }
  }
  return k;
}

// ---------- Đỉnh bị tách ở đường may ảnh thì dùng chung một pháp tuyến, viền mực mới không hở ----------
function weldNormals(b: Bag): void {
  const by = new Map<string, number[]>();
  for (let i = 0; i < b.pos.length / 3; i++) { if (b.ext[i * 4 + 2] === 3) continue; const k = `${b.ext[i * 4 + 2]}|${[0, 1, 2].map((c) => Math.round(b.pos[i * 3 + c]! * 5000)).join()}`; if (!by.has(k)) by.set(k, []); by.get(k)!.push(i); }
  for (const g of by.values()) {
    if (g.length < 2) continue;
    const s = [0, 1, 2].map((c) => g.reduce((a, i) => a + b.nor[i * 3 + c]!, 0)), l = Math.hypot(...s); if (l < 1e-6) continue;
    for (const i of g) if ((s[0]! * b.nor[i * 3]! + s[1]! * b.nor[i * 3 + 1]! + s[2]! * b.nor[i * 3 + 2]!) / l > 0.45) for (let c = 0; c < 3; c++) b.nor[i * 3 + c] = s[c]! / l;
  }
}

// ---------- Độ che khuất: chỗ bị che thì chìm vào bóng sớm hơn (cổ dưới cằm, da dưới gấu áo) ----------
function occlusion(target: Bag, all: Bag[], reach = 0.22, rays = 96, skip?: (b: Bag, i: number) => boolean): Uint8Array {
  const pos: number[] = [], idx: number[] = [], res = new Uint8Array(target.pos.length / 3); let o = 0;
  for (const b of all) { for (const x of b.pos) pos.push(x); for (let t = 0; t < b.idx.length; t += 3) if (!skip?.(b, b.idx[t]!)) idx.push(b.idx[t]! + o, b.idx[t + 1]! + o, b.idx[t + 2]! + o); o += b.pos.length / 3; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const bvh = new MeshBVH(g), ray = new THREE.Ray(), n = new THREE.Vector3(), d = new THREE.Vector3();
  const dirs = Array.from({ length: rays }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / rays, r = Math.sqrt(1 - y * y), a = i * 2.399963; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); });
  for (let i = 0; i < target.pos.length / 3; i++) {
    n.fromArray(target.nor, i * 3); let sum = 0, open = 0;
    for (const q of dirs) {
      const c = q.dot(n); if (c < 0.12) continue;
      // Ánh sáng chủ yếu từ trên xuống nên tia hướng lên nặng hơn
      const w = c * (0.35 + 0.65 * Math.max(0, d.copy(q).y + 0.35)); sum += w;
      ray.origin.fromArray(target.pos, i * 3).addScaledVector(n, 0.004).addScaledVector(q, 0.002); ray.direction.copy(q);
      const hit = bvh.raycastFirst(ray, THREE.DoubleSide); if (!hit || hit.distance > reach) open += w; else open += w * (hit.distance / reach) ** 2 * 0.6;
    }
    res[i] = Math.round(255 * Math.min(1, (sum ? open / sum : 1) * 1.08));
  }
  return res;
}

/** Bán kính hộp sọ theo từng hướng nhìn từ tâm đầu (kinh độ x vĩ độ, đơn vị 0,1 mm), để bộ dựng tóc trong game cho tóc ôm đúng đầu. Bỏ qua vành tai. */
function skullMap(all: Bag[], c: [number, number, number], nu = 48, nv = 24): number[] {
  const pos: number[] = [], idx: number[] = []; let o = 0;
  for (const b of all) { for (const x of b.pos) pos.push(x); for (let t = 0; t < b.idx.length; t += 3) { const i = b.idx[t]!, k = b.kind[i]!; if (k !== 'face' && k !== 'skin') continue; if ([0, 1, 2].some((q) => { const j = b.idx[t + q]!; return Math.abs(b.pos[j * 3]!) > 0.088 && b.pos[j * 3 + 1]! < 1.66 && b.pos[j * 3 + 2]! > -0.075; })) continue; idx.push(i + o, b.idx[t + 1]! + o, b.idx[t + 2]! + o); } o += b.pos.length / 3; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const bvh = new MeshBVH(g), ray = new THREE.Ray(new THREE.Vector3(...c), new THREE.Vector3()), R: number[] = [];
  for (let v = 0; v <= nv; v++) for (let u = 0; u < nu; u++) { const a = (u / nu) * Math.PI * 2, e = (v / nv - 0.5) * Math.PI; ray.direction.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); let far = 0; for (const h of bvh.raycast(ray, THREE.DoubleSide)) if (h.distance > far && h.distance < 0.2) far = h.distance; R.push(far); }
  // Chỗ thủng (vành tai vừa bỏ, cổ) lấy trung bình của các ô kề đã có
  for (let n = 0; n < 40 && R.some((x) => !x); n++) { const P = R.slice(); for (let v = 0; v <= nv; v++) for (let u = 0; u < nu; u++) { if (P[v * nu + u]) continue; let s = 0, k = 0; for (const [du, dv] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) { const vv = v + dv; if (vv < 0 || vv > nv) continue; const x = P[vv * nu + ((u + du + nu) % nu)]!; if (x) { s += x; k++; } } if (k) R[v * nu + u] = s / k; } }
  return R.map((x) => Math.round(x * 1e4));
}

// ---------- Giản lược: mỗi mức là một danh sách tam giác trên cùng bộ đỉnh ----------
function simplify(b: Bag, ratio: Partial<Record<number, number>>, err: number): Uint32Array {
  const pos = Float32Array.from(b.pos), n = pos.length / 3, attr = new Float32Array(n * 5), out: number[] = [];
  for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) attr[i * 5 + c] = b.nor[i * 3 + c]!; attr[i * 5 + 3] = b.uv[i * 2]!; attr[i * 5 + 4] = b.uv[i * 2 + 1]!; }
  const by = new Map<number, number[]>();
  for (let i = 0; i < b.idx.length; i += 3) { const p = b.ext[b.idx[i]! * 4 + 2]!; if (!by.has(p)) by.set(p, []); by.get(p)!.push(b.idx[i]!, b.idx[i + 1]!, b.idx[i + 2]!); }
  for (const [p, list] of by) {
    const r = ratio[p] ?? 1; if (r <= 0) continue;
    const want = Math.max(36, Math.floor((list.length * r) / 3) * 3);
    if (r >= 1) { out.push(...list); continue; }
    const [ix] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(list), pos, 3, attr, 5, [0.4, 0.4, 0.4, 0.6, 0.6], null, want, err, p === 3 ? ['Prune'] : ['LockBorder']);
    out.push(...ix);
  }
  return Uint32Array.from(out);
}

/** Tỉ lệ giữ lại theo mã phần ở ba mức: cận cảnh, trên sân, ở xa và đổ bóng. */
const LOD: [Partial<Record<number, number>>, number][] = [
  [{ 0: 1, 8: 1, 1: 0.62, 7: 0.9, 2: 0.9, 3: 0.46, 4: 1, 5: 1, 6: 0.3 }, 0.006],
  [{ 0: 0.6, 8: 0.6, 1: 0.2, 7: 0.45, 2: 0.26, 3: 0.13, 4: 0.5, 5: 0.8, 6: 0 }, 0.04],
  [{ 0: 0.24, 8: 0.3, 1: 0.07, 7: 0.16, 2: 0.07, 3: 0.035, 4: 0.12, 5: 0, 6: 0 }, 0.15],
];

/** Bóng tóc mái đổ lên mặt, vẽ sẵn vào kênh trong suốt của vùng da mặt. */
async function bangs(file: string, b: Bag, size: number): Promise<void> {
  const hair: number[] = [], face: number[] = [];
  for (let i = 0; i < b.idx.length; i += 3) { const p = b.ext[b.idx[i]! * 4 + 2]!; (p === 3 ? hair : p === 2 ? face : []).push(b.idx[i]!, b.idx[i + 1]!, b.idx[i + 2]!); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3)); g.setIndex(hair);
  const bvh = new MeshBVH(g), ray = new THREE.Ray(new THREE.Vector3(), new THREE.Vector3(-0.2, 0.62, 0.76).normalize());
  const mask = new Float32Array(size * size).fill(-1);
  raster(b, face, size, (k, x, y, z) => { ray.origin.set(x, y, z).addScaledVector(ray.direction, 0.003); const h = bvh.raycastFirst(ray, THREE.DoubleSide); mask[k] = h && h.distance < 0.045 ? 1 : 0; });
  const soft = new Float32Array(mask.length);
  for (let y = 1; y < size - 1; y++) for (let x = 1; x < size - 1; x++) { const k = y * size + x; let a = 0, c = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const m = mask[k + j * size + i]!; if (m >= 0) { a += m; c++; } } soft[k] = c ? a / c : 0; }
  const { data } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let k = 0; k < mask.length; k++) if (mask[k]! >= 0 || soft[k]! > 0) data[k * 4 + 3] = Math.round(255 - soft[k]! * 90);
  await sharp(data, { raw: { width: size, height: size, channels: 4 } }).webp({ quality: 90, alphaQuality: 95, effort: 6 }).toFile(`${file}.tmp`);
  renameSync(`${file}.tmp`, file);
}

function raster(b: Bag, tris: number[], size: number, put: (k: number, x: number, y: number, z: number) => void): void {
  for (let t = 0; t < tris.length; t += 3) {
    const v = [tris[t]!, tris[t + 1]!, tris[t + 2]!], U = v.map((i) => b.uv[i * 2]! * size - 0.5), W = v.map((i) => b.uv[i * 2 + 1]! * size - 0.5);
    const det = (U[1]! - U[0]!) * (W[2]! - W[0]!) - (U[2]! - U[0]!) * (W[1]! - W[0]!); if (Math.abs(det) < 1e-9) continue;
    for (let y = Math.max(0, Math.floor(Math.min(...W))); y <= Math.min(size - 1, Math.ceil(Math.max(...W))); y++) for (let x = Math.max(0, Math.floor(Math.min(...U))); x <= Math.min(size - 1, Math.ceil(Math.max(...U))); x++) {
      const b1 = ((x - U[0]!) * (W[2]! - W[0]!) - (U[2]! - U[0]!) * (y - W[0]!)) / det, b2 = ((U[1]! - U[0]!) * (y - W[0]!) - (x - U[0]!) * (W[1]! - W[0]!)) / det, b0 = 1 - b1 - b2;
      if (b0 < -0.02 || b1 < -0.02 || b2 < -0.02) continue;
      const P = [0, 1, 2].map((c) => b0 * b.pos[v[0]! * 3 + c]! + b1 * b.pos[v[1]! * 3 + c]! + b2 * b.pos[v[2]! * 3 + c]!);
      put(y * size + x, P[0]!, P[1]!, P[2]!);
    }
  }
}

// ---------- Ghi tệp ----------
function write(name: string, b: Bag, extra: Record<string, unknown>, more: [string, Uint8Array][] = []): void {
  const n = b.pos.length / 3; if (n > 65535) throw new Error(`${name}: ${n} đỉnh, quá nhiều`);
  const lo = [0, 1, 2].map((c) => Math.min(...every(b.pos, c))), hi = [0, 1, 2].map((c) => Math.max(...every(b.pos, c)));
  const q = new Uint16Array(n * 3), nr = new Int8Array(n * 4), uv = new Uint16Array(n * 2);
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) { q[i * 3 + c] = Math.round(((b.pos[i * 3 + c]! - lo[c]!) / (hi[c]! - lo[c]!)) * 65535); nr[i * 4 + c] = Math.round(b.nor[i * 3 + c]! * 127); }
    for (let c = 0; c < 2; c++) uv[i * 2 + c] = Math.round(Math.min(1, Math.max(0, b.uv[i * 2 + c]!)) * 65535);
  }
  // Các đỉnh có biểu cảm được liệt kê riêng, đỉnh khác không tốn chỗ
  const live: number[] = []; for (let i = 0; i < n; i++) if (b.expr.some((e) => Math.abs(e[i * 3]!) + Math.abs(e[i * 3 + 1]!) + Math.abs(e[i * 3 + 2]!) > 2e-5)) live.push(i);
  const EX = 0.06, ex = new Int16Array(live.length * 3 * names.length);
  names.forEach((_, e) => live.forEach((i, k) => { for (let c = 0; c < 3; c++) ex[(e * live.length + k) * 3 + c] = Math.round(Math.max(-1, Math.min(1, b.expr[e]![i * 3 + c]! / EX)) * 32767); }));
  const chunks: [string, ArrayBufferView][] = [['pos', q], ['nor', nr], ['uv', uv], ['bone', Uint8Array.from(b.bone)], ['wt', Uint8Array.from(b.wt)], ['ext', Uint8Array.from(b.ext)], ...more];
  const lods = LOD.map(([r, e]) => simplify(b, r, e));
  lods.forEach((l, i) => chunks.push([`idx${i}`, Uint16Array.from(l)]));
  if (live.length) chunks.push(['live', Uint16Array.from(live)], ['expr', ex]);
  let o = 0; const parts: Buffer[] = [], table: Record<string, [number, number]> = {};
  for (const [k, a] of chunks) { const buf = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - (buf.length % 4)) % 4; table[k] = [o, buf.length]; parts.push(buf, Buffer.alloc(pad)); o += buf.length + pad; }
  const head = Buffer.from(JSON.stringify({ id, name, n, lo, hi, exprScale: EX, expr: live.length ? names : [], table, ...extra })), hp = (4 - (head.length % 4)) % 4;
  const len = Buffer.alloc(8); len.write('BGC1', 0, 'latin1'); len.writeUInt32LE(head.length + hp, 4);
  const all = gzipSync(Buffer.concat([len, head, Buffer.alloc(hp, 32), ...parts]), { level: 9 });
  // Gói trong JSON vì nhiều nơi đăng trang không chịu phục vụ tệp nhị phân lạ
  writeFileSync(`${out}/${name}.json`, JSON.stringify({ gz: all.toString('base64') }));
  console.log(`${name}: ${n} đỉnh, gốc ${b.idx.length / 3} tam giác, các mức ${lods.map((l) => l.length / 3).join(' / ')}, ${(all.length / 1024).toFixed(0)} KB`);
}
function* every(a: number[], c: number): Generator<number> { for (let i = c; i < a.length; i += 3) yield a[i]!; }

mkdirSync(out, { recursive: true });
const joints = bind.map((p) => p.map((x) => +x.toFixed(5)));
const body = vrm.prims.filter((p) => BODY.has(p.kind)), head = vrm.prims.filter((p) => !BODY.has(p.kind));
const rb = await pack(body, [1024, 1024], { top: [0, 0, 640, 700], bottom: [0, 704, 640, 220], shoe: [644, 704, 316, 316], skin: [644, 0, 380, 700] }, `${out}/${id}-body.webp`);
const rh = await pack(head, [1024, 1024], { face: [0, 0, 640, 640], hair: [644, 0, 256, 512], hairback: [644, 516, 256, 256], iris: [0, 644, 320, 160], white: [324, 644, 256, 128], lash: [0, 808, 512, 128], brow: [0, 940, 256, 64], shine: [516, 808, 120, 60], mouth: [260, 940, 128, 80] }, `${out}/${id}-head.webp`);
const B = bag(), Hd = bag();
for (const p of body) add(B, p, rb.get(p));
for (const p of head) add(Hd, p, rh.get(p));
console.log(`quay lại ${rewind(B)} + ${rewind(Hd)} tam giác lật mặt`);
weldNormals(B); weldNormals(Hd);
for (const b of [B, Hd]) { const k = occlusion(b, [B, Hd]); for (let i = 0; i < k.length; i++) b.ext[i * 4 + 3] = k[i]!; }
// Bản thứ hai: không có các lọn tóc, dành cho những người dùng chung khuôn mặt nhưng để kiểu tóc khác
const lone = (b: Bag, i: number): boolean => b.kind[i] === 'hair', bareB = occlusion(B, [B, Hd], 0.22, 96, lone), bareH = occlusion(Hd, [B, Hd], 0.22, 96, lone), C0: [number, number, number] = [0, 1.655, -0.025];
await bangs(`${out}/${id}-head.webp`, Hd, 1024);
// Vùng tóc lót sát da đầu được đánh dấu để tách khỏi các lọn
write(`${id}-body`, B, { joints }, [['bare', bareB]]);
write(`${id}-head`, Hd, { joints, skull: { c: C0, nu: 48, nv: 24, r: skullMap([B, Hd], C0) } }, [['bare', bareH], ['strand', Uint8Array.from(Hd.kind.map((k) => (k === 'hair' ? 1 : 0)))]]);
