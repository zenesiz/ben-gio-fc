import type { TeamId } from '../data/squads.ts';

/** Màu trên bảng tỉ số, màu chấm trên bản đồ nhỏ, và hình giữa huy hiệu (khung 48 x 54). */
export const TEAM: Record<TeamId, { color: string; dot: string; art: string }> = {
  bengio: { color: '#f2603c', dot: '#ff7a55', art: '<path d="M24 12v26M15 27c1 8 5 11 9 11s8-3 9-11M18 18h12"/><circle cx="24" cy="10" r="2.6"/>' },
  gaxep: { color: '#4350c4', dot: '#8f9bff', art: '<path d="M17 40l4-28M31 40l-4-28M16 34h16M18 26h12M20 18h8"/>' },
  doiche: { color: '#3f8a4e', dot: '#b5e07a', art: '<path d="M24 40V24M24 26c-9 0-11-7-10-13 7 0 11 5 10 13zM24 24c0-8 4-12 10-12 1 7-3 12-10 12z"/>' },
  mothan: { color: '#3b4050', dot: '#ffc24a', art: '<path d="M14 17c8-6 14-5 20 1M24 14v26M19 40h10"/>' },
  anhden: { color: '#7a3fb8', dot: '#f08ac4', art: '<path d="M24 11l4 9 9 1-7 6 2 10-8-5-8 5 2-10-7-6 9-1z"/>' },
  dinhthap: { color: '#2f63b0', dot: '#9fd0ff', art: '<path d="M24 10l12 28H12zM24 10v28M18 25h12"/>' },
};
export const crest = (id: TeamId, size = 40): string => `<svg class="crest" width="${size}" height="${Math.round(size * 1.125)}" viewBox="0 0 48 54" aria-hidden="true"><path class="shield" fill="${TEAM[id].color}" d="M4 5h40v24c0 12-9 18-20 22C13 47 4 41 4 29z"/><g>${TEAM[id].art}</g></svg>`;
