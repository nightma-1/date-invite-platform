/**
 * © 2026 Senti. Все права защищены (см. LICENSE в корне проекта).
 *
 * Поводы (kind = 'occasion'): какие открыты клиентам и сколько стоят.
 * Файл общий для сайта и для /api/click/create — сумму к оплате считает только
 * сервер, сайт берёт отсюда цену лишь для показа.
 */

// Поводы, которые может оплатить и опубликовать любой. Остальные
// (извинение, 8 марта, годовщина, «горжусь») пока видит только владелец.
export const PUBLIC_OCCASIONS = ['bday', 'newyear'];

export const BIRTHDAY_PRICE = 25000; // сум
export const NEWYEAR_PRICE = 15000; // сум, сезонная цена

// Поводы с полным набором: язык ru/uz, роли, голосовое, музыка, открытие в 00:00
export const RICH_OCCASIONS = ['bday', 'newyear'];
export const isRichOccasion = (scn) => RICH_OCCASIONS.includes(scn);

// Ближайшее 1 января (YYYY-MM-DD): для новогоднего открытия ровно в полночь
export function nextNewYearDate(now = new Date()) {
  // считаем по Ташкенту (UTC+5)
  const y = new Date(now.getTime() + 5 * 3600e3).getUTCFullYear();
  return `${y + 1}-01-01`;
}

export function isPublicOccasion(scn) {
  return PUBLIC_OCCASIONS.includes(scn);
}

/** Цена публикации повода в сумах. null — повод клиентам недоступен. */
export function occasionPrice(scn) {
  if (scn === 'bday') return BIRTHDAY_PRICE;
  if (scn === 'newyear') return NEWYEAR_PRICE;
  return null;
}

// Языки, на которых есть экраны получателя для дня рождения и Нового года
export const OCCASION_LANGS = ['ru', 'uz'];
