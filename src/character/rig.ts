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
