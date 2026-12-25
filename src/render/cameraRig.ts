import * as THREE from 'three';
import { clamp, damp, lerp, smooth, TAU } from '../sim/math.ts';

export type Shot = 'play' | 'title' | 'strike' | 'flight' | 'goal' | 'duel' | 'aim' | 'guard' | 'save' | 'talk' | 'corner' | 'replay';
/** Góc quay chiếu lại: ngang sân, trên cao sau lưng người sút, sau lưới, sát cột dọc, từ trên trời. */
export type Take = 'side' | 'crane' | 'net' | 'post' | 'top';

export interface CameraInput {
  px: number; pz: number; heading: number; speed: number; vx: number; vz: number;
  bx: number; by: number; bz: number;
  charging: number;
  wide: number;
}

/** Máy quay: theo trận từ phía khán đài, và các góc điện ảnh khi sút. */
export class CameraRig {
  readonly cam = new THREE.PerspectiveCamera(40, 2, 0.1, 3200);
  readonly focus = new THREE.Vector3();
  shot: Shot = 'title';
  private t = 0;
  private readonly pos = new THREE.Vector3(30, 3, 12);
  private readonly look = new THREE.Vector3();
  private readonly wantPos = new THREE.Vector3();
  private readonly wantLook = new THREE.Vector3();
  private fov = 40;
  private yaw = 0;
  private lead = 0;
  private shake = 0;
  private snap = true;
  private side = 1;
  calm = false;
  /** Người cầm đội khách nhìn trận từ phía đối diện, để đội mình luôn đá sang phải. */
  flip = false;
  /** Xa gần của góc máy trong trận: 1 là vừa. */
  zoom = 1;
  /** Màn hình chính: đẩy Hải lệch sang phải bao nhiêu để chừa chỗ cho chữ và bảng. */
  lean = 1.35; private leanNow = 1.35;
  /** Hai người trong khung hình đối mặt: a luôn ở bên trái. */
  readonly pair = { ax: 0, az: 0, bx: 1, bz: 0, act: 0 };
  /** Màn nâng cúp: lùi ra và ngước lên để thấy trọn chiếc cúp trên đầu. */
  crown = 0;
  /** Khung thành đang bị tấn công: +1 hoặc -1. */
  end: 1 | -1 = 1;
  /** Chỗ bóng sẽ tới trên vạch vôi, để góc quay cạnh khung thành ngắm đúng. */
  aimZ = 0;
  /** Đang chiếu lại từ góc nào, và chỗ cú sút bắt đầu. */
  take: Take = 'side'; readonly spot = { x: 0, z: 0 };

  cut(shot: Shot, side = 1): void { this.shot = shot; this.t = 0; this.snap = true; this.side = side; }
  /** Đổi góc nhưng trượt êm thay vì cắt cảnh. */
  ease(shot: Shot): void { this.shot = shot; this.t = 0; }
  kick(k: number): void { if (!this.calm) this.shake = Math.max(this.shake, k); }

