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

// ── Внутри Mini App ───────────────────────────────────────────────────────
// Человека узнаём по подписи Telegram, поэтому шкатулка одна на всех его
// устройствах, а сохранять её в бота отдельно не нужно.

const validBox = (b) => /^[a-z0-9]{8}$/.test(b?.slug || '') && /^[a-z0-9]{24}$/.test(b?.key || '');

/** Привязать шкатулки из этого окна к Telegram и вернуть главную (больше писем, потом новее) */
export async function myBox(admin, tgId, local) {
  for (const b of (Array.isArray(local) ? local : []).filter(validBox).slice(0, 5)) {
    // Чужую привязку не перехватываем: только пока шкатулка ничья
    const { error } = await admin.from('ny_boxes').update({ chat_id: tgId }).eq('slug', b.slug).eq('owner_key', b.key).is('chat_id', null);
    if (error) throw error;
  }
  const { data, error } = await admin.from('ny_boxes').select('slug, owner_key').eq('chat_id', tgId)
    .order('letters', { ascending: false }).order('created_at', { ascending: false }).limit(1);
  if (error) throw error;
  return data?.[0] ? { slug: data[0].slug, key: data[0].owner_key } : null;
}

export function storyMessage(box, langInput, guess) {
  const uz = langInput === 'uz';
  const link = `${origin()}/b/${box.slug}`;
  const opened = Date.now() >= Date.parse(box.open_at);
  const photo = `${origin()}/api/og/image?box=${box.slug}&story=1&lang=${uz ? 'uz' : 'ru'}&n=${box.letters}${opened ? '&o=1' : ''}${opened && /^\d{1,3}-\d{1,3}-\d{1,6}$/.test(guess || '') ? `&g=${guess}` : ''}`;
  if (opened) return { photo, caption: uz ? 'Rasmni saqlab, storisga qo‘ying.' : 'Сохрани картинку и добавь в сторис.' };
  return {
    photo,
    caption: uz
      ? `1. Rasmni saqlang\n2. Uni Instagram storisga qo‘shing\n3. «Havola» stikerini bosib, shu havolani joylang (nusxalash uchun bosing):\n<code>${link}</code>`
      : `1. Сохрани картинку\n2. Добавь её в сторис Instagram\n3. Стикер «Ссылка» → вставь эту ссылку (нажми, чтобы скопировать):\n<code>${link}</code>`,
  };
}

/** Прислать картинку для сторис в чат: из чата её можно сохранить на любом телефоне */
export async function sendStory(admin, tgId, { slug, key, lang, guess } = {}) {
  if (!validBox({ slug, key })) return { ok: false, status: 400 };
  const { data: box } = await admin.from('ny_boxes').select('slug, owner_key, letters, open_at').eq('slug', slug).maybeSingle();
  if (!box || !safeEqual(key, box.owner_key)) return { ok: false, status: 404 };
  const m = storyMessage(box, lang, guess);
  const res = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendPhoto`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: tgId, photo: m.photo, caption: m.caption, parse_mode: 'HTML' }),
  });
  if (res.ok) return { ok: true, status: 200 };
  console.error('box: sendPhoto failed', res.status, (await res.text()).slice(0, 300));
  return { ok: false, status: 502 };
}

// ── Ссылки, которые открываются внутри Telegram ───────────────────────────

/** ?start=w-<slug> — написать письмо, ?start=newbox — завести свою */
export function parseBoxInvite(payload) {
  if (payload === 'newbox') return { slug: null };
  const m = /^w-([a-z0-9]{8})$/.exec(payload || '');
  return m ? { slug: m[1] } : null;
}

export async function inviteReply(admin, { slug }, uzUser) {
  const own = { text: uzUser ? '🎁 O‘z qutichamni ochish' : '🎁 Завести свою шкатулку', url: `${origin()}/box${uzUser ? '?lang=uz' : ''}` };
  if (!slug) return { text: uzUser ? 'Do‘stlaringiz sizga Yangi yil xatlarini yozsin. Hammasi 1-yanvar soat 00:00 da ochiladi.' : 'Пусть друзья напишут тебе новогодние письма. Все откроются 1 января в 00:00.', buttons: [own] };
  const { data: box } = await admin.from('ny_boxes').select('slug, name, lang').eq('slug', slug).maybeSingle();
  if (!box) return { text: uzUser ? 'Bunday quticha yo‘q. Havolani tekshiring.' : 'Такой шкатулки нет. Проверь ссылку.', buttons: [own] };
  const uz = box.lang === 'uz';
  return {
    text: uz ? `💌 <b>${esc(box.name)}</b> xatingizni kutmoqda.\n\nXat 1-yanvar soat 00:00 da ochiladi.` : `💌 <b>${esc(box.name)}</b> ждёт твоё письмо.\n\nОно откроется 1 января в 00:00.`,
    buttons: [{ text: uz ? '✍️ Xat yozish' : '✍️ Написать письмо', url: `${origin()}/b/${box.slug}` }, own],
  };
}

let me = null;
async function tgCall(method, body) {
  const res = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!data.ok) throw new Error(`${method}: ${data.description || res.status}`);
  return data.result;
}

export function shareCard(box, bot, langInput) {
  const uz = langInput === 'uz';
  // startapp открывает Mini App сразу, но работает, только если он включён у бота в BotFather
  const deep = (p) => `https://t.me/${bot.username}?${bot.has_main_web_app ? 'startapp' : 'start'}=${p}`;
  return {
    type: 'article', id: `box-${box.slug}`,
    title: uz ? 'Yangi yil qutichasi' : 'Новогодняя шкатулка',
    input_message_content: {
      message_text: uz
        ? `💌 <b>${esc(box.name)}</b>: menga Yangi yil xati yozing!\nUni 1-yanvar soat 00:00 da o‘qiyman.`
        : `💌 <b>${esc(box.name)}</b>: напиши мне новогоднее письмо!\nПрочитаю его 1 января в 00:00.`,
      parse_mode: 'HTML',
      link_preview_options: { url: `${origin()}/b/${box.slug}`, prefer_large_media: true, show_above_text: true },
    },
    reply_markup: { inline_keyboard: [
      [{ text: uz ? '✍️ Xat yozish' : '✍️ Написать письмо', url: deep(`w-${box.slug}`) }],
      [{ text: uz ? '🎁 Menga ham quticha' : '🎁 Хочу такую шкатулку', url: deep('newbox') }],
    ] },
  };
}

/** Готовая карточка с кнопками для окна «Поделиться» в Telegram */
export async function prepareShare(admin, tgId, { slug, key, lang } = {}) {
  if (!validBox({ slug, key })) return null;
  const { data: box } = await admin.from('ny_boxes').select('slug, owner_key, name').eq('slug', slug).maybeSingle();
  if (!box || !safeEqual(key, box.owner_key)) return null;
  if (!me) me = await tgCall('getMe');
  const r = await tgCall('savePreparedInlineMessage', {
    user_id: tgId, result: shareCard(box, me, lang), allow_user_chats: true, allow_group_chats: true, allow_channel_chats: true,
  });
  return r.id;
}
