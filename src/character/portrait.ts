import * as THREE from 'three';
import { Gear, type GearId } from '../render/gagProps.ts';
import { depthTarget } from '../render/shadow.ts';
import { light } from '../render/toon.ts';
import { Animator, type BodyState } from './animator.ts';
import type { Expr } from './face.ts';
import type { Hero } from './hero.ts';

export type Mien = 'plain' | 'win' | 'lose';
const EXPR: Record<Mien, Expr> = { plain: 'neutral', win: 'happy', lose: 'sad' };
export type Faces = Record<Mien, HTMLCanvasElement>;
const STAND: BodyState = { x: 0, z: 0, heading: 0, speed: 0, phase: 0, turn: 0, accel: 0, kick: null, kickT: 0, trapT: 9, hasBall: false, charge: 0, alert: 0, cheer: 0, pose: 0 };

/** Phòng chụp: dựng ảnh chân dung nền trong suốt từ chính mô hình 3D, dùng cho bảng tên, thẻ và trang kỷ yếu. */
export class Studio {
  private readonly r: THREE.WebGLRenderer; private readonly scene = new THREE.Scene(); private readonly cam = new THREE.PerspectiveCamera(17, 1, 0.2, 10); private target: THREE.WebGLRenderTarget | null = null; private buf = new Uint8Array(0); private readonly hats = new Map<GearId, Gear>();
  /** Bản đồ bóng trống: lúc chụp có thể chưa có bóng của sân. */ private blank: THREE.WebGLRenderTarget | null = null;
  constructor(r: THREE.WebGLRenderer) { this.r = r; }

  /** Chụp ba nét mặt. Nhân vật chưa vào sân, nên đổi dáng thoải mái rồi trả lại như cũ. */
  shoot(h: Hero, px: number, gear: GearId | null, list: readonly Mien[] = ['plain', 'win', 'lose']): Faces {
    const S = px * 2, home = h.root.parent, { r, cam, scene } = this, an = new Animator(1), look = new THREE.Vector3(-0.5, 1.62, 4), ball = new THREE.Vector3(0.4, 0.13, 0.6), M = new THREE.Matrix4(), c = new THREE.Vector3();
    if (this.target?.width !== S) { this.target?.dispose(); this.target = new THREE.WebGLRenderTarget(S, S, { generateMipmaps: false }); this.buf = new Uint8Array(S * S * 4); }
    const vis = h.root.visible, pos = h.root.position.clone(), rot = h.root.rotation.y; h.root.visible = true; h.root.position.set(0, 0, 0); h.root.rotation.y = 0; for (let i = 0; i < 16; i++) an.update(h, STAND, look, ball, 1 / 30); h.setLevel(0); h.root.updateMatrixWorld(true); scene.add(h.root);
    h.crown(M); c.setFromMatrixPosition(M); let hat: Gear | null = null; if (gear) { hat = this.hats.get(gear) ?? new Gear(gear, 1); this.hats.set(gear, hat); hat.begin(); hat.add(M); hat.end(); scene.add(hat.group); }
    // Khung hình theo chỏm tóc: tóc càng cao thì lùi máy ra một chút
    const top = Math.min(0.29, Math.max(0.17, h.peak - h.u.uCrown.value.y) + (gear === 'nonla' ? 0.02 : 0)) + 0.035, low = -0.205, a = -0.42, d = (top - low) / 2 / Math.tan((cam.fov * Math.PI) / 360), y = c.y + (top + low) / 2;
    cam.position.set(c.x + Math.sin(a) * d, y + 0.04, c.z + Math.cos(a) * d); cam.lookAt(c.x + 0.004, y, c.z); cam.updateMatrixWorld(true);
    const keep = { key: light.uKey.value.clone(), self: light.uSelf.value, res: light.uRes.value.clone(), t: r.getRenderTarget(), alpha: r.getClearAlpha(), col: r.getClearColor(new THREE.Color()), auto: r.autoClear, a: light.uShadowMap.value, b: light.uFixedMap.value, on: light.uShadowOn.value };
    if (!this.blank) { this.blank = depthTarget(4); r.setRenderTarget(this.blank); r.clear(true, true, false); } light.uShadowMap.value = light.uFixedMap.value = this.blank.depthTexture; light.uShadowOn.value = 0;
    light.uKey.value.set(-0.72, 0.55, 0.6).normalize(); light.uSelf.value = 0; light.uRes.value.set(S * 0.62, S * 0.62); r.autoClear = true; r.setClearColor(0, 0);
    const out = {} as Faces; for (const m of list) { h.setExpr(EXPR[m]); h.tick(0); r.setRenderTarget(this.target); r.clear(); r.render(scene, cam); r.readRenderTargetPixels(this.target!, 0, 0, S, S, this.buf); out[m] = this.develop(S, px); }
    r.setRenderTarget(keep.t); r.setClearColor(keep.col, keep.alpha); r.autoClear = keep.auto; light.uKey.value.copy(keep.key); light.uSelf.value = keep.self; light.uRes.value.copy(keep.res); light.uShadowMap.value = keep.a; light.uFixedMap.value = keep.b; light.uShadowOn.value = keep.on;
    h.setExpr('neutral'); h.tick(0); scene.remove(h.root); if (hat) scene.remove(hat.group); if (home) home.add(h.root); h.root.visible = vis; h.root.position.copy(pos); h.root.rotation.y = rot; return out;
  }

  private develop(S: number, px: number): HTMLCanvasElement {
    const a = document.createElement('canvas'); a.width = a.height = S; const g = a.getContext('2d')!, im = g.createImageData(S, S); for (let y = 0; y < S; y++) im.data.set(this.buf.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4); g.putImageData(im, 0, 0);
    const b = document.createElement('canvas'); b.width = b.height = px; const q = b.getContext('2d')!; q.imageSmoothingQuality = 'high'; q.drawImage(a, 0, 0, px, px); return b;
  }
}

/** Chép chân dung vào một khung trên giao diện. */
export function paintFace(to: HTMLCanvasElement, from: HTMLCanvasElement | null | undefined): void { const g = to.getContext('2d')!; if (from && to.width !== from.width) to.width = to.height = from.width; g.clearRect(0, 0, to.width, to.height); if (from) g.drawImage(from, 0, 0); }
