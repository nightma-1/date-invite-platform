/**
 * © 2026 Senti. Все права защищены.
 *
 * Новогодняя шкатулка в боте @sentiuz_bot: привязка по ссылке
 * t.me/sentiuz_bot?start=box-<slug>-<ключ> и уведомления хозяину.
 */

import { SOCIAL } from '../../src/lib/social.js';
import { mood } from '../../src/lib/boxFeelings.js';
import { createHash, randomUUID } from 'node:crypto';
import { safeEqual } from './telegramLink.js';
import { BOX_TEXTS, boxTexts, boxDate } from '../../src/app-box/boxTexts.js';

const origin = () => (process.env.PUBLIC_APP_URL || 'https://senti.uz').replace(/\/+$/, '');
const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

export function parseBoxStart(payload) {
  const m = /^box-([a-z0-9]{8})-([a-z0-9]{24})(?:-([a-z0-9]{24}))?$/.exec(payload || '');
  return m ? { slug: m[1], key: m[2], device: m[3] || null } : null;
}

// ── Браузер и Telegram: один человек ──────────────────────────────────────
// У браузера свой случайный пропуск. Он ничего не открывает, пока человек сам не
// подтвердит его кнопкой в личном чате с ботом. Иначе чужая ссылка «открой бота»
// отдавала бы отправителю все шкатулки того, кто по ней нажал.

const DEVICE_RE = /^[a-z0-9]{24}$/;
const deviceHash = (token) => createHash('sha256').update(`senti-device:${token}`).digest('hex');

/** ?start=d-<пропуск>: соединить браузер, шкатулку при этом не передаём */
export function parseDeviceStart(payload) {
  const m = /^d-([a-z0-9]{24})$/.exec(payload || '');
  return m ? m[1] : null;
}

export const deviceButton = (token, uz) => ({ text: uz ? '🔗 Ha, bu mening brauzerim' : '🔗 Да, это мой браузер', callback_data: `dev:${token}` });
export const deviceAsk = (uz) => (uz
  ? 'Qutichangiz saytda ham, shu yerda ham bir xil bo‘lishi uchun brauzeringizni ulang.\n\nFaqat senti.uz ni hozir o‘zingiz ochgan bo‘lsangiz bosing. Havolani boshqa odam yuborgan bo‘lsa, bosmang: u xatlaringizni ko‘ra oladi.'
  : 'Чтобы на сайте и здесь была одна и та же шкатулка, соедини свой браузер.\n\nНажимай, только если ты сейчас сам открыл senti.uz. Если ссылку прислал кто-то другой, не нажимай: он увидит твои письма.');

/** Кнопка нажата: запоминаем браузер, соединяем лишние шкатулки, отвечаем */
export async function confirmDevice(admin, data, chatId, uz) {
  const m = /^dev:([a-z0-9]{24})$/.exec(data || '');
  if (!m || !(chatId > 0)) return null;
  const { error } = await admin.from('ny_devices').upsert({ token_hash: deviceHash(m[1]), chat_id: chatId, confirmed_at: new Date().toISOString() });
  if (error) throw error;
  const joined = await mergeBoxes(admin, chatId);
  const mine = await myBoxesReply(admin, chatId, uz);
  const head = uz ? '✅ Tayyor. Sayt va Telegram endi birga: brauzerga qayting, hammasi o‘sha yerda.' : '✅ Готово. Сайт и Telegram теперь вместе: вернись в браузер, там всё то же самое.';
  const merged = joined ? (uz ? '\n\nOrtiqcha qutichalarni bittaga birlashtirdim, xatlarning hammasi joyida. Eski havolalar ishlaydi.' : '\n\nЛишние шкатулки соединил в одну, все письма на месте. Старые ссылки работают.') : '';
  return { text: head + merged, buttons: mine?.buttons || [] };
}

async function mergeBoxes(admin, chatId) {
  const { data, error } = await admin.rpc('ny_boxes_merge', { p_chat: chatId });
  if (error) throw error;
  return data?.joined || 0;
}

/** Подтверждённый браузер просит свои шкатулки. null — не подтверждён. */
export async function syncDevice(admin, { device, boxes } = {}) {
  if (!DEVICE_RE.test(device || '')) return null;
  const { data, error } = await admin.from('ny_devices').select('chat_id').eq('token_hash', deviceHash(device)).maybeSingle();
  if (error) throw error;
  return data ? myBox(admin, Number(data.chat_id), boxes) : null;
}

