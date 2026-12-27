/**
 * © 2026 Senti. Все права защищены.
 * Сроки новогодней акции — общие для сайта и сервера.
 */

// Шкатулки: письма принимаем до полуночи (та же дата стоит в базе, open_at)
export const NY_BOX_CLOSE = Date.parse('2027-01-01T00:00:00+05:00');
export const isBoxSeason = (now = Date.now()) => now < NY_BOX_CLOSE;

/** Новогоднее поздравление открыто клиентам с 1 декабря по 7 января (Ташкент), потом скрывается само. */
export function isNewYearSeason(now = Date.now()) {
  const d = new Date(now + 5 * 3600e3);
  return d.getUTCMonth() === 11 || (d.getUTCMonth() === 0 && d.getUTCDate() <= 7);
}
