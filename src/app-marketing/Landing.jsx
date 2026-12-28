/**
 * © 2026 Senti. Все права защищены (см. LICENSE в корне проекта).
 */

import { useEffect, useState } from 'react';
import { MUSEUM_PUBLIC } from '../lib/museumPlans.js';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { T } from '../app-builder/BuilderUI.jsx';
import LanguageSwitcher from '../components/ui/LanguageSwitcher.jsx';
import { SupportTrigger } from '../components/ui/SupportDialog.jsx';
import InvitationSample from './InvitationSample.jsx';
import { track } from '../lib/analytics.js';
import { supabase } from '../lib/supabaseClient.js';

/**
 * «Отправлено N приглашений · X% ответили «Да»». Цифры отдаёт RPC
 * landing_stats: пока приглашений меньше порога, она возвращает null,
 * и строки просто нет — маленькие цифры работают против нас.
 */
function LandingStats() {
  const { t, i18n } = useTranslation();
  const [stats, setStats] = useState(null);
  useEffect(() => {
    let cancelled = false;
    supabase.rpc('landing_stats').then(({ data, error }) => {
      if (!cancelled && !error && data?.sent) setStats(data);
    });
    return () => { cancelled = true; };
  }, []);
  if (!stats) return null;
  const fmt = (n) => new Intl.NumberFormat(i18n.resolvedLanguage === 'en' ? 'en-US' : 'ru-RU').format(n);
  return (
    <p className="mx-auto lg:mx-0" style={{ color: T.muted, fontSize: 13, marginTop: 18, maxWidth: 420 }}>
      <b style={{ color: T.darkPurple }}>{t('landing.statsSent', { count: stats.sent, n: fmt(stats.sent) })}</b>
      {stats.yes_pct != null && (
        <>
          {' · '}
          <b style={{ color: T.pink }}>{t('landing.statsYes', { pct: stats.yes_pct })}</b>
        </>
      )}
    </p>
  );
}

