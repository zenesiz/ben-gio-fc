/** Bộ khung xương: 21 khớp, mọi khớp ở tư thế gốc không xoay, tay buông thẳng. */
export const B = {
  hips: 0, spine: 1, chest: 2, neck: 3, head: 4,
  clavL: 5, armL: 6, foreL: 7, handL: 8,
  clavR: 9, armR: 10, foreR: 11, handR: 12,
  thighL: 13, shinL: 14, footL: 15, toeL: 16,
  thighR: 17, shinR: 18, footR: 19, toeR: 20,
} as const;
export const BONES = 21;
export const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 7, 2, 9, 10, 11, 0, 13, 14, 15, 0, 17, 18, 19];

export interface Build {
  /** Hệ số chiều cao, bề ngang, bụng, vai; 1 là chuẩn. */
  height: number;
  width: number;
  belly: number;
  shoulders: number;
}

export interface Rig {
  /** Vị trí gốc của từng khớp trong hệ trục nhân vật (chân đứng ở y = 0, mặt nhìn +Z). */
  rest: Float32Array;
  thigh: number;
  shin: number;
  hipY: number;
  hipX: number;
  ankleY: number;
  /** Khoảng cách từ cổ chân tới ức bàn chân. */
  ballZ: number;
  build: Build;
  /** Với lưới dựng ở dáng chữ T: vị trí khớp lúc dựng và phép đưa về dáng buông tay (đã gồm tỉ lệ vóc dáng). */
  skin?: { bind: Float32Array; pre: Float32Array };
}

export function makeRig(b: Build): Rig {
  const h = b.height, s = b.shoulders, w = b.width;
  const hipY = 0.86 * h, kneeY = 0.475 * h, ankleY = 0.085, hipX = 0.092 * (0.6 + 0.4 * w);
  const sx = 0.163 * s, sy = 1.262 * h;
  // Đầu giữ nguyên cỡ dù người cao hay thấp, nên người thấp trông trẻ con hơn, người cao trông dài hơn.
  const neckY = sy + 0.058, headY = sy + 0.094;
  const ua = 0.255 * h, fa = 0.235 * h;
  const joints: [number, number, number][] = [
    [0, hipY, 0], [0, hipY + 0.09 * h, 0], [0, hipY + 0.235 * h, -0.005], [0, neckY, -0.018], [0, headY, -0.008],
    [0.045, sy, 0], [sx, sy, -0.004], [sx, sy - ua, -0.004], [sx, sy - ua - fa, -0.004],
    [-0.045, sy, 0], [-sx, sy, -0.004], [-sx, sy - ua, -0.004], [-sx, sy - ua - fa, -0.004],
    [hipX, hipY, 0], [hipX, kneeY, 0], [hipX, ankleY, 0], [hipX, 0.03, 0.125],
    [-hipX, hipY, 0], [-hipX, kneeY, 0], [-hipX, ankleY, 0], [-hipX, 0.03, 0.125],
  ];
  return {
    rest: new Float32Array(joints.flat()),
    thigh: hipY - kneeY, shin: kneeY - ankleY, hipY, hipX, ankleY, ballZ: 0.125, build: b,
  };
}

/**
 * Bộ xương lấy từ mô hình VRoid. `joints` là 21 khớp ở dáng chữ T.
 * Vóc dáng là tỉ lệ riêng của từng khúc xương, nên một thân dùng được cho cả đội cao thấp gầy béo khác nhau.
 */
export function rigFromBind(joints: readonly (readonly number[])[], b: Build, head = 1): Rig {
  const bind = new Float32Array(joints.flat()), rest = new Float32Array(BONES * 3), pre = new Float32Array(BONES * 9);
  const V = (i: number): [number, number, number] => [bind[i * 3]!, bind[i * 3 + 1]!, bind[i * 3 + 2]!];
  const span = (i: number, j: number): [number, number, number] => { const p = V(i), q = V(j); return [q[0] - p[0], q[1] - p[1], q[2] - p[2]]; };
  const len = (i: number, j: number): number => Math.hypot(...span(i, j));
  const h = b.height, w = b.width, sh = b.shoulders, fat = b.belly;
  for (let i = 0; i < BONES; i++) {
    let r: number[] = [1, 0, 0, 0, 1, 0, 0, 0, 1], s: [number, number, number] = [w, h, w];
    const side = i >= B.clavR && i <= B.handR ? -1 : 1;
    if (i === B.neck) s = [Math.sqrt(w), h, Math.sqrt(w)];
    else if (i === B.head) s = [head, head, head];
    else if (i === B.chest) s = [w * Math.sqrt(sh), h, w * (1 + fat * 0.12)];
    else if (i === B.spine) s = [w * (1 + fat * 0.16), h, w * (1 + fat * 0.34)];
    else if (i === B.clavL || i === B.clavR) s = [sh * w, h, w];
    else if ((i >= B.armL && i <= B.handL) || (i >= B.armR && i <= B.handR)) {
      // Tay ngang thành tay buông: đỉnh ở hướng (x, y) chuyển sang (s y, -s x), rồi nắn thẳng theo khúc xương thật
      const first = i > B.handL ? B.armR : B.armL, k = i - first, d = k < 2 ? span(i, i + 1) : span(i - 1, i);
      r = mul3(align(side * d[1], -side * d[0], d[2]), [0, side, 0, -side, 0, 0, 0, 0, 1]);
      s = k < 2 ? [h, w, w] : [1, 1, 1];
    } else if (i === B.thighL || i === B.shinL || i === B.thighR || i === B.shinR) r = align(...span(i, i + 1));
    else if (i >= B.thighL) s = [1, 1, 1];
    for (let k = 0; k < 9; k++) pre[i * 9 + k] = r[k]! * s[k % 3]!;
  }
  const ankleY = V(B.footL)[1], thigh = len(B.thighL, B.shinL) * h, shin = len(B.shinL, B.footL) * h;
  const slack = ankleY + (thigh + shin) / h - V(B.thighL)[1], hipY = ankleY + thigh + shin - slack;
  rest.set([V(0)[0], hipY + (V(0)[1] - V(B.thighL)[1]) * h, V(0)[2]], 0);
  for (let i = 1; i < BONES; i++) {
    const p = PARENT[i]!, d = span(p, i);
    for (let k = 0; k < 3; k++) rest[i * 3 + k] = rest[p * 3 + k]! + pre[p * 9 + k * 3]! * d[0] + pre[p * 9 + k * 3 + 1]! * d[1] + pre[p * 9 + k * 3 + 2]! * d[2];
  }
  return { rest, thigh, shin, hipY, hipX: rest[B.thighL * 3]!, ankleY, ballZ: V(B.toeL)[2] - V(B.footL)[2], build: b, skin: { bind, pre } };
}

function mul3(a: readonly number[], b: readonly number[]): number[] {
  const o: number[] = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o.push(a[r * 3]! * b[c]! + a[r * 3 + 1]! * b[3 + c]! + a[r * 3 + 2]! * b[6 + c]!);
  return o;
}

/** Phép xoay ngắn nhất đưa hướng (x, y, z) về thẳng đứng xuống dưới. */
function align(x: number, y: number, z: number): number[] {
  const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
  // trục = d × (0,-1,0) = (z, 0, -x), cos = -y
  const c = -y, k = 1 / (1 + c), ax = z, az = -x;
  return [c + ax * ax * k, -az, ax * az * k, az, c, -ax, ax * az * k, ax, c + az * az * k];
}
