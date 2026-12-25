import * as THREE from 'three';
import type { Match } from '../sim/match/state.ts';
import { MOODS, type Mood, type VenueId } from './mood.ts';
import { makePitch } from './pitch.ts';
import { makeSea, makeSky, paintIslands, type Sky } from './sky.ts';
import { makeStadium } from './stadium.ts';

/** Những gì một sân cần biết mỗi khung hình: giờ, bước thời gian, và trận đang đá (nếu có). */
export interface Now { t: number; dt: number; m: Match | null; /** Cảnh đang xoay nửa vòng cho người cầm đội khách: 1 là không, -1 là có. */ s: 1 | -1; /** Chân dung một cầu thủ trên sân, cho sân có màn hình lớn. */ face: (id: number) => HTMLCanvasElement | null }
/** Phần cảnh riêng của một sân, chưa kể trời và cỏ. */
export interface Scenery { group: THREE.Group; cheer: { value: number }; triangles: number; update(n: Now): void }
/** Một sân đủ bộ: trời, cỏ, cảnh, khán giả. */
export interface Venue { id: VenueId; mood: Mood; group: THREE.Group; cheer: { value: number }; triangles: number; update(n: Now): void; dispose(): void }

type Painter = (g: CanvasRenderingContext2D, w: number, h: number) => void;
interface Plan { build(noise: THREE.Texture, M: Mood): Scenery | Promise<Scenery>; far: Painter; sky?: { wrap?: number; height?: number; clouds?: number }; /** Cỏ đất trải rộng tới đâu, cho sân không có biển chắn. */ land?: { w: number; near: number } }

const PLANS: Record<VenueId, () => Plan | Promise<Plan>> = {
  bengio: () => ({
    far: paintIslands,
    build(noise, M) { const s = makeStadium(M.ink), group = new THREE.Group(); group.add(makeSea(noise), s.group); return { group, cheer: s.cheer, triangles: s.triangles, update: (n) => s.update(n.t, n.dt) }; },
  }),
  gaxep: () => import('./venues/gaxep.ts').then((v) => v.plan), doiche: () => import('./venues/doiche.ts').then((v) => v.plan), mothan: () => import('./venues/mothan.ts').then((v) => v.plan), anhden: () => import('./venues/anhden.ts').then((v) => v.plan), dinhthap: () => import('./venues/dinhthap.ts').then((v) => v.plan),
};
export type { Plan };

/** Dựng một sân, nghỉ giữa các phần để màn chờ không bị đứng hình. */
export async function makeVenue(id: VenueId, noise: THREE.Texture, step?: (k: number) => void): Promise<Venue> {
  const rest = (k: number): Promise<void> => { step?.(k); return new Promise((r) => setTimeout(r, 0)); }, mood = MOODS[id], plan = await PLANS[id](), group = new THREE.Group(); group.name = `venue-${id}`;
  group.add(makePitch(noise, mood, plan.land)); await rest(0.2); const sky: Sky = makeSky(mood, plan.far, plan.sky); group.add(sky.group); await rest(0.5); const s = await plan.build(noise, mood); group.add(s.group); await rest(1);
  return {
    id, mood, group, cheer: s.cheer, triangles: s.triangles,
    update(n) { sky.update(n.dt); s.update(n); },
    dispose() {
      // Trả hết lưới, ảnh và chương trình tô màu của sân này; vân nhiễu là đồ dùng chung nên giữ lại
      const mats = new Set<THREE.Material>(), geos = new Set<THREE.BufferGeometry>(); group.traverse((o) => { const q = o as THREE.Mesh; if (q.geometry) geos.add(q.geometry); if (q.material) for (const x of Array.isArray(q.material) ? q.material : [q.material]) mats.add(x); if (o instanceof THREE.InstancedMesh) o.dispose(); });
      for (const x of mats) { const u = (x as THREE.ShaderMaterial).uniforms ?? {}, own = new Set<THREE.Texture>(); for (const k of ['uMap', 'uGrass']) if (u[k]?.value instanceof THREE.Texture) own.add(u[k]!.value as THREE.Texture); const map = (x as THREE.MeshBasicMaterial).map; if (map) own.add(map); for (const t of own) if (t !== noise) t.dispose(); x.dispose(); } for (const g of geos) g.dispose();
    },
  };
}
