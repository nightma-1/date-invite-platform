/**
 * © 2026 Senti. Все права защищены.
 * Живой образец приглашения: на главной и на /date. Тексты и картинки — из админки.
 */

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { T } from '../app-builder/BuilderUI.jsx';
import { getTemplateTokens } from '../templates/registry.js';
import QuestionScreen from '../components/screens/QuestionScreen.jsx';
import ReactionScreen from '../components/screens/ReactionScreen.jsx';
import DateTimeScreen from '../components/screens/DateTimeScreen.jsx';
import DoubleChoiceScreen from '../components/screens/DoubleChoiceScreen.jsx';
import FinalScreen from '../components/screens/FinalScreen.jsx';
import { listDefaultGifs, getCachedDefaultGifs, preloadMedia } from '../lib/mediaLibrary.js';
import { LANDING_DEMO_KEY, getCachedSiteContent, loadSiteContent } from '../lib/siteContent.js';
import { humanDate } from '../lib/humanDate.js';
import { track } from '../lib/analytics.js';

// Живое превью в шапке — не статичная картинка, а настоящий проход по
// всему сценарию (вопрос → реакция → дата → выбор → финал) на примерных
// данных, чтобы посетитель мог сам дойти до конца и понять, что получит
// его адресат. Ничего никуда не отправляется — это витрина, а не реальное
// приглашение.
export default function InvitationSample({ heading = false }) {
  const { t, i18n } = useTranslation();

  // Тексты образца владелец правит в админке (раздел «Образец на главной»).
  // Пустое поле — текст по умолчанию из переводов.
  const [demoContent, setDemoContent] = useState(() => getCachedSiteContent(LANDING_DEMO_KEY) || {});
  useEffect(() => {
    let cancelled = false;
    loadSiteContent(LANDING_DEMO_KEY)
      .then((value) => { if (!cancelled) setDemoContent(value || {}); })
      .catch(() => {}); // нет связи — остаёмся на кэше/дефолтах
    return () => { cancelled = true; };
  }, []);
  const lang = (i18n.resolvedLanguage || 'ru').slice(0, 2);
  const custom = demoContent?.[lang] || {};
  const text = (field, i18nKey) => {
    const v = typeof custom[field] === 'string' ? custom[field].trim() : '';
    return v || t(i18nKey);
  };
  const options = (field, i18nKey) => (
    Array.isArray(custom[field]) && custom[field].length > 0
      ? custom[field]
      : t(i18nKey, { returnObjects: true })
  );
  const demoGender = custom.recipientGender === 'male' ? 'male' : 'female';
  const tokens = getTemplateTokens('romantic');
  const [step, setStep] = useState(0);
  const [collected, setCollected] = useState({ date: null, time: null });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  // Пусто, пока не загрузится актуальный дефолт из админки — раньше здесь
  // стояла зашитая в код СТАРАЯ картинка, которая на долю секунды мелькала
  // перед тем, как подставлялась текущая.
  //
  // Чтобы карточка не стояла пустой, а гифка не «впрыгивала» через секунду:
  //   1) адреса берём из кэша прошлого захода — повторный визит мгновенный;
  //   2) все гифки сценария грузим заранее, а не на каждом шаге;
  //   3) карточку плавно показываем, когда готова гифка первого экрана
  //      (но не дольше 1.5 с — медленная сеть не должна прятать демо).
  const [stepMedia, setStepMedia] = useState(() => getCachedDefaultGifs() || {});
  const [mediaReady, setMediaReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const reveal = () => { if (!cancelled) setMediaReady(true); };
    const fallback = setTimeout(reveal, 1500);

    const cached = getCachedDefaultGifs();
    if (cached?.question) preloadMedia(cached.question).then(reveal);

    listDefaultGifs()
      .then((defaults) => {
        if (cancelled || !defaults) return;
        Object.values(defaults).forEach((url) => { preloadMedia(url); });
        preloadMedia(defaults.question).then(() => {
          if (cancelled) return;
          setStepMedia((prev) => ({ ...prev, ...defaults }));
          reveal();
        });
      })
      .catch(reveal); // тихо — просто без картинки на превью
    return () => { cancelled = true; clearTimeout(fallback); };
  }, []);

  const STEP_COUNT = 5;

  function restart() {
    setStep(0);
    setCollected({ date: null, time: null });
    setSubmitting(false);
    setSubmitted(false);
  }

  async function handleDemoSubmit() {
    setSubmitting(true);
    await new Promise((resolve) => setTimeout(resolve, 900));
    setSubmitting(false);
    setSubmitted(true);
    // Человек прошёл демо до конца — самый «тёплый» посетитель лендинга
    track('landing_demo_finish');
  }

  const placeOptions = options('placeOptions', 'landing.demo.placeOptions');
  const foodOptions = options('foodOptions', 'landing.demo.foodOptions');
  const summaryLines = [
    collected.date ? `📅 ${humanDate(collected.date, lang)}` : null,
    collected.time ? `🕒 ${collected.time}` : null,
  ].filter(Boolean);

  return (
    <div>
      {/* На главной без подписи карточку принимали за настоящее приглашение.
          На /date похожая строка уже стоит над образцом. */}
      {heading && <p style={{ textAlign: 'center', fontFamily: T.font, fontSize: 14.5, fontWeight: 700, lineHeight: 1.35, color: T.dark, margin: '0 0 12px', textWrap: 'balance' }}>
        {t('landing.sampleTitle')}
      </p>}
      {/* Точки прогресса по всему сценарию демо — не только внутри одного экрана */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: 7, marginBottom: 14 }}>
        {Array.from({ length: STEP_COUNT }).map((_, i) => (
          <div
            key={i}
            style={{
              width: 7, height: 7, borderRadius: '50%',
              background: i === step ? T.pink : `${T.dark}25`,
              transition: 'background 0.2s',
            }}
          />
        ))}
      </div>

      <motion.div
        initial={false}
        animate={{ opacity: mediaReady ? 1 : 0, y: mediaReady ? 0 : 8 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        style={{ position: 'relative' }}
      >
      {/* Штамп держится на всех шагах, а не только на первом */}
      <span aria-hidden="true" style={{
        position: 'absolute', top: -11, right: -6, zIndex: 3, transform: 'rotate(5deg)', pointerEvents: 'none',
        padding: '6px 12px', borderRadius: 8, background: '#A3164A', color: '#fff',
        fontFamily: T.font, fontSize: 12.5, fontWeight: 700, lineHeight: 1.2,
        boxShadow: '0 6px 14px -6px rgba(90,10,40,0.6)',
      }}>
        {t('landing.sampleBadge')}
      </span>
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 10 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -10 }}
          transition={{ duration: 0.25 }}
        >
          {step === 0 && (
            <QuestionScreen
              recipientName={text('recipientName', 'landing.previewRecipient')}
              questionText={text('question', 'landing.previewQuestion')}
              yesText={text('yesText', 'questionScreen.yesDefault')}
              recipientGender={demoGender}
              mediaUrl={stepMedia.question}
              cardShape="polaroid"
              tokens={tokens}
              onYes={() => { setStep(1); track('landing_demo_start'); }}
            />
          )}
          {step === 1 && (
            <ReactionScreen
              title={text('reactionTitle', 'landing.demo.reactionTitle')}
              text={text('reactionText', 'landing.demo.reactionText')}
              recipientGender={demoGender}
              mediaUrl={stepMedia.reaction}
              cardShape="polaroid"
              tokens={tokens}
              onContinue={() => setStep(2)}
            />
          )}
          {step === 2 && (
            <DateTimeScreen
              title={text('dateTitle', 'landing.demo.dateTitle')}
              mediaUrl={stepMedia.date}
              cardShape="polaroid"
              tokens={tokens}
              onContinue={({ date, time }) => { setCollected({ date, time }); setStep(3); }}
            />
          )}
          {step === 3 && (
            <DoubleChoiceScreen
              placeTitle={text('placeTitle', 'landing.demo.placeTitle')}
              placeOptions={placeOptions}
              foodTitle={text('foodTitle', 'landing.demo.foodTitle')}
              foodOptions={foodOptions}
              tokens={tokens}
              onContinue={() => setStep(4)}
            />
          )}
          {step === 4 && (
            <FinalScreen
              title={text('finalTitle', 'landing.demo.finalTitle')}
              description={text('finalDescription', 'landing.demo.finalDescription')}
              summary={summaryLines}
              mediaUrl={stepMedia.final}
              cardShape="polaroid"
              tokens={tokens}
              submitting={submitting}
              submitted={submitted}
              onSubmit={handleDemoSubmit}
            />
          )}
        </motion.div>
      </AnimatePresence>
      </motion.div>

      <p style={{ textAlign: 'center', fontSize: 12, color: T.muted, marginTop: 12 }}>
        {step === 0 && !submitted ? t('landing.previewHint') : null}
      </p>
      {(step > 0 || submitted) && (
        <button
          type="button"
          onClick={restart}
          style={{
            display: 'block', margin: '4px auto 0', background: 'none', border: 'none',
            color: T.pink, fontFamily: T.font, fontSize: 12.5, fontWeight: 700, cursor: 'pointer',
          }}
        >
          {submitted ? t('landing.demo.playAgain') : t('landing.demo.restart')}
        </button>
      )}
    </div>
  );
}
