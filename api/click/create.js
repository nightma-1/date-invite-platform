/**
 * © 2026 Senti. Все права защищены (см. LICENSE в корне проекта).
 * Несанкционированное копирование или распространение запрещено.
 */

import { randomInt } from 'crypto';
import { createClient } from '@supabase/supabase-js';
import { clickProvider, isClickConfigured, PAYMENT_METHOD } from '../../src/lib/clickProvider.js';
import { paymeProvider, isPaymeConfigured } from '../../src/lib/paymeProvider.js';
import { rateLimit, clientIp } from '../_lib/rateLimit.js';
import { MUSEUM_PUBLIC, museumPublishPrice, museumExtendPrice, museumTerm } from '../../src/lib/museumPlans.js';
import { parseBoxOrder } from '../../src/lib/boxShop.js';
import { safeEqual } from '../_lib/telegramLink.js';
import { occasionPrice, isPublicOccasion, isRichOccasion } from '../../src/lib/occasions.js';

const INVITATION_PRICE = 19000; // сум, см. ТЗ раздел 3 (цена задаётся только здесь, клиент её не передаёт)
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_PENDING_PER_INVITATION = 5; // защита от спама строк в payments
const PENDING_WINDOW_MS = 60 * 60_000; // за какой срок считаем незавершённые попытки

// Какая кнопка оплаты: белый список, а не что угодно от клиента
function pickMethod(value) {
  if (value === 'payme') return 'payme';
  return value === PAYMENT_METHOD.CARD ? PAYMENT_METHOD.CARD : PAYMENT_METHOD.INVOICE;
}
const providerReady = (method) => (method === 'payme' ? isPaymeConfigured() : isClickConfigured());
const providerName = (method) => (method === 'payme' ? 'payme' : 'click');

// Ссылка на оплату. Click получает id приглашения/подарка (merchant_trans_id),
// Payme — id строки payments (account.order_id).
function buildPaymentUrl({ method, payment, targetId, amount, returnUrl, lang }) {
  if (method === 'payme') return paymeProvider.createPayment({ orderId: payment.id, amount, returnUrl, lang });
  return clickProvider.createPayment({ invitationId: targetId, amount, returnUrl, method });
}

