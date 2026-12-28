/**
 * © 2026 Senti. Все права защищены (см. LICENSE в корне проекта).
 */

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { canLinkTelegram, startTelegramLink, LINK_EVENT } from '../lib/telegramAccountLink.js';
import { supabase } from '../lib/supabaseClient.js';
import { track } from '../lib/analytics.js';
import { PAYME_ENABLED } from '../lib/paymeConfig.js';
import { humanDate } from '../lib/humanDate.js';
import NewPassword from './NewPassword.jsx';
import '../components/ui/state.css';
import AuthGate from '../app-builder/AuthGate.jsx';
import SaveAccessCard from '../components/ui/SaveAccessCard.jsx';
import { loadPartnerStats } from '../lib/referral.js';
import TicketCard from '../components/ui/TicketCard.jsx';
import { getTemplateTokens } from '../templates/registry.js';
import LanguageSwitcher from '../components/ui/LanguageSwitcher.jsx';
import { SupportTrigger } from '../components/ui/SupportDialog.jsx';
import { T, DecorativeBlobs } from '../app-builder/BuilderUI.jsx';
import { isEditLocked } from '../lib/editWindow.js';
import { inviteShareUrl } from '../lib/shareLink.js';
import MuseumExtend from '../app-museum/MuseumExtend.jsx';
import MyBoxesPanel from './MyBoxesPanel.jsx';
import { removeFiles } from '../app-museum/museumMedia.js';

// Кабинет — шрифтом сайта, а не шаблона приглашения
const t = { ...getTemplateTokens('romantic'), fontDisplay: T.font, fontUI: T.font };

// Фиксируем градиент к вьюпорту (backgroundAttachment/Size), а не к высоте
// всей страницы — иначе на длинной прокручиваемой странице розовый конец
// градиента "уезжает" далеко вниз и видно только белое начало.
const PAGE_BG_STYLE = {
  background: `linear-gradient(180deg, #ffffff 0%, ${T.pinkLight} 55%, #ffeef5 100%)`,
  backgroundAttachment: 'fixed',
  backgroundSize: '100% 100vh',
  backgroundRepeat: 'no-repeat',
};

// selections в responses хранится как { [invitation_steps.id]: [optionId, ...] } —
// разворачиваем в читаемые "иконка + название" по конфигу соответствующего шага.
function decodeSelections(inv, response, fallbackTitle) {
  if (!response?.selections || !inv.invitation_steps?.length) return [];
  return inv.invitation_steps
    .filter((s) => s.step_type === 'choice_place' || s.step_type === 'choice_food' || s.step_type === 'choice_block')
    .map((step) => {
      const ids = response.selections[step.id];
      if (!ids || ids.length === 0) return null;
      const options = step.configuration_json?.options || [];
      const labels = ids.map((id) => {
        const opt = options.find((o) => o.id === id);
        return opt ? `${opt.icon || ''} ${opt.label}`.trim() : id;
      });
      return { title: step.configuration_json?.title || fallbackTitle, labels };
    })
    .filter(Boolean);
}

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

/**
 * Жизнь приглашения одной-двумя строками: когда отправили, сколько раз
 * открыли и сколько ещё работает ссылка. Срок — 7 дней с публикации
 * (триггер set_publication_deadlines), после этого ссылка не открывается.
 */
