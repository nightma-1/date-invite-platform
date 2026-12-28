/**
 * © 2026 Senti. Все права защищены.
 */

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabaseClient.js';
import { track } from '../lib/analytics.js';
import { isInAppBrowser, rememberGuestForClaim } from '../lib/guestAccount.js';
import './auth.css';
import { isMiniApp, miniAppLogin } from '../lib/telegramMiniApp.js';

// Вход через Telegram уводит человека со страницы на сайт
// провайдера и возвращает обратно уже с сессией. Telegram подключён в Supabase
// как свой OIDC-провайдер с идентификатором custom:telegram.
const OAUTH_PROVIDERS = [
  { id: 'custom:telegram', key: 'withTelegram' },
];

// Адрес, куда вернуть человека после входа: текущая страница, но без
// следов прошлой неудачной попытки. Если оставить ?error=… от предыдущего
// раза, Supabase вернёт ключи входа вместе со старой ошибкой, и клиент
// увидит ошибку и не войдёт.
function cleanReturnUrl() {
  const url = new URL(window.location.href);
  url.hash = '';
  ['error', 'error_code', 'error_description', 'code', 'state'].forEach((k) => url.searchParams.delete(k));
  return url.toString();
}

// Ответы сервера входа приходят на английском: частые переводим
function humanError(err, t) {
  const m = String(err?.message || '');
  if (/invalid login credentials/i.test(m)) return t('auth.wrongPassword');
  if (/at least \d+ characters|weak/i.test(m)) return t('auth.weakPassword');
  if (/rate limit|too many|only request this after/i.test(m)) return t('auth.tooMany');
  if (/not confirmed/i.test(m)) return t('auth.checkEmail');
  if (/invalid.*email|email.*invalid|validate email/i.test(m)) return t('auth.badEmail');
  if (/fetch|network|load failed/i.test(m)) return t('auth.offline');
  return t('auth.genericError');
}

function TelegramIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M21.9 4.3 18.6 19.9c-.2 1.1-.9 1.4-1.8.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1 9.3-8.4c.4-.4-.1-.6-.6-.2L6 13.4l-4.9-1.5c-1.1-.3-1.1-1.1.2-1.6L20.5 2.9c.9-.3 1.7.2 1.4 1.4Z" />
    </svg>
  );
}

