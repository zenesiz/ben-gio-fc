import * as THREE from 'three';
import { makeRng } from '../sim/math.ts';

/** Vẽ một ảnh bằng mã. Lặp được theo hai chiều nếu hàm vẽ tôn trọng phép quấn. */
export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, o: { repeat?: boolean; aniso?: number; mip?: boolean; premul?: boolean } = {}): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace;
  if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = o.aniso ?? 1;
  t.premultiplyAlpha = o.premul ?? false;
  if (o.mip === false) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
  return t;
}

/** Nhiễu mịn lặp khít, bốn tầng độc lập trong bốn kênh màu. */
export function noiseTexture(size = 256, seed = 3): THREE.DataTexture {
  const rng = makeRng(seed), data = new Uint8Array(size * size * 4);
  for (let ch = 0; ch < 4; ch++) {
    const f = new Float32Array(size * size); let amp = 1, sum = 0;
    for (const cells of [4 << (ch & 1), 8 << (ch & 1), 16 << (ch & 1), 32 << (ch & 1)]) {
      const g = Float32Array.from({ length: cells * cells }, () => rng());
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const u = (x / size) * cells, v = (y / size) * cells, i = Math.floor(u), j = Math.floor(v);
        let a = u - i, b = v - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
        const q = (p: number, r: number) => g[(p % cells) + (r % cells) * cells]!;
        f[y * size + x]! += amp * ((q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b);
      }
      sum += amp; amp *= 0.5;
    }
    for (let i = 0; i < f.length; i++) data[i * 4 + ch] = Math.max(0, Math.min(255, ((f[i]! / sum - 0.5) * 1.9 + 0.5) * 255));
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

/** Vân cỏ: hàng nghìn nét cọ ngắn sáng tối, lặp khít. Kênh đỏ là độ sáng, xanh lá là nét ngọn cỏ. */
export function grassTexture(size = 512): THREE.CanvasTexture {
  return canvasTexture(size, size, (g) => {
    const rng = makeRng(11);
    g.fillStyle = 'rgb(128 0 0)'; g.fillRect(0, 0, size, size);
    g.lineCap = 'round';
    for (let i = 0; i < 5200; i++) {
      const x = rng() * size, y = rng() * size, l = 7 + rng() * 15, a = -Math.PI / 2 + (rng() - 0.5) * 1.1, v = Math.round(128 + (rng() - 0.5) * 120), tip = rng() < 0.12 ? 255 : 0;
      g.strokeStyle = `rgb(${v} ${tip} 0)`; g.lineWidth = 1.2 + rng() * 2.2;
      for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
        const px = x + ox, py = y + oy;
        if (px < -30 || px > size + 30 || py < -30 || py > size + 30) continue;
        g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + Math.cos(a) * l * 0.5, py + Math.sin(a) * l * 0.6, px + Math.cos(a) * l + (rng() - 0.5) * 2, py + Math.sin(a) * l); g.stroke();
      }
    }
  }, { repeat: true, aniso: 8 });
}

/** Vật liệu dán ảnh có nền trong suốt đã nhân sẵn alpha: mép mềm không bị viền xám. */
export function decalMaterial(map: THREE.Texture, opacity = 1, side: THREE.Side = THREE.DoubleSide): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    map, side, transparent: true, depthWrite: false, toneMapped: false, fog: false, opacity, color: new THREE.Color(opacity, opacity, opacity),
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
}
