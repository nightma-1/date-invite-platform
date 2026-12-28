/**
 * © 2026 Senti. Все права защищены.
 *
 * Страница, на которую Click возвращает человека после оплаты
 * (return_url из api/click/create.js). Сама публикация (status: 'published')
 * происходит асинхронно — вебхук Click (api/click/webhook.js) может прийти
 * на пару секунд позже, чем человек вернётся в браузер — поэтому здесь не
 * проверка "один раз", а короткий поллинг статуса приглашения в БД.
 */

import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabaseClient.js';
import { PAYME_ENABLED } from '../lib/paymeConfig.js';
import { track } from '../lib/analytics.js';
import { pixelPurchase } from '../lib/metaPixel.js';
import { inviteShareUrl } from '../lib/shareLink.js';
import { SupportTrigger } from '../components/ui/SupportDialog.jsx';
import ShareToTelegram from '../components/ui/ShareToTelegram.jsx';
import SaveAccessCard from '../components/ui/SaveAccessCard.jsx';
import { SkyCard } from '../components/ui/NameSky.jsx';
import StatePage from '../components/ui/StatePage.jsx';
import LanguageSwitcher from '../components/ui/LanguageSwitcher.jsx';
import { T, DecorativeBlobs } from './BuilderUI.jsx';

const POLL_INTERVAL_MS = 2500;
const MAX_ATTEMPTS = 16; // ~40 секунд — вебхук обычно приходит за 1-3 секунды