function InvitationTimeline({ inv, now, tr, tokens, lang }) {
  if (inv.status !== 'published' && inv.status !== 'expired') return null;
  const publishedAt = inv.published_at ? new Date(inv.published_at).getTime() : null;
  const expiresAt = inv.expires_at ? new Date(inv.expires_at).getTime() : null;

  const parts = [];
  if (publishedAt) {
    const days = Math.floor((now - publishedAt) / DAY_MS);
    parts.push(days < 1 ? tr('dashboard.sentToday') : tr('dashboard.sentDaysAgo', { count: days }));
  }
  const views = inv.view_count || 0;
  parts.push(views > 0 ? tr('dashboard.views', { count: views }) : tr('dashboard.viewsNone'));

  let expiryText = null;
  let urgent = false;
  if (expiresAt) {
    const left = expiresAt - now;
    if (inv.status === 'expired' || left <= 0) {
      const date = new Date(expiresAt).toLocaleDateString(lang, { day: 'numeric', month: 'long' });
      expiryText = tr('dashboard.expiredOn', { date });
    } else if (left < HOUR_MS) {
      expiryText = tr('dashboard.expiresSoon');
      urgent = true;
    } else if (left < DAY_MS) {
      expiryText = tr('dashboard.expiresInHours', { count: Math.floor(left / HOUR_MS) });
      urgent = true;
    } else {
      // «ещё 6 дней», даже если осталось 6 дней 23 часа — округляем вниз,
      // чтобы не обещать лишнего
      expiryText = tr('dashboard.expiresInDays', { count: Math.floor(left / DAY_MS) });
    }
  }

  // Срок правки: 3 дня с публикации (edit_until)
  let editText = null;
  if (inv.status === 'published' && inv.edit_until) {
    const editLeft = new Date(inv.edit_until).getTime() - now;
    if (editLeft <= 0) editText = tr('dashboard.editClosed');
    else if (editLeft < DAY_MS) editText = tr('dashboard.editLeftHours', { count: Math.max(1, Math.floor(editLeft / HOUR_MS)) });
    else editText = tr('dashboard.editLeftDays', { count: Math.floor(editLeft / DAY_MS) });
  }

  return (
    <div className="mb-2" style={{ fontFamily: tokens.fontUI }}>
      <p className="text-xs" style={{ color: tokens.ink, opacity: 0.78 }}>{parts.join(' · ')}</p>
      {editText && (
        <p className="text-xs" style={{ color: tokens.ink, opacity: 0.78 }}>✏️ {editText}</p>
      )}
      {expiryText && (
        <p className="text-xs" style={{ color: urgent ? tokens.berry : tokens.ink, opacity: urgent ? 1 : 0.78, fontWeight: urgent ? 600 : 400 }}>
          ⏳ {expiryText}
        </p>
      )}
    </div>
  );
}