let adminClient = null;
function getAdmin() {
  if (!adminClient) {
    adminClient = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });
  }
  return adminClient;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'method not allowed' });
  }

  // Грубый лимит по IP до любых обращений к БД и Supabase Auth.
  if (!rateLimit(`click-create:${clientIp(req)}`, { max: 20, windowMs: 60_000 })) {
    return res.status(429).json({ error: 'слишком много запросов' });
  }

  const authHeader = req.headers.authorization || '';
  const accessToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  if (!accessToken) {
    return res.status(401).json({ error: 'не авторизован' });
  }

  // Токен пользователя проверяем через Supabase Auth, а читаем данные уже
  // от его имени (RLS не даст увидеть чужое приглашение).
  const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false },
  });

  const { data: userData, error: userError } = await supabase.auth.getUser(accessToken);
  if (userError || !userData?.user) {
    return res.status(401).json({ error: 'не авторизован' });
  }
  const userId = userData.user.id;

  if (!rateLimit(`click-create-user:${userId}`, { max: 10, windowMs: 60_000 })) {
    return res.status(429).json({ error: 'слишком много запросов' });
  }

  // Покупка подарочного кода «купи другу» — без приглашения (см. миграцию gift_codes)
  if (req.body?.purpose === 'gift') {
    return createGiftPayment(res, userId, pickMethod(req.body?.method), req.body?.lang);
  }

  // «Сюрприз от всех» и праздничный набор к шкатулке (см. миграцию box_shop)
  if (req.body?.purpose === 'box') {
    return createBoxPayment(res, userId, req.body);
  }

  // Черновик повода (день рождения) сохраняет сервер: так он сам проверяет
  // повод и поля, а клиенту не нужно право записи колонки occasion.
  if (req.body?.purpose === 'occasion-draft') {
    return saveOccasionDraft(res, supabase, userId, req.body);
  }
  // Правка уже опубликованного поздравления: в пределах срока правки (3 дня)
  if (req.body?.purpose === 'occasion-edit') {
    return editOccasion(res, userId, req.body);
  }

  const invitationId = req.body?.invitationId;
  if (typeof invitationId !== 'string' || !UUID_RE.test(invitationId)) {
    return res.status(400).json({ error: 'invitationId обязателен' });
  }

  // Какая из двух кнопок оплаты — "через CLICK" или "картой". Белый список,
  // а не что угодно от клиента: это пишется в payments.method (constraint
  // в БД всё равно отбракует мусор, но лучше 400, чем 500 от констрейнта).
  const method = pickMethod(req.body?.method);

  const { data: invitation, error: invitationError } = await supabase
    .from('invitations')
    .select('id, status, user_id, kind, reply_to, occasion')
    .eq('id', invitationId)
    .single();

  // Явная проверка владельца: опубликованные приглашения читаются всеми по RLS,
  // и без неё можно было бы создать платёж за чужое приглашение.
  if (invitationError || !invitation || invitation.user_id !== userId) {
    return res.status(404).json({ error: 'приглашение не найдено' });
  }

  // Музей: цена зависит от срока. Срок читаем из базы или проверяем по белому
  // списку, сумма считается только здесь. Продлить можно лишь живую ссылку.
  const isExtension = req.body?.purpose === 'extend';
  // Закончившийся музей тоже можно продлить, пока файлы не удалены (см. api/museum.js)
  if (isExtension && (invitation.kind !== 'museum' || !['published', 'expired'].includes(invitation.status))) {
    return res.status(409).json({ error: 'этот музей нельзя продлить' });
  }
  if (!isExtension && invitation.status === 'published') {
    return res.status(409).json({ error: 'приглашение уже опубликовано' });
  }

  const admin = getAdmin();

  // Владельцы сервиса (profiles.is_admin) публикуют без оплаты: тот же UPDATE,
  // что делает вебхук Click после списания, только без строки в payments,
  // чтобы бесплатные приглашения не попадали в выручку. Флаг читаем через
  // service role: клиент его подделать не может.
  const { data: profile } = await admin
    .from('profiles')
    .select('is_admin')
    .eq('id', userId)
    .maybeSingle();
  if (profile?.is_admin) {
    // Продление музея владельцем: сразу добавляем срок, без оплаты
    if (isExtension) {
      const days = museumTerm(req.body?.termDays)?.days;
      if (!days) return res.status(400).json({ error: 'неверный срок' });
      const { data: current } = await admin.from('invitations').select('expires_at').eq('id', invitationId).single();
      const from = Math.max(Date.now(), new Date(current?.expires_at || 0).getTime());
      const until = new Date(from + days * 86400000).toISOString();
      const { error: extendError } = await admin
        .from('invitations')
        .update({ expires_at: until, edit_until: until, expiry_reminded_at: null, status: 'published' })
        .eq('id', invitationId);
      if (extendError) {
        console.error('click/create: admin free extend failed', extendError);
        return res.status(500).json({ error: 'не удалось продлить' });
      }
      return res.status(200).json({ extended: true, free: true });
    }
    const { data: published, error: publishError } = await admin
      .from('invitations')
      .update({ status: 'published' })
      .eq('id', invitationId)
      .select('slug')
      .single();
    if (publishError) {
      console.error('click/create: admin free publish failed', publishError);
      return res.status(500).json({ error: 'не удалось опубликовать' });
    }
    return res.status(200).json({ published: true, free: true, slug: published.slug });
  }

  // Пока музей не запущен, оплатить его не может никто, кроме владельца
  if (invitation.kind === 'museum' && !MUSEUM_PUBLIC) {
    return res.status(403).json({ error: 'музей пока недоступен' });
  }

  // Поводы: у каждого открытого клиентам своя цена (src/lib/occasions.js).
  // Повод читаем из базы, а не из запроса, — подменить его клиент не может.
  const occasionAmount = invitation.kind === 'occasion' ? occasionPrice(invitation.occasion?.scn) : null;
  if (invitation.kind === 'occasion' && occasionAmount === null) {
    return res.status(403).json({ error: 'этот повод пока недоступен' });
  }

  // Новый год бесплатный: публикуем сразу, без строки в payments. Лимит — от спама.
  if (occasionAmount === 0) {
    const { count } = await admin.from('invitations').select('id', { count: 'exact', head: true })
      .eq('user_id', userId).eq('kind', 'occasion').eq('occasion->>scn', 'newyear').not('published_at', 'is', null)
      .gte('published_at', new Date(Date.now() - 86400000).toISOString());
    if ((count ?? 0) >= 30) return res.status(429).json({ error: 'сегодня уже много поздравлений, продолжи завтра' });
    const { data: published, error: publishError } = await admin
      .from('invitations').update({ status: 'published' }).eq('id', invitationId).select('slug').single();
    if (publishError) {
      console.error('click/create: new year free publish failed', publishError);
      return res.status(500).json({ error: 'не удалось опубликовать' });
    }
    return res.status(200).json({ published: true, free: true, slug: published.slug });
  }

  let amount = occasionAmount ?? INVITATION_PRICE;
  let termDays = null;
  let features = null;
  if (invitation.kind === 'museum') {
    if (isExtension) {
      if (!museumTerm(req.body?.termDays)) {
        return res.status(400).json({ error: 'неверный срок' });
      }
      const { data: content } = await admin.from('museum_content').select('purged_at').eq('invitation_id', invitationId).maybeSingle();
      if (!content || content.purged_at) return res.status(409).json({ error: 'файлы этого музея уже удалены' });
      termDays = Number(req.body.termDays);
      amount = museumExtendPrice(termDays);
    } else {
      const { data: content } = await admin
        .from('museum_content')
        .select('term_days, tier, theme, voice_url, song_url')
        .eq('invitation_id', invitationId)
        .maybeSingle();
      if (!content) return res.status(404).json({ error: 'музей не найден' });
      termDays = content.term_days;
      // Снимок оплаченного: всё, что появится позже, при публикации будет снято
      features = { tier: content.tier, theme: content.theme, voice: Boolean(content.voice_url), song: Boolean(content.song_url) };
      amount = museumPublishPrice({ termDays, ...features });
    }
  }

  // Промокод: скидку считает только сервер. Один и тот же код человек может
  // использовать один раз; общий лимит и срок — в promo_codes.
  let promo = null;
  const promoInput = typeof req.body?.promoCode === 'string'
    ? req.body.promoCode.trim().toUpperCase().slice(0, 24) : '';

  // Подарочный код: одно бесплатное приглашение (не музей), ровно один раз
  if (promoInput.startsWith('GIFT-') && !isExtension) {
    if (invitation.kind === 'museum') return res.status(400).json({ error: 'подарочный код не для музея', promoInvalid: true });
    // Код куплен за цену свидания (19 000), а поздравление дороже
    if (invitation.kind === 'occasion') return res.status(400).json({ error: 'подарочный код действует только на приглашение на свидание', promoInvalid: true });
    return redeemGift(res, admin, { code: promoInput, userId, invitationId, method });
  }

  if (promoInput && !isExtension) {
    const { data: pc } = await admin
      .from('promo_codes')
      .select('code, discount_percent, max_uses, expires_at, is_active, partner_id')
      .eq('code', promoInput)
      .maybeSingle();
    let valid = Boolean(pc?.is_active) && (!pc.expires_at || new Date(pc.expires_at) > new Date());
    if (valid && pc.max_uses) {
      const { count } = await admin.from('payments').select('id', { count: 'exact', head: true })
        .eq('promo_code', pc.code).eq('status', 'paid');
      valid = (count ?? 0) < pc.max_uses;
    }
    if (valid) {
      const { count } = await admin.from('payments').select('id', { count: 'exact', head: true })
        .eq('promo_code', pc.code).eq('status', 'paid').eq('user_id', userId);
      valid = (count ?? 0) === 0;
    }
    if (!valid) return res.status(400).json({ error: 'промокод недействителен', promoInvalid: true });
    promo = pc;
    amount = Math.round((amount * (100 - pc.discount_percent)) / 100 / 100) * 100;
    if (amount > 0 && amount < 1000) amount = 1000; // меньше Click не примет
  }

  // Ответ получательницы на приглашение (открытка / «спасибо за вечер») —
  // бесплатно, один раз на приглашение. Проверяем, что это настоящий ответ: на
  // исходное приглашение ответили «да», это не своё же приглашение, и
  // бесплатный ответ на него ещё не использован.
  if (!isExtension && invitation.kind !== 'museum' && invitation.reply_to
      && await replyDiscountAllowed(admin, invitation, userId)) {
    // Ответ девушки бесплатный: публикуем сразу, строка в payments на 0 сум
    // (provider 'reply') — чтобы ответ считался использованным
    const { error: freeError } = await admin.from('payments').insert({
      user_id: userId, invitation_id: invitationId, amount: 0, status: 'paid', method,
      provider: 'reply', purpose: 'publish',
    });
    if (freeError) {
      console.error('click/create: reply payment insert failed', freeError);
      return res.status(500).json({ error: 'не удалось опубликовать' });
    }
    const { data: published, error: publishError } = await admin
      .from('invitations').update({ status: 'published' }).eq('id', invitationId).select('slug').single();
    if (publishError) {
      console.error('click/create: reply publish failed', publishError);
      return res.status(500).json({ error: 'не удалось опубликовать' });
    }
    return res.status(200).json({ published: true, free: true, reply: true, slug: published.slug });
  }

  // Промокод на 100%: публикуем сразу, без Click, но с записью в payments
  // (сумма 0) — чтобы было видно, сколько раз код использован.
  if (promo && amount === 0) {
    const { error: freeError } = await admin.from('payments').insert({
      user_id: userId, invitation_id: invitationId, amount: 0, status: 'paid', method,
      provider: 'promo', promo_code: promo.code, partner_id: promo.partner_id || null,
      term_days: termDays, features, purpose: 'publish',
    });
    if (freeError) {
      console.error('click/create: promo payment insert failed', freeError);
      return res.status(500).json({ error: 'не удалось применить промокод' });
    }
    const { data: published, error: publishError } = await admin
      .from('invitations').update({ status: 'published' }).eq('id', invitationId).select('slug').single();
    if (publishError) {
      console.error('click/create: promo publish failed', publishError);
      return res.status(500).json({ error: 'не удалось опубликовать' });
    }
    return res.status(200).json({ published: true, free: true, promo: promo.code, slug: published.slug });
  }

  if (!providerReady(method)) {
    return res.status(503).json({ error: 'оплата временно недоступна' });
  }

  // Считаем только свежие попытки. Без окна брошенные оплаты (пользователь
  // ушёл на страницу Click и закрыл вкладку) копились бы вечно, и после пятой
  // приглашение становилось бы неоплачиваемым НАВСЕГДА — «попробуйте позже»
  // не помогало бы, спасала бы только ручная правка БД. Окно делает лимит тем,
  // чем он задумывался: защитой от спама, а не пожизненной блокировкой.
  //
  // Сами строки при этом не трогаем: pending-платёж остаётся pending, и если
  // Click всё-таки пришлёт по нему Prepare, тот его найдёт (handlePrepare
  // ищет по status='pending').
  const pendingSince = new Date(Date.now() - PENDING_WINDOW_MS).toISOString();
  const { count: pendingCount } = await admin
    .from('payments')
    .select('id', { count: 'exact', head: true })
    .eq('invitation_id', invitationId)
    .eq('status', 'pending')
    .gte('created_at', pendingSince);
  if ((pendingCount ?? 0) >= MAX_PENDING_PER_INVITATION) {
    return res.status(429).json({ error: 'слишком много неоплаченных попыток, попробуйте позже' });
  }

  // Платежи создаёт только сервер: клиентам запись в payments закрыта.
  const { data: payment, error: paymentError } = await admin
    .from('payments')
    .insert({
      user_id: userId,
      invitation_id: invitationId,
      amount,
      status: 'pending',
      method,
      provider: providerName(method),
      term_days: termDays,
      features,
      purpose: isExtension ? 'extend' : 'publish',
      promo_code: promo?.code || null,
      ...(promo?.partner_id ? { partner_id: promo.partner_id } : {}),
    })
    .select()
    .single();

  if (paymentError) {
    console.error('click/create: failed to create payment row', paymentError);
    return res.status(500).json({ error: 'не удалось создать платёж' });
  }

  const { paymentUrl } = await buildPaymentUrl({
    method,
    payment,
    targetId: invitationId,
    amount,
    returnUrl: `${process.env.PUBLIC_APP_URL || 'https://senti.uz'}${isExtension ? '/dashboard' : `/payment/${invitationId}`}`,
    lang: req.body?.lang,
  });

  return res.status(200).json({ paymentUrl, paymentId: payment.id });
}


