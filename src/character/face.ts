import * as THREE from 'three';
import type { RGB } from './loft.ts';
import type { Look } from './look.ts';

export const EXPR = ['neutral', 'focus', 'shout', 'happy', 'blink', 'sad'] as const;
export type Expr = (typeof EXPR)[number];

/** Bố cục ảnh dán của một nhân vật: nửa trên là thân áo trải tròn, nửa dưới là 3 x 2 ô biểu cảm. */
export const ATLAS = { shirtH: 0.5, cols: 3, rows: 2 };

const css = (c: RGB, k = 1) => `rgb(${c.map((x) => Math.round(Math.min(1, x * k) * 255)).join(' ')})`;

export function drawAtlas(look: Look, size: number): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d')!;
  g.clearRect(0, 0, size, size);
  drawShirt(g, look, size, size * ATLAS.shirtH);
  const cw = size / ATLAS.cols, ch = (size * (1 - ATLAS.shirtH)) / ATLAS.rows;
  EXPR.forEach((e, i) => {
    const x = (i % ATLAS.cols) * cw, y = size * ATLAS.shirtH + Math.floor(i / ATLAS.cols) * ch;
    g.save();
    g.beginPath(); g.rect(x + 1, y + 1, cw - 2, ch - 2); g.clip();
    // Đơn vị vẽ: xentimét trên mặt trải phẳng, gốc ở cằm, y hướng lên. Ô rộng 41 cm, cao 26,2 cm.
    g.translate(x + cw / 2, y + ch); g.scale(cw / 41, -ch / 26.2);
    drawFace(g, look, e);
    g.restore();
  });
  const t = new THREE.CanvasTexture(cv);
  t.flipY = false; t.premultiplyAlpha = true; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4;
  t.wrapS = THREE.ClampToEdgeWrapping;
  return t;
}

type G = CanvasRenderingContext2D;

function drawFace(g: G, look: Look, e: Expr): void {
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (look.sunburn) {
    const r = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    r.addColorStop(0, 'rgb(214 78 58 / .34)'); r.addColorStop(0.6, 'rgb(214 78 58 / .2)'); r.addColorStop(1, 'rgb(214 78 58 / 0)');
    g.save(); g.translate(0, 10.1); g.scale(11.5, 2.1); g.fillStyle = r; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore();
  }
  for (const s of [1, -1] as const) {
    // Tóc Vũ che mắt trái; vẫn vẽ mắt để khi gió thổi lộ ra
    g.save(); g.translate(s * 5.9, 12.3); g.scale(s, 1); eye(g, look, e); g.restore();
    g.save(); g.translate(s * 5.9, 12.3); g.scale(s, 1); brow(g, look, e); g.restore();
  }
  mouth(g, look, e);
}

