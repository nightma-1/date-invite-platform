/**
 * © 2026 Senti. Все права защищены.
 *
 * Главная: три дела, ради которых сюда приходят, у каждого своя атмосфера.
 * Нажатие сразу начинает дело: свидание открывает конструктор, поводы для
 * поздравления раскрываются в самой карточке. Подробные страницы /date и
 * /congrats остались для тех, кто приходит из рекламы и бота.
 */

import { useEffect, useReducer, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { chestSvg } from '../app-box/boxArt.js';
import { treeSvg } from '../app-box/treeArt.js';
import { track } from '../lib/analytics.js';
import { BOX_PRICES } from '../lib/boxShop.js';
import { getMyBox, myLastBox } from '../lib/newyearBox.js';
import { NY_BOX_CLOSE, isBoxSeason, isNewYearSeason } from '../lib/newyearSeason.js';
import { currentSeason, timeLeft } from '../lib/season.js';
import SeasonDecor, { SantaHat } from './SeasonDecor.jsx';
import { BIRTHDAY_PRICE, SORRY_PRICE } from '../lib/occasions.js';
import { INVITATION_PRICE } from '../lib/promo.js';
import LanguageSwitcher from '../components/ui/LanguageSwitcher.jsx';
import { SupportTrigger } from '../components/ui/SupportDialog.jsx';
import { FollowLinks } from '../components/ui/Follow.jsx';
import CongratsSamples from './CongratsSamples.jsx';
import InvitationSample from './InvitationSample.jsx';
import { HOME_TEXTS } from './homeTexts.js';
import './home.css';

const money = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ' ');

// Новогодняя шкатулка на главной: ёлка, которую уже украсили друзья
const TREE = treeSvg([['heart', 0], ['mandarin', 2], ['snow', 3], ['star', 7], ['clover', 6], ['tree', 11], ['mandarin', 15], ['heart', 16]].map(([seal, spot]) => ({ seal, spot })), { star: true });

function useHomeText() {
  const { i18n } = useTranslation();
  const lang = (i18n.resolvedLanguage || 'ru').slice(0, 2);
  return { t: HOME_TEXTS[lang] || HOME_TEXTS.ru, lang: HOME_TEXTS[lang] ? lang : 'ru' };
}

function Top({ t, season }) {
  return (
    <header className="hm-top">
      <Link to="/" aria-label="Senti"><img src="/logo.png" alt="Senti" />{season === 'newyear' && <SantaHat />}</Link>
      <nav><Link to="/dashboard" className="hm-mine" onClick={() => track('home_click', { to: 'mine' })}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4.2" /><path d="M4 20.5c.8-4.2 4-6.3 8-6.3s7.200 2.100 8 6.300" /></svg>{t.mine}</Link><LanguageSwitcher dark={season === 'newyear'} /></nav>
    </header>
  );
}

function Foot({ t, lang }) {
  return (
    <footer className="hm-foot">
      <FollowLinks lang={lang} place="home" /><Link to="/gift">{t.gift}</Link><SupportTrigger variant="link" /><Link to="/privacy">{t.privacy}</Link>
    </footer>
  );
}

const Cake = () => (
  <svg viewBox="0 0 200 170" aria-hidden="true">
    <ellipse cx="100" cy="156" rx="88" ry="9" fill="#A8553C" opacity=".22" />
    {[64, 100, 136].map((x, i) => <g key={x}><rect x={x - 4} y="38" width="8" height="34" rx="3" fill={['#F85589', '#fff', '#F85589'][i]} /><path className="hm-flame" style={{ animationDelay: `${i * 0.25}s` }} d={`M${x} 12c8 9 7 20 0 21-7-1-8-12 0-21z`} fill="#FF9D2E" /></g>)}
    <path d="M36 82q0-14 14-14h100q14 0 14 14v26H36z" fill="#FFF7F0" /><path d="M36 88q11 18 21 0 11 18 21 0 11 18 22 0 11 18 21 0 11 18 22 0 10 18 21 0V82q0-14-14-14H50q-14 0-14 14z" fill="#F85589" />
    <path d="M20 118q0-14 14-14h132q14 0 14 14v34H20z" fill="#FFE1C9" /><path d="M20 128q13 16 27 0 13 16 26 0 14 16 27 0 13 16 27 0 13 16 26 0 14 16 27 0v-10q0-14-14-14H34q-14 0-14 14z" fill="#fff" />
  </svg>
);

/** Отсчёт тикает сам, а в полночь один раз просит главную переодеться */
function Countdown({ t, onEnd }) {
  const [left, setLeft] = useState(() => timeLeft(NY_BOX_CLOSE));
  useEffect(() => {
    const timer = setInterval(() => { const l = timeLeft(NY_BOX_CLOSE); setLeft(l); if (!l) { clearInterval(timer); onEnd(); } }, 1000);
    return () => clearInterval(timer);
  }, [onEnd]);
  if (!left) return null;
  return <span className="hm-count"><small>{t.nyLeft}</small><time role="timer" aria-live="off">{left.d > 0 && `${t.nyDays(left.d)} `}{left.clock}</time></span>;
}

function congratsRows(t, lang) {
  const q = `lang=${lang === 'uz' ? 'uz' : 'ru'}`;
  return [
    ['bday', '🎂', '/builder/occasion?scn=bday', t.from(money(BIRTHDAY_PRICE))],
    ['surprise', '💌', `/surprise?${q}`, t.from(money(BOX_PRICES.surprise))],
    ...(isNewYearSeason() ? [['newyear', '🎆', '/builder/occasion?scn=newyear', t.free]] : []),
    ['sorry', '🤍', '/builder/occasion?scn=sorry', t.from(money(SORRY_PRICE))],
    ['box', '🎁', `/box?kind=bday&${q}`, t.free],
  ];
}

