import * as THREE from 'three';
import { bit, solid } from './gagProps.ts';

/** Mốc chỉ đường của bài nhập môn: vòng sáng trên cỏ kèm mũi tên nhún nhảy, hoặc chỉ mũi tên trên đầu một người. */
export class Beacon {
  readonly group = new THREE.Group(); private readonly ring: THREE.Mesh; private readonly arrow = new THREE.Group(); private readonly u = { uT: { value: 0 } };
  constructor() {
    const g = new THREE.PlaneGeometry(5, 5).rotateX(-Math.PI / 2);
    this.ring = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform float uT; varying vec2 vP; float ring(float r, float a, float w) { float f = fwidth(r) + .01; return smoothstep(a - w - f, a - w, r) * (1. - smoothstep(a + w, a + w + f, r)); } void main() { float r = length(vP), p = fract(uT * .9), k = ring(r, 1.5, .09) + ring(r, .4 + 1.9 * p, .05) * (1. - p) * .8 + (1. - smoothstep(0., 1.5, r)) * .22; gl_FragColor = vec4(mix(vec3(1., .77, .23), vec3(1., .97, .82), ring(r, 1.5, .03)), min(1., k)); }' }));
    this.ring.position.y = 0.025; this.ring.renderOrder = 2; this.arrow.add(solid([bit(new THREE.ConeGeometry(0.4, 0.56, 4), '#ffc53a', [0, 0.28, 0], [Math.PI, Math.PI / 4, 0]), bit(new THREE.BoxGeometry(0.24, 0.4, 0.24), '#ffc53a', [0, 0.74, 0], [0, Math.PI / 4, 0])]));
    this.group.add(this.ring, this.arrow); this.group.visible = false; this.group.traverse((o) => { o.frustumCulled = false; });
  }
  /** Có `ring` là đang chỉ một chỗ trên cỏ, không thì mũi tên lơ lửng trên đầu người. */
  set(at: { x: number; z: number; ring: boolean } | null, t: number): void { this.group.visible = at !== null; if (!at) return; this.u.uT.value = t; this.ring.visible = at.ring; this.group.position.set(at.x, 0, at.z); const b = Math.abs(Math.sin(t * 4.2)); this.arrow.position.y = (at.ring ? 1.5 : 2.12) + 0.42 * b; this.arrow.rotation.y = t * 2.2; this.arrow.scale.set(1.12, 1.12 * (0.86 + 0.14 * b), 1.12); }
}