// ── Подарочные коды ────────────────────────────────────────────────────

const GIFT_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // без 0/O и 1/I

function newGiftCode() {
  return `GIFT-${Array.from({ length: 6 }, () => GIFT_ALPHABET[randomInt(GIFT_ALPHABET.length)]).join('')}`;
}

// Шкатулки: покупка — та же строка gift_codes, только с product. Когда вебхук
// отметит её оплаченной, база сама создаст сюрприз или включит набор.
async function createBoxPayment(res, userId, body) {
  const order = parseBoxOrder(body);
  if (!order) return res.status(400).json({ error: 'проверь имена и дату' });
  const admin = getAdmin();
  if (order.product === 'kit') {
    const { data: box } = await admin.from('ny_boxes').select('owner_key, kind, kit_at').eq('slug', order.slug).maybeSingle();
    if (!box || !safeEqual(order.key, box.owner_key)) return res.status(404).json({ error: 'шкатулка не найдена' });
    if (box.kind === 'ny' || box.kit_at) return res.status(409).json({ error: 'набор уже есть' });
  }
  const { data: profile } = await admin.from('profiles').select('is_admin').eq('id', userId).maybeSingle();
  const method = pickMethod(body.method);
  if (!profile?.is_admin && !providerReady(method)) return res.status(503).json({ error: 'оплата временно недоступна' });
  return payGiftRow(res, admin, {
    userId, method, lang: body.lang, amount: order.amount, returnPath: '/buy', features: { product: order.product },
    row: { product: order.product, box_slug: order.slug || null, payload: order.payload || null }, free: Boolean(profile?.is_admin),
  });
}

