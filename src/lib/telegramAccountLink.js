/**
 * © 2026 Senti. Все права защищены (см. LICENSE в корне проекта).
 *
 * Один аккаунт на человека: привязка входа через Telegram к аккаунту с почтой.
 *
 * Раньше «по почте» и «через Telegram» были двумя разными аккаунтами, и
 * приглашение из одного не было видно в другом (в Mini App бота —
 * «Приглашение не найдено»). Теперь в кабинете аккаунта с почтой есть кнопка
 * «Привязать вход через Telegram»:
 *   1. запоминаем сессию аккаунта с почтой (localStorage, на 55 минут);
 *   2. входим через Telegram — Supabase отдаёт Telegram-сессию (новую или
 *      уже существующего Telegram-аккаунта);
 *   3. после возврата /api/account/claim (action = link_telegram) переносит
 *      всё с Telegram-аккаунта на аккаунт с почтой и перевешивает на него
 *      вход через Telegram;
 *   4. возвращаем сессию аккаунта с почтой. Дальше и почта, и Telegram
 *      открывают один и тот же аккаунт.
 */

import { createClient } from '@supabase/supabase-js';
import { supabase, SUPABASE_URL, SUPABASE_ANON_KEY } from './supabaseClient.js';
import { track } from './analytics.js';

const LINK_KEY = 'senti_tg_link';
const LINK_TTL_MS = 55 * 60 * 1000;
export const TELEGRAM_PROVIDER = 'custom:telegram';
export const LINK_EVENT = 'senti:telegram-link';

export function hasTelegramLogin(user) {
  return Boolean(
    user?.identities?.some((i) => i.provider === TELEGRAM_PROVIDER)
    || user?.app_metadata?.providers?.includes?.(TELEGRAM_PROVIDER)
  );
}

/** Можно ли предложить привязку: аккаунт с почтой без входа через Telegram. */
export function canLinkTelegram(session) {
  const user = session?.user;
  return Boolean(user && !user.is_anonymous && user.email && !hasTelegramLogin(user));
}

/** Кнопка «Привязать вход через Telegram». Уводит на страницу Telegram. */
export async function startTelegramLink() {
  const { data } = await supabase.auth.getSession();
  const session = data.session;
  if (!canLinkTelegram(session)) return { error: 'not_linkable' };
  try {
    window.localStorage.setItem(LINK_KEY, JSON.stringify({
      uid: session.user.id,
      access: session.access_token,
      refresh: session.refresh_token,
      at: Date.now(),
    }));
  } catch {
    return { error: 'no_storage' };
  }
  track('telegram_link_start', {});
  const redirectTo = `${window.location.origin}/dashboard`;
  const { error } = await supabase.auth.signInWithOAuth({
    provider: TELEGRAM_PROVIDER,
    options: { redirectTo },
  });
  if (error) {
    window.localStorage.removeItem(LINK_KEY);
    return { error: error.message || 'oauth_failed' };
  }
  return { ok: true };
}

function readPending() {
  try {
    const raw = window.localStorage.getItem(LINK_KEY);
    if (!raw) return null;
    const pending = JSON.parse(raw);
    if (!pending?.refresh || !pending?.uid || Date.now() - (pending.at || 0) > LINK_TTL_MS) {
      window.localStorage.removeItem(LINK_KEY);
      return null;
    }
    return pending;
  } catch {
    return null;
  }
}

function emit(detail) {
  try { window.dispatchEvent(new CustomEvent(LINK_EVENT, { detail })); } catch { /* без события */ }
}

// Свежая пара токенов аккаунта с почтой. Отдельный клиент без хранилища —
// чтобы не трогать текущую (Telegram) сессию основного клиента.
async function refreshTarget(pending) {
  const tmp = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await tmp.auth.refreshSession({ refresh_token: pending.refresh });
  if (error || !data?.session) return null;
  return data.session;
}

let inFlight = null;

/**
 * Вернулись из Telegram с ожидающей привязкой — доводим её до конца.
 * Безопасно вызывать много раз: работает, только пока есть запомненная
 * привязка, и только один запрос за раз.
 */
export function finishTelegramLinkIfPending(session) {
  if (inFlight) return inFlight;
  const pending = readPending();
  if (!pending || !session || session.user.is_anonymous) return Promise.resolve(null);

  // Вход через Telegram открыл тот же аккаунт с почтой — уже привязано.
  if (session.user.id === pending.uid) {
    if (hasTelegramLogin(session.user)) {
      window.localStorage.removeItem(LINK_KEY);
      emit({ ok: true, already: true });
    }
    return Promise.resolve(null);
  }
  // Сессия ни Telegram, ни исходного аккаунта (вошли куда-то ещё) — не трогаем.
  if (!hasTelegramLogin(session.user)) return Promise.resolve(null);

  inFlight = (async () => {
    let result = { ok: false, code: 'failed' };
    const target = await refreshTarget(pending);
    try {
      if (!target) {
        result = { ok: false, code: 'target_expired' };
        return result;
      }
      const res = await fetch('/api/account/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ action: 'link_telegram', targetToken: target.access_token }),
      });
      const data = await res.json().catch(() => ({}));
      result = res.ok ? { ok: true, ...data } : { ok: false, code: data.code || `http_${res.status}` };
      return result;
    } catch {
      return result;
    } finally {
      // 5xx можно повторить кнопкой; остальное — забываем.
      if (result.ok || !String(result.code).startsWith('http_5')) {
        try { window.localStorage.removeItem(LINK_KEY); } catch { /* ок */ }
      }
      // В любом случае возвращаем человека в аккаунт с почтой, из которого он
      // начинал, — даже если привязать не вышло, чтобы не оставить его во
      // втором (Telegram) аккаунте.
      if (target) {
        try {
          await supabase.auth.setSession({ access_token: target.access_token, refresh_token: target.refresh_token });
        } catch { /* останется в Telegram-аккаунте, привязку можно повторить */ }
      }
      track(result.ok ? 'telegram_link_done' : 'telegram_link_failed', {
        code: result.ok ? null : result.code,
        invitations: result.invitations || 0,
      });
      emit(result);
      inFlight = null;
    }
  })();
  return inFlight;
}

/** Подписка на вход: вызывается один раз из App. */
let initialized = false;
export function initTelegramLink() {
  if (initialized) return;
  initialized = true;
  try {
    supabase.auth.onAuthStateChange((_event, session) => {
      // Внутри колбэка нельзя ждать запросы Supabase — откладываем.
      if (session) setTimeout(() => finishTelegramLinkIfPending(session), 0);
    });
  } catch { /* не подписались — привязку можно повторить */ }
}
