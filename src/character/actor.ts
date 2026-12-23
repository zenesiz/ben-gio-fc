import type * as THREE from 'three';
import type { Expr } from './face.ts';
import type { Rig } from './rig.ts';

/** Phần chung mà bộ động tác và trận đấu cần ở một cầu thủ, bất kể hình dựng bằng cách nào. */
export interface Actor {
  readonly root: THREE.Group;
  readonly rig: Rig;
  readonly outline: THREE.Mesh;
  readonly u: { uBones: { value: Float32Array }; uSway: { value: THREE.Vector3 }; uFlash: { value: number } };
  readonly triangles: number;
  setExpr(e: Expr): void;
  tick(dt: number): void;
  dispose(): void;
}