async function createGiftPayment(res, userId, method, lang) {
  if (!providerReady(method)) {
    return res.status(503).json({ error: 'оплата временно недоступна' });
  }
  return payGiftRow(res, getAdmin(), { userId, method, lang, amount: INVITATION_PRICE, returnPath: '/gift' });
}

async function payGiftRow(res, admin, { userId, method, lang, amount, returnPath, row = {}, features = null, free = false }) {

  // Защита от спама: не больше 5 неоплаченных подарков за час
  const since = new Date(Date.now() - PENDING_WINDOW_MS).toISOString();
  const { count } = await admin.from('gift_codes').select('id', { count: 'exact', head: true })
    .eq('buyer_id', userId).eq('status', 'pending').gte('created_at', since);
  if ((count ?? 0) >= MAX_PENDING_PER_INVITATION) {
    return res.status(429).json({ error: 'слишком много неоплаченных попыток, попробуйте позже' });
  }

  let gift = null;
  for (let i = 0; i < 3 && !gift; i += 1) {
    const { data, error } = await admin.from('gift_codes')
      .insert({ code: newGiftCode(), buyer_id: userId, amount, ...row })
      .select('id, code').single();
    if (!error) gift = data;
    else if (error.code !== '23505') {
      console.error('click/create: gift insert failed', error);
      return res.status(500).json({ error: 'не удалось создать подарок' });
    }
  }
  if (!gift) return res.status(500).json({ error: 'не удалось создать подарок' });

  // Владелец сервиса получает без оплаты и без строки в выручке, как и приглашения
  if (free) {
    const { error } = await admin.from('gift_codes').update({ status: 'active', paid_at: new Date().toISOString() }).eq('id', gift.id).eq('status', 'pending');
    if (error) {
      console.error('click/create: free box product failed', error);
      return res.status(500).json({ error: 'не удалось создать' });
    }
    return res.status(200).json({ free: true, giftId: gift.id });
  }

  const { data: payment, error: paymentError } = await admin.from('payments').insert({
    user_id: userId, gift_id: gift.id, amount, status: 'pending', method, provider: providerName(method), purpose: 'gift', features,
  }).select().single();
  if (paymentError) {
    console.error('click/create: gift payment insert failed', paymentError);
    return res.status(500).json({ error: 'не удалось создать платёж' });
  }

  // В Click уходит id подарка — он вернётся в merchant_trans_id
  const { paymentUrl } = await buildPaymentUrl({
    method,
    payment,
    targetId: gift.id,
    amount,
    returnUrl: `${process.env.PUBLIC_APP_URL || 'https://senti.uz'}${returnPath}/${gift.id}`,
    lang,
  });
  return res.status(200).json({ paymentUrl, paymentId: payment.id, giftId: gift.id });
}

