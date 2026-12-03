/**
 * © 2026 Senti. Все права защищены (см. LICENSE в корне проекта).
 *
 * Поводы (kind = 'occasion'): какие открыты клиентам и сколько стоят.
 * Файл общий для сайта и для /api/click/create — сумму к оплате считает только
 * сервер, сайт берёт отсюда цену лишь для показа.
 */

// Поводы, которые может оплатить и опубликовать любой. Остальные
// (извинение, 8 марта, годовщина, «горжусь», Новый год) пока видит только владелец.
export const PUBLIC_OCCASIONS = ['bday'];

export const BIRTHDAY_PRICE = 25000; // сум

export function isPublicOccasion(scn) {
  return PUBLIC_OCCASIONS.includes(scn);
}

/** Цена публикации повода в сумах. null — повод клиентам недоступен. */
export function occasionPrice(scn) {
  if (scn === 'bday') return BIRTHDAY_PRICE;
  return null;
}

// Языки, на которых есть экраны получателя для дня рождения
export const OCCASION_LANGS = ['ru', 'uz'];