  update(i: CameraInput, dt: number, aspect: number): void {
    this.t += dt;
    const P = this.wantPos, L = this.wantLook; let fov = 40, rate = 5.5;
    const tall = clamp(2.1 / aspect, 0.9, 1.35);
    if (this.shot === 'title') {
      const a = Math.sin(this.t * 0.16) * 0.42 - 0.42;
      // Càng lệch nhiều (lúc mở bảng tập) thì lùi xa thêm chút, cho đủ chỗ bong bóng thoại và đạo cụ
      this.leanNow += (this.lean - this.leanNow) * Math.min(1, dt * 7); const k = this.leanNow, h = a + 0.35, far = 4.3 + (k - 1.35) * 1.25;
      P.set(i.px + Math.sin(h) * far, 1.12 + Math.sin(this.t * 0.23) * 0.1, i.pz + Math.cos(h) * far); L.set(i.px - Math.cos(h) * k, 1.04 + (k - 1.35) * 0.34, i.pz + Math.sin(h) * k); P.x -= Math.cos(h) * k * 0.12; P.z += Math.sin(h) * k * 0.12; fov = 36 * tall; rate = 6;
    } else if (this.shot === 'strike') {
      // Cận cảnh thấp, chếch trước mặt người sút
      const s = Math.sin(i.heading), c = Math.cos(i.heading), k = smooth(0, 0.6, this.t), f = lerp(2.8, 2.35, k), r = this.side * lerp(1.85, 1.4, k);
      P.set(i.px + s * f + c * r, 0.42, i.pz + c * f - s * r); L.set(i.px + s * 0.25, 0.98, i.pz + c * 0.25); fov = 44; rate = 14;
    } else if (this.shot === 'flight') {
      // Bám sau bóng, nhìn về khung thành
      const v = Math.hypot(i.vx, i.vz) || 1, ux = i.vx / v, uz = i.vz / v;
      P.set(i.bx - ux * 3.6 - uz * 0.7, Math.max(0.7, i.by + 0.75), i.bz - uz * 3.6 + ux * 0.7); L.set(i.bx + ux * 7, i.by * 0.75 + 0.55, i.bz + uz * 7); fov = 50; rate = 16;
    } else if (this.shot === 'goal') {
      // Người ghi bàn đứng một phần ba bên phải, chừa chỗ cho dòng chữ lớn bên trái
      const a = i.heading + this.t * 0.28 + 0.45, x = Math.sin(a), z = Math.cos(a); P.set(i.px + x * 3.9, 0.7, i.pz + z * 3.9); L.set(i.px - z * 0.95, 1.28, i.pz + x * 0.95); fov = 43; rate = 3.2;
    } else if (this.shot === 'duel' || this.shot === 'talk') {
      // Hai người ở hai mép khung hình, phía dưới chừa chỗ cho thẻ lệnh
      const p = this.pair, dx = p.bx - p.ax, dz = p.bz - p.az, d = Math.hypot(dx, dz) || 1, rx = dx / d, rz = dz / d, talk = this.shot === 'talk', cx = (p.ax + p.bx) / 2, cz = (p.az + p.bz) / 2, dist = (talk ? 4.4 : 5.15) + Math.max(0, d - 1.9) * 0.75 - 0.35 * smooth(0, 4, this.t) + 0.1 * p.act;
      // Vế phải của máy quay trùng hướng a → b nên máy đứng ở phía (-rz, rx)
      const up = talk ? this.crown : 0, far = dist + up * 1.5; P.set(cx - rz * far, talk ? 1.35 - up * 0.15 : 1.45, cz + rx * far); L.set(cx, talk ? 1.02 + up * 0.5 : lerp(0.56, 0.98, p.act), cz); fov = 38 * tall; rate = 7;
    } else if (this.shot === 'corner') {
      // Đứa bị phạt đứng úp mặt vào bảng quảng cáo, nhìn từ sau lưng
      const p = this.pair; P.set(p.ax - 1.5 + this.t * 0.12, 1.15, p.az + 3.7); L.set(p.ax + 0.55, 0.82, p.az); fov = 40 * tall; rate = 7;
    } else if (this.shot === 'replay') {
      const s = this.end, gx = 52.5 * s, z0 = this.aimZ, k = smooth(0, 3.4, this.t);
      if (this.take === 'side') { const w = this.spot.z > 0 ? -1 : 1, x = clamp(i.bx, -50, 50); P.set(x - s * 2.2, 1.7, clamp(i.bz + w * 7.6, -33, 33)); L.set(x + s * 1.4, 0.95 + Math.max(0, i.by - 1) * 0.5, i.bz); fov = 40; rate = 9; }
      else if (this.take === 'crane') { const dx = gx - this.spot.x, dz = -this.spot.z, d = Math.hypot(dx, dz) || 1, b = lerp(8.5, 6.5, k); P.set(this.spot.x - (dx / d) * b, lerp(5.6, 4.4, k), this.spot.z - (dz / d) * b); L.set(lerp(this.spot.x, gx, 0.62), 0.7, lerp(this.spot.z, z0, 0.55)); fov = 40; rate = 6; }
      else if (this.take === 'net') { P.set(gx + s * lerp(4.3, 3.7, k), 1.35, z0 * 0.45 - Math.sign(z0 || 1) * 0.9); L.set(lerp(gx, i.bx, 0.55), Math.min(1.5, 0.7 + i.by * 0.4), lerp(z0 * 0.3, i.bz, 0.5)); fov = 52; rate = 9; }
      else if (this.take === 'post') { const w = -Math.sign(z0 || 1); P.set(gx - s * lerp(1.5, 2.4, k), 1.75, w * lerp(5.8, 5.1, k)); L.set(gx - s * 0.5, 0.85, z0 * 0.42); fov = 50; rate = 9; }
      else { P.set(gx - s * lerp(6.6, 5.6, k), lerp(8.2, 7, k), z0 * 0.2); L.set(gx - s * 0.1, 0.4, z0 * 0.35); fov = 44; rate = 9; }
    } else if (this.shot === 'aim') {
      // Sau vai người sút, thấy trọn khung thành và thủ môn
      const gx = 52.5 * this.end, dx = gx - i.px, dz = -i.pz * 0.9, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; P.set(i.px - ux * 3.1 - uz * 0.95, 1.95, i.pz - uz * 3.1 + ux * 0.95); L.set(i.px + ux * 7, 0.72, i.pz + uz * 7); fov = 42 * tall; rate = 7;
    } else if (this.shot === 'guard') {
      const gx = 52.5 * this.end, dx = i.px - gx, dz = i.pz * 0.9, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; P.set(gx - ux * 2.6 + uz * 1, 2.2, -uz * 2.6 - ux * 1); L.set(gx + ux * 7, 0.7, uz * 7); fov = 44 * tall; rate = 7;
    } else if (this.shot === 'save') {
      // Chếch cạnh cột dọc, nhìn thủ môn bay
      const gx = 52.5 * this.end; P.set(gx - this.end * lerp(5.5, 4.7, smooth(0, 1.4, this.t)), 1.2, this.side * 3.5 + this.aimZ * 0.25); L.set(gx - this.end * 0.6, 1.05, this.aimZ * 0.42); fov = 46; rate = 9;
    } else {
      const o = this.flip ? -1 : 1, px = i.px * o, pz = i.pz * o, bx = i.bx * o, bz = i.bz * o; this.lead += (Math.sin(i.heading) * o * i.speed * 0.42 - this.lead) * damp(1.6, dt);
      // Càng gần khung thành càng xoay về phía cầu môn
      const deep = smooth(12, 44, Math.abs(px)) * Math.sign(px), c = smooth(0, 0.35, i.charging);
      this.yaw += (deep * (0.16 + 0.2 * c) - this.yaw) * damp(c > 0 ? 3.2 : 1.5, dt);
      const dist = lerp(lerp(10.4, 9.4, c), 16.6 * this.zoom, i.wide) * Math.sqrt(tall), h = lerp(lerp(4.1, 3.2, c), 8.3 * Math.pow(this.zoom, 1.15), i.wide), k = clamp(pz / 34, -1, 1);
      const fx = lerp(px, bx, 0.35) + this.lead + deep * 1.6, fz = lerp(pz, bz, 0.25) - 0.6 - k * 0.8;
      L.set(fx, 1.25 + Math.min(3, Math.max(0, i.by - 1)) * 0.35, fz);
      P.set(fx - Math.sin(this.yaw) * dist, h, fz + Math.cos(this.yaw) * dist); if (this.flip) { L.x = -L.x; L.z = -L.z; P.x = -P.x; P.z = -P.z; } fov = lerp(40, 37, c) * Math.sqrt(tall); rate = 5;
    }
    if (this.snap) { this.pos.copy(P); this.look.copy(L); this.fov = fov; this.snap = false; if (this.shot === 'play') { this.pos.copy(P); } }
    const k = damp(rate, dt); this.pos.lerp(P, k); this.look.lerp(L, damp(rate * 1.4, dt)); this.fov += (fov - this.fov) * damp(6, dt);
    this.shake = Math.max(0, this.shake - dt * 2.6);
    const q = this.shake * this.shake * 0.3, s = this.t * 61;
    this.cam.position.set(this.pos.x + Math.sin(s) * q, Math.max(0.25, this.pos.y + Math.sin(s * 1.3 + 1) * q), this.pos.z + Math.sin(s * 0.9 + 2) * q * 0.5);
    this.cam.up.set(Math.sin(s * 0.7) * q * 0.12, 1, 0); this.cam.lookAt(this.look);
    if (Math.abs(this.cam.fov - this.fov) > 0.01 || this.cam.aspect !== aspect) { this.cam.fov = this.fov; this.cam.aspect = aspect; this.cam.updateProjectionMatrix(); }
    this.focus.copy(this.look); void TAU;
  }
}
