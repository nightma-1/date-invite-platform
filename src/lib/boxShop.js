/**
 * © 2026 Senti. Все права защищены.
 * Платное в шкатулках. Цены общие для сайта и сервера; клиент сумму не передаёт.
 */
export const BOX_PRICES = { surprise: 25000, kit: 15000 };
export const BOX_THEMES = ['plum', 'sea', 'forest', 'cherry'];

const SLUG_RE = /^[a-z0-9]{8}$/;
const clean = (s) => String(s ?? '').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 30);

/** Дата с завтрашнего дня и до года вперёд, по Ташкенту */
export function isBoxDate(date, now = Date.now()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return false;
  const at = Date.parse(`${date}T00:00:00+05:00`);
  return Number.isFinite(at) && new Date(at + 5 * 3600e3).toISOString().slice(0, 10) === date && at > now && at < now + 366 * 864e5;
}

/** Что покупают: проверяем и оставляем только нужные поля. null — заказ неверный */
export function parseBoxOrder(body, now = Date.now()) {
  if (body?.product === 'surprise') {
    const payload = { name: clean(body.name), host: clean(body.host), date: body.date, lang: body.lang === 'uz' ? 'uz' : 'ru' };
    return payload.name && payload.host && isBoxDate(body.date, now) ? { product: 'surprise', amount: BOX_PRICES.surprise, payload } : null;
  }
  if (body?.product === 'kit' && SLUG_RE.test(body.slug || '') && /^[a-z0-9]{24}$/.test(body.key || '')) return { product: 'kit', amount: BOX_PRICES.kit, slug: body.slug, key: body.key };
  return null;
}
