/**
 * © 2026 Senti. Все права защищены (см. LICENSE в корне проекта).
 * Несанкционированное копирование или распространение запрещено.
 */

import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { I18nextProvider, useTranslation } from 'react-i18next';
import i18n from '../i18n/index.js';
import { invitationLang } from '../app-builder/defaultContent.js';
import ReplyCardScreen from '../app-reply/ReplyCardScreen.jsx';
import { supabase } from '../lib/supabaseClient.js';
import { track } from '../lib/analytics.js';
import { getTemplateTokens } from '../templates/registry.js';
import QuestionScreen from '../components/screens/QuestionScreen.jsx';
import ReactionScreen from '../components/screens/ReactionScreen.jsx';
import DateTimeScreen from '../components/screens/DateTimeScreen.jsx';
import ChoiceScreen from '../components/screens/ChoiceScreen.jsx';
import DoubleChoiceScreen from '../components/screens/DoubleChoiceScreen.jsx';
import FinalScreen from '../components/screens/FinalScreen.jsx';
import StatePage from '../components/ui/StatePage.jsx';
import InviteEnvelope, { envelopeSeen } from './InviteEnvelope.jsx';
import { preloadMedia } from '../lib/mediaLibrary.js';
import { fillDate, humanDate } from '../lib/humanDate.js';
import OccasionFrame from './OccasionFrame.jsx';

// three.js весит много, поэтому код музея скачивается только тем, кто его открыл
const MuseumRecipient = lazy(() => import('../app-museum/MuseumRecipient.jsx'));

// 'time' больше не отдельный шаг (дата и время теперь на одном экране —
// см. DateTimeScreen.jsx), но старые опубликованные приглашения могут
// ещё хранить его отдельной строкой в invitation_steps — просто пропускаем.
// 'choice_block' — тоже легаси: раньше был один шаг выбора с переключателем
// категории, теперь два отдельных ('choice_place' + 'choice_food').
const RENDERABLE_STEP_TYPES = new Set(['question', 'reaction', 'date', 'choice_block', 'choice_place', 'choice_food', 'final']);

/**
 * previewData — режим превью для конструктора: вместо загрузки по slug рантайм
 * получает уже готовое приглашение из черновика ({ invitation, content, steps },
 * см. previewInvitation.js). Специально переиспользуем ЭТОТ компонент, а не
 * пишем второй рендерер: отдельное превью через месяц разошлось бы с настоящим
 * приглашением и начало бы врать автору. В этом режиме ничего не пишется в базу
 * и не уходит в Telegram — автор смотрит, а не отвечает сам себе.
 */
/**
 * Приглашение показывается на том языке, на котором его собрали в конструкторе
 * (question.configuration_json.lang), а не на языке браузера получателя: иначе
 * текст автора на узбекском соседствует с кнопками на русском. Для этого всё
 * дерево экранов получает свой экземпляр i18n с языком приглашения — глобальный
 * язык сайта не трогаем. У старых приглашений без поля lang — как раньше.
 */
export default function InvitationRuntime(props) {
  const [inviteLang, setInviteLang] = useState(null);
  const scoped = useMemo(
    () => (inviteLang ? i18n.cloneInstance({ lng: inviteLang }) : i18n),
    [inviteLang],
  );
  return (
    <I18nextProvider i18n={scoped}>
      <InvitationRuntimeInner {...props} onLang={setInviteLang} />
    </I18nextProvider>
  );
}