export default function AuthGate({ onAuthenticated, onBeforeRedirect, initialError = null, context = 'default', title = null }) {
  const { t } = useTranslation();
  const [inApp] = useState(isInAppBrowser);
  const [linkCopied, setLinkCopied] = useState(false);

  // Сколько людей вообще увидели экран входа — без этого не понять, какая
  // доля уходит на нём, ничего не нажав (auth_start ставится только на клик).
  useEffect(() => {
    track('auth_view', { context, in_app: inApp });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function copyPageLink() {
    try {
      navigator.clipboard?.writeText(cleanReturnUrl());
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2000);
      track('auth_inapp_copy_link');
    } catch { /* нет буфера обмена — человек скопирует адрес сам */ }
  }
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [mode, setMode] = useState('signin');
  const [byEmail, setByEmail] = useState(context === 'admin');
  const [notice, setNotice] = useState(null);
  // Вернулись из Telegram с ошибкой (отменили вход, Telegram не ответил):
  // показываем понятный текст и убираем ?error=… из адреса.
  const [error, setError] = useState(() => {
    if (initialError) return initialError;
    try {
      const params = new URLSearchParams(window.location.search);
      if (!params.has('error')) return null;
      window.history.replaceState(null, '', cleanReturnUrl());
      return t('auth.oauthError');
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(false);
  // Внутри бота сначала пробуем войти сами по данным Telegram — форму
  // показываем, только если это не вышло (аккаунт не привязан к боту и т.п.).
  const [miniAppPending, setMiniAppPending] = useState(() => isMiniApp());
  useEffect(() => {
    if (!miniAppPending) return undefined;
    let cancelled = false;
    miniAppLogin().then((session) => {
      if (cancelled) return;
      if (session?.user) onAuthenticated?.(session.user);
      setMiniAppPending(false);
    });
    return () => { cancelled = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    if (!email || !password) { setError(t('auth.fillFields')); return; }
    setLoading(true);
    track('auth_start', { mode });
    // Гость (купил без регистрации) входит — запоминаем его, чтобы после
    // входа перенести приглашения на аккаунт (см. src/lib/guestAccount.js).
    await rememberGuestForClaim();
    try {
      const { data, error: authError } = mode === 'signin'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password });
      if (authError) throw authError;
      if (mode === 'signup' && !data.session) {
        // Supabase не возвращает ошибку, если email уже зарегистрирован и
        // подтверждён (защита от перебора email) — просто отдаёт "пустого"
        // пользователя без identities и без session. Раньше это трактовалось
        // как "надо подтвердить почту", и человек бесконечно ждал письмо,
        // которое никогда не придёт. Отличаем этот случай явно.
        const alreadyRegistered = data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0;
        if (alreadyRegistered) {
          setMode('signin');
          setError(t('auth.alreadyRegistered'));
        } else {
          setError(t('auth.checkEmail'));
        }
        return;
      }
      if (!data.session) {
        throw new Error(t('auth.sessionError'));
      }
      track('auth_success', { mode });
      onAuthenticated(data.session.user);
    } catch (err) {
      track('auth_error', { mode });
      setError(humanError(err, t));
    } finally {
      setLoading(false);
    }
  }

  async function handleOAuth(provider) {
    setError(null);
    setLoading(true);
    track('auth_start', { mode: 'oauth', provider });
    try {
      // Запоминаем, что человек собирался сделать (например, оплатить), —
      // после возврата из Telegram страница загрузится заново.
      if (onBeforeRedirect) onBeforeRedirect(provider);
      await rememberGuestForClaim();
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: cleanReturnUrl() },
      });
      if (authError) throw authError;
      // Дальше браузер уходит на страницу провайдера.
    } catch (err) {
      track('auth_error', { mode: 'oauth', provider });
      setError(humanError(err, t));
      setLoading(false);
    }
  }

  // Письмо со ссылкой: по ней человек сразу входит и задаёт новый пароль в «Моё»
  async function handleReset() {
    setError(null); setNotice(null);
    if (!email.trim()) { setError(t('auth.resetNeedEmail')); return; }
    setLoading(true);
    track('auth_reset');
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/dashboard?newpass=1` });
    setLoading(false);
    if (resetError) setError(humanError(resetError, t)); else setNotice(t('auth.resetSent'));
  }

  if (miniAppPending) {
    return <div className="ag ag-wait" role="status">{t('auth.signingIn')}</div>;
  }

  const signin = mode === 'signin';
  return (
    <motion.div className="ag" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
      <h2>{title || (signin ? t('auth.signinTitle') : t('auth.signupTitle'))}</h2>
      <p className="ag-why">{t('auth.why')}</p>

      {inApp && (
        // Во встроенном браузере Instagram вход через Telegram может
        // вернуть человека уже в Safari/Chrome — там нет ни черновика, ни
        // гостевой покупки. Предупреждаем и даём скопировать ссылку.
        <div className="ag-inapp">
          {t('auth.inAppHint')}
          <button type="button" onClick={copyPageLink}>{linkCopied ? t('auth.linkCopied') : t('auth.copyLink')}</button>
        </div>
      )}

      {OAUTH_PROVIDERS.map((p) => (
        <button key={p.id} type="button" className="ag-tg" disabled={loading} onClick={() => handleOAuth(p.id)}>
          <TelegramIcon />{t(`auth.${p.key}`)}
        </button>
      ))}

      {error && <p className="ag-err" role="alert">{error}</p>}
      {notice && <p className="ag-ok" role="status">{notice}</p>}

      {!byEmail ? (
        <button type="button" className="ag-link" onClick={() => setByEmail(true)}>{t('auth.byEmail')}</button>
      ) : (
        <form onSubmit={handleSubmit}>
          <p className="ag-or">{t('auth.orEmail')}</p>
          <input type="email" autoComplete="email" inputMode="email" aria-label={t('auth.email')} value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('auth.email')} />
          <div className="ag-pass">
            <input
              type={showPassword ? 'text' : 'password'} autoComplete={signin ? 'current-password' : 'new-password'} aria-label={t('auth.password')}
              value={password} onChange={(e) => setPassword(e.target.value)} placeholder={t('auth.password')}
            />
            <button type="button" onClick={() => setShowPassword((v) => !v)} aria-pressed={showPassword} aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />{showPassword && <line x1="3" y1="3" x2="21" y2="21" />}
              </svg>
            </button>
          </div>
          <button type="submit" className="ag-main" disabled={loading}>{loading ? t('auth.signingIn') : signin ? t('auth.signIn') : t('auth.signUp')}</button>
          {signin && <button type="button" className="ag-link" disabled={loading} onClick={handleReset}>{t('auth.forgot')}</button>}
          <button type="button" className="ag-link" onClick={() => { setMode(signin ? 'signup' : 'signin'); setError(null); setNotice(null); }}>{signin ? t('auth.toggleToSignup') : t('auth.toggleToSignin')}</button>
        </form>
      )}
    </motion.div>
  );
}
