/**
 * © 2026 Senti. Все права защищены (см. LICENSE в корне проекта).
 *
 * Красивая страница просмотра одного ответа — открывается из "Мои
 * приглашения" по ссылке "Посмотреть ответ →", вместо того чтобы читать
 * его в сжатом виде прямо в карточке списка.
 */

import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabaseClient.js';
import StatePage from '../components/ui/StatePage.jsx';
import AuthGate from '../app-builder/AuthGate.jsx';
import TicketCard from '../components/ui/TicketCard.jsx';
import { getTemplateTokens } from '../templates/registry.js';
import { T, DecorativeBlobs } from '../app-builder/BuilderUI.jsx';
import GiftPartner from './GiftPartner.jsx';

// Фиксируем градиент к вьюпорту (backgroundAttachment/Size), а не к высоте
// всей страницы — иначе на длинной прокручиваемой странице розовый конец
// градиента "уезжает" далеко вниз и видно только белое начало.
const PAGE_BG_STYLE = {
  background: `linear-gradient(180deg, #ffffff 0%, ${T.pinkLight} 55%, #ffeef5 100%)`,
  backgroundAttachment: 'fixed',
  backgroundSize: '100% 100vh',
  backgroundRepeat: 'no-repeat',
};

// Та же логика, что decodeSelections в InvitationList.jsx / api/telegram/notify.js —
// selections хранится как { [invitation_steps.id]: [optionId, ...] }.
function decodeSelections(steps, selections, fallbackTitle) {
  if (!selections || !steps?.length) return [];
  return steps
    .filter((s) => s.step_type === 'choice_place' || s.step_type === 'choice_food' || s.step_type === 'choice_block')
    .map((step) => {
      const ids = selections[step.id];
      if (!ids || ids.length === 0) return null;
      const options = step.configuration_json?.options || [];
      return {
        title: step.configuration_json?.title || fallbackTitle,
        options: ids.map((id) => {
          const opt = options.find((o) => o.id === id);
          return opt ? { icon: opt.icon || '✨', label: opt.label } : { icon: '✨', label: id };
        }),
      };
    })
    .filter(Boolean);
}

const DATE_LOCALES = { ru: 'ru-RU', uz: 'uz-UZ', en: 'en-US' };

function formatDateTime(dateStr, timeStr, lang, joinWord) {
  if (!dateStr) return null;
  const d = new Date(`${dateStr}T${timeStr || '00:00'}`);
  if (Number.isNaN(d.getTime())) return dateStr;
  const locale = DATE_LOCALES[lang] || 'ru-RU';
  const datePart = d.toLocaleDateString(locale, { day: 'numeric', month: 'long' });
  const timePart = timeStr ? d.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }) : null;
  return timePart ? `${datePart} ${joinWord} ${timePart}` : datePart;
}

