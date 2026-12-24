import * as THREE from 'three';
import { animeCaster, animeMaterial, animeOutline, type AnimeUniforms } from '../render/anime.ts';
import type { Actor } from './actor.ts';
import type { Expr } from './face.ts';
import { join, type Level, type Piece } from './mesh.ts';
import { BONES, rigFromBind, type Build, type Rig } from './rig.ts';

/** Nhân vật ghép từ một thân và một đầu dựng trong VRoid. */
export class Hero implements Actor {
  readonly root = new THREE.Group();
  readonly rig: Rig;
  readonly body: THREE.Mesh;
  readonly outline: THREE.Mesh;
  readonly caster: THREE.Mesh;
  readonly u: AnimeUniforms;
  readonly triangles: number;
  readonly lods: THREE.BufferGeometry[];
  readonly pieces: Piece[];
  /** Đỉnh cao nhất của tóc và đồ đội đầu ở dáng gốc. */
  readonly peak: number;
  private readonly rest: Float32Array;
  private readonly live: { at: number; piece: Piece; cur: Float32Array } | null = null;
  private readonly position: THREE.BufferAttribute;
  private expr: Expr = 'neutral';
  private shown: Expr = 'neutral';
  private settled = true;

  /** Mảnh đầu tiên là thân; các mảnh sau là mặt, tóc, phụ kiện. */
  constructor(pieces: Piece[], kit: THREE.Texture, face: THREE.Texture, build: Build = { height: 1, width: 1, belly: 0, shoulders: 1 }, headScale = 1) {
    const body = pieces[0]!;
    this.rig = rigFromBind(body.joints, build, headScale);
    this.pieces = pieces;
    this.lods = join(pieces);
    const geo = this.lods[0]!;
    this.triangles = geo.index!.count / 3;
    this.position = geo.attributes.position as THREE.BufferAttribute;
    this.rest = (this.position.array as Float32Array).slice();
    let peak = 1.76; for (const p of pieces.slice(1)) for (let i = 0; i < p.n; i++) if (p.bone[i * 4] === 4 && p.pos[i * 3 + 1]! > peak) peak = p.pos[i * 3 + 1]!; this.peak = peak;
    let at = 0; for (const p of pieces) { if (p.live.length) { this.live = { at, piece: p, cur: new Float32Array(p.live.length * 3) }; break; } at += p.n; }
    this.u = { uBones: { value: new Float32Array(BONES * 12) }, uSway: { value: new THREE.Vector3() }, uKit: { value: kit }, uHead: { value: face }, uFlash: { value: 0 }, uCrown: { value: new THREE.Vector3(body.joints[4]![0], body.joints[4]![1]! + 0.1, body.joints[4]![2]! + 0.012) }, uHairTint: { value: new THREE.Vector3(1, 1, 1) }, uSkinTint: { value: new THREE.Vector3(1, 1, 1) }, uOwn: { value: 0 }, uSoot: { value: 0 }, uFringe: { value: null }, uHairA: { value: new THREE.Vector3() }, uHairB: { value: new THREE.Vector3() }, uCap: { value: new THREE.Vector3() }, uIris: { value: new THREE.Vector3() } };
    this.body = new THREE.Mesh(geo, animeMaterial(this.u));
    this.outline = new THREE.Mesh(geo, animeOutline(this.u));
    this.caster = new THREE.Mesh(this.lods[2]!, animeCaster(this.u));
    this.outline.renderOrder = 1; this.caster.layers.set(1);
    this.root.add(this.body, this.outline, this.caster);
    for (let i = 0; i < BONES; i++) this.u.uBones.value.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], i * 12);
  }

  private level: Level = 0;
  setLevel(l: Level): void { if (l === this.level) return; this.level = l; this.body.geometry = this.outline.geometry = this.lods[l]!; }

  /** Chọn mức chi tiết theo chiều cao thật trên màn hình (điểm ảnh), có khoảng đệm để không nhấp nháy ở ranh giới. */
  fit(cam: THREE.PerspectiveCamera, height: number, star: boolean): void {
    const d = cam.position.distanceTo(this.root.position), px = (1.7 / Math.max(0.3, d)) * (height / 2) * cam.projectionMatrix.elements[5]!, k = this.level;
    const near = star ? 70 : 170, far = star ? 0 : 58;
    this.setLevel(px > near * (k === 0 ? 0.88 : 1.1) ? 0 : px > far * (k === 2 ? 1.1 : 0.9) ? 1 : 2);
  }

  setExpr(e: Expr): void { this.expr = e; }

  /** Nét mặt trượt sang biểu cảm mới trong khoảng một phần mười giây; mặt đứng yên thì không tốn gì. */
  tick(dt: number): void {
    if (!this.live || (this.expr === this.shown && this.settled)) return;
    const { at, piece, cur } = this.live, x = piece.expr[this.expr], L = piece.live, p = this.position.array as Float32Array;
    const k = this.expr === this.shown || dt <= 0 ? 1 : 1 - Math.exp(-dt * 26); let far = 0;
    for (let i = 0; i < cur.length; i++) { const d = (x ? x[i]! : 0) - cur[i]!; cur[i]! += d * k; const a = Math.abs(d); if (a > far) far = a; }
    for (let i = 0; i < L.length; i++) { const v = (at + L[i]!) * 3; for (let c = 0; c < 3; c++) p[v + c] = this.rest[v + c]! + cur[i * 3 + c]!; }
    this.settled = far < 0.0004; if (this.settled) this.shown = this.expr;
    this.position.needsUpdate = true;
  }

  dispose(): void { for (const g of this.lods) g.dispose(); for (const m of [this.body, this.outline, this.caster]) (m.material as THREE.Material).dispose(); for (const t of [this.u.uKit.value, this.u.uFringe.value]) (t?.userData.target as THREE.WebGLRenderTarget | undefined)?.dispose(); }
  /** Ma trận đưa vật gắn trên đầu (gốc là tâm đầu) ra thế giới, sau khi động tác của khung hình đã tính xong. */
  crown(out: THREE.Matrix4): THREE.Matrix4 { const b = this.u.uBones.value, k = 48, c = this.u.uCrown.value; out.set(b[k]!, b[k + 1]!, b[k + 2]!, b[k + 3]!, b[k + 4]!, b[k + 5]!, b[k + 6]!, b[k + 7]!, b[k + 8]!, b[k + 9]!, b[k + 10]!, b[k + 11]!, 0, 0, 0, 1); T.makeTranslation(c.x, c.y, c.z); out.multiply(T); this.root.updateMatrix(); return out.premultiply(this.root.matrix); }
}
const T = new THREE.Matrix4();