function CongratsRows({ t, lang, id }) {
  return (
    <div className="hm-rows" id={id}>{congratsRows(t, lang).map(([key, icon, to, price]) => (
      <Link key={key} to={to} className={`hm-row hm-row-${key}`} onClick={() => track('congrats_click', { to: key })}>
        <span aria-hidden="true">{icon}</span><span><h2>{t.cItems[key][0]}</h2><p>{t.cItems[key][1]}</p></span><em>{price}</em>
      </Link>))}</div>
  );
}

function CongratsCard({ t, lang }) {
  const [open, setOpen] = useState(false);
  const toggle = () => { if (!open) track('home_click', { to: 'congrats' }); setOpen(!open); };
  return (
    <div className="hm-card hm-congrats">
      {/* шапка — та же кнопка, но для клавиатуры и чтения с экрана хватает одной */}
      <div className="hm-cap" onClick={toggle}>
        <span className="hm-art"><Cake /></span>
        <span className="hm-body"><h2>{t.congrats[0]}</h2><p>{t.congrats[1]}</p><em>{t.from(money(BIRTHDAY_PRICE))}</em></span>
      </div>
      <button type="button" className="hm-cta" aria-expanded={open} aria-controls="hm-congrats-rows" onClick={toggle}>
        {t.congratsCta}<i aria-hidden="true">{open ? '−' : '+'}</i>
      </button>
      {open && <CongratsRows t={t} lang={lang} id="hm-congrats-rows" />}
      <CongratsSamples t={t} lang={lang} />
    </div>
  );
}

/** Вопросы о приглашении: раньше они были только на /date */
function Faq({ t }) {
  const { t: tr } = useTranslation();
  const items = tr('landing.faq', { returnObjects: true });
  return (
    <section className="hm-faq">
      <h2>{t.faq}</h2>
      {items.map((x) => <details key={x.q}><summary>{x.q}</summary><p>{x.a}</p></details>)}
      <p className="hm-faq-more">{tr('support.faqPrompt')} <SupportTrigger variant="quiet" label={tr('support.faqPromptLink')} style={{ color: 'inherit', fontWeight: 700, fontSize: 15 }} /></p>
    </section>
  );
}

export default function Home() {
  const [, refresh] = useReducer((n) => n + 1, 0);
  const look = currentSeason();
  const { t, lang } = useHomeText();
  const [box, setBox] = useState(() => { const slug = myLastBox(); return slug ? { slug } : null; });
  useEffect(() => {
    let live = true;
    getMyBox().then((b) => { if (live) setBox(b); }).catch(() => null);
    return () => { live = false; };
  }, []);
  const boxLang = lang === 'uz' ? 'uz' : 'ru';
  const season = isBoxSeason();
  const go = (to) => () => track('home_click', { to });
  const cards = {
    date: (
      <div key="date" className="hm-card hm-date">
        <Link to="/builder" className="hm-body" onClick={go('date')}><h2>{t.date[0]}</h2><p>{t.date[1]}</p><em>{t.from(money(INVITATION_PRICE))}</em></Link>
        <div className="hm-sample"><InvitationSample heading /></div>
        <Link to="/builder" className="hm-cta" onClick={() => track('home_click', { to: 'date', place: 'button' })}>{t.dateCta}</Link>
      </div>
    ),
    congrats: <CongratsCard key="congrats" t={t} lang={lang} />,
    letters: (
      <Link key="letters" to={`/box${season ? '?kind=ny' : '?kind=bday'}&lang=${boxLang}`} className="hm-card hm-letters" onClick={go('letters')}>
        <span className="hm-art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: season ? TREE : chestSvg(3) }} />
        <span className="hm-body"><h2>{t.letters[0]}</h2><p>{t.letters[1]}{season && <b>{t.lettersNow}</b>}</p>{season && look === 'newyear' && <Countdown t={t} onEnd={refresh} />}<em>{t.free}</em></span>
      </Link>
    ),
  };
  return (
    <div className={look ? `hm hm-${look}` : 'hm'}>
      <Top t={t} season={look} /><SeasonDecor season={look} />
      <main>
        {look === 'newyear' && !season && <p className="hm-wish">{t.nyWish(new Date(Date.now() + 5 * 3600e3).getUTCFullYear())}</p>}
        <h1>{t.title}</h1><p className="hm-sub">{t.sub}</p>
        {box && <Link className="hm-box" to={`/b/${box.slug}?lang=${boxLang}`} onClick={go('my_box')}><b>🎁 {t.myBox}</b>{box.count !== undefined && <span>{box.count ? t.myBoxN(box.count) : t.myBox0}</span>}<i aria-hidden="true">→</i></Link>}
        <div className="hm-cards">{(season ? ['letters', 'date', 'congrats'] : ['date', 'letters', 'congrats']).map((k) => cards[k])}</div>
        <section className="hm-how"><h2>{t.how}</h2><ol>{t.steps.map(([a, b]) => <li key={a}><b>{a}</b><span>{b}</span></li>)}</ol></section>
        <Faq t={t} />
      </main>
      <Foot t={t} lang={lang} />
    </div>
  );
}

export function Congrats() {
  const { t, lang } = useHomeText();
  return (
    <div className="hm">
      <Top t={t} />
      <main>
        <Link to="/" className="hm-back">← {t.back}</Link>
        <h1>{t.cTitle}</h1><p className="hm-sub">{t.cSub}</p>
        <CongratsRows t={t} lang={lang} />
      </main>
      <Foot t={t} lang={lang} />
    </div>
  );
}
