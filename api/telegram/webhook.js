/**
 * © 2026 Senti. Все права защищены (см. LICENSE в корне проекта).
 * Несанкционированное копирование или распространение запрещено.
 */

import { createClient } from '@supabase/supabase-js';
import { verifyLinkCode, webhookSecret, safeEqual } from '../_lib/telegramLink.js';
import { feedbackTexts, parseFeedbackCallback, consentKeyboard, adminCopy } from '../_lib/dateFeedback.js';
import { confirmDevice, deviceAsk, deviceButton, parseDeviceStart, myBoxesReply, inviteReply, linkAuthor, linkBox, parseBoxInvite, parseBoxStart, parseReplyStart } from '../_lib/newyearBox.js';
import { isBoxSeason } from '../../src/lib/newyearSeason.js';
import { broadcast } from '../_lib/adminReport.js';

// Service-role клиент — только на сервере, никогда не попадает на клиент
const supabaseAdmin = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const TELEGRAM_API = `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}`;

/** Ответ на обычный /start. До Нового года — про шкатулку, потом сам возвращается к свиданиям. */
export function startMessage(lang, now = Date.now()) {
  const uz = lang === 'uz';
  const origin = (process.env.PUBLIC_APP_URL || 'https://senti.uz').replace(/\/+$/, '');
  const app = (text, path) => [{ text, web_app: { url: `${origin}${path}${path.includes('?') ? '&' : '?'}utm_source=telegram&utm_medium=miniapp` } }];
  const season = isBoxSeason(now);
  const text = season
    ? (uz
      ? '🎁 <b>Yangi yil qutichangizni oching</b>\n\nHavolani do‘stlaringizga yuboring, ular sizga xat yozadi. Hammasi 1-yanvar soat 00:00 da ochiladi. Yangi xatlar haqida shu yerda aytaman.\n\nBepul va ro‘yxatdan o‘tmasdan.'
      : '🎁 <b>Заведи новогоднюю шкатулку</b>\n\nОтправь ссылку друзьям, и они напишут тебе письма. Все откроются 1 января в 00:00. О новых письмах я скажу здесь.\n\nБесплатно и без регистрации.')
    : (uz
      ? '💌 <b>Yaqin insoningizga aytadigan gapingiz bormi?</b>\n\nUchrashuvga taklif qiling, tabriklang yoki do‘stlardan xat yig‘ing. Hammasi bitta havola orqali.\n\nJavoblar shu yerga kelishi uchun «Mening narsalarim» bo‘limida Telegramni ulang.'
      : '💌 <b>Есть что сказать близкому человеку?</b>\n\nПозови на свидание, поздравь или собери письма от друзей. Всё отправляется одной ссылкой.\n\nЧтобы я присылал сюда ответы, зайди в «Моё» и нажми «Получать ответы в Telegram».');
  // Те же три раздела, что на главной сайта, и «Моё»
  const letters = app(uz ? '🎁 Xat yig‘ish' : '🎁 Собрать письма', uz ? '/box?lang=uz' : '/box');
  const other = [
    app(uz ? '💌 Uchrashuvga taklif qilish' : '💌 Позвать на свидание', '/date'),
    app(uz ? '🎂 Tabriklash' : '🎂 Поздравить', '/congrats'),
  ];
  const keyboard = [...(season ? [letters, ...other] : [...other, letters]), app(uz ? '📋 Mening narsalarim' : '📋 Моё', '/dashboard')];
  return { text, reply_markup: { inline_keyboard: keyboard } };
}