function eye(g: G, look: Look, e: Expr): void {
  const ink = '#241a24', k = look.eyeSize;
  g.rotate(look.eyeTilt); g.scale(k, k);
  if (e === 'happy' || e === 'blink') {
    const up = e === 'happy' ? 1 : -0.7;
    g.beginPath(); g.moveTo(-2.5, -0.5); g.quadraticCurveTo(0.2, -0.5 + 3.1 * up, 2.9, -0.35);
    g.quadraticCurveTo(0.2, -0.5 + 2.0 * up, -2.5, -0.5); g.closePath();
    g.fillStyle = ink; g.fill(); g.strokeStyle = ink; g.lineWidth = 0.42; g.stroke();
    if (e === 'blink') { g.lineWidth = 0.3; g.beginPath(); g.moveTo(2.4, -0.7); g.lineTo(3.3, -1.2); g.stroke(); }
    return;
  }
  const open = e === 'focus' ? 0.74 : e === 'shout' ? 1.08 : e === 'sad' ? 0.82 : 1;
  const T = 2.35 * open, L = -2.05;
  const shape = () => {
    g.beginPath(); g.moveTo(-2.55, -0.55);
    g.bezierCurveTo(-1.9, T * 0.95, 0.4, T * 1.3, 2.35, T * 0.62);
    g.bezierCurveTo(3.0, 0.2, 2.7, -1.1, 1.7, L);
    g.bezierCurveTo(0.3, L - 0.45, -1.9, L * 0.8, -2.55, -0.55); g.closePath();
  };
  g.save(); shape(); g.fillStyle = '#fffaf3'; g.fill(); g.clip();
  // Tròng mắt
  const small = e === 'shout' ? 0.86 : 1, ix = 0.1, iy = -0.05;
  const gr = g.createLinearGradient(0, iy + 2.1, 0, iy - 2.1);
  gr.addColorStop(0, '#120d18'); gr.addColorStop(0.35, look.iris); gr.addColorStop(1, look.iris);
  g.fillStyle = '#1a1220'; g.beginPath(); g.ellipse(ix, iy, 1.78 * small, 2.2 * small, 0, 0, 7); g.fill();
  g.fillStyle = gr; g.beginPath(); g.ellipse(ix, iy, 1.52 * small, 1.95 * small, 0, 0, 7); g.fill();
  g.globalAlpha = 0.55; g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(ix + 0.15, iy - 1.25 * small, 0.95 * small, 0.5 * small, 0, 0, 7); g.fill(); g.globalAlpha = 1;
  g.fillStyle = '#120d18'; g.beginPath(); g.ellipse(ix, iy + 0.05, 0.66 * small, 0.98 * small, 0, 0, 7); g.fill();
  // Bóng mi trên
  g.fillStyle = 'rgb(60 40 90 / .32)'; g.beginPath(); g.ellipse(0, T + 0.25, 3.6, 1.35, 0.05, 0, 7); g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath(); g.ellipse(ix - 0.62, iy + 0.92, 0.58, 0.68, 0.3, 0, 7); g.fill();
  g.beginPath(); g.ellipse(ix + 0.72, iy - 0.75, 0.27, 0.3, 0, 0, 7); g.fill();
  g.restore();
  // Mí trên đậm, vuốt ra đuôi
  g.fillStyle = ink; g.beginPath(); g.moveTo(-2.85, -0.75);
  g.bezierCurveTo(-2.0, T * 1.08, 0.4, T * 1.5, 2.45, T * 0.86);
  g.lineTo(3.45, T * 0.86 + 0.35);
  g.bezierCurveTo(3.2, T * 0.3, 2.9, 0.1, 2.75, -0.5);
  g.bezierCurveTo(2.6, T * 0.34, 2.2, T * 0.5, 1.6, T * 0.68);
  g.bezierCurveTo(0.2, T * 1.02, -1.7, T * 0.82, -2.55, -0.5); g.closePath(); g.fill();
  g.strokeStyle = ink; g.lineWidth = 0.22; g.globalAlpha = 0.75;
  g.beginPath(); g.moveTo(0.2, L - 0.32); g.quadraticCurveTo(1.5, L - 0.2, 2.35, -1.25); g.stroke();
  g.globalAlpha = 0.4; g.lineWidth = 0.24; g.beginPath(); g.moveTo(-1.7, T + 0.75); g.quadraticCurveTo(0.4, T + 1.65, 2.7, T + 0.35); g.stroke();
  g.globalAlpha = 1;
}

function brow(g: G, look: Look, e: Expr): void {
  const [dy, rot] = { neutral: [0, 0.04], focus: [-1.15, 0.3], shout: [0.25, 0.26], happy: [0.75, -0.06], blink: [0, 0.04], sad: [0.25, -0.34] }[e] as [number, number];
  const b = 0.72 * look.browSize;
  g.translate(0.2, 4.55 + dy); g.rotate(rot + look.eyeTilt);
  g.fillStyle = look.brow; g.beginPath();
  g.moveTo(-2.9, -b * 0.9); g.bezierCurveTo(-1.5, b * 0.6, 0.8, b * 1.5, 3.4, b * 0.1);
  g.bezierCurveTo(1.0, b * 0.2, -1.2, -b * 0.8, -2.6, -b * 2.1); g.closePath(); g.fill();
}

function mouth(g: G, look: Look, e: Expr): void {
  const ink = '#5a2226', y = 5.0;
  g.strokeStyle = ink; g.lineWidth = 0.42;
  if (e === 'shout' || e === 'happy') {
    const w = e === 'shout' ? 2.5 : 2.9, h = e === 'shout' ? 3.3 : 2.35;
    const shape = () => {
      g.beginPath(); g.moveTo(-w, y + 1); g.quadraticCurveTo(0, y + (e === 'shout' ? 1.75 : 0.65), w, y + 1);
      g.bezierCurveTo(w * 0.95, y + 1 - h * 1.05, -w * 0.95, y + 1 - h * 1.05, -w, y + 1); g.closePath();
    };
    g.save(); shape(); g.fillStyle = '#7a1f2b'; g.fill(); g.clip();
    g.fillStyle = '#ee7a72'; g.beginPath(); g.ellipse(0, y + 1 - h * 0.86, w * 0.62, h * 0.36, 0, 0, 7); g.fill();
    g.fillStyle = '#ffffff'; g.fillRect(-w, y + 0.42, w * 2, 1.6);
    g.restore(); shape(); g.stroke();
    return;
  }
  g.beginPath();
  if (e === 'focus') { g.moveTo(-2.1, y - 0.15); g.quadraticCurveTo(0, y + 0.45, 2.1, y - 0.22); }
  else if (e === 'sad') { g.moveTo(-1.7, y - 0.35); g.quadraticCurveTo(-0.7, y + 0.6, 0.1, y); g.quadraticCurveTo(0.9, y - 0.5, 1.7, y - 0.2); }
  else { g.moveTo(-2.1, y + 0.1); g.quadraticCurveTo(0.4, y - 0.75, 2.6, y + 0.62); }
  g.stroke();
  g.globalAlpha = 0.28; g.lineWidth = 0.3; g.beginPath(); g.moveTo(-0.7, y - 1.25); g.quadraticCurveTo(0, y - 1.5, 0.7, y - 1.25); g.stroke(); g.globalAlpha = 1;
  void look;
}

