import type * as THREE from 'three';
import type { Sound } from '../audio/audio.ts';
import type { PoseId } from '../character/gags.ts';
import type { MoveId } from '../data/squads.ts';
import type { CameraRig } from '../render/cameraRig.ts';
import type { Emotes } from '../render/emotes.ts';
import type { Fx } from '../render/fx.ts';
import type { PropBox, PropId } from '../render/gagProps.ts';
import { PITCH } from '../sim/constants.ts';
import { clamp01, lerp, smooth } from '../sim/math.ts';
import { dirOf, type Man, type Match } from '../sim/match/state.ts';

type Spot = { x: number; y: number; z: number };
type RGB = [number, number, number];
/** Đồ nghề đạo diễn giao cho người dàn dựng chiêu. */
export interface StuntKit {
  m: () => Match; props: PropBox; sound: Sound; fx: Fx; emotes: Emotes; rig: CameraRig; ball: THREE.Vector3;
  body: (id: number) => Spot; head: (id: number) => () => Spot; toCam: (x: number, z: number) => [number, number];
  during: (dur: number, run: (t: number, k: number) => void, end?: () => void, wait?: number) => void; later: (wait: number, f: () => void) => void;
  hold: (id: PropId, who: number, dur: number, y: number, z: number, o?: { wait?: number; x?: number; tilt?: number; size?: number }) => void;
  role: (who: number, pose: PoseId, dur: number) => void; flash: (id: number, v: number) => void; soot: (id: number, s: number) => void; shout: (id: number, v: MoveId) => void;
}
const STEAM: RGB = [0.97, 0.98, 0.94], COAL: RGB = [0.17, 0.17, 0.21], TEA: RGB = [0.6, 0.44, 0.24], AMBER: RGB = [1, 0.76, 0.3], PINK: RGB = [0.94, 0.4, 0.62], SKY: RGB = [0.5, 0.8, 1], LEAF: RGB = [0.45, 0.66, 0.28];

/** Dựng một vật ở chỗ cố định rồi cất đi. */
function stand(K: StuntKit, id: PropId, dur: number, f: (o: THREE.Object3D, t: number, k: number) => void, wait = 0): void { K.during(dur, (t, k) => { const o = K.props.get(id); o.scale.setScalar(1); o.rotation.set(0, 0, 0); f(o, t, k); }, () => K.props.hide(id), wait); }
const steam = (K: StuntKit, who: number, dur: number): void => K.during(dur, () => { if (Math.random() < 0.3) { const p = K.m().men[who]!, b = K.body(who); K.fx.smoke(b.x + Math.sin(p.heading) * 0.32, 1.36, b.z + Math.cos(p.heading) * 0.32, 1, STEAM, { size: 0.26, wide: 0.05, rise: 0.55, life: 0.6, a: 0.55 }); } }, undefined, 0.3);
/** Vật chắn khung thành: rơi, khép hoặc trồi vào chỗ; nếu bóng vẫn vào thì bị húc bật tung. */
function shield(K: StuntKit, a: Man, id: PropId, put: (o: THREE.Object3D, t: number) => void, out = 0.9, dur = 2.7): void {
  const S = K.m().shot, sd = dirOf(a.side), gx = -sd * (PITCH.hl - out); let hit = -1;
  stand(K, id, dur, (o, t, k) => { o.position.set(gx, 0, 0); o.rotation.y = (sd * Math.PI) / 2; put(o, t); if (S?.done && S.end === 'goal' && hit < 0) { hit = t; K.rig.kick(0.4); } if (hit >= 0) { const u = t - hit; o.position.x -= sd * u * 3.2; o.position.y += u * 5.5 - u * u * 8; o.rotation.z = u * 1.5; } o.scale.multiplyScalar(Math.max(0.01, smooth(1, 0.94, k))); });
}

