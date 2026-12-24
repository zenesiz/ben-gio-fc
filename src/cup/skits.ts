import type * as THREE from 'three';
import type { Sound } from '../audio/audio.ts';
import type { Expr } from '../character/face.ts';
import type { GagView } from '../character/gags.ts';
import type { Emotes } from '../render/emotes.ts';
import type { Fx } from '../render/fx.ts';
import type { PropBox } from '../render/gagProps.ts';
import { clamp01, lerp, smooth, TAU } from '../sim/math.ts';

/** Tiểu phẩm của từng bài tập, diễn ở màn hình chính trong khoảng ba giây. */
export type SkitId = 'spd' | 'dri' | 'pas' | 'sht' | 'def' | 'gk' | 'sta' | 'learn';
export interface Skit { id: SkitId; t: number; say: string; said: boolean; /** Mốc âm thanh đã phát, để mỗi mốc chỉ kêu một lần. */ hit: number }
interface Kit { props: PropBox; fx: Fx; sound: Sound; emotes: Emotes; head: () => { x: number; y: number; z: number }; x: number; z: number; cam: THREE.Vector3; time: number }

const gag = (id: GagView['id'], t: number, dur: number): GagView => ({ id, t, dur, side: 1, seed: 0 });
/** Hải đang làm gì ở giây này của tiểu phẩm. */
export function skitPose(S: Skit): { gag: GagView | null; run: boolean; mood: Expr } {
  const t = S.t;
  switch (S.id) {
    case 'spd': return t < 1.9 ? { gag: null, run: true, mood: 'shout' } : { gag: gag('face', t - 1.9, 1.7), run: false, mood: 'blink' };
    case 'dri': return t < 1.6 ? { gag: gag('offer', t, 1.7), run: false, mood: 'focus' } : { gag: gag('slip', t - 1.6, 2.2), run: false, mood: 'shout' };
    case 'pas': return t < 0.7 ? { gag: gag('point', t, 0.8), run: false, mood: 'focus' } : { gag: gag('clap', t - 0.7, 2.2), run: false, mood: 'happy' };
    case 'sht': return t < 0.55 ? { gag: gag('fake', t, 0.55), run: false, mood: 'focus' } : t < 1.25 ? { gag: null, run: false, mood: 'happy' } : { gag: gag('bonk', t - 1.25, 1.7), run: false, mood: 'blink' };
    case 'def': return { gag: gag(t < 1.5 ? 'hush' : 'stand', t < 1.5 ? t : t - 1.5, t < 1.5 ? 1.6 : 1.7), run: false, mood: t < 1.5 ? 'focus' : 'shout' };
    case 'gk': return t < 1.1 ? { gag: gag('grope', t, 1.2), run: false, mood: 'shout' } : { gag: gag('bum', t - 1.1, 2), run: false, mood: 'sad' };
    case 'sta': return { gag: gag('cough', t, 3), run: false, mood: 'sad' };
    case 'learn': return { gag: gag('pose', t, 2.7), run: false, mood: 'happy' };
  }
}
/** Đạo cụ và tiếng động quanh Hải. Trả về true khi diễn xong. */
export function skitProps(S: Skit, dt: number, K: Kit): boolean {
  const { props, fx, sound: s, emotes, x, z } = K, t = S.t, d = Math.hypot(K.cam.x - x, K.cam.z - z) || 1, cx = (K.cam.x - x) / d, cz = (K.cam.z - z) / d, rx = cz, rz = -cx, at = (o: THREE.Object3D, right: number, y: number, near: number, size = 1): void => { o.position.set(x + rx * right + cx * near, y, z + rz * right + cz * near); o.rotation.set(0, Math.atan2(cx, cz), 0); o.scale.setScalar(size); };
  const once = (n: number, when: number, f: () => void): void => { if (t >= when && !(S.hit & (1 << n))) { S.hit |= 1 << n; f(); } }; void dt;
  switch (S.id) {
    case 'spd': {
      // Con Vện chạy vòng quanh, miệng ngậm chiếc dép
      const out = Math.max(0, t - 2), a = t * 3.6 + 0.2, u = Math.cos(a) * 0.95 + out * 1.6, v = Math.sin(a) * 0.55 - 0.35 - out * 1.2, dx = x + rx * u + cx * v, dz = z + rz * u + cz * v, a2 = a + 0.05, u2 = Math.cos(a2) * 0.95 + (out + 0.014) * 1.6, v2 = Math.sin(a2) * 0.55 - 0.35 - (out + 0.014) * 1.2, h = Math.atan2(rx * (u2 - u) + cx * (v2 - v), rz * (u2 - u) + cz * (v2 - v)); props.dog.update({ on: t < 3.4, x: dx, z: dz, heading: h, speed: 9, phase: (t * 2.6) % 1, has: false, t, due: 1, gone: false }, dx, dz, h, K.time);
      const o = props.get('shoe'); o.position.set(dx + Math.sin(h) * 0.62, 0.72, dz + Math.cos(h) * 0.62); o.rotation.set(0.4, h + 1.4, 0); o.scale.setScalar(0.9); o.visible = t < 3.4; if (t < 1.9 && Math.random() < 0.3) fx.dust(x, z, 1, 0, 0, 0.8);
      once(0, 0.1, () => s.bark(3)); once(1, 2.24, () => { s.thud(); fx.dust(x, z, 7, 0, 0, 1.2); }); once(2, 2.7, () => s.bark(2)); return t > 3.6;
    }
    case 'dri': for (let i = 0; i < 1; i++) { const o = props.get('cup'), k = clamp01((t - 1.6) / 0.9); at(o, lerp(-0.12, 0.5, k), t < 1.6 ? 1.2 + 0.02 * Math.sin(t * 20) : Math.max(0.06, 1.2 + k * 1.5 - k * k * 2.7), t < 1.6 ? 0.56 : 0.5, 1.25); o.rotation.z = k * 5; } { const c = props.get('cone'); at(c, 0.6, 0, 0.3, 1); } once(0, 0.2, () => s.tick()); once(1, 0.7, () => s.tick()); once(2, 1.2, () => s.tick()); once(3, 1.62, () => { s.slideUp(true, 0.34); emotes.pop('bang', K.head, 0.6); }); once(4, 2.2, () => { s.thud(); s.splash(); fx.dust(x, z, 8, 0, 0, 1.2); emotes.dizzy(K.head, 1.2); }); return t > 3.8;
    case 'pas': { const b = props.get('bucket'); at(b, 0.62, 0, 0.45, 1.05); const o = props.get('shoe'), k = clamp01((t - 0.35) / 0.62); at(o, lerp(-0.1, 0.62, k), t < 0.35 ? 1.25 : lerp(1.25, 0.3, k) + Math.sin(Math.PI * k) * 0.9, 0.5, 0.95); o.rotation.x = k * 12; once(0, 0.35, () => s.slideUp(true, 0.3)); once(1, 0.98, () => { s.wood(22); s.ding(1); fx.spark(b.position.x, 0.5, b.position.z, 9, [1, 0.8, 0.35], 2.8); emotes.pop('star', K.head, 1, { size: 0.5 }); }); return t > 3; }
    case 'sht': { const o = props.get('coconut'), k = clamp01((t - 0.85) / 0.42), bounce = Math.max(0, t - 1.27); at(o, bounce * 0.9, t < 1.27 ? lerp(3.4, 1.98, k * k) : Math.max(0.14, 1.98 + bounce * 2.2 - bounce * bounce * 6), 0.06 + bounce * 0.4, 1.1); o.rotation.z = bounce * 6; once(0, 0.3, () => { s.kick(0.8); fx.grass(x, z, 8, 2.4); }); once(1, 0.8, () => { s.slideUp(false, 0.45); for (let i = 0; i < 4; i++) fx.leaf(x + 2.4, 2.6, z); }); once(2, 1.27, () => { s.bonk(); emotes.dizzy(K.head, 1.4); emotes.pop('star', K.head, 0.6, { size: 0.7, dy: -0.2 }); }); return t > 3.2; }
    case 'def': { const o = props.get('potBig'); at(o, 0.55, 0, 0.5, 0.95); if (Math.random() < 0.35) fx.smoke(o.position.x, 0.62, o.position.z, 1, [0.98, 0.95, 0.88], { size: 0.5, wide: 0.14, rise: 0.8, a: 0.6 }); once(0, 0.2, () => emotes.pop('dots', K.head, 1.1, { size: 0.36 })); once(1, 1.5, () => { s.clang(); emotes.pop('bang', K.head, 0.9, { size: 0.6 }); }); return t > 3.3; }
    case 'gk': { const o = props.get('fish'), k = clamp01(t / 1.1), f = Math.max(0, t - 1.1); at(o, lerp(2.4, 0, k) + f * 0.3, t < 1.1 ? 1.1 + Math.sin(Math.PI * k) * 0.9 : Math.max(0.1, 1.2 + f * 2.2 - f * f * 5), 0.42, 0.72); o.rotation.z = t < 1.1 ? t * 7 : Math.sin(t * 24) * 0.7; once(0, 0.1, () => s.slideUp(false, 0.9)); once(1, 1.1, () => { s.bonk(); s.boing(); emotes.pop('star', K.head, 0.6, { size: 0.6 }); }); once(2, 1.5, () => { s.thud(); fx.dust(x, z, 6, 0, 0, 1.1); }); return t > 3.3; }
    case 'sta': if (Math.random() < 0.25) emotes.pop('sweat', K.head, 0.9, { dx: Math.random() < 0.5 ? 0.24 : -0.24, size: 0.28 }); for (let i = 0; i < 4; i++) once(i, 0.3 + i * 0.6, () => s.pop(i % 2)); return t > 3;
    case 'learn': once(0, 0.05, () => { s.sting(true); fx.confetti(x - rx * 1.4, z - rz * 1.4, 16, 0.3); emotes.pop('bulb', K.head, 1.2, { size: 0.55 }); }); once(1, 0.95, () => s.ding(1)); once(2, 1.8, () => s.ding(2)); return t > 2.8;
  }
  void smooth; void TAU; return true;
}