function InvitationRuntimeInner({ previewData = null, onLang }) {
  const { t, i18n } = useTranslation();
  const isPreview = Boolean(previewData);
  const { slug } = useParams();
  const [searchParams] = useSearchParams();
  // Форма карточки выбирается в конструкторе и хранится в invitations.card_shape.
  // ?card=arch|envelope|polaroid|blob по-прежнему можно добавить в ссылку, чтобы
  // локально посмотреть другую форму, не трогая сохранённый выбор автора.

  // Лёгкий параллакс тёплого декора (круги на фоне) при движении мыши —
  // на тач-устройствах просто нет mousemove, декор остаётся статичным.
  const sceneRef = useRef(null);
  const blob1Ref = useRef(null);
  const blob2Ref = useRef(null);
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    function handleMove(e) {
      const r = scene.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      if (blob1Ref.current) blob1Ref.current.style.transform = `translate(${px * 16}px, ${py * 16}px)`;
      if (blob2Ref.current) blob2Ref.current.style.transform = `translate(${px * -16}px, ${py * -16}px)`;
    }
    function handleLeave() {
      if (blob1Ref.current) blob1Ref.current.style.transform = '';
      if (blob2Ref.current) blob2Ref.current.style.transform = '';
    }
    scene.addEventListener('mousemove', handleMove);
    scene.addEventListener('mouseleave', handleLeave);
    return () => {
      scene.removeEventListener('mousemove', handleMove);
      scene.removeEventListener('mouseleave', handleLeave);
    };
  }, []);

  // Тихий, редкий "дождь" сердечек — фон, а не разовое событие; параметры
  // считаются один раз, чтобы не пересоздавать список при каждом ре-рендере.
  const fallingHearts = useMemo(() => {
    const icons = ['💗', '✨', '🤍'];
    return Array.from({ length: 9 }).map((_, i) => ({
      id: i,
      icon: icons[i % icons.length],
      left: Math.random() * 94,
      size: 12 + Math.random() * 10,
      opacity: 0.3 + Math.random() * 0.25,
      duration: 9 + Math.random() * 7,
      delay: Math.random() * 8,
    }));
  }, []);
  // Конверт перед приглашением: sealed → opening (карточка уже видна) → done
  const [envelope, setEnvelope] = useState(() => (slug && envelopeSeen(slug) ? 'done' : 'sealed'));
  const [state, setState] = useState({ status: 'loading' }); // loading | not_found | expired | ready
  const [invitation, setInvitation] = useState(null);
  const [content, setContent] = useState(null);
  const [steps, setSteps] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [answers, setAnswers] = useState({ selectedDate: null, selectedTime: null, selections: {} });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [noAttempts, setNoAttempts] = useState(0);
  // Дата свидания прошла — предложить «спасибо за вечер» (ответ со скидкой)
  const [thanksOffer, setThanksOffer] = useState(false);

  useEffect(() => {
    let cancelled = false;

    // В превью всё уже есть на руках: ни запроса, ни отметки о просмотре.
    if (previewData) {
      onLang?.(invitationLang(previewData.steps));
      setInvitation(previewData.invitation);
      setContent(previewData.content);
      setSteps(
        [...previewData.steps]
          .filter((s) => s.enabled && RENDERABLE_STEP_TYPES.has(s.step_type))
          .sort((a, b) => a.step_order - b.step_order)
      );
      setState({ status: 'ready' });
      return undefined;
    }

    async function load() {
      const { data: inv, error: invError } = await supabase
        .from('invitations')
        .select('*, invitation_content(*), invitation_steps(*)')
        .eq('slug', slug)
        .eq('status', 'published')
        .maybeSingle();

      if (cancelled) return;

      if (invError && !inv) {
        // Ошибка сети — это не «приглашения нет»: предлагаем обновить
        setState({ status: 'offline' });
        return;
      }
      if (!inv) {
        // Закончившийся музей не виден как строка, но текст ему нужен свой
        const { data: museumState } = await supabase.rpc('museum_status', { p_slug: slug });
        if (cancelled) return;
        setState({ status: museumState === 'expired' ? 'museum_expired' : 'not_found' });
        track('invite_not_found', {}, { slug });
        return;
      }
      if (inv.expires_at && new Date(inv.expires_at) < new Date()) {
        setState({ status: inv.kind === 'museum' ? 'museum_expired' : 'expired' });
        track('invite_expired', {}, { slug });
        return;
      }

      onLang?.(inv.reply_card?.lang || invitationLang(inv.invitation_steps));
      setInvitation(inv);
      setContent(inv.invitation_content);
      if (inv.invitation_content?.gif_url) preloadMedia(inv.invitation_content.gif_url);
      setSteps(
        [...inv.invitation_steps]
          .filter((s) => s.enabled && RENDERABLE_STEP_TYPES.has(s.step_type))
          .sort((a, b) => a.step_order - b.step_order)
      );
      setState({ status: 'ready' });

      // Музей сам отмечает вход: открытая ссылка ещё не значит, что человек внутри
      if (inv.kind === 'museum') return;

      // Просмотр получателем — отдельное событие аналитики: в самой таблице
      // invitations есть только first_viewed_at/last_viewed_at, по ним нельзя
      // посчитать, сколько раз и сколько разных людей открывали ссылку.
      track('invite_view', { template: inv.template_key }, { slug });

      // Автор открыл свою же ссылку проверить, как она выглядит, — это не
      // просмотр получателя. Иначе бот пишет ему «она открыла», хотя открыл
      // он сам, и настоящее первое открытие потом приходит как «снова».
      const { data: sessionData } = await supabase.auth.getSession();
      if (cancelled) return;
      if (sessionData?.session?.user?.id && sessionData.session.user.id === inv.user_id) return;

      supabase.rpc('reply_context', { p_slug: slug }).then(({ data }) => {
        if (!cancelled && data?.date_passed && !inv.reply_to) {
          setThanksOffer(true);
          track('recipient_thanks_offer_shown', {}, { slug });
        }
      });

      // Не блокируем рендер результатом — это уведомление, а не критичный путь
      supabase.rpc('mark_invitation_viewed', { p_slug: slug }).then(({ error }) => {
        if (error) console.error('mark_invitation_viewed failed', error);
      });
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [slug, previewData]);

  const tokens = useMemo(() => getTemplateTokens(invitation?.template_key), [invitation]);
  const cardShapeParam = searchParams.get('card');
  const cardShape = ['arch', 'envelope', 'polaroid', 'blob'].includes(cardShapeParam)
    ? cardShapeParam
    : (invitation?.card_shape || 'classic');

  // По шагам получателя видно, где приглашения бросают, не досмотрев
  useEffect(() => {
    const step = steps[activeIndex];
    if (state.status !== 'ready' || !step) return;
    track('invite_step', { index: activeIndex, step: step.step_type }, { slug });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex, state.status, steps.length]);

  function goNext() {
    setActiveIndex((i) => Math.min(i + 1, steps.length - 1));
  }
  function goNextBy(n) {
    setActiveIndex((i) => Math.min(i + n, steps.length - 1));
  }
  function goPrev() {
    setActiveIndex((i) => {
      let next = Math.max(i - 1, 0);
      // choice_food никогда не показывается сам по себе (он объединён с
      // choice_place на одном экране) — если шаг назад приземлился именно
      // на него, прыгаем ещё на шаг назад
      if (steps[next]?.step_type === 'choice_food' && steps[next - 1]?.step_type === 'choice_place') {
        next = Math.max(next - 1, 0);
      }
      return next;
    });
  }

  async function handleFinalSubmit() {
    // В превью ответ никуда не отправляем: иначе автор сам себе пришлёт
    // "она сказала да" в Telegram и испортит себе же сюрприз в дашборде.
    if (isPreview) {
      setSubmitted(true);
      return;
    }
    setSubmitting(true);
    try {
      // Ответ сохраняем одной серверной функцией: она сама создаёт или
      // обновляет ответ. Раньше здесь был insert, а при повторном ответе —
      // update, но у анонимного получателя нет права читать ответы, и такой
      // update молча не находил строку: повторный ответ терялся. Подробнее —
      // миграция submit_response_rpc.
      const { data: saved, error } = await supabase.rpc('submit_response', {
        p_slug: slug,
        p_selected_date: answers.selectedDate || null,
        p_selected_time: answers.selectedTime || null,
        p_selections: answers.selections || {},
        p_no_attempts: noAttempts,
      });
      if (error || saved !== true) {
        console.error('response submit failed', error || 'invitation not available');
        throw error || new Error('invitation not available');
      }
      track('invite_submit', { no_attempts: noAttempts }, { slug });
      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  }

  if (state.status === 'loading') {
    return isPreview ? <CenteredMessage text={t('invite.opening')} tokens={tokens} /> : <StatePage wait text={t('invite.opening')} />;
  }
  if (invitation?.kind === 'museum') {
    return (
      <Suspense fallback={<div style={{ minHeight: '100dvh', background: '#2b1320' }} />}>
        <MuseumRecipient slug={invitation.slug} ownerId={invitation.user_id} />
      </Suspense>
    );
  }
  if (state.status === 'museum_expired') {
    return <CenteredMessage text={t('invite.museumExpired')} tokens={tokens} />;
  }
  if (state.status === 'offline') {
    return <StatePage kind="offline" />;
  }
  if (state.status === 'not_found') {
    return <StatePage kind="invite" make />;
  }
  if (state.status === 'expired') {
    return <StatePage kind="expired" make />;
  }
  // Ответная открытка девушки (билет на свидание) — своя страница
  if (invitation?.reply_kind === 'card' && !isPreview) {
    return <ReplyCardScreen slug={slug} tokens={tokens} />;
  }
  // Поводы (день рождения, извинение и т.д.) рисует своя страница — см. OccasionFrame.jsx
  if (invitation?.kind === 'occasion') {
    return <OccasionFrame slug={slug} occasion={invitation.occasion} isPreview={isPreview} />;
  }

  const activeStep = steps[activeIndex];
  const summaryLines = [
    answers.selectedDate ? `📅 ${t('invite.summaryDate')}: ${humanDate(answers.selectedDate, i18n.language)}` : null,
    answers.selectedTime ? `🕒 ${t('invite.summaryTime')}: ${answers.selectedTime}` : null,
  ].filter(Boolean);

  return (
    <div
      ref={sceneRef}
      style={{
        // В превью высоту задаёт рамка телефона вокруг, а не экран браузера.
        minHeight: isPreview ? '100%' : '100dvh',
        display: 'flex', flexDirection: 'column', justifyContent: 'center',
        background: `linear-gradient(165deg, ${tokens.bg} 0%, ${tokens.bg} 55%, ${tokens.card === '#FFFFFF' ? '#ffeef5' : tokens.bgDark} 100%)`,
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Тихий дождь сердечек + живые пятна-кляксы, медленно меняющие форму */}
      <style>{`
        @keyframes inviteHeartFall {
          0% { transform: translateY(-24px); opacity: 0; }
          8% { opacity: var(--fh-opacity, 0.4); }
          92% { opacity: var(--fh-opacity, 0.4); }
          100% { transform: translateY(105vh); opacity: 0; }
        }
        .invite-heart-fall { animation: inviteHeartFall linear infinite; animation-fill-mode: backwards; }
        @keyframes inviteBlobMorph {
          0%, 100% { border-radius: 42% 58% 63% 37% / 41% 44% 56% 59%; }
          33% { border-radius: 63% 37% 41% 59% / 55% 48% 52% 45%; }
          66% { border-radius: 37% 63% 55% 45% / 60% 40% 60% 40%; }
        }
        .invite-blob { border-radius: 42% 58% 63% 37% / 41% 44% 56% 59%; animation: inviteBlobMorph 9s ease-in-out infinite; }
      `}</style>

      {/* Живые пятна-кляксы — медленно "дышат" формой позади карточки; на
          двух главных ещё и лёгкий параллакс при движении мыши (десктоп) */}
      <div ref={blob1Ref} className="invite-blob" style={{ position: 'absolute', top: -70, left: -70, width: 220, height: 220, background: tokens.berry, opacity: 0.12, pointerEvents: 'none', transition: 'transform .35s ease-out' }} />
      <div ref={blob2Ref} className="invite-blob" style={{ position: 'absolute', bottom: -60, right: -60, width: 200, height: 200, background: tokens.berry, opacity: 0.1, pointerEvents: 'none', transition: 'transform .35s ease-out', animationDelay: '1.5s' }} />
      <div className="invite-blob" style={{ position: 'absolute', top: '58%', right: -30, width: 110, height: 110, background: tokens.amber || tokens.berry, opacity: 0.08, pointerEvents: 'none', animationDelay: '3s' }} />

      {/* Тихий, редкий дождь сердечек — фоновая деталь, не разовое событие */}
      {fallingHearts.map((h) => (
        <span
          key={h.id}
          className="invite-heart-fall"
          style={{
            position: 'absolute', top: 0, left: `${h.left}%`, fontSize: h.size,
            pointerEvents: 'none', '--fh-opacity': h.opacity,
            animationDuration: `${h.duration}s`, animationDelay: `${h.delay}s`,
          }}
        >
          {h.icon}
        </span>
      ))}

      {/* Кнопка "назад" — как в конструкторе, можно поправить предыдущий шаг */}
      {activeIndex > 0 && !submitted && (
        <button
          type="button"
          onClick={goPrev}
          aria-label={t('invite.back')}
          style={{
            // fixed прилип бы к окну браузера и уехал из рамки телефона
            position: isPreview ? 'absolute' : 'fixed', top: 18, left: 18, zIndex: 2,
            width: 42, height: 42, borderRadius: '50%',
            border: `1px solid ${tokens.ink}20`,
            background: tokens.card, color: tokens.berry,
            fontSize: 18, cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: `0 6px 16px -6px ${tokens.ink}30`,
          }}
        >
          ←
        </button>
      )}

      {envelope !== 'done' && (
        <InviteEnvelope name={invitation.recipient_name} slug={isPreview ? null : slug} tokens={tokens} onReveal={() => setEnvelope('opening')} onDone={() => setEnvelope('done')} />
      )}

      {envelope !== 'sealed' && (
      <div className="mx-auto w-full max-w-[380px] px-4 py-10" style={{ position: 'relative', zIndex: 1 }}>
      {thanksOffer && activeIndex === 0 && !submitted && (
        <a
          href={`/builder?${new URLSearchParams({
            reply: slug, kind: 'thanks', template: invitation.template_key || 'romantic',
            utm_source: 'senti', utm_medium: 'recipient', utm_campaign: 'thanks',
          })}`}
          target="_blank"
          rel="noreferrer"
          onClick={() => track('recipient_thanks_click', {}, { slug })}
          style={{
            display: 'block', marginBottom: 18, padding: '12px 16px', borderRadius: 18, textDecoration: 'none',
            background: tokens.card || '#fff', border: `1.5px solid ${tokens.berry}40`,
            boxShadow: `0 10px 24px -14px ${tokens.ink}40`, textAlign: 'left',
          }}
        >
          <span style={{ display: 'block', fontFamily: tokens.fontUI, fontWeight: 700, fontSize: 14, color: tokens.ink }}>
            {t('screens.thanksTitle')}
          </span>
          <span style={{ display: 'block', fontFamily: tokens.fontUI, fontSize: 12.5, color: tokens.inkMuted || tokens.ink, opacity: 0.8, marginTop: 2 }}>
            {t('screens.thanksText')}
          </span>
        </a>
      )}
      {activeStep?.step_type === 'question' && (
        <QuestionScreen
          recipientName={invitation.recipient_name}
          questionText={content?.question_text?.ru?.question}
          yesText={content?.question_text?.ru?.yes || undefined}
          noPhrases={
            // Первая фраза — текст автора, остальные (когда кнопка убегает) —
            // на языке приглашения
            content?.question_text?.ru?.no
              ? [content.question_text.ru.no, ...t('questionScreen.noPhrases', { returnObjects: true }).slice(1)]
              : undefined
          }
          mediaUrl={content?.gif_url}
          recipientGender={invitation.recipient_gender}
          tokens={tokens}
          onYes={goNext}
          onNoAttempt={() => setNoAttempts((n) => Math.min(n + 1, 999))}
          cardShape={cardShape}
          stepIndex={activeIndex}
          stepCount={steps.length}
        />
      )}
      {activeStep?.step_type === 'reaction' && (
        <ReactionScreen
          title={content?.reaction_text?.ru?.title}
          text={content?.reaction_text?.ru?.text}
          confirmText={activeStep.configuration_json?.confirmText}
          mediaUrl={activeStep.configuration_json?.mediaUrl}
          recipientGender={invitation.recipient_gender}
          tokens={tokens}
          onContinue={goNext}
          cardShape={cardShape}
        />
      )}
      {activeStep?.step_type === 'date' && (
        <DateTimeScreen
          title={activeStep.configuration_json?.title}
          buttonText={activeStep.configuration_json?.buttonText}
          mode={activeStep.configuration_json?.mode}
          fixedDate={activeStep.configuration_json?.fixedDate}
          fixedTime={activeStep.configuration_json?.fixedTime}
          mediaUrl={activeStep.configuration_json?.mediaUrl}
          tokens={tokens}
          onContinue={({ date, time }) => {
            setAnswers((a) => ({ ...a, selectedDate: date, selectedTime: time }));
            goNext();
          }}
          cardShape={cardShape}
        />
      )}
      {activeStep?.step_type === 'choice_place'
        && steps[activeIndex + 1]?.step_type === 'choice_food' && (
        <DoubleChoiceScreen
          key={activeStep.id}
          placeTitle={activeStep.configuration_json?.title}
          placeOptions={activeStep.configuration_json?.options || []}
          placeAllowMultiple={activeStep.configuration_json?.allowMultiple}
          foodTitle={steps[activeIndex + 1].configuration_json?.title}
          foodOptions={steps[activeIndex + 1].configuration_json?.options || []}
          foodAllowMultiple={steps[activeIndex + 1].configuration_json?.allowMultiple}
          buttonText={activeStep.configuration_json?.buttonText}
          tokens={tokens}
          onContinue={({ placeIds, foodIds }) => {
            const foodStepId = steps[activeIndex + 1].id;
            setAnswers((a) => ({
              ...a,
              selections: {
                ...a.selections,
                [activeStep.id]: placeIds,
                [foodStepId]: foodIds,
              },
            }));
            goNextBy(2);
          }}
        />
      )}
      {(activeStep?.step_type === 'choice_block'
        || ((activeStep?.step_type === 'choice_place' || activeStep?.step_type === 'choice_food')
          && !(activeStep.step_type === 'choice_place' && steps[activeIndex + 1]?.step_type === 'choice_food'))) && (
        <ChoiceScreen
          key={activeStep.id}
          title={activeStep.configuration_json?.title}
          options={activeStep.configuration_json?.options || []}
          allowMultiple={activeStep.configuration_json?.allowMultiple}
          tokens={tokens}
          cardShape={cardShape}
          onContinue={(selectedIds) => {
            setAnswers((a) => ({
              ...a,
              selections: { ...a.selections, [activeStep.id]: selectedIds },
            }));
            goNext();
          }}
        />
      )}
      {activeStep?.step_type === 'final' && (
        <FinalScreen
          title={fillDate(content?.final_screen?.ru?.title, { date: answers.selectedDate, time: answers.selectedTime }, i18n.language) || undefined}
          description={fillDate(content?.final_screen?.ru?.description, { date: answers.selectedDate, time: answers.selectedTime }, i18n.language) || undefined}
          buttonText={activeStep.configuration_json?.buttonText}
          summary={summaryLines}
          mediaUrl={activeStep.configuration_json?.mediaUrl}
          tokens={tokens}
          submitting={submitting}
          submitted={submitted}
          onSubmit={handleFinalSubmit}
          cardShape={cardShape}
          templateKey={invitation.template_key}
          noAttempts={noAttempts}
          slug={slug}
          canReply={!invitation.reply_to}
          isPreview={isPreview}
        />
      )}
      </div>
      )}
    </div>
  );
}

function CenteredMessage({ text, tokens }) {
  return (
    <div style={{ minHeight: '100vh', background: tokens?.bg || '#FDF0F3' }} className="flex items-center justify-center px-6 text-center">
      <p style={{ color: tokens?.inkMuted || '#6B4D5A', fontFamily: tokens?.fontUI, fontSize: 14, opacity: 0.8 }}>{text}</p>
    </div>
  );
}