export default function InvitationList() {
  const { t: tr, i18n } = useTranslation();
  // Тикает раз в минуту, чтобы «осталось 3 часа» не застывало на открытой вкладке
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  const STATUS_LABELS = tr('dashboard.status', { returnObjects: true });
  const [session, setSession] = useState(undefined);
  const [invitations, setInvitations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copiedSlug, setCopiedSlug] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [telegramLinked, setTelegramLinked] = useState(null); // null = ещё не знаем
  // Привязка входа через Telegram к аккаунту с почтой (один аккаунт на человека)
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkResult, setLinkResult] = useState(null); // { ok, code } после возврата из Telegram
  // Владелец видит вход в новые поводы — пока они тестовые и скрыты от остальных
  const [isAdmin, setIsAdmin] = useState(false);
  const [payingId, setPayingId] = useState(null);
  // Партнёрский кабинет показываем только тем, кто реально партнёр, —
  // обычному автору приглашений эта ссылка ничего не говорит.
  const [partner, setPartner] = useState(null);

  // Черновик (status: 'draft') — это приглашение, за которое ещё не
  // заплатили: человек мог закрыть вкладку Click на полпути. Публикует его
  // вебхук Click после оплаты, поэтому отсюда просто заново создаём платёж
  // и уводим на оплату — ничего не публикуем сами.
  async function payForInvitation(inv, method = 'invoice') {
    setPayingId(inv.id);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      const res = await fetch('/api/click/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ invitationId: inv.id, method, lang: i18n.language }),
      });
      const data = await res.json();
      if (res.ok && data.paymentUrl) {
        window.location.href = data.paymentUrl;
        return;
      }
      alert(data.error || tr('dashboard.payFailed'));
    } catch {
      alert(tr('dashboard.payFailed'));
    }
    setPayingId(null);
  }

  useEffect(() => {
    const onLink = (e) => {
      setLinkResult(e.detail || null);
      setLinkBusy(false);
      setReloadKey((k) => k + 1);
    };
    window.addEventListener(LINK_EVENT, onLink);
    return () => window.removeEventListener(LINK_EVENT, onLink);
  }, []);

  async function linkTelegramLogin() {
    setLinkResult(null);
    setLinkBusy(true);
    const r = await startTelegramLink();
    // Успех — браузер уже уходит на Telegram; ошибка — показываем.
    if (r?.error) {
      setLinkBusy(false);
      setLinkResult({ ok: false, code: r.error });
    }
  }

  async function connectTelegram() {
    // Открываем окно сразу (в обработчике клика), иначе браузер заблокирует попап
    const win = window.open('', '_blank');
    try {
      const res = await fetch('/api/telegram/connect', {
        method: 'POST',
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || 'telegram connect failed');
      if (win) win.location.href = data.url;
      else window.location.href = data.url;
    } catch (e) {
      win?.close();
      console.error('telegram connect failed', e);
    }
  }

  function copyLink(inv) {
    const slug = inv.slug;
    // С меткой версии превью — см. src/lib/shareLink.js
    const url = inviteShareUrl(slug, inv.recipient_name, inv.template_key);
    navigator.clipboard?.writeText(url);
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug((s) => (s === slug ? null : s)), 2000);
  }

  async function deleteInvitation(inv) {
    if (!confirm(tr('dashboard.deleteConfirm', { name: inv.recipient_name }))) return;
    setDeletingId(inv.id);
    if (inv.kind === 'museum') {
      // Файлы удаляем сами: каскад базы не трогает хранилище
      const { data: c } = await supabase.from('museum_content').select('photos, video_url, voice_url, song_url').eq('invitation_id', inv.id).maybeSingle();
      if (c) await removeFiles([...c.photos.flatMap((p) => [p.full, p.thumb]), c.video_url, c.voice_url, c.song_url].filter(Boolean)).catch(() => {});
    }
    const { error } = await supabase.from('invitations').delete().eq('id', inv.id);
    setDeletingId(null);
    if (error) {
      alert(tr('dashboard.deleteFailed', { reason: error.message || tr('dashboard.deleteFailedFallback') }));
      return;
    }
    setInvitations((prev) => prev.filter((i) => i.id !== inv.id));
  }

  // Растёт, когда приглашения гостя перенесли на аккаунт, — перечитываем список.
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    const onClaimed = () => setReloadKey((k) => k + 1);
    window.addEventListener('senti:guest-claimed', onClaimed);
    return () => {
      sub.subscription.unsubscribe();
      window.removeEventListener('senti:guest-claimed', onClaimed);
    };
  }, []);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      // Раньше responses тянулись вложенным select'ом (invitations.select('*,
      // responses(...)')) — на проде это почему-то стабильно возвращало
      // пустой responses[], хотя ответ есть в базе и RLS его разрешает (это
      // проверено напрямую в базе с ролью authenticated и тем же uid — всё
      // отдаётся). Похоже на особенность PostgREST именно с этим вложенным
      // джойном на бою. Обходим: тянем ответы отдельным запросом (как и
      // profiles ниже, который всегда работал) и склеиваем на клиенте.
      const { data: invData, error: invErr } = await supabase
        .from('invitations')
        .select('*, invitation_steps(id, step_type, configuration_json)')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: false });

      if (invErr) {
        console.error('invitations load failed', invErr);
        if (!cancelled) setLoading(false);
        return;
      }

      const ids = (invData || []).map((inv) => inv.id);
      let responsesByInvitation = {};
      if (ids.length > 0) {
        const { data: respData, error: respErr } = await supabase
          .from('responses')
          .select('invitation_id, answered_yes, selected_date, selected_time, selections, created_at, answer_count')
          .in('invitation_id', ids);
        if (respErr) {
          console.error('responses load failed', respErr);
        } else {
          responsesByInvitation = Object.fromEntries((respData || []).map((r) => [r.invitation_id, r]));
        }
      }

      const merged = (invData || []).map((inv) => ({
        ...inv,
        responses: responsesByInvitation[inv.id] ? [responsesByInvitation[inv.id]] : [],
      }));

      if (!cancelled) {
        setInvitations(merged);
        setLoading(false);
      }
    }

    async function loadProfile() {
      const { data } = await supabase
        .from('profiles')
        .select('telegram_chat_id, is_admin')
        .eq('id', session.user.id)
        .maybeSingle();
      if (!cancelled) {
        setTelegramLinked(!!data?.telegram_chat_id);
        setIsAdmin(Boolean(data?.is_admin));
      }
    }

    async function loadPartner() {
      try {
        const stats = await loadPartnerStats();
        if (!cancelled) setPartner(stats);
      } catch {
        // Не партнёр или RPC недоступна — просто не показываем блок.
      }
    }

    load();
    loadProfile();
    loadPartner();
    // Человек уходит в бота, жмёт «Start» и возвращается на вкладку —
    // перепроверяем, привязался ли Telegram, чтобы карточка исчезла сама.
    const onFocus = () => { loadProfile(); };
    window.addEventListener('focus', onFocus);
    return () => { cancelled = true; window.removeEventListener('focus', onFocus); };
  }, [session, reloadKey]);

  // Вошёл через Telegram — значит, Telegram у человека под рукой. Зовём
  // включить уведомления крупной карточкой, а не тихой строкой.
  const signedInWithTelegram = Boolean(
    session?.user?.identities?.some((i) => i.provider === 'custom:telegram')
    || session?.user?.app_metadata?.provider === 'custom:telegram'
  );

  if (session === undefined) return <p className="p-8 text-center text-sm opacity-60">{tr('dashboard.loading')}</p>;

  if (!session) {
    return (
      <div style={{ ...PAGE_BG_STYLE, minHeight: '100vh', position: 'relative' }}>
        <DecorativeBlobs />
        <header className="st-top"><Link to="/" aria-label="Senti"><img src="/logo.png" alt="Senti" /></Link><LanguageSwitcher /></header>
        <div className="mx-auto max-w-4xl px-4 py-6" style={{ position: 'relative', zIndex: 1 }}>
          <div className="mx-auto" style={{ maxWidth: 380 }}><Link to="/" className="inline-flex text-sm no-underline" style={{ color: T.muted, fontFamily: T.font, padding: '10px 0', marginBottom: 8 }}>{tr('dashboard.backHome')}</Link><MyBoxesPanel signedIn={false} />
          <AuthGate context="dashboard" onAuthenticated={() => {}} /></div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ ...PAGE_BG_STYLE, minHeight: '100vh', position: 'relative' }}>
      <DecorativeBlobs />
      <div className="mx-auto max-w-2xl px-5 pb-14 pt-4" style={{ position: 'relative', zIndex: 1 }}>
        <div className="mb-4 flex items-center justify-between">
          <Link to="/" aria-label="Senti"><img src="/logo.png" alt="Senti" style={{ height: 32 }} /></Link>
          <LanguageSwitcher />
        </div>
        <h1 className="mb-4 text-2xl" style={{ fontFamily: t.fontDisplay, color: t.ink, fontWeight: 700 }}>
          {tr('dashboard.title')}
        </h1>

        <MyBoxesPanel signedIn />
        <NewPassword />

        {/* Гость (купил без регистрации) — зовём войти, чтобы не потерять доступ */}
        <SaveAccessCard context="dashboard" />

        {partner && (
          <Link
            to="/partner"
            className="mb-6 flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3.5 no-underline"
            style={{ background: '#FFF1F5', border: `1.5px solid ${T.pinkBorder}` }}
          >
            <span style={{ color: t.berry, fontFamily: t.fontUI, fontSize: 13.5, fontWeight: 600 }}>
              {tr('dashboard.partnerBanner', { available: Number(partner.available).toLocaleString('ru-RU') })}
            </span>
            <span style={{ color: t.berry, fontFamily: t.fontUI, fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap' }}>
              {tr('dashboard.partnerBannerAction')}
            </span>
          </Link>
        )}

        {isAdmin && (
          <Link
            to="/museum"
            className="mb-3 flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5 no-underline"
            style={{ background: '#2b1320', color: '#fff8f0', fontFamily: t.fontUI }}
          >
            <span>
              <span style={{ display: 'block', fontSize: 15, fontWeight: 700 }}>Наш музей</span>
              <span style={{ display: 'block', fontSize: 12.5, opacity: 0.85 }}>3D-галерея из фото · тест, видишь только ты</span>
            </span>
            <span aria-hidden="true" style={{ fontSize: 20 }}>→</span>
          </Link>
        )}
        {/* День рождения открыт всем; владелец там же видит остальные поводы */}
        {(
          <Link
            to="/"
            onClick={() => track('dashboard_new_click')}
            className="mb-6 flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5 no-underline"
            style={{ background: t.berry, color: '#fff', fontFamily: t.fontUI }}
          >
            <span>
              <span style={{ display: 'block', fontSize: 15, fontWeight: 700 }}>{tr('dashboard.newCardTitle')}</span>
              <span style={{ display: 'block', fontSize: 12.5, opacity: 0.85 }}>
                {tr('dashboard.newCardSub')}
              </span>
            </span>
            <span aria-hidden="true" style={{ fontSize: 20 }}>→</span>
          </Link>
        )}
        {telegramLinked === false && signedInWithTelegram && (
          <div className="mb-8 rounded-2xl px-5 py-5" style={{ background: '#2AABEE', color: '#fff' }}>
            <p style={{ margin: 0, fontFamily: t.fontUI, fontSize: 16, fontWeight: 700 }}>
              {tr('dashboard.telegramPromptTitle')}
            </p>
            <p style={{ margin: '6px 0 14px', fontFamily: t.fontUI, fontSize: 13.5, lineHeight: 1.45, opacity: 0.92 }}>
              {tr('dashboard.telegramPromptText')}
            </p>
            <button
              type="button"
              onClick={connectTelegram}
              className="w-full rounded-full px-4 py-3"
              style={{ background: '#fff', color: '#1E6FA8', border: 'none', cursor: 'pointer', fontFamily: t.fontUI, fontSize: 15, fontWeight: 700 }}
            >
              {tr('dashboard.telegramPromptAction')}
            </button>
          </div>
        )}
        {telegramLinked === false && !signedInWithTelegram && (
          <button
            type="button"
            onClick={connectTelegram}
            className="mb-8 flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left"
            style={{ background: '#EAF6FF', border: '1.5px solid #B3E0FF', cursor: 'pointer' }}
          >
            <span style={{ color: '#1E6FA8', fontFamily: t.fontUI, fontSize: 13.5, fontWeight: 600 }}>
              {tr('dashboard.telegramConnectText')}
            </span>
            <span style={{ color: '#1E6FA8', fontFamily: t.fontUI, fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap' }}>
              {tr('dashboard.telegramConnectAction')}
            </span>
          </button>
        )}
        {telegramLinked === true && (
          <p className="mb-8 text-xs" style={{ color: t.ink, opacity: 0.45, fontFamily: t.fontUI }}>
            {tr('dashboard.telegramConnected')}
          </p>
        )}

        {canLinkTelegram(session) && (
          <button
            type="button"
            onClick={linkTelegramLogin}
            disabled={linkBusy}
            className="mb-8 flex w-full items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left"
            style={{ background: '#fff', border: '1.5px solid #B3E0FF', cursor: linkBusy ? 'default' : 'pointer', opacity: linkBusy ? 0.6 : 1 }}
          >
            <span style={{ color: '#1E6FA8', fontFamily: t.fontUI, fontSize: 13.5, fontWeight: 600 }}>
              {tr('dashboard.telegramLoginLinkText')}
            </span>
            <span style={{ color: '#1E6FA8', fontFamily: t.fontUI, fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap' }}>
              {linkBusy ? tr('dashboard.telegramLoginLinkBusy') : tr('dashboard.telegramLoginLinkAction')}
            </span>
          </button>
        )}
        {linkResult && (
          <p
            className="mb-8 rounded-2xl px-4 py-3 text-sm"
            style={{
              background: linkResult.ok ? '#EAF8EF' : '#FFF1F1',
              color: linkResult.ok ? '#1F7A45' : '#B42318',
              fontFamily: t.fontUI,
            }}
          >
            {linkResult.ok
              ? tr('dashboard.telegramLoginLinked')
              : tr(`dashboard.telegramLoginLinkErrors.${linkResult.code}`, { defaultValue: tr('dashboard.telegramLoginLinkErrors.failed') })}
          </p>
        )}

        {loading && <p className="text-sm opacity-60">{tr('dashboard.loading')}</p>}

        {!loading && invitations.length === 0 && (
          <p className="text-sm" style={{ color: t.ink, opacity: 0.6, fontFamily: t.fontUI }}>
            {tr('dashboard.empty')}{' '}
            <Link to="/builder" className="underline" style={{ color: t.berry }}>{tr('dashboard.createFirst')}</Link>
          </p>
        )}

        <div className="space-y-3">
          {invitations.map((inv) => {
            const response = inv.responses?.[0];
            const choiceAnswers = decodeSelections(inv, response, tr('dashboard.choiceFallbackTitle'));
            return (
              <TicketCard key={inv.id} tokens={t}>
                <div className="p-4">
                  <div className="mb-1 flex items-center justify-between">
                    <span style={{ color: t.ink, fontFamily: t.fontUI, fontWeight: 600 }}>
                      {inv.recipient_gender === 'male' ? '👨 ' : inv.recipient_gender === 'female' ? '👩 ' : ''}
                      {inv.recipient_name}
                    </span>
                    <span className="text-xs" style={{ color: t.ink, opacity: 0.5, fontFamily: t.fontUI }}>
                      {STATUS_LABELS[inv.status] || inv.status}
                    </span>
                  </div>
                  <p className="mb-1 text-xs" style={{ color: t.ink, opacity: 0.45, fontFamily: t.fontUI }}>/i/{inv.slug}</p>
                  <InvitationTimeline inv={inv} now={now} tr={tr} tokens={t} lang={i18n.language} />
                  {inv.kind === 'occasion' && response ? (
                    <div className="space-y-0.5">
                      {(response.selections?.log || [response.selections?.last]).filter(Boolean).map((line, i) => (
                        <p key={i} className="text-sm" style={{ color: t.berry, fontFamily: t.fontUI, margin: 0 }}>{line}</p>
                      ))}
                    </div>
                  ) : inv.kind === 'museum' ? (
                    <p className="text-sm" style={{ color: response ? t.berry : t.ink, opacity: response ? 1 : 0.45, fontFamily: t.fontUI }}>
                      {response ? tr('museum.dashboard.answered') : tr('museum.dashboard.noAnswer')}
                    </p>
                  ) : response ? (
                    <p className="text-sm" style={{ color: t.berry, fontFamily: t.fontUI }}>
                      {response.answered_yes ? tr('dashboard.answeredYes') : tr('dashboard.answeredNo')}
                      {response.selected_date && ` · ${humanDate(response.selected_date, i18n.language)}`}
                      {response.selected_time && ` ${String(response.selected_time).slice(0, 5)}`}
                      {response.answer_count > 1 && (
                        <span style={{ opacity: 0.78 }}> · {tr('dashboard.answersCount', { count: response.answer_count })}</span>
                      )}
                    </p>
                  ) : (
                    <p className="text-sm" style={{ color: t.ink, opacity: 0.4, fontFamily: t.fontUI }}>{tr('dashboard.noAnswerYet')}</p>
                  )}
                  {choiceAnswers.length > 0 && (
                    <div className="mt-1.5 space-y-0.5">
                      {choiceAnswers.map((c, i) => (
                        <p key={i} className="text-xs" style={{ color: t.ink, opacity: 0.65, fontFamily: t.fontUI }}>
                          {c.title}: <span style={{ fontWeight: 600 }}>{c.labels.join(', ')}</span>
                        </p>
                      ))}
                    </div>
                  )}
                  <div className="mt-2 mb-3 flex flex-wrap gap-x-4 gap-y-1">
                    {response && inv.kind !== 'occasion' && inv.kind !== 'museum' && (
                      <Link to={`/dashboard/response/${inv.id}`} className="inline-block text-xs underline" style={{ color: t.berry, fontWeight: 600 }}>
                        {tr('dashboard.viewResponse')}
                      </Link>
                    )}
                    {inv.status === 'published' && (
                      <Link to={`/i/${inv.slug}`} className="inline-block text-xs underline" style={{ color: t.ink, opacity: 0.78 }}>
                        {tr('dashboard.openRecipientLink')}
                      </Link>
                    )}
                  </div>

                  <div className="mt-2 flex flex-wrap gap-2">
                    {inv.status === 'draft' && (
                      <>
                        <button
                          type="button"
                          onClick={() => payForInvitation(inv, 'invoice')}
                          disabled={payingId === inv.id}
                          className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold"
                          style={{
                            background: t.berry, color: '#fff', border: 'none', fontFamily: t.fontUI,
                            cursor: payingId === inv.id ? 'not-allowed' : 'pointer',
                            opacity: payingId === inv.id ? 0.7 : 1,
                          }}
                        >
                          {payingId === inv.id ? tr('dashboard.paying') : tr('dashboard.payWithClick')}
                        </button>
                        <button
                          type="button"
                          onClick={() => payForInvitation(inv, 'card')}
                          disabled={payingId === inv.id}
                          className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold"
                          style={{
                            background: 'white', color: t.berry, border: `1.5px solid ${t.berry}`, fontFamily: t.fontUI,
                            cursor: payingId === inv.id ? 'not-allowed' : 'pointer',
                            opacity: payingId === inv.id ? 0.7 : 1,
                          }}
                        >
                          {payingId === inv.id ? tr('dashboard.paying') : tr('dashboard.payWithCard')}
                        </button>
                        {PAYME_ENABLED && (
                          <button
                            type="button"
                            onClick={() => payForInvitation(inv, 'payme')}
                            disabled={payingId === inv.id}
                            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold"
                            style={{
                              background: '#33CCCC', color: '#fff', border: 'none', fontFamily: t.fontUI,
                              cursor: payingId === inv.id ? 'not-allowed' : 'pointer',
                              opacity: payingId === inv.id ? 0.7 : 1,
                            }}
                          >
                            {payingId === inv.id ? tr('dashboard.paying') : tr('dashboard.payWithPayme')}
                          </button>
                        )}
                      </>
                    )}
                    {!isEditLocked(inv, now) && (inv.kind !== 'occasion' || inv.status === 'published') && (
                    <Link
                      to={inv.kind === 'museum' ? `/museum/edit/${inv.id}` : inv.kind === 'occasion' ? `/builder/occasion?edit=${inv.id}` : `/builder/edit/${inv.id}`}
                      className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold no-underline"
                      style={{ background: 'white', color: t.ink, border: `1.5px solid ${t.ink}25`, fontFamily: t.fontUI }}
                    >
                      {tr('dashboard.edit')}
                    </Link>
                    )}
                    {inv.kind === 'museum' && ['published', 'expired'].includes(inv.status) && <MuseumExtend invitationId={inv.id} />}
                    {inv.status === 'published' && (
                      <button
                        type="button"
                        onClick={() => copyLink(inv)}
                        className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold"
                        style={{
                          background: copiedSlug === inv.slug ? t.berry : t.berry + '15',
                          color: copiedSlug === inv.slug ? '#fff' : t.berry,
                          border: 'none', fontFamily: t.fontUI, cursor: 'pointer',
                        }}
                      >
                        {copiedSlug === inv.slug ? tr('dashboard.copied') : tr('dashboard.copyLink')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => deleteInvitation(inv)}
                      disabled={deletingId === inv.id}
                      className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold"
                      style={{
                        background: 'white', color: '#C0392B', border: '1.5px solid #C0392B30',
                        fontFamily: t.fontUI, cursor: deletingId === inv.id ? 'not-allowed' : 'pointer',
                        opacity: deletingId === inv.id ? 0.5 : 1,
                      }}
                    >
                      {deletingId === inv.id ? tr('dashboard.deleting') : tr('dashboard.delete')}
                    </button>
                  </div>
                </div>
              </TicketCard>
            );
          })}
        </div>

        {/* Вход в поддержку внизу кабинета: сюда человек возвращается, когда
            что-то пошло не так с уже созданным приглашением. */}
        {/* Приглушаем цветом, а не opacity: прозрачность у родителя гасила бы
            и ссылку внутри. */}
        <p className="mt-10 text-center text-xs" style={{ color: T.muted, fontFamily: t.fontUI }}>
          {tr('support.dashboardPrompt')}{' '}
          <SupportTrigger
            variant="quiet"
            label={tr('support.dashboardPromptLink')}
            style={{ color: t.berry, fontWeight: 600, fontSize: 12 }}
          />
        </p>
      </div>
    </div>
  );
}
