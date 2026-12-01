/**
 * © 2026 Senti. Все права защищены (см. LICENSE в корне проекта).
 *
 * Перенос гостевого аккаунта на настоящий и привязка входа через Telegram
 * к аккаунту с почтой (action = link_telegram, см. linkTelegram ниже).
 *
 * Человек купил приглашение как гость (anonymous sign-in, см.
 * src/lib/guestAccount.js), потом вошёл через Telegram или по почте. Клиент
 * присылает два токена: настоящей сессии (в заголовке) и гостевой (в теле).
 * Оба проверяем через Supabase Auth: владение гостем доказывает только его
 * собственный токен, поэтому чужие приглашения так не забрать.
 *
 * Пишем сервисным ключом: триггер guard_invitation_writes запрещает менять
 * user_id обычным пользователям, и это правильно — смена владельца
 * допустима только здесь, после проверки обоих токенов.
 */

import { createClient } from '@supabase/supabase-js';
import { rateLimit, clientIp } from '../_lib/rateLimit.js';

let adminClient = null;
function getAdmin() {
  if (!adminClient) {
    adminClient = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false },
    });
  }
  return adminClient;
}

async function userFromToken(token) {
  if (!token || typeof token !== 'string' || token.length > 4096) return null;
  const { data, error } = await getAdmin().auth.getUser(token);
  if (error || !data?.user) return null;
  return data.user;
}

// Таблицы, где строка принадлежит пользователю через user_id.
const OWNED_TABLES = [
  'invitations', 'payments', 'support_tickets', 'support_threads', 'analytics_events',
  'date_feedback', 'draft_reminders',
];
// Подарочные коды: кто купил и кто погасил (FK с ON DELETE SET NULL — без
// переноса при удалении аккаунта связь бы просто потерялась).
const OWNED_COLUMNS = [['gift_codes', 'buyer_id'], ['gift_codes', 'redeemed_by']];

// Перенос всего, что принадлежит source, на target. Профиль: забираем только
// то, чего у target ещё нет — подключённого бота уведомлений и реферальную
// метку блогера.
async function moveOwnedData(admin, sourceId, targetId) {
  const moved = {};
  const { data: profiles, error: profilesError } = await admin
    .from('profiles')
    .select('id, telegram_chat_id, telegram_username, referred_by, referred_at')
    .in('id', [sourceId, targetId]);
  if (profilesError) throw profilesError;
  const sourceProfile = profiles.find((p) => p.id === sourceId);
  const targetProfile = profiles.find((p) => p.id === targetId);

  if (sourceProfile && targetProfile) {
    const patch = {};
    if (!targetProfile.telegram_chat_id && sourceProfile.telegram_chat_id) {
      patch.telegram_chat_id = sourceProfile.telegram_chat_id;
      patch.telegram_username = sourceProfile.telegram_username;
    }
    if (!targetProfile.referred_by && sourceProfile.referred_by) {
      patch.referred_by = sourceProfile.referred_by;
      patch.referred_at = sourceProfile.referred_at;
    }
    if (Object.keys(patch).length > 0) {
      const { error } = await admin.from('profiles').update(patch).eq('id', targetId);
      if (error) throw error;
    }
  }

  for (const table of OWNED_TABLES) {
    const { data, error } = await admin
      .from(table)
      .update({ user_id: targetId })
      .eq('user_id', sourceId)
      .select('user_id');
    if (error) throw error;
    moved[table] = data?.length || 0;
  }
  for (const [table, column] of OWNED_COLUMNS) {
    const { error } = await admin.from(table).update({ [column]: targetId }).eq(column, sourceId);
    if (error) throw error;
  }
  // Кабинет блогера один на человека (partners.user_id уникален): переносим,
  // только если у target своего ещё нет.
  const { data: partnerRows, error: partnerError } = await admin
    .from('partners').select('user_id').in('user_id', [sourceId, targetId]);
  if (partnerError) throw partnerError;
  if (partnerRows.some((r) => r.user_id === sourceId) && !partnerRows.some((r) => r.user_id === targetId)) {
    const { error } = await admin.from('partners').update({ user_id: targetId }).eq('user_id', sourceId);
    if (error) throw error;
  }
  return moved;
}

const isTelegramIdentity = (i) => i.provider === 'custom:telegram';