/** Lấy đà: báo cho người xem biết sắp có chuyện. */
export function windupStunt(K: StuntKit, v: MoveId, p: Man): boolean {
  const { sound: s, fx, rig, emotes } = K, b = (): [number, number] => [p.x + Math.sin(p.heading) * 0.5, p.z + Math.cos(p.heading) * 0.5];
  switch (v) {
    case 'tradac': K.hold('pot', p.id, 1.25, 1.02, 0.44, { size: 1 }); K.during(1.2, () => { const [x, z] = b(); if (Math.random() < 0.6) fx.smoke(x, 0.4, z, 1, TEA, { size: 0.6, wide: 0.15, rise: 1 }); }); s.slideUp(true, 0.8); return true;
    case 'khoanda': for (let i = 0; i < 7; i++) K.later(i * 0.15, () => { s.board(9 + i * 2); rig.kick(0.12 + i * 0.03); }); K.during(1.1, (t) => { const [x, z] = b(); fx.spark(x, 0.15, z, 2, AMBER, 3.4); const o = K.props.get('drill'); o.position.set(x, 0.14, z); o.rotation.set(0, p.heading, t * 34, 'YXZ'); o.scale.setScalar(0.95 * Math.min(1, t / 0.15)); }, () => K.props.hide('drill')); return true;
    case 'phaogiay': for (let i = 0; i < 3; i++) K.later(0.15 + i * 0.3, () => { s.pop(3 + i); fx.spark(p.x, 1.6, p.z, 8, [PINK, SKY, AMBER][i]!, 3.6); }); emotes.pop('star', K.head(p.id), 1, { size: 0.5 }); K.role(p.id, 'strut', 0.8); return true;
    case 'roitudo': s.slideUp(true, 0.9); emotes.pop('bulb', K.head(p.id), 1, { size: 0.5 }); K.later(0.4, () => emotes.pop('dots', K.head(K.m().shot?.gk ?? p.id), 1.2, { size: 0.42 })); return true;
    default: return false;
  }
}