/** Удалить шкатулку вместе с письмами, фото и голосом. Предупреждает сайт. */
export async function deleteBox(admin, { slug, key } = {}) {
  if (!validBox({ slug, key })) return { status: 400 };
  const { data: box, error } = await admin.from('ny_boxes').select('owner_key, host').eq('slug', slug).maybeSingle();
  if (error) throw error;
  if (!box || !safeEqual(key, box.owner_key)) return { status: 404 };
  if (box.host) return { status: 403 }; // «Сюрприз от всех» оплатил другой человек
  const { data: media, error: e1 } = await admin.from('ny_letters').select('photo, voice').eq('box_slug', slug).or('photo.not.is.null,voice.not.is.null');
  if (e1) throw e1;
  const { error: e2 } = await admin.from('ny_boxes').delete().eq('slug', slug).eq('owner_key', key);
  if (e2) throw e2;
  const files = (media || []).flatMap((l) => [l.photo, l.voice]).filter(Boolean);
  if (files.length) {
    const { error: e3 } = await admin.storage.from(BUCKET).remove(files);
    if (e3) console.error('box: media delete failed', slug, e3.message);
  }
  return { status: 200 };
}

const shareUrl = (url, text) => `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;

export function boxMessage(kind, box, feeling = null) {
  const uz = box.lang === 'uz';
  const n = box.letters;
  const ny = (box.kind || 'ny') === 'ny';
  const day = ny ? (uz ? '1-yanvar' : '1 января') : boxDate(box.open_at, box.lang);
  const m = mood(feeling, box.lang);
  const says = m ? `\n${m.icon} <b>${esc(m.says)}</b>.\n` : '';
  const button = {
    text: kind === 'opened' ? (uz ? '💌 Xatlarni o‘qish' : '💌 Читать письма') : (uz ? '🎁 Qutichamni ochish' : '🎁 Моя шкатулка'),
    url: `${origin()}/b/${box.slug}?k=${box.owner_key}`,
  };
  const follow = uz
    ? `\n\nSenti: <a href="${SOCIAL.telegram}">Telegram kanal</a> · <a href="${SOCIAL.instagram}">Instagram</a>`
    : `\n\nПодпишись на Senti: <a href="${SOCIAL.telegram}">канал</a> · <a href="${SOCIAL.instagram}">Instagram</a>`;
  if (kind === 'empty') {
    const url = `${origin()}/b/${box.slug}`;
    return uz ? {
      text: `🎄 <b>${esc(box.name)}</b>, archangiz hali bo‘sh, Yangi yilgacha esa 12 soat qoldi.\n\nHavolani uchta do‘stingizga yuboring: ular xat yozib, o‘yinchoq osadi. Hammasini yarim tunda o‘qiysiz.${follow}`,
      button: { text: '📣 Do‘stlarni chaqirish', url: shareUrl(url, BOX_TEXTS.uz.shareText) },
    } : {
      text: `🎄 <b>${esc(box.name)}</b>, твоя ёлка пока пустая, а до Нового года осталось 12 часов.\n\nОтправь ссылку трём друзьям: они напишут письма и повесят игрушки. Прочитаешь всё в полночь.${follow}`,
      button: { text: '📣 Позвать друзей', url: shareUrl(url, BOX_TEXTS.ru.shareText) },
    };
  }
  const text = {
    linked: uz
      ? `✅ <b>${esc(box.name)}</b>, qutichangiz saqlandi.${n ? ` Ichida allaqachon <b>${n}</b> ta xat bor.` : ''}\n\nYangi xatlar haqida aytaman va ${day} soat 00:00 da ularni ochishga chaqiraman.${follow}`
      : `✅ <b>${esc(box.name)}</b>, шкатулка сохранена.${n ? ` Писем внутри уже: <b>${n}</b>.` : ''}\n\nСкажу о новых письмах и позову открыть их ${day} в 00:00.${follow}`,
    letter: ny ? (uz
      ? `🎄 Archangizda yangi o‘yinchoq!${says} Qutichadagi xatlar: <b>${n}</b>.\nKim osganini toping, javobi yarim tunda.`
      : `🎄 На твоей ёлке новая игрушка!${says} Писем в шкатулке: <b>${n}</b>.\nУгадай, кто её повесил. Ответ узнаешь в полночь.`) : uz
      ? `💌 Qutichangizga yangi xat tushdi.${says} Ichida: <b>${n}</b>.\nKim yozgani yarim tunda ma’lum bo‘ladi.`
      : `💌 В твоей шкатулке новое письмо.${says} Всего внутри: <b>${n}</b>.\nКто написал, узнаешь в полночь.`,
    opened: uz
      ? `${ny ? '🎆' : '🎉'} <b>${esc(box.name)}</b>, ${ny ? 'Yangi yil muborak!' : box.kind === 'bday' ? 'tug‘ilgan kuningiz bilan!' : 'xatlaringizni o‘qish vaqti keldi!'}\n\nQutichangiz ochildi. Ichida xatlar: <b>${n}</b>.${ny && n ? '\nArchadagi o‘yinchoqlarni aylantiring va kimdan ekanini bilib oling.' : ''}`
      : `${ny ? '🎆' : '🎉'} <b>${esc(box.name)}</b>, ${ny ? 'с Новым годом!' : box.kind === 'bday' ? 'с днём рождения!' : 'пора читать письма!'}\n\nТвоя шкатулка открылась. Писем внутри: <b>${n}</b>.${ny && n ? '\nПереверни игрушки на ёлке и узнаешь, от кого они.' : ''}`,
  }[kind];
  return text ? { text: text.replaceAll('\n ', '\n'), button } : null;
}

const FIELDS = 'slug, owner_key, name, lang, letters, chat_id, kind, open_at';

export async function linkBox(admin, { slug, key }, chatId) {
  const { data: box } = await admin.from('ny_boxes').select(FIELDS).eq('slug', slug).maybeSingle();
  if (!box || !safeEqual(key, box.owner_key)) return null;
  const { error } = await admin.from('ny_boxes').update({ chat_id: chatId }).eq('slug', slug);
  if (error) throw error;
  return boxMessage('linked', box);
}

export async function boxNotification(admin, { slug, kind, letter } = {}) {
  if (kind === 'reply') return replyNotification(admin, letter);
  const { data: box } = await admin.from('ny_boxes').select(FIELDS).eq('slug', String(slug || '')).maybeSingle();
  // чувство к последнему письму: «Кто-то по тебе скучает»
  const { data: last } = box?.chat_id && kind === 'letter' ? await admin.from('ny_letters').select('mood').eq('box_slug', box.slug).is('hidden_at', null).order('id', { ascending: false }).limit(1).maybeSingle() : {};
  const message = box?.chat_id ? boxMessage(kind, box, last?.mood) : null;
  return message ? { chatId: box.chat_id, ...message } : null;
}

// ── Внутри Mini App ───────────────────────────────────────────────────────
// Человека узнаём по подписи Telegram, поэтому шкатулка одна на всех его
// устройствах, а сохранять её в бота отдельно не нужно.

const validBox = (b) => /^[a-z0-9]{8}$/.test(b?.slug || '') && /^[a-z0-9]{24}$/.test(b?.key || '');

/** Главная — первая: сначала те, что ещё закрыты или открылись на этой неделе, среди них — где больше писем */
export function sortBoxes(list, now = Date.now()) {
  const old = (b) => Number(Date.parse(b.open_at) < now - 7 * 864e5);
  return [...list].sort((a, b) => old(a) - old(b) || b.letters - a.letters);
}

/** Привязать шкатулки из этого окна к Telegram и вернуть все свои, главная первая */
export async function myBox(admin, tgId, local) {
  for (const b of (Array.isArray(local) ? local : []).filter(validBox).slice(0, 8)) {
    // Чужую привязку не перехватываем: только пока шкатулка ничья
    const { error } = await admin.from('ny_boxes').update({ chat_id: tgId }).eq('slug', b.slug).eq('owner_key', b.key).is('chat_id', null);
    if (error) throw error;
  }
  await mergeBoxes(admin, tgId);
  const { data, error } = await admin.from('ny_boxes').select('slug, owner_key, letters, open_at, kind').eq('chat_id', tgId)
    .order('created_at', { ascending: false }).limit(20);
  if (error) throw error;
  return sortBoxes(data || []).map((b) => ({ slug: b.slug, key: b.owner_key }));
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
  if (payload === 'mybox') return { slug: null, mine: true };
  const m = /^w-([a-z0-9]{8})$/.exec(payload || '');
  return m ? { slug: m[1] } : null;
}

/** ?start=mybox — человек на сайте, а шкатулка у него в боте. Только свои: ищем по чату. */
export async function myBoxesReply(admin, chatId, uz) {
  const { data, error } = await admin.from('ny_boxes').select('slug, owner_key, name, letters, open_at').eq('chat_id', chatId).order('created_at', { ascending: false }).limit(20);
  if (error) throw error;
  const list = sortBoxes(data || []).slice(0, 5);
  if (!list.length) return null;
  return {
    text: uz ? 'Qutichalaringiz shu yerda:' : list.length > 1 ? 'Вот твои шкатулки:' : 'Вот твоя шкатулка:',
    buttons: list.map((b) => ({ text: `🎁 ${b.name} · ${uz ? `${b.letters} ta xat` : `писем: ${b.letters}`}`, url: `${origin()}/b/${b.slug}?k=${b.owner_key}` })),
  };
}

export async function inviteReply(admin, { slug, mine }, uzUser, chatId = null) {
  // Ключ хозяина отдаём только в личный чат: в группе кнопку увидели бы все
  const found = mine && chatId > 0 ? await myBoxesReply(admin, chatId, uzUser) : null;
  if (found) return found;
  const own = { text: uzUser ? '🎁 O‘z qutichamni ochish' : '🎁 Завести свою шкатулку', url: `${origin()}/box${uzUser ? '?lang=uz' : ''}` };
  if (!slug) return { text: uzUser ? 'Do‘stlaringiz sizga xat yozsin. Hammasi bayram kuni soat 00:00 da ochiladi.' : 'Пусть друзья напишут тебе письма. Все откроются в день праздника в 00:00.', buttons: [own] };
  const { data: box } = await admin.from('ny_boxes').select('slug, name, lang, kind, open_at').eq('slug', await realSlug(admin, slug)).maybeSingle();
  if (!box) return { text: uzUser ? 'Bunday quticha yo‘q. Havolani tekshiring.' : 'Такой шкатулки нет. Проверь ссылку.', buttons: [own] };
  const uz = box.lang === 'uz';
  const day = boxDate(box.open_at, box.lang);
  return {
    text: uz ? `💌 <b>${esc(box.name)}</b> xatingizni kutmoqda.\n\nXat ${day} soat 00:00 da ochiladi.` : `💌 <b>${esc(box.name)}</b> ждёт твоё письмо.\n\nОно откроется ${day} в 00:00.`,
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
  const t = boxTexts(langInput, box.kind, box.open_at);
  // startapp открывает Mini App сразу, но работает, только если он включён у бота в BotFather
  const deep = (p) => `https://t.me/${bot.username}?${bot.has_main_web_app ? 'startapp' : 'start'}=${p}`;
  return {
    type: 'article', id: `box-${box.slug}`,
    title: t.cardTitle,
    input_message_content: {
      message_text: `💌 <b>${esc(box.name)}</b>: ${t.storyTitle}!\n${t.storySub}.`,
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
  const { data: box } = await admin.from('ny_boxes').select('slug, owner_key, name, kind, open_at').eq('slug', slug).maybeSingle();
  if (!box || !safeEqual(key, box.owner_key)) return null;
  if (!me) me = await tgCall('getMe');
  const r = await tgCall('savePreparedInlineMessage', {
    user_id: tgId, result: shareCard(box, me, lang), allow_user_chats: true, allow_group_chats: true, allow_channel_chats: true,
  });
  return r.id;
}

// ── Ответы на письма ──────────────────────────────────────────────────────

/** ?start=r-<номер письма>-<ключ письма>: автор хочет узнать об ответе */
export function parseReplyStart(payload) {
  const m = /^r-(\d{1,15})-([a-z0-9]{24})$/.exec(payload || '');
  return m ? { id: Number(m[1]), key: m[2] } : null;
}

const LETTER = 'id, reply_key, reply, author_chat, ny_boxes!inner(slug, name, lang)';

function replyMessage(letter) {
  const box = letter.ny_boxes;
  const uz = box.lang === 'uz';
  return {
    text: letter.reply
      ? `💌 <b>${esc(box.name)}</b> ${uz ? 'xatingizga javob berdi' : 'отвечает на твоё письмо'}:\n\n«${esc(letter.reply)}»`
      : (uz ? `✅ <b>${esc(box.name)}</b> xatingizga javob bersa, shu yerda aytaman.` : `✅ Когда <b>${esc(box.name)}</b> ответит на твоё письмо, я пришлю ответ сюда.`),
    button: letter.reply
      ? { text: uz ? '🎁 O‘z qutichamni ochish' : '🎁 Завести свою шкатулку', url: `${origin()}/box${uz ? '?lang=uz' : ''}` }
      : { text: uz ? '💌 Xatga qaytish' : '💌 Вернуться к письму', url: `${origin()}/b/${box.slug}` },
  };
}

/** Запомнить, куда прислать ответ. Чужую привязку не меняем. */
export async function linkAuthor(admin, { id, key } = {}, chatId) {
  if (!Number.isSafeInteger(id) || !/^[a-z0-9]{24}$/.test(key || '')) return null;
  const { data: letter } = await admin.from('ny_letters').select(LETTER).eq('id', id).maybeSingle();
  if (!letter?.reply_key || !safeEqual(key, letter.reply_key)) return null;
  if (!letter.author_chat) {
    const { error } = await admin.from('ny_letters').update({ author_chat: chatId }).eq('id', id).is('author_chat', null);
    if (error) throw error;
  } else if (Number(letter.author_chat) !== chatId) return null;
  return replyMessage(letter);
}

async function replyNotification(admin, id) {
  if (!Number.isSafeInteger(id)) return null;
  const { data: letter } = await admin.from('ny_letters').select(LETTER).eq('id', id).maybeSingle();
  return letter?.author_chat && letter.reply ? { chatId: letter.author_chat, ...replyMessage(letter) } : null;
}

// ── Фото и голос в письме ─────────────────────────────────────────────────

const BUCKET = 'box-media';
const MEDIA = { photo: 'jpg', webm: 'webm', m4a: 'm4a' };

/** Адрес после соединения: старая ссылка ведёт в главную шкатулку */
async function realSlug(admin, slug) {
  const { data } = await admin.from('ny_box_moves').select('slug').eq('old_slug', slug).maybeSingle();
  return data?.slug || slug;
}

/** Разовая ссылка на загрузку: только в открытую для писем шкатулку */
export async function mediaUpload(admin, { slug: asked, type } = {}) {
  if (!/^[a-z0-9]{8}$/.test(asked || '') || !Object.hasOwn(MEDIA, type)) return null;
  const slug = await realSlug(admin, asked);
  const { data: box } = await admin.from('ny_boxes').select('open_at, kind, kit_at').eq('slug', slug).maybeSingle();
  // фото и голос: в новогодней бесплатно, в остальных с праздничным набором
  if (!box || Date.now() >= Date.parse(box.open_at) || (box.kind !== 'ny' && !box.kit_at)) return null;
  const path = `${slug}/${randomUUID()}.${MEDIA[type]}`;
  const { data, error } = await admin.storage.from(BUCKET).createSignedUploadUrl(path);
  if (error) throw error;
  return { path, token: data.token };
}

/** Ссылки на фото и голос на час: хозяину и только после открытия */
export async function mediaLinks(admin, { slug, key, id } = {}) {
  if (!validBox({ slug, key }) || !Number.isSafeInteger(id)) return null;
  const { data: l } = await admin.from('ny_letters').select('photo, voice, hidden_at, ny_boxes!inner(owner_key, open_at)').eq('id', id).eq('box_slug', slug).maybeSingle();
  if (!l || l.hidden_at || !safeEqual(key, l.ny_boxes.owner_key) || Date.now() < Date.parse(l.ny_boxes.open_at)) return null;
  const out = {};
  for (const k of ['photo', 'voice']) {
    if (!l[k]) continue;
    const { data, error } = await admin.storage.from(BUCKET).createSignedUrl(l[k], 3600);
    if (error) throw error;
    out[k] = data.signedUrl;
  }
  return out;
}

/** Через 60 дней после открытия файлы удаляем, текст письма остаётся */
export async function cleanupBoxMedia(admin) {
  const cutoff = new Date(Date.now() - 60 * 864e5).toISOString();
  const { data, error } = await admin.from('ny_letters').select('id, photo, voice, ny_boxes!inner(open_at)')
    .or('photo.not.is.null,voice.not.is.null').lt('ny_boxes.open_at', cutoff).limit(200);
  if (error) throw error;
  if (!data?.length) return 0;
  const { error: e2 } = await admin.storage.from(BUCKET).remove(data.flatMap((l) => [l.photo, l.voice]).filter(Boolean));
  if (e2) throw e2;
  const { error: e3 } = await admin.from('ny_letters').update({ photo: null, voice: null }).in('id', data.map((l) => l.id));
  if (e3) throw e3;
  return data.length;
}
