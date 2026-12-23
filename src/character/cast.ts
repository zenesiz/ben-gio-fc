import * as THREE from 'three';
import { Hero } from './hero.ts';
import { bakeKit } from './kit.ts';
import type { Look } from './look.ts';
import { loadPiece, type Piece } from './mesh.ts';

interface Head { piece: Piece; map: THREE.Texture }

/** Phòng thay đồ: giữ mô hình đã tải, phát thân, đầu và áo đấu cho từng cầu thủ. */
export class Cast {
  private readonly heads = new Map<string, Head>();
  private body: Head | null = null;
  private readonly r: THREE.WebGLRenderer;
  private readonly base = 'char/';

  constructor(r: THREE.WebGLRenderer) { this.r = r; }

  private async image(url: string): Promise<THREE.Texture> {
    const t = await new THREE.TextureLoader().loadAsync(url);
    t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t;
  }
  private async part(id: string, what: 'body' | 'head'): Promise<Head> {
    const [piece, map] = await Promise.all([loadPiece(`${this.base}${id}-${what}.bin`), this.image(`${this.base}${id}-${what}.webp`)]);
    return { piece, map };
  }

  async load(body: string, heads: string[]): Promise<void> {
    const [b, ...h] = await Promise.all([this.part(body, 'body'), ...heads.map((id) => this.part(id, 'head'))]);
    this.body = b!; heads.forEach((id, i) => this.heads.set(id, h[i]!));
  }

  has(id: string): boolean { return this.heads.has(id); }

  /** Người chưa có đầu riêng thì mượn một đầu đã tải. */
  make(look: Look, size: number, headSize = 1.06): Hero {
    const ids = [...this.heads.keys()], own = this.heads.has(look.id) ? look.id : ids[(look.number * 7) % ids.length]!, h = this.heads.get(own)!, b = this.body!;
    const hero = new Hero(b.piece, h.piece, b.map, h.map, look.build, headSize);
    hero.u.uKit.value = bakeKit(this.r, b.piece, hero.lods[0]!, b.map, look, size);
    return hero;
  }
}