async function redeemGift(res, admin, { code, userId, invitationId, method }) {
  // Забираем код атомарно: два одновременных запроса не смогут погасить его дважды
  const { data: claimed, error: claimError } = await admin.from('gift_codes')
    .update({ status: 'redeemed', redeemed_by: userId, redeemed_invitation_id: invitationId, redeemed_at: new Date().toISOString() })
    .eq('code', code).eq('status', 'active')
    .select('id, code').maybeSingle();
  if (claimError) {
    console.error('click/create: gift claim failed', claimError);
    return res.status(500).json({ error: 'не удалось применить подарок' });
  }
  if (!claimed) return res.status(400).json({ error: 'подарочный код недействителен', promoInvalid: true });

  const release = () => admin.from('gift_codes')
    .update({ status: 'active', redeemed_by: null, redeemed_invitation_id: null, redeemed_at: null })
    .eq('id', claimed.id);

  const { error: payError } = await admin.from('payments').insert({
    user_id: userId, invitation_id: invitationId, amount: 0, status: 'paid', method,
    provider: 'promo', promo_code: claimed.code, gift_id: claimed.id, purpose: 'publish',
  });
  if (payError) {
    console.error('click/create: gift redeem payment failed', payError);
    await release();
    return res.status(500).json({ error: 'не удалось применить подарок' });
  }
  const { data: published, error: publishError } = await admin
    .from('invitations').update({ status: 'published' }).eq('id', invitationId).select('slug').single();
  if (publishError) {
    console.error('click/create: gift publish failed', publishError);
    return res.status(500).json({ error: 'не удалось опубликовать' });
  }
  return res.status(200).json({ published: true, free: true, promo: claimed.code, gift: true, slug: published.slug });
}


