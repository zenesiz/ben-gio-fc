import * as THREE from 'three';
import { Hero } from './hero.ts';
import { bakeKit } from './kit.ts';
import { hex, type RGB } from './loft.ts';
import { BENGIO, type Look } from './look.ts';
import { bakeFringe } from './fringe.ts';
import { Groom, Skull } from './groom.ts';
import { COIFS } from './hairs.ts';
import { loadPiece, type Piece } from './mesh.ts';
import { bald, flip, mold, openNeck, scalp, temper, widen } from './mold.ts';
import { stick, Wear, WEARS } from './wear.ts';

const LOOKS = new Map(BENGIO.map((l) => [l.id, l]));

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
    const [piece, map] = await Promise.all([loadPiece(`${this.base}${id}-${what}.json`), this.image(`${this.base}${id}-${what}.webp`)]);
    return { piece, map };
  }

  async load(body: string, heads: string[]): Promise<void> {
    const [b, ...h] = await Promise.all([this.part(body, 'body'), ...heads.map((id) => this.part(id, 'head'))]);
    this.body = b!; heads.forEach((id, i) => this.heads.set(id, h[i]!));
  }

  has(id: string): boolean { return this.heads.has(id); }

  private raw: { face: Piece; cap: Piece; body: Piece; skull: Skull } | null = null;
  /** Dựng đầu riêng từ khuôn mặt gốc: nặn mặt, thêm lớp tóc lót và các lọn tóc. */
  private headOf(look: Look, base: Piece): Piece[] {
    const r = (this.raw ??= { ...bald(base), body: openNeck(this.body!.piece), skull: new Skull(base.skull!) }), g = new Groom(r.skull, [...look.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)), under = COIFS[look.coif!](g);
    let face = look.mold ? mold(r.face, look.mold) : r.face; if (look.sticker) face = stick(face, look.sticker); if (look.mood) face = temper(face, look.mood);
    const w = new Wear(); for (const id of look.wear ?? []) WEARS[id](w, { s: r.skull, body: r.body, hair: look.hairColor, team: [look.kit.shirt, look.kit.sleeve] });
    return [r.body, face, widen(scalp(r.cap, r.skull, under), look.mold?.wide ?? 1), widen(flip(g.piece(look.id, base.joints), look.flip), look.mold?.wide ?? 1), ...(look.wear ? [w.piece(`${look.id}-wear`, base.joints)] : [])];
  }

  /** Người chưa có đầu riêng thì mượn một đầu đã tải. */
  make(look: Look, size: number, headSize = 1.06): Hero {
    const ids = [...this.heads.keys()], own = this.heads.has(look.id) ? look.id : ids[(look.number * 7) % ids.length]!, h = this.heads.get(own)!, b = this.body!;
    const hero = new Hero(look.coif ? this.headOf(look, h.piece) : [b.piece, h.piece], b.map, h.map, look.build, headSize);
    const mine = LOOKS.get(own);
    if (own !== look.id && mine) {
      const ratio = (a: RGB, b: RGB): [number, number, number] => [a[0] / b[0], a[1] / b[1], a[2] / b[2]];
      hero.u.uHairTint.value.set(...ratio(look.hairColor, mine.hairColor)); hero.u.uSkinTint.value.set(...ratio(look.skin, mine.skin));
    }
    if (look.coif) { hero.u.uOwn.value = 1; hero.u.uHairA.value.set(...look.hairColor); hero.u.uHairB.value.set(...look.hairTip); const f = look.fade ?? 0; hero.u.uCap.value.set(...[0, 1, 2].map((i) => look.hairColor[i]! * (1 - f) + look.skin[i]! * f) as [number, number, number]); hero.u.uIris.value.set(...hex(look.iris)); hero.u.uFringe.value = bakeFringe(this.r, hero.lods[0]!, h.piece.skull!.c); }
    hero.u.uKit.value = bakeKit(this.r, b.piece, hero.lods[0]!, b.map, look, size);
    return hero;
  }
}
