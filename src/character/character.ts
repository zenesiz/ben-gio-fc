import * as THREE from 'three';
import { buildBody } from './body.ts';
import { ATLAS, drawAtlas, EXPR, type Expr } from './face.ts';
import type { Look } from './look.ts';
import { BONES, makeRig, type Rig } from './rig.ts';
import { casterMaterial, outlineMaterial, skinMaterial, type SkinUniforms } from '../render/toon.ts';

export const LAYER = { main: 0, caster: 1 } as const;

/** Một cầu thủ trên sân: một lưới da, một lưới viền mực, một lưới đổ bóng, dùng chung hình học và xương. */
export class Character {
  readonly root = new THREE.Group();
  readonly rig: Rig;
  readonly look: Look;
  readonly body: THREE.Mesh;
  readonly outline: THREE.Mesh;
  readonly caster: THREE.Mesh;
  readonly u: SkinUniforms;
  readonly triangles: number;

  constructor(look: Look, atlasSize = 512, detail = 1) {
    this.look = look;
    this.rig = makeRig(look.build);
    const geo = buildBody(look, this.rig, detail);
    this.triangles = geo.index!.count / 3;
    this.u = {
      uBones: { value: new Float32Array(BONES * 12) },
      uSway: { value: new THREE.Vector3() },
      uMap: { value: drawAtlas(look, atlasSize) },
      uFace: { value: new THREE.Vector2() },
      uFlash: { value: 0 },
    };
    this.body = new THREE.Mesh(geo, skinMaterial(this.u));
    this.outline = new THREE.Mesh(geo, outlineMaterial(this.u));
    this.caster = new THREE.Mesh(geo, casterMaterial(this.u));
    this.outline.renderOrder = 1;
    this.caster.layers.set(LAYER.caster);
    this.root.add(this.body, this.outline, this.caster);
    this.setExpr('neutral');
    this.bindPose();
  }

  setExpr(e: Expr): void {
    const i = EXPR.indexOf(e);
    this.u.uFace.value.set((i % ATLAS.cols) / ATLAS.cols, ATLAS.shirtH + (Math.floor(i / ATLAS.cols) * (1 - ATLAS.shirtH)) / ATLAS.rows);
  }

  tick(): void { /* biểu cảm bản cũ đổi ngay bằng ảnh */ }

  bindPose(): void {
    const b = this.u.uBones.value;
    for (let i = 0; i < BONES; i++) b.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], i * 12);
  }

  dispose(): void {
    this.body.geometry.dispose();
    this.u.uMap.value.dispose();
    for (const m of [this.body, this.outline, this.caster]) (m.material as THREE.Material).dispose();
  }
}
