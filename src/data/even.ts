import type { Cap, RivalId, Squad } from './squads.ts';

/**
 * Đá hai người thì hai bên phải ngang sức, ăn thua ở tay người chơi. Con số là điểm cộng cho mọi chỉ số của Bến Gió khi gặp trường đó;
 * số âm thì cộng cho trường khách. Dò bằng `node tools/duo.ts`: hai người chơi giả ngang tay thì mỗi bên thắng khoảng một nửa.
 */
const LIFT: Record<RivalId, number> = { gaxep: -3.5, doiche: 5.5, mothan: 3.5, anhden: 9, dinhthap: 10 };
const up = (s: Squad, k: number): Squad => (k <= 0 ? s : { ...s, men: s.men.map((c): Cap => { const p = (v: number, w = 1): number => Math.min(99, v + k * w); return { ...c, spd: p(c.spd, 0.6), dri: p(c.dri), pas: p(c.pas), sht: p(c.sht), def: p(c.def), gk: c.duty === 'GK' ? p(c.gk) : c.gk, sta: p(c.sta) }; }) });
/** Đội hình đã cân sức: [Bến Gió, trường khách]. */
export function even(home: Squad, away: Squad): [Squad, Squad] { const k = LIFT[away.id as RivalId] ?? 0; return [up(home, k), up(away, -k)]; }
