/**
 * © 2026 Senti. Все права защищены.
 *
 * Имя, вписанное на главной: подставляем его в приглашение, поздравление и
 * «Сюрприз от всех». Живёт только в этой вкладке и не попадает в адрес страницы.
 */

const KEY = 'senti:to';
export const TO_MAX = 14;

export const cleanToName = (v) => String(v || '').replace(/[^\p{L}\p{M}\p{N} '‘’ʻʼ`.-]/gu, '').replace(/\s+/g, ' ').trimStart().slice(0, TO_MAX);

export function getToName() {
  try { return cleanToName(sessionStorage.getItem(KEY)).trim(); } catch { return ''; }
}

export function setToName(name) {
  try { sessionStorage.setItem(KEY, cleanToName(name).trim()); } catch { /* имя впишут ещё раз */ }
}

/**
 * Каждому экрану имя отдаём один раз: если человек его там поправил,
 * при следующем заходе не затираем правку. Второй аргумент — что стоит сейчас.
 */
export function takeToName(where, current = '') {
  const name = getToName();
  if (!name) return current;
  try {
    const k = `${KEY}:${where}`;
    if (sessionStorage.getItem(k) === name) return current;
    sessionStorage.setItem(k, name);
  } catch { /* подставим как есть */ }
  return name;
}
