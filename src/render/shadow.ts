import * as THREE from 'three';
import { LAYER } from '../character/character.ts';
import { light } from './toon.ts';

const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

export function depthTarget(size: number): THREE.WebGLRenderTarget {
  const depth = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
  depth.compareFunction = THREE.LessEqualCompare;
  depth.minFilter = depth.magFilter = THREE.LinearFilter;
  return new THREE.WebGLRenderTarget(size, size, { depthTexture: depth, format: THREE.RedFormat, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
}

/**
 * Hai bản đồ bóng: một bản chụp một lần cho cảnh vật đứng yên, một bản vẽ lại mỗi khung hình
 * cho cầu thủ và bóng, chỉ phủ vùng quanh camera nên nét mà nhẹ.
 */
export class Shadows {
  private target: THREE.WebGLRenderTarget;
  private fixed: THREE.WebGLRenderTarget | null = null;
  private readonly cam = new THREE.OrthographicCamera(-24, 24, 18, -18, 1, 120);
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly at = new THREE.Vector3();
  size: number;
  on = true;

  constructor(size = 2048) {
    this.size = size;
    this.target = depthTarget(size);
    light.uShadowMap.value = this.target.depthTexture;
    light.uShadowTexel.value = 1 / size;
    this.cam.layers.set(LAYER.caster);
  }

  resize(size: number): void {
    if (size === this.size) return;
    this.target.dispose(); this.target = depthTarget(size); this.size = size;
    light.uShadowMap.value = this.target.depthTexture; light.uShadowTexel.value = 1 / size;
  }

  private aim(cam: THREE.OrthographicCamera, focus: THREE.Vector3, w: number, h: number, far: number, size: number): void {
    const sun = light.uSun.value;
    cam.left = -w / 2; cam.right = w / 2; cam.top = h / 2; cam.bottom = -h / 2; cam.near = 1; cam.far = far;
    this.right.set(0, 1, 0).cross(sun).normalize(); this.up.crossVectors(sun, this.right);
    // Bám theo lưới điểm ảnh của bản đồ để mép bóng không rung khi camera trôi
    const tx = w / size, ty = h / size, a = focus.dot(this.right), b = focus.dot(this.up);
    this.at.copy(focus).addScaledVector(this.right, Math.round(a / tx) * tx - a).addScaledVector(this.up, Math.round(b / ty) * ty - b);
    cam.position.copy(this.at).addScaledVector(sun, far / 2);
    cam.up.copy(this.up); cam.lookAt(this.at); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }

  private matrix(cam: THREE.OrthographicCamera, out: THREE.Matrix4): void {
    out.copy(BIAS).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    // Lùi độ sâu một chút để mặt nhận bóng không tự che chính nó
    out.elements[14]! -= 0.0009;
  }

  render(r: THREE.WebGLRenderer, scene: THREE.Scene, focus: THREE.Vector3, span: number): void {
    light.uShadowOn.value = this.on ? 1 : 0;
    if (!this.on) return;
    this.aim(this.cam, focus, span, span * 0.72, 110, this.size);
    this.matrix(this.cam, light.uShadowMat.value);
    this.draw(r, scene, this.cam, this.target);
  }

  /** Chụp bóng cảnh vật một lần khi nạp sân. */
  bake(r: THREE.WebGLRenderer, scene: THREE.Scene, layer: number, size = 2048): void {
    this.fixed ??= depthTarget(size);
    const cam = new THREE.OrthographicCamera(); cam.layers.set(layer);
    this.aim(cam, new THREE.Vector3(4, 0, 0), 190, 120, 260, size);
    this.matrix(cam, light.uFixedMat.value);
    this.draw(r, scene, cam, this.fixed);
    light.uFixedMap.value = this.fixed.depthTexture;
  }

  private draw(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera, t: THREE.WebGLRenderTarget): void {
    const bg = scene.background; scene.background = null;
    r.setRenderTarget(t); r.clear(true, true, false); r.render(scene, cam); r.setRenderTarget(null);
    scene.background = bg;
  }
}