async function replyDiscountAllowed(admin, invitation, userId) {
  try {
    const { data: original } = await admin.from('invitations')
      .select('id, user_id, kind').eq('id', invitation.reply_to).maybeSingle();
    if (!original || original.user_id === userId || (original.kind && original.kind !== 'invite')) return false;
    const { data: resp } = await admin.from('responses')
      .select('answered_yes').eq('invitation_id', original.id)
      .order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (!resp?.answered_yes) return false;
    const { data: siblings } = await admin.from('invitations')
      .select('id').eq('reply_to', original.id).neq('id', invitation.id);
    const ids = (siblings || []).map((r) => r.id);
    if (!ids.length) return true;
    const { count } = await admin.from('payments').select('id', { count: 'exact', head: true })
      .in('invitation_id', ids).eq('status', 'paid');
    return (count ?? 0) === 0;
  } catch (err) {
    console.error('click/create: reply discount check failed', err?.message || err);
    return false;
  }
}


// ---------- Черновик повода ----------

const OCC_SCENARIOS = ['bday', 'sorry', 'women', 'anniv', 'proud', 'newyear'];
const OCC_ROLES = ['friend', 'love', 'mom', 'dad', 'sibling', 'colleague', 'other'];
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const MEDIA_URL_RE = /^https:\/\/[^\s"'<>]+$/;

// Белый список полей с ограничением длины: в jsonb попадает только то, что
// умеет показывать public/occasion.html, и ничего больше.
export function cleanOccasion(o) {
  const scn = OCC_SCENARIOS.includes(o?.scn) ? o.scn : null;
  if (!scn) return null;
  const out = {
    scn,
    lang: o.lang === 'uz' ? 'uz' : 'ru',
    to: str(o.to, 16),
    toF: Boolean(o.toF),
    from: str(o.from, 16),
    fromF: Boolean(o.fromF),
  };
  if (!out.to || !out.from) return null;
  if (isRichOccasion(scn)) {
    out.rel = OCC_ROLES.includes(o.rel) ? o.rel : 'other';
    out.wish = str(o.wish, 220);
    const age = parseInt(o.age, 10);
    out.age = scn === 'bday' && age >= 1 && age <= 120 ? String(age) : '';
    out.gift = str(o.gift, 50);
    // Новый год открывается только 1 января, другие даты не принимаем
    const openAt = /^\d{4}-\d{2}-\d{2}$/.test(o.openAt || '') ? o.openAt : '';
    out.openAt = scn === 'newyear' && !openAt.endsWith('-01-01') ? '' : openAt;
  } else if (scn === 'sorry') {
    out.reason = str(o.reason, 160);
    // свои заголовки экранов; пустые не храним, тогда получатель видит готовый текст
    out.texts = {};
    for (const [k, max] of [['cover', 60], ['wrong', 50], ['instead', 40], ['q', 50], ['yes', 24], ['peace', 24]]) { const v = str(o.texts?.[k], max); if (v) out.texts[k] = v; }
    out.peace = Array.isArray(o.peace) ? o.peace.slice(0, 6).map((x) => str(x, 40)).filter(Boolean) : [];
  } else {
    out.wish = str(o.wish, 220);
    if (scn === 'anniv') out.since = /^\d{4}-\d{2}-\d{2}$/.test(o.since || '') ? o.since : '';
  }
  const photos = Array.isArray(o.photos) ? o.photos : [];
  out.photos = photos.slice(0, 5)
    .filter((x) => x && typeof x.url === 'string' && x.url.length <= 600 && MEDIA_URL_RE.test(x.url))
    .map((x) => {
      const y = { url: x.url, type: str(x.type, 40) };
      // экран извинения и кадр: точка в процентах и масштаб (src/app-builder/PhotoFraming.jsx)
      if (scn === 'sorry') y.slot = ['cover', 'confess', 'peace', 'ask', 'yes'].includes(x.slot) ? x.slot : 'cover';
      for (const [k, min, max] of [['x', 0, 100], ['y', 0, 100], ['z', 1, 3]]) if (Number.isFinite(x[k])) y[k] = Math.min(max, Math.max(min, x[k]));
      return y;
    });
  // Голосовое автора (день рождения): только https-ссылка на аудио из хранилища
  const v = o.voice;
  if (isRichOccasion(scn) && v && typeof v.url === 'string' && v.url.length <= 600 && MEDIA_URL_RE.test(v.url)
    && typeof v.type === 'string' && /^audio\//.test(v.type)) {
    out.voice = { url: v.url, type: str(v.type, 40), dur: Math.max(0, Math.min(60, Math.round(Number(v.dur) || 0))) };
  }
  // Фоновая музыка автора (день рождения): https-ссылка на аудио из хранилища
  const sg = o.song;
  if (isRichOccasion(scn) && sg && typeof sg.url === 'string' && sg.url.length <= 600 && MEDIA_URL_RE.test(sg.url)
    && typeof sg.type === 'string' && /^audio\//.test(sg.type)) {
    out.song = { url: sg.url, type: str(sg.type, 40), name: str(sg.name, 80) };
  }
  if (out.photos.length) {
    out.photo = out.photos[0].url;
    out.photoType = out.photos[0].type;
  }
  return out;
}

async function saveOccasionDraft(res, userSupabase, userId, body) {
  const occasion = cleanOccasion(body?.occasion);
  if (!occasion) return res.status(400).json({ error: 'заполните, кому и от кого' });

  // Клиентам открыты день рождения, Новый год и извинение, остальные поводы — владельцам сервиса
  if (!isPublicOccasion(occasion.scn)) {
    const { data: profile } = await getAdmin().from('profiles').select('is_admin').eq('id', userId).maybeSingle();
    if (!profile?.is_admin) return res.status(403).json({ error: 'этот повод пока недоступен' });
  }

  const row = {
    occasion,
    recipient_name: occasion.to,
    recipient_gender: occasion.toF ? 'female' : 'male',
  };
  const admin = getAdmin();

  // Повторная попытка оплаты: перезаписываем свой же черновик, а не плодим строки
  const reuseId = body?.invitationId;
  if (typeof reuseId === 'string' && UUID_RE.test(reuseId)) {
    const { data: upd } = await admin
      .from('invitations')
      .update(row)
      .eq('id', reuseId)
      .eq('user_id', userId)
      .eq('kind', 'occasion')
      .eq('status', 'draft')
      .select('id, slug')
      .maybeSingle();
    if (upd) return res.status(200).json(upd);
  }

  // Не больше 20 черновиков поводов в сутки на человека — защита от мусора
  const since = new Date(Date.now() - 24 * 3600e3).toISOString();
  const { count } = await admin
    .from('invitations')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('kind', 'occasion')
    .eq('status', 'draft')
    .gte('created_at', since);
  if ((count || 0) >= 20) return res.status(429).json({ error: 'слишком много черновиков, попробуйте позже' });

  for (let attempt = 0; attempt < 3; attempt++) {
    const slug = Math.random().toString(36).slice(2, 10);
    const { data: ins, error } = await admin
      .from('invitations')
      .insert({
        ...row,
        user_id: userId,
        slug,
        kind: 'occasion',
        template_key: 'romantic',
        mood: 'romantic',
        card_shape: 'classic',
        status: 'draft',
      })
      .select('id, slug')
      .single();
    if (!error) return res.status(200).json(ins);
    if (error.code !== '23505') {
      console.error('occasion draft insert failed', error);
      return res.status(500).json({ error: 'не удалось сохранить черновик' });
    }
  }
  return res.status(500).json({ error: 'не удалось сохранить черновик' });
}

async function editOccasion(res, userId, body) {
  const id = body?.invitationId;
  if (typeof id !== 'string' || !UUID_RE.test(id)) return res.status(400).json({ error: 'invitationId обязателен' });
  const admin = getAdmin();
  const { data: inv } = await admin
    .from('invitations')
    .select('id, slug, status, user_id, kind, occasion, edit_until')
    .eq('id', id)
    .maybeSingle();
  if (!inv || inv.user_id !== userId || inv.kind !== 'occasion') return res.status(404).json({ error: 'поздравление не найдено' });
  if (inv.status !== 'published' && inv.status !== 'draft') return res.status(409).json({ error: 'срок правки закончился' });
  if (inv.status === 'published' && (!inv.edit_until || new Date(inv.edit_until).getTime() <= Date.now())) {
    return res.status(409).json({ error: 'срок правки закончился' });
  }
  // Повод менять нельзя — за него заплачено; остальное проходит тот же белый список
  const occasion = cleanOccasion({ ...(body?.occasion || {}), scn: inv.occasion?.scn });
  if (!occasion) return res.status(400).json({ error: 'заполните, кому и от кого' });
  const { error } = await admin
    .from('invitations')
    .update({ occasion, recipient_name: occasion.to, recipient_gender: occasion.toF ? 'female' : 'male' })
    .eq('id', id);
  if (error) {
    console.error('occasion edit failed', error);
    return res.status(500).json({ error: 'не удалось сохранить' });
  }
  return res.status(200).json({ id: inv.id, slug: inv.slug, status: inv.status });
}