/**
 * Привязка входа через Telegram к аккаунту с почтой (один аккаунт на
 * человека). Человек в кабинете нажал «Привязать Telegram» и вошёл через
 * Telegram. Клиент присылает токен Telegram-сессии (в заголовке) и токен
 * аккаунта с почтой, из которого он ушёл (в теле, targetToken).
 *
 * Если Telegram-аккаунт новый или в нём уже что-то создано — переносим всё
 * на аккаунт с почтой, перевешиваем Telegram-вход (move_telegram_identity) и
 * удаляем пустой Telegram-аккаунт. Дальше вход через Telegram открывает
 * аккаунт с почтой. Аккаунты с почтой никогда не удаляем и не сливаем.
 */
async function linkTelegram(req, res, telegramUser) {
  const target = await userFromToken(req.body?.targetToken);
  if (!target) return res.status(410).json({ error: 'сессия истекла, войдите заново', code: 'target_expired' });
  if (target.is_anonymous || !target.email) {
    return res.status(400).json({ error: 'нужен аккаунт с почтой', code: 'target_not_email' });
  }
  // Вход через Telegram уже открыл этот же аккаунт — значит, уже привязано.
  if (telegramUser.id === target.id) return res.status(200).json({ ok: true, already: true });

  const sourceIdentities = telegramUser.identities || [];
  if (!sourceIdentities.some(isTelegramIdentity)) {
    return res.status(400).json({ error: 'это не вход через Telegram', code: 'not_telegram' });
  }
  if (telegramUser.email || sourceIdentities.some((i) => !isTelegramIdentity(i))) {
    return res.status(409).json({ error: 'этот Telegram уже привязан к другому аккаунту с почтой', code: 'telegram_taken' });
  }
  if ((target.identities || []).some(isTelegramIdentity)) {
    return res.status(409).json({ error: 'к этому аккаунту уже привязан другой Telegram', code: 'target_has_telegram' });
  }

  const admin = getAdmin();
  let moved;
  try {
    moved = await moveOwnedData(admin, telegramUser.id, target.id);
    const { error } = await admin.rpc('move_telegram_identity', { p_source: telegramUser.id, p_target: target.id });
    if (error) throw error;
  } catch (err) {
    console.error('telegram link failed', { source: telegramUser.id, target: target.id, err: err?.message });
    return res.status(500).json({ error: 'не удалось привязать Telegram' });
  }

  try {
    await admin.auth.admin.deleteUser(telegramUser.id);
  } catch { /* пустой аккаунт без способа входа никому не мешает */ }

  return res.status(200).json({
    ok: true,
    invitations: moved.invitations || 0,
    payments: moved.payments || 0,
  });
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'method not allowed' });
  }
  if (!rateLimit(`account-claim:${clientIp(req)}`, { max: 10, windowMs: 60_000 })) {
    return res.status(429).json({ error: 'слишком много запросов' });
  }

  const authHeader = req.headers.authorization || '';
  const realToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  const realUser = await userFromToken(realToken);
  if (!realUser) return res.status(401).json({ error: 'не авторизован' });
  if (realUser.is_anonymous) return res.status(400).json({ error: 'нужен настоящий аккаунт' });

  if (req.body?.action === 'link_telegram') return linkTelegram(req, res, realUser);

  const guestUser = await userFromToken(req.body?.guestToken);
  if (!guestUser) return res.status(410).json({ error: 'гостевая сессия истекла' });
  if (!guestUser.is_anonymous) return res.status(400).json({ error: 'это не гостевой аккаунт' });
  if (guestUser.id === realUser.id) return res.status(200).json({ ok: true, invitations: 0 });

  const admin = getAdmin();
  let moved;
  try {
    moved = await moveOwnedData(admin, guestUser.id, realUser.id);
  } catch (err) {
    console.error('guest claim failed', { guest: guestUser.id, real: realUser.id, err: err?.message });
    return res.status(500).json({ error: 'не удалось перенести приглашения' });
  }

  // Пустой гостевой аккаунт больше не нужен. Профиль удалится каскадом.
  // Не получилось — не страшно: в нём уже ничего нет.
  try {
    await admin.auth.admin.deleteUser(guestUser.id);
  } catch { /* оставляем пустого гостя */ }

  return res.status(200).json({ ok: true, invitations: moved.invitations || 0, payments: moved.payments || 0 });
}