export default function PaymentStatus() {
  const { t, i18n } = useTranslation();
  const { invitationId } = useParams();
  const [status, setStatus] = useState('checking'); // checking | published | timeout | notfound
  const [slug, setSlug] = useState(null);
  const [previewInfo, setPreviewInfo] = useState({ name: '', templateKey: '', kind: 'invite' });
  const [linkCopied, setLinkCopied] = useState(false);
  const [retrying, setRetrying] = useState(false);
  // null — ещё не знаем (не показываем ничего, чтобы блок не мигал)
  const [telegramLinked, setTelegramLinked] = useState(null);

  useEffect(() => {
    let cancelled = false;
    let attempt = 0;

    async function poll() {
      attempt += 1;
      const { data, error } = await supabase
        .from('invitations')
        .select('status, slug, recipient_name, template_key, kind')
        .eq('id', invitationId)
        .maybeSingle();

      if (cancelled) return;

      if (error || !data) {
        // Черновик видит только владелец, а опубликованное — все. Если Click
        // вернул человека в другой браузер (без его сессии), черновик тут не
        // виден, но станет виден, как только вебхук его опубликует. Поэтому
        // «не найдено» показываем, только когда ждать уже нечего.
        if (attempt >= MAX_ATTEMPTS) {
          setStatus('notfound');
          return;
        }
        setTimeout(poll, POLL_INTERVAL_MS);
        return;
      }

      if (data.status === 'published') {
        setSlug(data.slug);
        setPreviewInfo({ name: data.recipient_name, templateKey: data.template_key, kind: data.kind });
        setStatus('published');
        // Человек вернулся с оплаты и увидел опубликованное приглашение —
        // это и есть «успешно дошёл до конца» в воронке.
        track('payment_success', {}, { slug: data.slug });
        pixelPurchase(invitationId);
        return;
      }

      if (attempt >= MAX_ATTEMPTS) {
        setStatus('timeout');
        // Оплата ушла, а вебхук так и не пришёл — такие случаи важно видеть
        // в админке, а не узнавать о них только из поддержки.
        track('payment_timeout');
        return;
      }

      setTimeout(poll, POLL_INTERVAL_MS);
    }

    poll();
    return () => { cancelled = true; };
  }, [invitationId]);

  // Самый удачный момент предложить бота — человек только что получил
  // ссылку и сейчас её отправит. В кабинете это предложение видят не все.
  useEffect(() => {
    if (status !== 'published') return undefined;
    let cancelled = false;
    async function checkLinked() {
      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData.session?.user?.id;
      if (!userId) return;
      const { data } = await supabase
        .from('profiles')
        .select('telegram_chat_id')
        .eq('id', userId)
        .maybeSingle();
      if (!cancelled) setTelegramLinked(!!data?.telegram_chat_id);
    }
    checkLinked();
    // Человек ушёл в Telegram, нажал «Start» и вернулся — обновляем статус
    window.addEventListener('focus', checkLinked);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', checkLinked);
    };
  }, [status]);

  async function connectTelegram() {
    // Окно открываем сразу в обработчике клика, иначе браузер заблокирует попап
    const win = window.open('', '_blank');
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const res = await fetch('/api/telegram/connect', {
        method: 'POST',
        headers: { Authorization: `Bearer ${sessionData.session?.access_token}` },
      });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || 'telegram connect failed');
      track('telegram_connect_click', { from: 'payment_success' });
      if (win) win.location.href = data.url;
      else window.location.href = data.url;
    } catch (e) {
      win?.close();
      console.error('telegram connect failed', e);
    }
  }

  async function retryPayment(method = 'invoice') {
    setRetrying(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      const res = await fetch('/api/click/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ invitationId, method, lang: i18n.language }),
      });
      const data = await res.json();
      if (res.ok && data.paymentUrl) {
        window.location.href = data.paymentUrl;
        return;
      }
    } catch {
      // падаем в finally — покажем ту же кнопку ещё раз
    }
    setRetrying(false);
  }

  const shareUrl = slug ? inviteShareUrl(slug, previewInfo.name, previewInfo.templateKey) : null;

  if (status === 'checking') return <StatePage wait title={t('payment.checkingTitle')} text={t('payment.checkingSubtitle')} />;

  return (
    <div style={{
      minHeight: '100vh',
      background: `linear-gradient(180deg, #ffffff 0%, ${T.pinkLight} 55%, #ffeef5 100%)`,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '84px 20px 32px',
      position: 'relative',
    }}>
      <DecorativeBlobs />
      <header className="st-top" style={{ position: 'absolute', top: 0, left: 0, right: 0 }}><Link to="/" aria-label="Senti"><img src="/logo.png" alt="Senti" /></Link><LanguageSwitcher /></header>
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        style={{ textAlign: 'center', maxWidth: 400, width: '100%', position: 'relative', zIndex: 1 }}
      >
        {status === 'published' && (
          <>
            {previewInfo.name ? <SkyCard name={previewInfo.name} /> : <div style={{ fontSize: 56, marginBottom: 16 }}>🎉</div>}
            <h1 style={{ fontFamily: T.font, fontWeight: 700, fontSize: 24, color: T.darkPurple, marginBottom: 8 }}>
              {t(previewInfo.kind === 'museum' ? 'payment.museumTitle' : 'builder.publishedTitle')}
            </h1>
            <p style={{ color: T.muted, fontFamily: T.font, fontSize: 13, marginBottom: 20, opacity: 0.8 }}>
              {t(previewInfo.kind === 'museum' ? 'payment.museumSubtitle' : 'builder.publishedSubtitle')}
            </p>

            {shareUrl && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: 8, background: 'white',
                border: `1.5px solid ${T.pinkBorder}`, borderRadius: 16,
                padding: '10px 10px 10px 16px', marginBottom: 16,
              }}>
                <span style={{
                  flex: 1, fontFamily: T.font, fontSize: 13, color: T.dark,
                  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textAlign: 'left',
                }}>
                  {shareUrl}
                </span>
                <button
                  type="button"
                  onClick={() => { navigator.clipboard?.writeText(shareUrl); setLinkCopied(true); setTimeout(() => setLinkCopied(false), 2000); }}
                  style={{
                    background: T.pink, color: '#fff', border: 'none', borderRadius: 100,
                    padding: '8px 16px', fontFamily: T.font, fontWeight: 700, fontSize: 13,
                    cursor: 'pointer', flexShrink: 0,
                  }}
                >
                  {linkCopied ? t('builder.copied') : t('builder.copy')}
                </button>
              </div>
            )}

            {shareUrl && previewInfo.kind !== 'museum' && <ShareToTelegram url={shareUrl} slug={slug} />}

            {/* Купил без регистрации — предлагаем войти, чтобы приглашение
                и ответы не потерялись вместе с этим браузером */}
            <SaveAccessCard context="payment_success" />

            {telegramLinked === false && (
              <div style={{
                background: '#EAF6FF', border: '1.5px solid #B3E0FF', borderRadius: 16,
                padding: '14px 16px', marginBottom: 16, textAlign: 'left',
              }}>
                <p style={{ fontFamily: T.font, fontWeight: 700, fontSize: 14, color: '#1E6FA8', marginBottom: 4 }}>
                  {t('payment.tgTitle')}
                </p>
                <p style={{ fontFamily: T.font, fontSize: 12.5, color: '#1E6FA8', opacity: 0.85, lineHeight: 1.45, marginBottom: 10 }}>
                  {t('payment.tgText')}
                </p>
                <button
                  type="button"
                  onClick={connectTelegram}
                  style={{
                    background: '#229ED9', color: '#fff', border: 'none', borderRadius: 100,
                    padding: '9px 18px', fontFamily: T.font, fontWeight: 700, fontSize: 13, cursor: 'pointer',
                  }}
                >
                  {t('payment.tgAction')}
                </button>
              </div>
            )}
            {telegramLinked === true && (
              <p style={{ fontFamily: T.font, fontSize: 12, color: T.muted, opacity: 0.7, marginBottom: 14 }}>
                {t('payment.tgDone')}
              </p>
            )}

            {slug && (
              <a
                href={`/i/${slug}`}
                target="_blank"
                rel="noreferrer"
                style={{ display: 'block', marginBottom: 20, fontFamily: T.font, fontSize: 13, color: T.pink, textDecoration: 'underline' }}
              >
                {t(previewInfo.kind === 'museum' ? 'payment.museumOpen' : 'builder.openAsRecipient')}
              </a>
            )}

            <Link to="/dashboard">
              <button style={{
                background: 'white', color: T.dark, padding: '12px 28px', borderRadius: 100,
                fontFamily: T.font, fontWeight: 700, fontSize: 15, border: `1.5px solid ${T.pinkBorder}`, cursor: 'pointer',
              }}>
                {t('builder.goToDashboard')}
              </button>
            </Link>
          </>
        )}

        {status === 'timeout' && (
          <>
            <div style={{ fontSize: 56, marginBottom: 16 }}>🤔</div>
            <h1 style={{ fontFamily: T.font, fontWeight: 700, fontSize: 22, color: T.darkPurple, marginBottom: 8 }}>
              {t('payment.timeoutTitle')}
            </h1>
            <p style={{ color: T.muted, fontFamily: T.font, fontSize: 13, marginBottom: 20, opacity: 0.8, lineHeight: 1.5 }}>
              {t('payment.timeoutSubtitle')}
            </p>
            <button
              type="button"
              onClick={() => retryPayment('invoice')}
              disabled={retrying}
              style={{
                display: 'block', width: '100%', background: T.pink, color: '#fff', padding: '12px 28px', borderRadius: 100,
                fontFamily: T.font, fontWeight: 700, fontSize: 15, border: 'none',
                cursor: retrying ? 'default' : 'pointer', opacity: retrying ? 0.7 : 1, marginBottom: 10,
              }}
            >
              {retrying ? t('payment.retrying') : t('payment.retryButtonClick')}
            </button>
            <button
              type="button"
              onClick={() => retryPayment('card')}
              disabled={retrying}
              style={{
                display: 'block', width: '100%', background: 'white', color: T.dark, padding: '12px 28px', borderRadius: 100,
                fontFamily: T.font, fontWeight: 700, fontSize: 15, border: `1.5px solid ${T.pinkBorder}`,
                cursor: retrying ? 'default' : 'pointer', opacity: retrying ? 0.7 : 1, marginBottom: 12,
              }}
            >
              {retrying ? t('payment.retrying') : t('payment.retryButtonCard')}
            </button>
            {PAYME_ENABLED && (
              <button
                type="button"
                onClick={() => retryPayment('payme')}
                disabled={retrying}
                style={{
                  display: 'block', width: '100%', background: '#33CCCC', color: '#fff', padding: '12px 28px', borderRadius: 100,
                  fontFamily: T.font, fontWeight: 700, fontSize: 15, border: 'none',
                  cursor: retrying ? 'default' : 'pointer', opacity: retrying ? 0.7 : 1, marginBottom: 12,
                }}
              >
                {retrying ? t('payment.retrying') : t('payment.retryButtonPayme')}
              </button>
            )}
            {/* Деньги списались, а приглашение не опубликовалось — ровно тот
                случай, когда человеку нужен живой человек, а не ещё одна
                кнопка «попробовать снова». */}
            <SupportTrigger
              variant="card"
              defaultTopic="payment"
              label={t('support.paymentHelp')}
              style={{ marginBottom: 12 }}
            />
            <Link to="/dashboard" style={{ display: 'block', fontFamily: T.font, fontSize: 13, color: T.muted, textDecoration: 'underline' }}>
              {t('builder.goToDashboard')}
            </Link>
          </>
        )}

        {status === 'notfound' && (
          <>
            <div style={{ fontSize: 56, marginBottom: 16 }}>🔒</div>
            <h1 style={{ fontFamily: T.font, fontWeight: 700, fontSize: 22, color: T.darkPurple, marginBottom: 8 }}>
              {t('payment.notfoundTitle')}
            </h1>
            <p style={{ color: T.muted, fontFamily: T.font, fontSize: 13, marginBottom: 20, opacity: 0.8, lineHeight: 1.5 }}>
              {t('payment.notfoundSubtitle')}
            </p>
            <Link to="/dashboard">
              <button style={{
                background: T.pink, color: '#fff', padding: '12px 28px', borderRadius: 100,
                fontFamily: T.font, fontWeight: 700, fontSize: 15, border: 'none', cursor: 'pointer',
              }}>
                {t('builder.goToDashboard')}
              </button>
            </Link>
            <p style={{ marginTop: 14, fontFamily: T.font, fontSize: 13, color: T.muted }}>
              <SupportTrigger variant="quiet" defaultTopic="payment" label={t('support.paymentHelp')} />
            </p>
          </>
        )}
      </motion.div>
    </div>
  );
}
