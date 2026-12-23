/** Bước mô phỏng cố định. Mọi luật chơi chạy theo nhịp này, không phụ thuộc tốc độ khung hình. */
export const DT = 1 / 60;

/** Trục: +X là hướng tấn công, +Z là phía khán đài có camera, -Z là phía biển. Đơn vị mét. */
export const PITCH = { hl: 52.5, hw: 34 };
export const GOAL = { hw: 3.66, h: 2.44, depth: 2.0, topDepth: 0.9, post: 0.06 };
/** Bảng quảng cáo quanh sân và lưới chắn cao sau hai khung thành. */
export const BOARD = { x: 58, z: 38, h: 0.95, netH: 7 };
/** Mép kè: quá vạch này là biển. */
export const SEA = { z: -46.5, y: -3 };

/** Bóng hơi to hơn thật (0,11 m) để nhìn rõ trên màn hình điện thoại. */
export const BALL_R = 0.135;
export const GRAVITY = 9.81;

export const SPEED = { walk: 1.7, jog: 5.3, sprint: 8.2, sprintBall: 7.4 };

/** Chiều dài một bước chân theo vận tốc; quyết định nhịp chạy để chân không trượt trên cỏ. */
export function stepLength(v: number): number {
  return 0.34 + 0.155 * v;
}
