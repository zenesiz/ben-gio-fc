import * as THREE from 'three';
import { BALL_R } from '../sim/constants.ts';
import { clamp01 } from '../sim/math.ts';
import type { Ball } from '../sim/types.ts';
import { LAYER } from '../character/character.ts';
import { casterMaterial, light, LIGHT, SHADOW } from './toon.ts';

const N = 18;

/** Quả bóng, viền mực, vệt bay và vòng tròn báo điểm rơi. */
export class BallView {
  readonly group = new THREE.Group();
  readonly pos = new THREE.Vector3();
  private readonly mesh: THREE.Mesh;
  private readonly parts: THREE.Mesh[] = [];
  private readonly spin = new THREE.Quaternion();
  private readonly trail: THREE.Mesh;
  private readonly hist: THREE.Vector3[] = [];
  private readonly marker: THREE.Mesh;
  private heat = 0;
  hot = false;

  constructor() {
    const geo = new THREE.IcosahedronGeometry(1, 4);
    const phi = (1 + Math.sqrt(5)) / 2, v = new THREE.Vector3(), dirs: string[] = [];
    for (const [a, b] of [[1, phi], [-1, phi], [1, -phi], [-1, -phi]] as const) for (const p of [[0, a, b], [a, b, 0], [b, 0, a]] as const) { v.set(p[0], p[1], p[2]).normalize(); dirs.push(`vec3(${v.x.toFixed(5)}, ${v.y.toFixed(5)}, ${v.z.toFixed(5)})`); }
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...light },
      vertexShader: /* glsl */ `
uniform mat4 uShadowMat, uFixedMat; varying vec3 vO, vN, vV, vShadow, vFixed;
void main() { vO = position; vec4 w = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); vV = cameraPosition - w.xyz;
  vShadow = (uShadowMat * vec4(w.xyz + vN * .05, 1.)).xyz; vFixed = (uFixedMat * vec4(w.xyz + vN * .1, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
${LIGHT}
${SHADOW}
varying vec3 vO, vN, vV;
const vec3 D[12] = vec3[12](${dirs.join(', ')});
void main() {
  vec3 o = normalize(vO); float a = -1., b = -1.;
  for (int i = 0; i < 12; i++) { float d = dot(o, D[i]); if (d > a) { b = a; a = d; } else if (d > b) b = d; }
  float f = fwidth(a) + .002, g = fwidth(a - b) + .003;
  vec3 c = vec3(1., .985, .950);
  c = mix(c, vec3(.36, .33, .42), smoothstep(.030 + g, .030 - g, a - b) * .8);
  c = mix(c, vec3(.95, .38, .24), smoothstep(.925 - f, .925 + f, a));
  c = mix(c, vec3(.12, .22, .38), smoothstep(.972 - f, .972 + f, a));
  gl_FragColor = vec4(haze(toon(c, normalize(vN), sunlit(), .0), length(vV)), 1.);
}`,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    const ink = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      side: THREE.BackSide, uniforms: { uRes: light.uRes },
      vertexShader: `uniform vec2 uRes; void main() { vec4 c = projectionMatrix * modelViewMatrix * vec4(position, 1.); vec2 n = normalize((mat3(modelViewMatrix) * normal).xy * uRes.yy + 1e-5); c.xy += n * 4.4 / uRes * c.w; gl_Position = c; }`,
      fragmentShader: `void main() { gl_FragColor = vec4(.17, .11, .22, 1.); }`,
    }));
    const cast = new THREE.Mesh(geo, casterMaterial()); cast.layers.set(LAYER.caster);
    this.parts.push(this.mesh, ink, cast);
    for (const m of this.parts) { m.matrixAutoUpdate = false; m.frustumCulled = false; this.group.add(m); }

    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    tg.setAttribute('aT', new THREE.BufferAttribute(Float32Array.from({ length: N * 2 }, (_, i) => Math.floor(i / 2) / (N - 1)), 1));
    const ix: number[] = []; for (let i = 0; i < N - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2); tg.setIndex(ix);
    this.trail = new THREE.Mesh(tg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uA: { value: 0 }, uHot: { value: 0 } },
      vertexShader: `attribute float aT; varying float vT; void main() { vT = aT; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform float uA, uHot; varying float vT; void main() { vec3 c = mix(vec3(1., .98, .92), mix(vec3(1., .80, .30), vec3(.98, .36, .20), vT), uHot); gl_FragColor = vec4(c, (1. - vT) * uA); }`,
    }));
    this.trail.frustumCulled = false; this.trail.renderOrder = 4; this.group.add(this.trail);

    this.marker = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.27, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x23303a, transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false }));
    this.marker.position.y = 0.02; this.marker.renderOrder = 1; this.group.add(this.marker);
  }

  /** Bóng vừa nhảy chỗ: bỏ vệt bay cũ. */
  jump(x: number, y: number, z: number): void { for (const h of this.hist) h.set(x, y, z); this.heat = 0; }
  update(b: Ball, x: number, y: number, z: number, cam: THREE.Camera, dt: number): void {
    this.pos.set(x, y, z);
    const w = Math.hypot(b.sx, b.sy, b.sz);
    if (w > 0.01) this.spin.premultiply(Q.setFromAxisAngle(V.set(b.sx / w, b.sy / w, b.sz / w), Math.min(w, 70) * dt)).normalize();
    // Bóng nhanh thì méo dọc theo hướng bay
    const v = Math.hypot(b.vx, b.vy, b.vz), s = 1 + clamp01((v - 13) / 24) * 0.42;
    M.makeRotationFromQuaternion(this.spin);
    if (s > 1.01) {
      Q.setFromUnitVectors(V.set(1, 0, 0), W.set(b.vx / v, b.vy / v, b.vz / v));
      M.premultiply(A.makeRotationFromQuaternion(Q.invert())).premultiply(A.makeScale(s, 1 / Math.sqrt(s), 1 / Math.sqrt(s))).premultiply(A.makeRotationFromQuaternion(Q.invert()));
    }
    M.premultiply(A.makeScale(BALL_R, BALL_R, BALL_R)).setPosition(x, y, z);
    for (const m of this.parts) { m.matrix.copy(M); m.matrixWorldNeedsUpdate = true; }

    this.heat += ((b.owner < 0 && v > 13 ? clamp01((v - 13) / 10) : 0) - this.heat) * Math.min(1, dt * (v > 13 ? 14 : 5));
    if (this.hist.length === 0) for (let i = 0; i < N; i++) this.hist.push(new THREE.Vector3(x, y, z));
    if (dt > 0) { const last = this.hist.pop()!; last.set(x, y, z); this.hist.unshift(last); if (b.owner >= 0) for (const h of this.hist) h.set(x, y, z); }
    const u = (this.trail.material as THREE.ShaderMaterial).uniforms; u.uA!.value = this.heat * 0.72; u.uHot!.value = this.hot ? 1 : 0;
    this.trail.visible = this.heat > 0.02;
    if (this.trail.visible) {
      const p = this.trail.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < N; i++) {
        const h = this.hist[i]!, q = this.hist[Math.min(N - 1, i + 1)]!, r = this.hist[Math.max(0, i - 1)]!;
        V.subVectors(r, q); W.subVectors(cam.position, h); V.cross(W); if (V.lengthSq() < 1e-10) V.set(0, 1, 0); V.normalize().multiplyScalar(BALL_R * 1.02 * (1 - i / N));
        p.setXYZ(i * 2, h.x + V.x, h.y + V.y, h.z + V.z); p.setXYZ(i * 2 + 1, h.x - V.x, h.y - V.y, h.z - V.z);
      }
      p.needsUpdate = true;
    }
    this.marker.visible = y > 0.55 && z > -46;
    if (this.marker.visible) { this.marker.position.set(x, 0.02, z); const k = 0.8 + Math.min(3, y) * 0.22; this.marker.scale.set(k, 1, k); (this.marker.material as THREE.MeshBasicMaterial).opacity = 0.42 - Math.min(0.24, y * 0.05); }
  }
}
const V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), A = new THREE.Matrix4();
