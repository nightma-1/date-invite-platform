/**
 * © 2026 Senti. Все права защищены (см. LICENSE в корне проекта).
 *
 * Поводы (kind = 'occasion'): какие открыты клиентам и сколько стоят.
 * Файл общий для сайта и для /api/click/create — сумму к оплате считает только
 * сервер, сайт берёт отсюда цену лишь для показа.
 */

// Поводы, которые может оплатить и опубликовать любой. Остальные
// (8 марта, годовщина, «горжусь») пока видит только владелец.
import { isNewYearSeason } from './newyearSeason.js';

export const PUBLIC_OCCASIONS = ['bday', 'newyear', 'sorry'];

export const BIRTHDAY_PRICE = 25000; // сум
export const SORRY_PRICE = 19000; // сум, как приглашение на свидание
export const NEWYEAR_PRICE = 0; // бесплатно: акция, чтобы люди узнали о Senti

// Поводы с полным набором: язык ru/uz, роли, голосовое, музыка, открытие в 00:00
export const RICH_OCCASIONS = ['bday', 'newyear'];
export const isRichOccasion = (scn) => RICH_OCCASIONS.includes(scn);
// Поводы, у которых все экраны есть и на узбекском
export const isBilingualOccasion = (scn) => isRichOccasion(scn) || scn === 'sorry';

// Ближайшее 1 января (YYYY-MM-DD): для новогоднего открытия ровно в полночь
export function nextNewYearDate(now = new Date()) {
  // считаем по Ташкенту (UTC+5)
  const y = new Date(now.getTime() + 5 * 3600e3).getUTCFullYear();
  return `${y + 1}-01-01`;
}

export function isPublicOccasion(scn) {
  if (scn === 'newyear') return isNewYearSeason();
  return PUBLIC_OCCASIONS.includes(scn);
}

/** Цена публикации повода в сумах. 0 — бесплатно, null — повод клиентам недоступен. */
export function occasionPrice(scn) {
  if (scn === 'bday') return BIRTHDAY_PRICE;
  if (scn === 'sorry') return SORRY_PRICE;
  if (scn === 'newyear') return isNewYearSeason() ? NEWYEAR_PRICE : null;
  return null;
}

// Языки, на которых есть экраны получателя для открытых поводов
export const OCCASION_LANGS = ['ru', 'uz'];
