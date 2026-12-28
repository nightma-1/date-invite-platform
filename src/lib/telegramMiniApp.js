/**
 * © 2026 Senti. Все права защищены.
 *
 * senti.uz как Telegram Mini App (кнопка «Создать приглашение» в
 * @sentiuz_bot). Сайт тот же самый, здесь только подстройка под Telegram:
 *   - скрипт telegram-web-app.js грузим ТОЛЬКО внутри Telegram (Telegram
 *     передаёт #tgWebAppData в адресе при запуске), обычным посетителям он
 *     не нужен;
 *   - ready() + expand(): приложение на весь экран, без «шторки»;
 *   - ссылки t.me открываем через openTelegramLink — внутри Telegram это
 *     открывает чат, а не новую вкладку браузера.
 * Вход — тот же «через Telegram» (OIDC) внутри окна Mini App.
 */

import { track } from './analytics.js';
import { supabase } from './supabaseClient.js';

const FLAG = 'senti_miniapp';
let webApp = null;
let initDataRaw = '';
let colors = { header: '#ffffff', bg: '#ffffff' };

export function isMiniApp() {
  try {
    if (/tgWebAppData|tgWebAppPlatform/.test(window.location.hash)) {
      window.sessionStorage.setItem(FLAG, '1');
      return true;
    }
    return window.sessionStorage.getItem(FLAG) === '1';
  } catch {
    return false;
  }
}

// Вход внутри Mini App. У окна Telegram своё хранилище — сессия из Chrome
// сюда не попадает, поэтому входим по initData (подпись Telegram проверяет
// сервер, см. api/telegram/connect.js → miniapp_login). initData держим только
// в памяти: это пропуск на сутки, в хранилище ему делать нечего.
let loginPromise = Promise.resolve(null);

function readInitData() {
  try {
    const fromHash = new URLSearchParams(window.location.hash.slice(1)).get('tgWebAppData');
    if (fromHash) return fromHash;
  } catch { /* ниже */ }
  return window.Telegram?.WebApp?.initData || '';
}

async function autoLogin(initData) {
  try {
    const { data } = await supabase.auth.getSession();
    if (data.session) return data.session;
    if (!initData) return null;
    const res = await fetch('/api/telegram/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'miniapp_login', initData }),
    });
    if (!res.ok) { track('miniapp_login_skip', { status: res.status }); return null; }
    const { token_hash: tokenHash } = await res.json();
    const { data: verified, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'magiclink' });
    if (error) throw error;
    track('miniapp_login', {});
    return verified.session || null;
  } catch (err) {
    console.error('miniapp auto-login failed', err);
    return null;
  }
}

/** Ждать, пока Mini App попробует войти сам (вне Telegram — сразу null). */
export function miniAppLogin() {
  return loginPromise;
}

/** Подпись Telegram: по ней сервер узнаёт человека. Вне Mini App — пустая строка. */
export const getInitData = () => initDataRaw || (isMiniApp() ? window.Telegram?.WebApp?.initData || '' : '');

function paint() {
  try {
    webApp?.setHeaderColor?.(colors.header);
    webApp?.setBackgroundColor?.(colors.bg);
    webApp?.setBottomBarColor?.(colors.bg);
  } catch { /* старый Telegram */ }
}
/** Цвет шапки и фона окна под страницу; без аргументов — обычный белый */
export function setMiniAppColors(header = '#ffffff', bg = '#ffffff') {
  colors = { header, bg };
  paint();
}

/** Штатное сохранение файла в Telegram 8.0+. false — здесь не поддерживается. */
export function miniAppDownload(url, fileName) {
  if (!webApp?.isVersionAtLeast?.('8.0') || !webApp.downloadFile) return false;
  try { webApp.downloadFile({ url, file_name: fileName }); return true; } catch { return false; }
}
/** Имя из Telegram — только чтобы подставить в поле, для прав доступа не годится */
export function telegramFirstName() {
  try { return String(JSON.parse(new URLSearchParams(getInitData()).get('user') || 'null')?.first_name || '').slice(0, 30); } catch { return ''; }
}

/** Окно выбора чата с готовой карточкой (Telegram 8.0+) */
export const canShareMessage = () => Boolean(webApp?.isVersionAtLeast?.('8.0') && webApp.shareMessage);
export const shareMessage = (id) => webApp.shareMessage(id);

/** Кнопка «Назад» в шапке Telegram. Возвращает функцию, которая её убирает. */
export function showBackButton(onClick) {
  if (!isMiniApp()) return () => {};
  let b = null; let tries = 0; let timer = null;
  const attach = () => {
    b = window.Telegram?.WebApp?.BackButton || null;
    if (b) { b.onClick(onClick); b.show(); } else if (tries < 25) { tries += 1; timer = setTimeout(attach, 200); } // скрипт Telegram ещё грузится
  };
  attach();
  return () => { clearTimeout(timer); if (b) { b.offClick(onClick); b.hide(); } };
}

/** Вибрация: в Telegram — своя, в Android-браузере — обычная, иначе тишина */
export function haptic(kind = 'light') {
  try {
    const h = webApp?.HapticFeedback;
    if (h) { if (kind === 'success') h.notificationOccurred('success'); else h.impactOccurred(kind); } else navigator.vibrate?.(kind === 'heavy' ? 40 : 15);
  } catch { /* без вибрации */ }
}
/** Открыть ссылку в обычном браузере телефона */
export function openInBrowser(url) {
  if (webApp?.openLink) webApp.openLink(url); else window.open(url, '_blank', 'noopener');
}
export const closeMiniApp = () => webApp?.close?.();

export function initMiniApp() {
  if (!isMiniApp()) return;
  initDataRaw = readInitData();
  loginPromise = autoLogin(initDataRaw);
  const script = document.createElement('script');
  script.src = 'https://telegram.org/js/telegram-web-app.js';
  script.async = true;
  script.onload = () => {
    try {
      webApp = window.Telegram?.WebApp || null;
      if (!webApp) return;
      webApp.ready();
      webApp.expand();
      paint();
      webApp.disableVerticalSwipes?.(); // свайп вниз в конструкторе не должен закрывать приложение
      track('miniapp_open', { platform: webApp.platform || null });
    } catch { /* без Telegram-обвязки сайт работает как обычно */ }
  };
  document.head.appendChild(script);
}

/** Окно «Отправить в Telegram»: выбрать чат и переслать ссылку */
export function shareToTelegram(url, text = '') {
  const shareUrl = `https://t.me/share/url?${new URLSearchParams({ url, text })}`;
  try {
    if (webApp?.openTelegramLink) {
      webApp.openTelegramLink(shareUrl);
      return;
    }
  } catch { /* ниже — обычное окно */ }
  window.open(shareUrl, '_blank', 'noopener');
}
