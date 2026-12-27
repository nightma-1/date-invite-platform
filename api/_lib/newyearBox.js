/**
 * © 2026 Senti. Все права защищены.
 *
 * Новогодняя шкатулка в боте @sentiuz_bot: привязка по ссылке
 * t.me/sentiuz_bot?start=box-<slug>-<ключ> и уведомления хозяину.
 */

import { safeEqual } from './telegramLink.js';

const origin = () => (process.env.PUBLIC_APP_URL || 'https://senti.uz').replace(/\/+$/, '');
const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

export function parseBoxStart(payload) {
  const m = /^box-([a-z0-9]{8})-([a-z0-9]{24})$/.exec(payload || '');
  return m ? { slug: m[1], key: m[2] } : null;
}

export function boxMessage(kind, box) {
  const uz = box.lang === 'uz';
  const n = box.letters;
  const button = {
    text: kind === 'opened' ? (uz ? '💌 Xatlarni o‘qish' : '💌 Читать письма') : (uz ? '🎁 Qutichamni ochish' : '🎁 Моя шкатулка'),
    url: `${origin()}/b/${box.slug}?k=${box.owner_key}`,
  };
  const text = {
    linked: uz
      ? `✅ <b>${esc(box.name)}</b>, qutichangiz saqlandi.\n\nYangi xatlar haqida aytaman va 1-yanvar soat 00:00 da ularni ochishga chaqiraman.`
      : `✅ <b>${esc(box.name)}</b>, шкатулка сохранена.\n\nСкажу о новых письмах и позову открыть их 1 января в 00:00.`,
    letter: uz
      ? `💌 Qutichangizga yangi xat tushdi. Ichida: <b>${n}</b>.\nKim yozgani yarim tunda ma’lum bo‘ladi.`
      : `💌 В твоей шкатулке новое письмо. Всего внутри: <b>${n}</b>.\nКто написал, узнаешь в полночь.`,
    opened: uz
      ? `🎆 <b>${esc(box.name)}</b>, Yangi yil muborak!\n\nQutichangiz ochildi. Ichida xatlar: <b>${n}</b>.`
      : `🎆 <b>${esc(box.name)}</b>, с Новым годом!\n\nТвоя шкатулка открылась. Писем внутри: <b>${n}</b>.`,
  }[kind];
  return text ? { text, button } : null;
}

const FIELDS = 'slug, owner_key, name, lang, letters, chat_id';

export async function linkBox(admin, { slug, key }, chatId) {
  const { data: box } = await admin.from('ny_boxes').select(FIELDS).eq('slug', slug).maybeSingle();
  if (!box || !safeEqual(key, box.owner_key)) return null;
  const { error } = await admin.from('ny_boxes').update({ chat_id: chatId }).eq('slug', slug);
  if (error) throw error;
  return boxMessage('linked', box);
}

export async function boxNotification(admin, { slug, kind } = {}) {
  const { data: box } = await admin.from('ny_boxes').select(FIELDS).eq('slug', String(slug || '')).maybeSingle();
  const message = box?.chat_id ? boxMessage(kind, box) : null;
  return message ? { chatId: box.chat_id, ...message } : null;
}
