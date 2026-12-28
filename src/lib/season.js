/**
 * © 2026 Senti. Все права защищены.
 *
 * Праздничный наряд главной. Надевается и снимается сам по датам (Ташкент).
 * Новый праздник: строка здесь, класс hm-<id> в season.css и украшения
 * в app-marketing/SeasonDecor.jsx.
 */

import { isNewYearSeason } from './newyearSeason.js';

const SEASONS = [
  { id: 'newyear', on: isNewYearSeason },
];

export const currentSeason = (now = Date.now()) => SEASONS.find((s) => s.on(now))?.id || null;

/** Остаток до момента: { d, clock: '01:45:32' } или null, если уже наступил */
export function timeLeft(at, now = Date.now()) {
  const s = Math.ceil((at - now) / 1000);
  if (s <= 0) return null;
  const p = (n) => String(n).padStart(2, '0');
  return { d: Math.floor(s / 86400), clock: `${p(Math.floor((s % 86400) / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}` };
}
