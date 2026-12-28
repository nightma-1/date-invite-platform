/**
 * © 2026 Senti. Все права защищены.
 * Дата по-человечески: «5 января, вторник» вместо «2027-01-05».
 * Месяцы и дни свои: узбекский в браузерах и на сервере есть не везде.
 */

const M = {
  ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
  uz: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
const D = {
  ru: ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'],
  uz: ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
};

const langOf = (lang) => { const l = String(lang || 'ru').slice(0, 2); return M[l] ? l : 'ru'; };

function parse(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCDate() === +m[3] ? d : null;
}

/** «5 января» — для вставки в предложение; не дата — вернём как было */
export function shortDate(value, lang) {
  const d = parse(value); const l = langOf(lang);
  if (!d) return String(value || '');
  const day = d.getUTCDate(); const month = M[l][d.getUTCMonth()];
  return l === 'uz' ? `${day}-${month}` : l === 'en' ? `${month} ${day}` : `${day} ${month}`;
}

/** «5 января, вторник» */
export function humanDate(value, lang) {
  const d = parse(value); const l = langOf(lang);
  if (!d) return String(value || '');
  const week = D[l][d.getUTCDay()];
  return l === 'en' ? `${week}, ${shortDate(value, l)}` : `${shortDate(value, l)}, ${week}`;
}

export const shortTime = (value) => String(value || '').slice(0, 5);

/** {date} и {time} в тексте автора → ответ получателя */
export function fillDate(text, { date, time } = {}, lang = 'ru') {
  return String(text || '').replace(/\{date\}/gi, date ? shortDate(date, lang) : '…').replace(/\{time\}/gi, time ? shortTime(time) : '…');
}