async function tg(method, body) {
  const res = await fetch(`${TELEGRAM_API}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) console.error(`telegram webhook: ${method} failed`, res.status, (await res.text()).slice(0, 300));
  return { ok: res.ok };
}

async function sendMessage(chatId, text, replyMarkup) {
  const body = { chat_id: chatId, text, parse_mode: 'HTML', disable_web_page_preview: true };
  if (replyMarkup) body.reply_markup = replyMarkup;
  return tg('sendMessage', body);
}

// Для broadcast() из adminReport: там кнопка-ссылка, здесь она не нужна
const sendPlain = (chatId, text) => sendMessage(chatId, text);

async function notifyAdmins(row) {
  try {
    const { data: inv } = await supabaseAdmin.from('invitations')
      .select('slug, recipient_name').eq('id', row.invitation_id).maybeSingle();
    await broadcast(supabaseAdmin, sendPlain, adminCopy(row, inv));
  } catch (err) {
    console.error('telegram webhook: admin copy failed', err?.message || err);
  }
}

/**
 * Кнопки «Как прошло свидание?» (см. api/_lib/dateFeedback.js).
 * Отвечать может только тот чат, которому вопрос отправили.
 */
async function handleFeedbackCallback(cq) {
  const parsed = parseFeedbackCallback(cq.data);
  const chatId = cq.message?.chat?.id;
  if (!parsed || !chatId) return tg('answerCallbackQuery', { callback_query_id: cq.id });

  const { data: row } = await supabaseAdmin.from('date_feedback')
    .select('*').eq('invitation_id', parsed.invitationId).maybeSingle();
  if (!row || String(row.chat_id) !== String(chatId)) {
    return tg('answerCallbackQuery', { callback_query_id: cq.id });
  }
  const t = feedbackTexts(row.lang);
  await tg('answerCallbackQuery', { callback_query_id: cq.id });
  // Убираем кнопки у отвеченного сообщения, чтобы не жали дважды
  await tg('editMessageReplyMarkup', { chat_id: chatId, message_id: cq.message.message_id, reply_markup: { inline_keyboard: [] } });

  const patch = { updated_at: new Date().toISOString() };
  let next;
  if (parsed.kind === 'rating') {
    patch.rating = parsed.value;
    if (parsed.value === 'great') {
      next = () => sendMessage(chatId, t.consentAsk, consentKeyboard(row.lang, row.invitation_id));
    } else {
      patch.awaiting_review = parsed.value === 'ok';
      next = parsed.value === 'ok'
        ? () => sendMessage(chatId, t.reviewAsk, { force_reply: true })
        : () => sendMessage(chatId, t.thanksBad);
    }
  } else {
    patch.consent = parsed.value;
    patch.awaiting_review = true;
    next = () => sendMessage(chatId, t.reviewAsk, { force_reply: true });
  }

  const { data: saved, error } = await supabaseAdmin.from('date_feedback')
    .update(patch).eq('invitation_id', row.invitation_id).select('*').maybeSingle();
  if (error) console.error('telegram webhook: date_feedback update failed', error.message);
  await next();
  if (saved) await notifyAdmins(saved);
  return { ok: true };
}

/** Текстовый ответ на «напишите пару слов» — последний открытый вопрос этого чата */
async function handleReviewText(message) {
  const chatId = message.chat.id;
  const since = new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString();
  const { data: row } = await supabaseAdmin.from('date_feedback')
    .select('*').eq('chat_id', chatId).eq('awaiting_review', true).gte('updated_at', since)
    .order('updated_at', { ascending: false }).limit(1).maybeSingle();
  if (!row) return false;

  const review = String(message.text || '').trim().slice(0, 1000);
  if (!review) return false;
  const { data: saved, error } = await supabaseAdmin.from('date_feedback')
    .update({ review, awaiting_review: false, updated_at: new Date().toISOString() })
    .eq('invitation_id', row.invitation_id).select('*').maybeSingle();
  if (error) {
    console.error('telegram webhook: review save failed', error.message);
    return false;
  }
  await sendMessage(chatId, feedbackTexts(row.lang).thanksReview);
  if (saved) await notifyAdmins(saved);
  return true;
}

/** «Да, это мой браузер»: только в личном чате и только от его хозяина */
async function handleDeviceCallback(cq) {
  const chatId = cq.message?.chat?.id;
  await tg('answerCallbackQuery', { callback_query_id: cq.id });
  if (!chatId || cq.from?.id !== chatId) return;
  const uz = cq.from?.language_code === 'uz';
  try {
    const m = await confirmDevice(supabaseAdmin, cq.data, chatId, uz);
    if (!m) return;
    await tg('editMessageReplyMarkup', { chat_id: chatId, message_id: cq.message.message_id, reply_markup: { inline_keyboard: [] } });
    await sendMessage(chatId, m.text, { inline_keyboard: m.buttons.map((b) => [{ text: b.text, web_app: { url: b.url } }]) });
  } catch (err) {
    console.error('telegram webhook: device link failed', err?.message || err);
    await sendMessage(chatId, uz ? 'Ulab bo‘lmadi. Bir daqiqadan keyin tugmani yana bosing.' : 'Не получилось соединить. Нажми кнопку ещё раз через минуту.');
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'method not allowed' });
  }

  // Запросы принимаем только от Telegram: при setWebhook задаётся secret_token,
  // и Telegram присылает его в этом заголовке. Без проверки любой мог слать
  // поддельные апдейты и привязывать свой chat_id к чужому аккаунту.
  let expectedSecret;
  try {
    expectedSecret = webhookSecret();
  } catch (e) {
    return res.status(500).json({ error: 'telegram bot is not configured' });
  }
  if (!safeEqual(req.headers['x-telegram-bot-api-secret-token'], expectedSecret)) {
    return res.status(401).json({ error: 'unauthorized' });
  }

  const update = req.body;
  const message = update?.message;

  if (update?.callback_query) {
    try {
      if (String(update.callback_query.data || '').startsWith('dev:')) await handleDeviceCallback(update.callback_query);
      else await handleFeedbackCallback(update.callback_query);
    } catch (err) {
      console.error('telegram webhook: callback failed', err?.message || err);
    }
    return res.status(200).json({ ok: true });
  }

  if (message?.text && !message.text.startsWith('/')) {
    try {
      await handleReviewText(message);
    } catch (err) {
      console.error('telegram webhook: review failed', err?.message || err);
    }
    return res.status(200).json({ ok: true });
  }

  if (!message?.text?.startsWith('/start')) {
    // Не команда /start — просто подтверждаем получение, ничего не делаем
    return res.status(200).json({ ok: true });
  }

  const chatId = message.chat.id;
  const parts = message.text.split(' ');
  const code = parts[1]; // deep-link: t.me/bot?start={подписанный код из /api/telegram/connect}
  const invite = parseBoxInvite(code);
  if (invite) {
    try {
      const m = await inviteReply(supabaseAdmin, invite, message.from?.language_code === 'uz', chatId);
      const rows = m.buttons.map((b) => [chatId > 0 ? { text: b.text, web_app: { url: b.url } } : { text: b.text, url: b.url }]);
      await sendMessage(chatId, m.text, { inline_keyboard: rows });
    } catch (err) {
      console.error('telegram webhook: box invite failed', err?.message || err);
    }
    return res.status(200).json({ ok: true });
  }
  const uzUser = message.from?.language_code === 'uz';
  const device = parseDeviceStart(code);
  if (device) {
    await sendMessage(chatId, chatId > 0 ? deviceAsk(uzUser) : 'Открой бота в личном чате.', chatId > 0 ? { inline_keyboard: [[deviceButton(device, uzUser)]] } : undefined);
    return res.status(200).json({ ok: true });
  }
  const boxStart = parseBoxStart(code);
  const replyStart = parseReplyStart(code);
  if (boxStart || replyStart) {
    try {
      const m = boxStart ? await linkBox(supabaseAdmin, boxStart, chatId) : await linkAuthor(supabaseAdmin, replyStart, chatId);
      if (!m && boxStart && chatId > 0) {
        // Ключ старый: шкатулка уже соединена с другой. Показываем то, что есть, и предлагаем соединить браузер
        const mine = await myBoxesReply(supabaseAdmin, chatId, uzUser);
        if (mine) {
          await sendMessage(chatId, mine.text, { inline_keyboard: mine.buttons.map((b) => [{ text: b.text, web_app: { url: b.url } }]) });
          if (boxStart.device) await sendMessage(chatId, deviceAsk(uzUser), { inline_keyboard: [[deviceButton(boxStart.device, uzUser)]] });
          return res.status(200).json({ ok: true });
        }
      }
      // web_app-кнопки Telegram разрешает только в личном чате
      const button = m && (chatId > 0 ? { text: m.button.text, web_app: { url: m.button.url } } : null);
      await sendMessage(chatId, m ? m.text : (boxStart ? 'Такой шкатулки нет. Открой её на senti.uz и нажми «Включить в Telegram» ещё раз.' : 'Такое письмо не нашлось. Открой его на senti.uz и нажми кнопку ещё раз.'),
        button ? { inline_keyboard: [[button]] } : undefined);
      if (m && boxStart?.device && chatId > 0) await sendMessage(chatId, deviceAsk(uzUser), { inline_keyboard: [[deviceButton(boxStart.device, uzUser)]] });
    } catch (err) {
      console.error('telegram webhook: box link failed', err?.message || err);
      await sendMessage(chatId, 'Не получилось сохранить шкатулку. Попробуй ещё раз через минуту.');
    }
    return res.status(200).json({ ok: true });
  }
  const userId = code ? verifyLinkCode(code) : null;

  if (!userId) {
    const m = startMessage(message.from?.language_code);
    await sendMessage(chatId, m.text, m.reply_markup);
    return res.status(200).json({ ok: true });
  }

  const { error } = await supabaseAdmin
    .from('profiles')
    .update({ telegram_chat_id: chatId })
    .eq('id', userId);

  if (error) {
    console.error('telegram webhook: failed to link chat_id', error);
    await sendMessage(chatId, 'Не получилось привязать аккаунт. Попробуй ещё раз со ссылки в кабинете.');
    return res.status(200).json({ ok: true }); // Telegram ждёт 200 в любом случае, иначе будет ретраить
  }

  await sendMessage(
    chatId,
    '✅ Готово! Теперь я буду присылать сюда уведомления об открытии приглашений и ответах.'
  );

  return res.status(200).json({ ok: true });
}