export default function Landing() {
  const { t } = useTranslation();
  const [openFaq, setOpenFaq] = useState(null);

  const STEPS = t('landing.steps', { returnObjects: true });
  const FAQ = t('landing.faq', { returnObjects: true });
  const priceFeatures = t('landing.priceFeatures', { returnObjects: true });

  const primaryBtn = {
    background: T.pink, color: '#fff', padding: '15px 28px',
    borderRadius: 100, fontWeight: 700, fontSize: 15,
    fontFamily: T.font, border: 'none', cursor: 'pointer',
    boxShadow: `0 10px 24px ${T.pink}35`,
  };

  const ghostBtn = {
    ...primaryBtn, background: 'white', color: T.dark,
    border: `1.5px solid ${T.pinkBorder}`, boxShadow: 'none',
  };

  // Бегущий блик на главной CTA-кнопке — привлекает взгляд, не мешая читаемости
  function ShimmerButton({ children, style, ...rest }) {
    return (
      <motion.button {...rest} style={{ ...style, position: 'relative', overflow: 'hidden' }}>
        <span style={{ position: 'relative', zIndex: 1 }}>{children}</span>
        <motion.span
          aria-hidden="true"
          initial={{ x: '-160%' }}
          animate={{ x: '400%' }}
          transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 3, ease: 'easeInOut' }}
          style={{
            position: 'absolute', top: 0, bottom: 0, left: 0, width: '35%',
            background: 'linear-gradient(115deg, transparent 0%, rgba(255,255,255,0) 35%, rgba(255,255,255,0.6) 50%, rgba(255,255,255,0) 65%, transparent 100%)',
            pointerEvents: 'none',
          }}
        />
      </motion.button>
    );
  }

  return (
    <div style={{ background: T.bg, minHeight: '100vh', fontFamily: T.font, overflowX: 'hidden' }}>

      {/* HERO */}
      <section style={{
        background: `linear-gradient(165deg, #ffffff 0%, ${T.pinkLight} 60%, #ffeef5 100%)`,
        position: 'relative',
        overflow: 'hidden',
      }}>
        {/* Тёплый декор — те же сердечки/пятна, что и в билдере */}
        <div style={{ position: 'absolute', top: -70, left: -70, width: 220, height: 220, borderRadius: '50%', background: T.pinkMid, opacity: 0.5, pointerEvents: 'none' }} />
        <div style={{ position: 'absolute', top: 60, right: -60, width: 160, height: 160, borderRadius: '50%', background: T.pinkMid, opacity: 0.4, pointerEvents: 'none' }} />
        <motion.span
          className="hidden md:block"
          initial={{ y: 0 }} animate={{ y: [0, -10, 0] }} transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
          style={{ position: 'absolute', top: '10%', left: '6%', fontSize: 22, opacity: 0.45, pointerEvents: 'none' }}
        >💗</motion.span>
        <motion.span
          initial={{ y: 0 }} animate={{ y: [0, 12, 0] }} transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut', delay: 0.4 }}
          style={{ position: 'absolute', top: '55%', right: '4%', fontSize: 20, opacity: 0.4, pointerEvents: 'none' }}
        >✨</motion.span>

        {/* NAV — часть той же градиентной секции, а не отдельная белая полоса */}
        <div className="mx-auto flex max-w-[1040px] items-center justify-between px-5 pt-5" style={{ position: 'relative', zIndex: 20 }}>
          <Link to="/" style={{ display: 'flex', alignItems: 'center', textDecoration: 'none' }}>
            <img src="/logo.png" alt="Senti" style={{ height: 30, width: 'auto', display: 'block' }} />
          </Link>
          <LanguageSwitcher />
        </div>

        <div className="mx-auto max-w-[1040px] px-5 pb-14 pt-8 sm:pb-16 sm:pt-10 lg:pb-20 lg:pt-12" style={{ position: 'relative', zIndex: 1 }}>
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[1fr_340px] lg:gap-12">
            <div className="text-center lg:text-left">
              <p style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.15em', textTransform: 'uppercase', color: T.pink, marginBottom: 14 }}>
                {t('landing.heroTag')}
              </p>
              <h1 className="text-[34px] leading-[1.15] sm:text-[44px] lg:text-[50px]" style={{ fontFamily: T.font, color: T.darkPurple, fontWeight: 700, marginBottom: 16 }}>
                {t('landing.heroTitleLine1')}
                <br />
                <span style={{ color: T.pink }}>{t('landing.heroTitleHighlight')}</span>
              </h1>
              <p className="mx-auto lg:mx-0" style={{ color: T.muted, fontSize: 16, lineHeight: 1.6, marginBottom: 28, maxWidth: 420 }}>
                {t('landing.heroSubtitle')}
              </p>
              <div className="flex flex-wrap justify-center gap-3 lg:justify-start">
                <Link to="/builder" onClick={() => track('landing_cta_click', { place: 'hero' })}>
                  <ShimmerButton whileHover={{ scale: 1.03, y: -2 }} whileTap={{ scale: 0.97 }} style={primaryBtn}>
                    {t('landing.createBtn')}
                  </ShimmerButton>
                </Link>
                <Link to="/dashboard" onClick={() => track('landing_dashboard_click', { place: 'hero' })}>
                  <motion.button whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} style={ghostBtn}>
                    {t('landing.myInvitationsBtn')}
                  </motion.button>
                </Link>
              </div>
              <p className="mt-4" style={{ fontSize: 14, fontFamily: T.font }}>
                <Link to="/builder/occasion" onClick={() => track('landing_bday_click', { place: 'hero' })} style={{ color: T.pink, fontWeight: 700, textDecoration: 'none' }}>
                  🎂 {t('landing.bdayLink')} →
                </Link>
              </p>
              <LandingStats />
            </div>

            <div className="mx-auto w-full max-w-[280px] sm:max-w-[300px] lg:mx-0 lg:max-w-none lg:w-[300px]">
              <p style={{ textAlign: 'center', fontSize: 12, color: T.muted, marginBottom: 10, lineHeight: 1.4 }}>
                {t('landing.demo.intro')}
              </p>
              <InvitationSample />
            </div>
          </div>
        </div>
      </section>

      {/* Баннер музея на главной — только после запуска. До этого владелец
          заходит в музей из кабинета (карточка рядом с «Новыми поводами»). */}
      {MUSEUM_PUBLIC && (
        <section className="mx-auto max-w-[1040px] px-5 pt-12">
          <Link to="/museum" style={{ display: 'block', padding: 24, borderRadius: 24, textDecoration: 'none', color: '#fff8f0', background: 'linear-gradient(150deg, #7c2c4a, #2b1320)' }}>
            <p style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: '.1em', textTransform: 'uppercase', color: '#d9b26f' }}>{t('museumPromo.kicker')}</p>
            <h2 style={{ margin: '8px 0', fontSize: 26, lineHeight: 1.2 }}>{t('museumPromo.title')}</h2>
            <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, opacity: 0.85 }}>{t('museumPromo.text')}</p>
          </Link>
        </section>
      )}

      {/* ШАГИ */}
      <section className="mx-auto max-w-[1040px] px-5 py-14 sm:py-16">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-3 sm:gap-0">
          {STEPS.map((s, i) => (
            <div key={i} className="sm:[&:not(:first-child)]:pl-8 sm:[&:not(:last-child)]:pr-8 sm:[&:not(:last-child)]:border-r" style={{ borderColor: `${T.dark}12` }}>
              <span style={{ display: 'block', fontSize: 44, fontFamily: T.font, color: T.pink, fontWeight: 700, lineHeight: 1, marginBottom: 12 }}>
                {String(i + 1).padStart(2, '0')}
              </span>
              <h3 style={{ fontSize: 17, fontWeight: 700, color: T.dark, marginBottom: 6, fontFamily: T.font }}>{s.t}</h3>
              <p style={{ fontSize: 14, color: T.muted, lineHeight: 1.6 }}>{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ЦЕНА */}
      <section style={{ background: `linear-gradient(160deg, ${T.darkPurple}, #1a0f1a)`, position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', top: -40, right: -40, width: 180, height: 180, borderRadius: '50%', background: T.pink, opacity: 0.15, pointerEvents: 'none' }} />
        <div className="mx-auto max-w-[480px] px-5 py-14 text-center sm:py-16" style={{ position: 'relative', zIndex: 1 }}>
          {/* Сначала ценность, потом цифра: человек читает, что получает,
              и только затем видит цену — рядом со сравнением с кофе. */}
          <h2 style={{ fontFamily: T.font, color: '#fff', fontSize: 24, fontWeight: 700, lineHeight: 1.25, marginBottom: 18 }}>
            {t('landing.priceValueTitle')}
          </h2>
          <div style={{ color: '#fff', opacity: 0.8, fontSize: 14, marginBottom: 26, lineHeight: 2.1, fontFamily: T.font }}>
            {priceFeatures.map((f, i) => <p key={i}>{f}</p>)}
          </div>

          <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: 22, marginBottom: 26 }}>
            <p style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.15em', textTransform: 'uppercase', color: T.pink, marginBottom: 10 }}>
              {t('landing.priceTag')}
            </p>
            {/* Цена нарочно не «кричит»: умеренный размер, «сум» в той же
                строке. Крупная цифра на всю ширину воспринимается дороже. */}
            <p style={{ fontFamily: T.font, color: '#fff', lineHeight: 1, marginBottom: 10 }}>
              <span className="text-[30px] sm:text-[34px]" style={{ fontWeight: 600 }}>19 000</span>
              <span style={{ fontSize: 15, opacity: 0.8, marginLeft: 6 }}>{t('landing.priceCurrency')}</span>
            </p>
            <p style={{ color: '#fff', opacity: 0.7, fontSize: 14, fontFamily: T.font }}>
              {t('landing.priceCompare')}
            </p>
          </div>
          <Link to="/builder" onClick={() => track('landing_cta_click', { place: 'price' })}>
            <motion.button whileHover={{ scale: 1.03, y: -2 }} whileTap={{ scale: 0.97 }} style={primaryBtn}>
              {t('landing.createBtn')}
            </motion.button>
          </Link>

          <p style={{ color: '#fff', opacity: 0.8, fontSize: 14, fontFamily: T.font, marginTop: 14 }}>
            <Link to="/builder/occasion" onClick={() => track('landing_bday_click', { place: 'price' })} style={{ color: '#fff', textDecoration: 'underline', textUnderlineOffset: 3 }}>
              {t('landing.bdayPrice')}
            </Link>
          </p>

          {/* Подарок другу — тут же, где человек смотрит на цену */}
          <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', marginTop: 28, paddingTop: 22 }}>
            <p style={{ color: '#fff', opacity: 0.8, fontSize: 14, fontFamily: T.font, marginBottom: 12, lineHeight: 1.5 }}>
              {t('landing.giftQuestion')}
            </p>
            <Link to="/gift" onClick={() => track('landing_gift_click', { place: 'price' })}>
              <motion.button
                whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}
                style={{
                  background: 'transparent', color: '#fff', border: '1.5px solid rgba(255,255,255,0.45)', borderRadius: 100,
                  padding: '12px 22px', fontFamily: T.font, fontWeight: 700, fontSize: 14, cursor: 'pointer',
                }}
              >
                {t('landing.giftButton')}
              </motion.button>
            </Link>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-[720px] px-5 py-14 sm:py-16">
        <h2 style={{ fontFamily: T.font, color: T.darkPurple, fontSize: 26, fontWeight: 700, marginBottom: 24 }} className="sm:text-[32px]">
          {t('landing.faqTitle')}
        </h2>
        {FAQ.map((item, i) => (
          <div key={i} style={{ borderBottom: `1px solid ${T.dark}15` }}>
            <button type="button" onClick={() => setOpenFaq(openFaq === i ? null : i)}
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', padding: '18px 0', background: 'none', border: 'none', cursor: 'pointer', fontFamily: T.font, textAlign: 'left' }}>
              <span style={{ color: T.dark, fontWeight: 500, fontSize: 15 }}>{item.q}</span>
              <span style={{ color: T.pink, fontSize: 20, marginLeft: 12, flexShrink: 0 }}>{openFaq === i ? '−' : '+'}</span>
            </button>
            <AnimatePresence>
              {openFaq === i && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  style={{ overflow: 'hidden' }}
                >
                  <p style={{ paddingBottom: 16, color: T.muted, fontSize: 14, lineHeight: 1.6 }}>{item.a}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ))}

        {/* Человек, долиставший FAQ до конца и не нашедший ответа, — главный
            кандидат в поддержку. Не прячем это в футер. */}
        <p style={{ marginTop: 22, fontSize: 14, color: T.muted, fontFamily: T.font, lineHeight: 1.6 }}>
          {t('support.faqPrompt')}{' '}
          <SupportTrigger
            variant="quiet"
            label={t('support.faqPromptLink')}
            style={{ color: T.pink, fontWeight: 700, fontSize: 14 }}
          />
        </p>
      </section>

      {/* FOOTER */}
      <footer style={{ borderTop: `1px solid ${T.dark}12`, padding: '24px 20px' }}>
        <div className="mx-auto flex max-w-[1040px] flex-wrap items-center justify-center gap-4 sm:justify-between" style={{ textAlign: 'center' }}>
          <img src="/logo.png" alt="Senti" style={{ height: 24, width: 'auto', display: 'block' }} />
          <div className="flex flex-wrap items-center justify-center gap-5">
            <Link to="/builder" style={{ color: T.muted, textDecoration: 'none', fontSize: 14, fontFamily: T.font }}>{t('nav.create')}</Link>
            <Link to="/dashboard" style={{ color: T.muted, textDecoration: 'none', fontSize: 14, fontFamily: T.font }}>{t('nav.myInvitations')}</Link>
            <SupportTrigger variant="link" />
            <Link to="/gift" onClick={() => track('landing_gift_click')} style={{ color: T.muted, textDecoration: 'none', fontSize: 14, fontFamily: T.font }}>🎁 {t('gift.footer')}</Link>
            <Link to="/privacy" style={{ color: T.muted, textDecoration: 'none', fontSize: 14, fontFamily: T.font }}>{t('nav.privacy')}</Link>
            <LanguageSwitcher />
          </div>
        </div>
      </footer>

    </div>
  );
}