/** Màn diễn của các chiêu đội bạn. `a` là người tung chiêu, `d` là nạn nhân, `to` là người nhận đường chuyền. */
export function playStunt(K: StuntKit, v: MoveId, a: Man, d: Man | null, to: Man | null): boolean {
  const { props, sound: s, fx, emotes, rig, ball } = K, D = K.m().duel, sa = Math.sin(a.heading), ca = Math.cos(a.heading);
  const sign = (id: PropId, dur: number, back: number): void => { const m = d ?? a, x0 = (a.x + m.x) / 2, z0 = (a.z + m.z) / 2, [cx, cz] = K.toCam(x0, z0), x = x0 + cx * back, z = z0 + cz * back; stand(K, id, dur, (o, t, k) => { o.position.set(x, -2.2 * (1 - smooth(0, 0.18, t)) - 2.2 * smooth(0.92, 1, k), z); o.rotation.y = Math.atan2(cx, cz); }); };
  switch (v) {
    // ----- Đồi Chè -----
    case 'moitra': K.role(a.id, 'offer', 1.8); K.hold('pot', a.id, 1.8, 1.06, 0.52, { size: 1.12 }); if (d) { K.hold('cup', d.id, 2.7, 1.2, 0.3, { wait: 0.2, size: 1.5 }); steam(K, d.id, 2.3); } s.pop(4); break;
    case 'rottra': K.hold('pot', a.id, 1.5, 1.16, 0.46, { x: 0.2, size: 1.15 }); K.role(a.id, 'offer', 0.75); if (d) { K.hold('cup', d.id, 2.7, 1.2, 0.3, { wait: 0.15, size: 1.5 }); steam(K, d.id, 2.3); } s.splash(); break;
    case 'haiche': K.role(a.id, 'offer', 0.8); K.hold('basket', a.id, 2, 0.98, -0.34); K.later(0.28, () => { s.pop(3); fx.spark(ball.x, 0.5, ball.z, 14, LEAF, 3); }); emotes.pop('note', K.head(a.id), 1.2, { size: 0.34, dx: 0.2 }); break;
    case 'suongsom': s.gust(); K.during(1.5, (_, k) => { const b = K.body(a.id); if (d && Math.random() < 0.6) fx.smoke(d.x, 0.7, d.z, 1, STEAM, { size: 1.5, wide: 1.1, rise: 0.2, life: 1, a: 0.42 * (1 - k * 0.5) }); if (Math.random() < 0.4) fx.smoke(b.x, 0.6, b.z, 1, STEAM, { size: 1.2, wide: 0.5, rise: 0.2, life: 0.8, a: 0.4 }); K.flash(a.id, 0.5 * (1 - smooth(0.7, 1, k))); }, () => K.flash(a.id, 0)); break;
    case 'tradac': K.during(1.3, () => { if (ball.y > 0.05) fx.smoke(ball.x, ball.y, ball.z, 1, TEA, { size: 0.75, wide: 0.08, rise: 0.35, life: 0.7 }); }); break;
    case 'upnon': K.shout(a.id, v); shield(K, a, 'nonla', (o, t) => { o.scale.set(4.3, 4.9, 1.5); o.position.y = 7.5 * (1 - smooth(0.05, 0.42, t)); }, 1.1); K.later(0.42, () => { s.thud(); s.boing(); rig.kick(0.4); }); break;

    // ----- Mỏ Than -----
    case 'xegoong': {
      K.role(a.id, 'ride', 1.14); const ux = D?.ux ?? sa, uz = D?.uz ?? ca, x0 = (D?.ax ?? a.x) + ux * 2.9, z0 = (D?.az ?? a.z) + uz * 2.9, h = Math.atan2(ux, uz); stand(K, 'rails', 1.75, (o, t, k) => { o.position.set(x0, 0, z0); o.rotation.y = h; o.scale.set(1, 1, Math.max(0.01, smooth(0, 0.16, t) * (1 - smooth(0.9, 1, k)))); });
      stand(K, 'cart', 1.2, (o, t) => { const b = K.body(a.id); o.position.set(b.x, 0.03 * Math.abs(Math.sin(t * 30)), b.z); o.rotation.set(0, h, 0.03 * Math.sin(t * 24), 'YXZ'); o.scale.setScalar(Math.min(1, t / 0.1)); fx.spark(b.x, 0.08, b.z, 1, AMBER, 3); if (Math.random() < 0.5) fx.smoke(b.x - ux * 0.8, 0.5, b.z - uz * 0.8, 1, COAL, { size: 0.7, wide: 0.2, rise: 0.8, a: 0.5 }); }); for (let i = 0; i < 6; i++) K.later(i * 0.18, () => s.board(11)); s.clang(); rig.kick(0.3); break;
    }
    case 'khoithan': if (d) { const e = d; K.role(a.id, 'point', 1.7); K.during(1.6, (_, k) => { if (Math.random() < (k < 0.35 ? 1 : 0.35)) fx.smoke(e.x, 0.9, e.z, 1, COAL, { size: 1.15, wide: 0.75, rise: 1, life: 0.8, a: k < 0.35 ? 0.72 : 0.4 }); }); K.soot(e.id, 5); } s.gust(); K.later(0.5, () => s.thud()); break;
    case 'sapham': { K.role(a.id, 'point', 1); const x = a.x + sa * 0.72, z = a.z + ca * 0.72, [cx, cz] = K.toCam(x, z), h = Math.atan2(cx * 0.75 + sa * 0.75, cz * 0.75 + ca * 0.75); stand(K, 'cavein', 2, (o, t) => { o.position.set(x, 3.6 * (1 - smooth(0, 0.17, t)) - 2.8 * smooth(1.65, 2, t), z); o.rotation.y = h; }); K.later(0.16, () => { s.thud(); s.board(26); s.clang(); rig.kick(0.85); fx.dust(x, z, 12, 0, 0, 1.9); fx.smoke(x, 0.6, z, 6, [0.55, 0.5, 0.46], { size: 1.4, wide: 0.9, rise: 0.7 }); }); break; }
    case 'denmu': if (d) { const e = d; K.role(a.id, 'point', 1.8); s.tick(); s.slideUp(true, 0.16); stand(K, 'beam', 2, (o, t, k) => { const b = K.body(a.id), p = K.m().men[a.id]!, q = K.body(e.id), h = Math.atan2(q.x - b.x, q.z - b.z); o.position.set(b.x + Math.sin(p.heading) * 0.2, 1.58, b.z + Math.cos(p.heading) * 0.2); o.rotation.set(0.05, h + 0.06 * Math.sin(t * 7), 0, 'YXZ'); o.scale.setScalar(Math.max(0.01, Math.min(1, t / 0.12) * (1 - smooth(0.9, 1, k)))); K.flash(e.id, 0.34 * (1 - k)); }); K.later(2.02, () => K.flash(e.id, 0)); } break;
    case 'xucthan': K.role(a.id, 'offer', 0.75); K.hold('shovel', a.id, 1.2, 1.2, 0.44, { x: 0.2, tilt: -0.7, size: 1.15 }); s.board(14); if (d) { const e = d; K.later(0.22, () => { fx.smoke(e.x, 1.4, e.z, 9, COAL, { size: 1.1, wide: 0.5, rise: 0.4, life: 1.2 }); fx.spark(e.x, 1.7, e.z, 12, COAL, 2.4); K.soot(e.id, 5); s.thud(); }); } break;
    case 'khoanda': K.during(1.4, (t) => { const b = K.m().ball, S = K.m().shot, o = props.get('drill'), n = Math.hypot(b.vx, b.vz); if (!S || S.done || n < 4) { o.visible = false; return; } o.position.copy(ball); o.rotation.set(-Math.atan2(b.vy, n), Math.atan2(b.vx, b.vz), t * 46, 'YXZ'); o.scale.setScalar(1.45); fx.spark(ball.x, ball.y, ball.z, 2, AMBER, 3); fx.smoke(ball.x, ball.y, ball.z, 1, [0.7, 0.64, 0.56], { size: 0.8, wide: 0.1, rise: 0.2 }); }, () => props.hide('drill')); for (let i = 0; i < 5; i++) K.later(i * 0.12, () => s.board(16)); break;
    case 'cualo': K.shout(a.id, v); shield(K, a, 'furnace', (o, t) => { const k = 4 * (1 - smooth(0.12, 0.5, t)); o.getObjectByName('l')!.position.x = k; o.getObjectByName('r')!.position.x = -k; }); K.later(0.5, () => { s.clang(); s.thud(); rig.kick(0.7); }); break;

    // ----- Học viện Ánh Đèn -----
    case 'thamdo': { K.role(a.id, 'strut', 1.14); const ux = D?.ux ?? sa, uz = D?.uz ?? ca, x0 = (D?.ax ?? a.x) - ux * 0.5, z0 = (D?.az ?? a.z) - uz * 0.5; stand(K, 'carpet', 2.3, (o, t, k) => { o.position.set(x0, 0, z0); o.rotation.y = Math.atan2(ux, uz); o.scale.set(Math.max(0.01, 1 - smooth(0.92, 1, k)), 1, Math.max(0.02, smooth(0, 0.42, t))); }); s.sting(true); for (let i = 0; i < 5; i++) K.later(0.1 + i * 0.2, () => { s.tick(); fx.spark(x0 + ux * i * 1.4 + uz * (i % 2 ? 1 : -1), 1.3, z0 + uz * i * 1.4 - ux * (i % 2 ? 1 : -1), 5, i % 2 ? AMBER : PINK, 2.6); }); emotes.pop('star', K.head(a.id), 1, { size: 0.42, dx: 0.2 }); break; }
    case 'sankhau': K.role(a.id, 'strut', 1.14); if (d) { const x = d.x, z = d.z; stand(K, 'disc', 2.5, (o, t, k) => { o.position.set(x, 0, z); o.rotation.y = t * 9; o.scale.setScalar(Math.max(0.01, smooth(0, 0.16, t) * (1 - smooth(0.93, 1, k)))); }); } s.slideUp(false, 1.1); for (let i = 0; i < 3; i++) emotes.pop('note', K.head(a.id), 1, { wait: i * 0.25, dx: i % 2 ? 0.24 : -0.2, size: 0.34, sway: 0.2 }); break;
    case 'chuphinh': K.role(a.id, 'snap', 1.8); K.hold('camera', a.id, 2.4, 1.46, 0.32, { size: 1.25 }); for (const t0 of [0.42, 1.28, 2.14]) K.later(t0, () => { s.card(); s.tick(); const b = K.body(a.id), p = K.m().men[a.id]!; fx.spark(b.x + Math.sin(p.heading) * 0.5, 1.6, b.z + Math.cos(p.heading) * 0.5, 8, [1, 1, 0.92], 3.4); if (d) { const e = d.id; K.during(0.24, (_, k) => K.flash(e, 0.85 * (1 - k)), () => K.flash(e, 0)); } }); break;
    case 'xinchuky': K.role(a.id, 'offer', 1.8); if (d) K.hold('pad', d.id, 2.5, 1.16, 0.33, { wait: 0.12, tilt: -0.5, size: 1.35 }); for (let i = 0; i < 3; i++) emotes.pop('heart', K.head(a.id), 1.1, { wait: i * 0.3, dx: i % 2 ? 0.22 : -0.2, size: 0.32, sway: 0.2 }); s.pop(5); break;
    case 'dovai': K.role(a.id, 'offer', 0.75); K.hold('clapper', a.id, 1.4, 1.4, 0.46, { size: 1.35 }); s.board(20); s.pop(2); if (to) { const e = to.id; K.during(1.1, (_, k) => K.flash(e, 0.6 * (1 - k)), () => K.flash(e, 0)); emotes.pop('star', K.head(e), 1.1, { size: 0.5 }); } break;
    case 'phaogiay': { const S = K.m().shot, sd = dirOf(a.side); fx.confetti(a.x, a.z, 18, sd); s.pop(6); s.sting(true); K.during(1.5, (t) => { const n = Math.min(1, t / Math.max(0.35, S && S.eta < 8 ? S.eta : 0.7)), go = !!S && !S.done && ball.y > 0.03; ([['decoyA', 1], ['decoyB', -1]] as const).forEach(([id, q]) => { const o = props.get(id); o.visible = go; o.position.set(ball.x - sd * 0.2, ball.y + 0.35 * Math.sin(n * 5 + q), ball.z + q * (0.2 + 1.9 * Math.sin(n * 1.7))); o.rotation.set(t * 14, t * 9, 0); if (go && Math.random() < 0.6) fx.spark(o.position.x, o.position.y, o.position.z, 1, q > 0 ? PINK : SKY, 1.2); }); }, () => { props.hide('decoyA'); props.hide('decoyB'); }); break; }
    case 'haman': K.shout(a.id, v); shield(K, a, 'curtain', (o, t) => { o.position.y = 3.2 * (1 - smooth(0.05, 0.5, t)); }); s.slideUp(false, 0.5); K.later(0.5, () => { s.thud(); rig.kick(0.3); }); break;

    // ----- Đỉnh Tháp -----
    case 'compa': if (d) { const x = d.x, z = d.z; stand(K, 'compass', 1.9, (o, t, k) => { o.position.set(x, 0, z); o.rotation.y = 9 * t; o.scale.setScalar(Math.max(0.01, smooth(0, 0.14, t) * (1 - smooth(0.9, 1, k)))); if (Math.random() < 0.7) fx.spark(x + Math.cos(-9 * t) * 0.58, 0.06, z + Math.sin(-9 * t) * 0.58, 1, SKY, 0.7); }); } s.slideUp(true, 0.9); break;
    case 'giaitoan': K.role(a.id, 'point', 1.8); sign('sums', 2.9, -1.5); for (let i = 0; i < 6; i++) K.later(0.3 + i * 0.36, () => s.tick()); break;
    case 'suyt': K.role(a.id, 'hush', 1.8); sign('library', 2.5, 0.95); s.slideUp(false, 0.22); break;
    case 'thuocke': { K.role(a.id, 'point', 0.75); const q = to ?? a, L = Math.max(4, Math.hypot(q.x - a.x, q.z - a.z)), h = Math.atan2(-(q.z - a.z), q.x - a.x), x = a.x, z = a.z; stand(K, 'ruler', 1.8, (o, t, k) => { o.position.set(x, 0, z); o.rotation.y = h; o.scale.set(Math.max(0.01, L * smooth(0, 0.2, t)), 1, Math.max(0.01, 1 - smooth(0.92, 1, k))); }); s.board(10); s.tick(); break; }
    case 'roitudo': K.during(3.4, (t) => { const o = props.get('arrow'), S = K.m().shot, b = K.m().ball; o.visible = !!S && !S.done && ball.y > 1.1; o.position.set(ball.x, ball.y + 0.32 + 0.08 * Math.sin(t * 14), ball.z); o.rotation.y = t * 4; o.scale.setScalar(b.vy < 0 ? 1.5 : 0.9); }, () => props.hide('arrow')); K.later(1.1, () => s.slideUp(false, 1)); break;
    case 'dapan': K.shout(a.id, v); shield(K, a, 'answers', (o, t) => { o.scale.setScalar(1.3); o.position.y = -3.6 * (1 - smooth(0.08, 0.45, t)); }, 0.5); s.ding(3); break;
    default: return false;
  }
  void lerp; void clamp01; return true;
}