function drawShirt(g: G, look: Look, w: number, h: number): void {
  const k = look.kit;
  g.save(); g.beginPath(); g.rect(0, 0, w, h - 2); g.clip(); g.scale(w / 100, h / 50);
  g.fillStyle = css(k.shirt); g.fillRect(0, 0, 100, 50);
  // Cột 25 là giữa lưng, cột 75 là giữa ngực
  if (k.pattern === 'wave') {
    const wave = (y: number, a: number, t: number, c: string) => {
      g.fillStyle = c; g.beginPath();
      for (let x = 0; x <= 100; x += 1) g.lineTo(x, y + Math.sin((x / 100) * Math.PI * 12) * a);
      for (let x = 100; x >= 0; x -= 1) g.lineTo(x, y + t + Math.sin((x / 100) * Math.PI * 12 + 0.5) * a);
      g.closePath(); g.fill();
    };
    wave(36.5, 1.5, 3.4, css(k.trim)); wave(40.8, 1.5, 12, css(k.sleeve));
  } else if (k.pattern === 'rail') {
    g.fillStyle = css(k.sleeve);
    for (const c of [25, 75]) { g.beginPath(); g.moveTo(c - 14, 50); g.lineTo(c - 6, 50); g.lineTo(c + 13, 0); g.lineTo(c + 5, 0); g.closePath(); g.fill(); }
    g.fillStyle = css(k.trim);
    for (const c of [25, 75]) { g.beginPath(); g.moveTo(c - 5, 50); g.lineTo(c - 3, 50); g.lineTo(c + 16, 0); g.lineTo(c + 14, 0); g.closePath(); g.fill(); }
  } else if (k.pattern === 'keeper') {
    g.fillStyle = css(k.trim);
    for (let y = 30; y < 50; y += 5) g.fillRect(0, y, 100, 1.6);
  }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const text = (s: string, x: number, y: number, size: number, stretch = 1, edge = 0.16) => {
    g.save(); g.translate(x, y); g.scale(stretch, 1);
    g.font = `400 ${size}px "Dela Gothic One", "Arial Black", sans-serif`;
    g.lineWidth = size * edge; g.strokeStyle = k.numberEdge; g.strokeText(s, 0, 0);
    g.fillStyle = k.number; g.fillText(s, 0, 0); g.restore();
  };
  text(String(look.number), 25, 23.5, 21, 0.86);
  if (look.name) text(look.name.toUpperCase(), 25, 9.2, 4.6, 0.86);
  text(k.word, 75, 21.5, 5.1, 0.8);
  text(String(look.number), 69.3, 13.6, 5.2, 0.86);
  // Huy hiệu mỏ neo trên ngực trái người mặc
  g.translate(11.4, 0);
  g.fillStyle = k.numberEdge; g.beginPath(); g.moveTo(66.6, 10.6); g.lineTo(72, 10.6); g.lineTo(72, 14.4); g.quadraticCurveTo(71.6, 16.6, 69.3, 17.6); g.quadraticCurveTo(67, 16.6, 66.6, 14.4); g.closePath(); g.fill();
  g.strokeStyle = k.number; g.lineWidth = 0.5; g.beginPath(); g.moveTo(69.3, 11.6); g.lineTo(69.3, 16); g.moveTo(67.7, 14); g.quadraticCurveTo(68, 16.1, 69.3, 16.1); g.quadraticCurveTo(70.6, 16.1, 70.9, 14); g.moveTo(68.3, 12.6); g.lineTo(70.3, 12.6); g.stroke();
  g.restore();
}