export default function ResponseView() {
  const { t, i18n } = useTranslation();
  const { invitationId } = useParams();
  const [session, setSession] = useState(undefined);
  const [state, setState] = useState({ status: 'loading' }); // loading | not_found | forbidden | ready
  const [invitation, setInvitation] = useState(null);
  const [response, setResponse] = useState(null);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;

    async function load() {
      const { data: inv, error: invErr } = await supabase
        .from('invitations')
        .select('*, invitation_steps(id, step_type, configuration_json)')
        .eq('id', invitationId)
        .eq('user_id', session.user.id)
        .maybeSingle();

      if (cancelled) return;
      if (invErr || !inv) {
        console.error('response view: invitation load failed', invErr);
        setState({ status: 'not_found' });
        return;
      }

      // Отдельный запрос вместо вложенного select — на вложенном join у
      // responses уже ловили баг с пустым результатом на бою (см. дашборд),
      // так что тут сразу берём проверенный путь.
      const { data: resp, error: respErr } = await supabase
        .from('responses')
        .select('answered_yes, selected_date, selected_time, selections, created_at')
        .eq('invitation_id', invitationId)
        .maybeSingle();

      if (cancelled) return;
      if (respErr) console.error('response view: response load failed', respErr);

      // Все ответы по порядку (миграция response_history). Последний ответ
      // уже показан крупно сверху, здесь — как менялся выбор.
      const { data: hist, error: histErr } = await supabase
        .from('response_history')
        .select('answer_no, answered_yes, selected_date, selected_time, selections, no_attempts, created_at')
        .eq('invitation_id', invitationId)
        .order('answer_no', { ascending: false });
      if (cancelled) return;
      if (histErr) console.error('response view: history load failed', histErr);
      setHistory(hist || []);

      setInvitation(inv);
      setResponse(resp || null);
      setState({ status: 'ready' });
    }

    load();
    return () => { cancelled = true; };
  }, [session, invitationId]);

  if (session === undefined || (session && state.status === 'loading')) {
    return <CenteredMessage text={t('responseView.loading')} />;
  }
  if (!session) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-8" style={{ ...PAGE_BG_STYLE, minHeight: '100vh' }}>
        <AuthGate onAuthenticated={() => {}} />
      </div>
    );
  }
  if (state.status === 'not_found') {
    return <StatePage kind="lost" title={t('responseView.notFound')} />;
  }

  const tokens = getTemplateTokens(invitation.template_key);
  const choiceAnswers = decodeSelections(invitation.invitation_steps, response?.selections, t('dashboard.choiceFallbackTitle'));
  const when = response ? formatDateTime(response.selected_date, response.selected_time, i18n.resolvedLanguage, t('responseView.dateTimeJoin')) : null;
  const genderEmoji = invitation.recipient_gender === 'male' ? '👨' : invitation.recipient_gender === 'female' ? '👩' : '';

  return (
    <div style={{
      minHeight: '100vh',
      ...PAGE_BG_STYLE,
      position: 'relative',
    }}>
      <DecorativeBlobs />

      <div className="mx-auto max-w-[420px] px-4 py-10" style={{ position: 'relative', zIndex: 1 }}>
        <Link
          to="/dashboard"
          className="mb-5 inline-flex items-center gap-1.5 text-xs no-underline"
          style={{ color: tokens.ink, opacity: 0.55, fontFamily: tokens.fontUI }}
        >
          {t('responseView.back')}
        </Link>

        <TicketCard
          tokens={tokens}
          style={{ boxShadow: `0 24px 60px -20px ${tokens.ink}35, 0 2px 8px ${tokens.ink}08` }}
        >
          <div style={{ padding: '20px 28px 32px', textAlign: 'center' }}>
            <div style={{ fontSize: 44, marginBottom: 8 }}>
              {response ? (response.answered_yes ? '❤️' : '💔') : '⏳'}
            </div>
            <h1 style={{ fontFamily: tokens.fontDisplay, color: tokens.ink, fontSize: 24, fontWeight: 700, marginBottom: 4 }}>
              {genderEmoji} {invitation.recipient_name}
            </h1>
            <p style={{ color: tokens.inkMuted || tokens.ink, fontFamily: tokens.fontUI, fontSize: 14, opacity: 0.75, marginBottom: 24 }}>
              {!response
                ? t('responseView.noAnswer')
                : response.answered_yes ? t('responseView.answeredYes') : t('responseView.answeredNo')}
            </p>

            {response && when && (
              <div style={{
                display: 'inline-flex', alignItems: 'center', gap: 8,
                background: tokens.bg, borderRadius: 100, padding: '10px 20px',
                marginBottom: choiceAnswers.length > 0 ? 24 : 4,
              }}>
                <span style={{ fontSize: 18 }}>📅</span>
                <span style={{ fontFamily: tokens.fontUI, fontWeight: 600, color: tokens.ink, fontSize: 14 }}>{when}</span>
              </div>
            )}

            {choiceAnswers.map((c, i) => (
              <div key={i} style={{ marginBottom: i < choiceAnswers.length - 1 ? 20 : 4, textAlign: 'left' }}>
                <p style={{ fontFamily: tokens.fontUI, color: tokens.ink, opacity: 0.55, fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.03em', marginBottom: 10 }}>
                  {c.title}
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {c.options.map((opt, j) => (
                    <div
                      key={j}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 6,
                        background: `linear-gradient(135deg, ${tokens.berry}, ${tokens.amber || tokens.berry})`,
                        color: '#fff', borderRadius: 100, padding: '8px 16px',
                        fontFamily: tokens.fontUI, fontWeight: 600, fontSize: 13,
                      }}
                    >
                      <span style={{ fontSize: 16 }}>{opt.icon}</span>
                      {opt.label}
                    </div>
                  ))}
                </div>
              </div>
            ))}

            {!response && (
              <p style={{ fontFamily: tokens.fontUI, color: tokens.ink, opacity: 0.5, fontSize: 13, marginTop: 8 }}>
                {t('responseView.waitingForAnswer', { name: invitation.recipient_name })}
              </p>
            )}
          </div>
        </TicketCard>

        {response?.answered_yes && <GiftPartner tokens={tokens} gender={invitation.recipient_gender} />}

        {history.length > 1 && (
          <div style={{ marginTop: 22 }}>
            <p style={{ fontFamily: tokens.fontUI, color: tokens.ink, opacity: 0.55, fontSize: 12, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.03em', marginBottom: 10 }}>
              {t('responseView.historyTitle', { count: history.length })}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {history.map((h, idx) => {
                const hWhen = formatDateTime(h.selected_date, h.selected_time, i18n.resolvedLanguage, t('responseView.dateTimeJoin'));
                const hChoices = decodeSelections(invitation.invitation_steps, h.selections, t('dashboard.choiceFallbackTitle'))
                  .flatMap((c) => c.options.map((o) => `${o.icon} ${o.label}`));
                const answeredAt = new Date(h.created_at).toLocaleString(DATE_LOCALES[i18n.resolvedLanguage] || 'ru-RU', {
                  day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
                });
                return (
                  <div
                    key={h.answer_no}
                    style={{
                      background: tokens.card || '#fff', borderRadius: 14, padding: '12px 14px',
                      border: `1px solid ${tokens.ink}${idx === 0 ? '30' : '12'}`,
                      fontFamily: tokens.fontUI, color: tokens.ink,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                      <span style={{ fontWeight: 700, fontSize: 13 }}>
                        {t('responseView.answerNo', { n: h.answer_no })}
                        {idx === 0 && <span style={{ color: tokens.berry, fontWeight: 600 }}> · {t('responseView.latest')}</span>}
                      </span>
                      <span style={{ fontSize: 12, opacity: 0.5 }}>{answeredAt}</span>
                    </div>
                    <p style={{ fontSize: 13, opacity: 0.8, lineHeight: 1.5 }}>
                      {[
                        h.answered_yes ? '❤️' : '💔',
                        hWhen ? `📅 ${hWhen}` : null,
                        hChoices.length ? hChoices.join(', ') : null,
                      ].filter(Boolean).join(' · ')}
                    </p>
                    {h.no_attempts > 0 && (
                      <p style={{ fontSize: 12, opacity: 0.5, marginTop: 2 }}>
                        {t('responseView.noAttempts', { count: h.no_attempts })}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function CenteredMessage({ text }) {
  return (
    <div style={{ minHeight: '100vh', ...PAGE_BG_STYLE }} className="flex items-center justify-center px-6 text-center">
      <p style={{ color: '#6B4D5A', fontSize: 14, opacity: 0.8 }}>{text}</p>
    </div>
  );
}
