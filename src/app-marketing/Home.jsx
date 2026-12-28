/**
 * © 2026 Senti. Все права защищены.
 *
 * Главная: три дела, ради которых сюда приходят, у каждого своя атмосфера.
 * /congrats — выбор поздравления. Подробная страница свиданий теперь на /date.
 */

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { chestSvg } from '../app-box/boxArt.js';
import { track } from '../lib/analytics.js';
import { BOX_PRICES } from '../lib/boxShop.js';
import { getMyBox, myLastBox } from '../lib/newyearBox.js';
import { isBoxSeason, isNewYearSeason } from '../lib/newyearSeason.js';
import { BIRTHDAY_PRICE } from '../lib/occasions.js';
import { INVITATION_PRICE } from '../lib/promo.js';
import LanguageSwitcher from '../components/ui/LanguageSwitcher.jsx';
import { SupportTrigger } from '../components/ui/SupportDialog.jsx';
import NameSky from '../components/ui/NameSky.jsx';
import { TO_MAX, cleanToName, getToName, setToName } from '../lib/toName.js';
import InvitationSample from './InvitationSample.jsx';
import { HOME_TEXTS } from './homeTexts.js';
import './home.css';

const money = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ' ');

function useHomeText() {
  const { i18n } = useTranslation();
  const lang = (i18n.resolvedLanguage || 'ru').slice(0, 2);
  return { t: HOME_TEXTS[lang] || HOME_TEXTS.ru, lang: HOME_TEXTS[lang] ? lang : 'ru' };
}

function Top({ t }) {
  return (
    <header className="hm-top">
      <Link to="/" aria-label="Senti"><img src="/logo.png" alt="Senti" /></Link>
      <nav><Link to="/dashboard" className="hm-mine" onClick={() => track('home_click', { to: 'mine' })}>{t.mine}</Link><LanguageSwitcher /></nav>
    </header>
  );
}

function Foot({ t }) {
  return (
    <footer className="hm-foot">
      <Link to="/gift">{t.gift}</Link><SupportTrigger variant="link" /><Link to="/privacy">{t.privacy}</Link>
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

/** Впиши имя — салют сложится в него, и оно подставится во все карточки ниже */
function Hero({ t, name, onName }) {
  const [value, setValue] = useState(name);
  const [shot, setShot] = useState(0);
  function launch(e) {
    e.preventDefault();
    const clean = cleanToName(value).trim();
    if (!clean) { e.currentTarget.querySelector('input').focus(); return; }
    e.currentTarget.querySelector('input').blur();
    setToName(clean); onName(clean); setShot((n) => n + 1);
    e.currentTarget.closest('section').scrollIntoView({ behavior: 'smooth', block: 'start' }); track('home_name');
  }
  return (
    <section className="hm-hero">
      <NameSky className="hm-sky" names={name ? [name] : t.skyNames} shot={shot} />
      <div className="hm-hero-in">
        <h1>{t.heroTitle}</h1><p>{t.heroSub}</p>
        <form onSubmit={launch}>
          <input value={value} onChange={(e) => setValue(cleanToName(e.target.value))} maxLength={TO_MAX} placeholder={t.namePh} aria-label={t.namePh} autoComplete="off" autoCapitalize="words" enterKeyHint="go" />
          <button>{t.launch}</button>
        </form>
        <p className="hm-hero-note" role="status">{name ? t.named : ''}</p>
      </div>
    </section>
  );
}

export default function Home() {
  const [name, setName] = useState(getToName);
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
        <Link to="/date" className="hm-body" onClick={go('date')}><h2>{t.date[0]}</h2><p>{t.date[1]}</p><em>{t.from(money(INVITATION_PRICE))}</em></Link>
        <div className="hm-sample"><InvitationSample name={name} /></div>
      </div>
    ),
    congrats: (
      <Link key="congrats" to="/congrats" className="hm-card hm-congrats" onClick={go('congrats')}>
        <span className="hm-art"><Cake /></span>
        <span className="hm-body"><h2>{t.congrats[0]}</h2><p>{t.congrats[1]}</p><em>{t.from(money(BIRTHDAY_PRICE))}</em></span>
      </Link>
    ),
    letters: (
      <Link key="letters" to={`/box${season ? '?kind=ny' : '?kind=bday'}&lang=${boxLang}`} className="hm-card hm-letters" onClick={go('letters')}>
        <span className="hm-art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: chestSvg(3) }} />
        <span className="hm-body"><h2>{t.letters[0]}</h2><p>{t.letters[1]}{season && <b>{t.lettersNow}</b>}</p><em>{t.free}</em></span>
      </Link>
    ),
  };
  return (
    <div className="hm">
      <Top t={t} />
      <main>
        <Hero t={t} name={name} onName={setName} />
        <h2 className="hm-ask">{t.title}</h2>
        {box && <Link className="hm-box" to={`/b/${box.slug}?lang=${boxLang}`} onClick={go('my_box')}><b>🎁 {t.myBox}</b>{box.count !== undefined && <span>{box.count ? t.myBoxN(box.count) : t.myBox0}</span>}<i aria-hidden="true">→</i></Link>}
        <div className="hm-cards">{(season ? ['letters', 'date', 'congrats'] : ['date', 'congrats', 'letters']).map((k) => cards[k])}</div>
        <section className="hm-how"><h2>{t.how}</h2><ol>{t.steps.map(([a, b]) => <li key={a}><b>{a}</b><span>{b}</span></li>)}</ol></section>
      </main>
      <Foot t={t} />
    </div>
  );
}

export function Congrats() {
  const { t, lang } = useHomeText();
  const q = `lang=${lang === 'uz' ? 'uz' : 'ru'}`;
  const rows = [
    ['bday', '🎂', '/builder/occasion?scn=bday', t.from(money(BIRTHDAY_PRICE))],
    ['surprise', '💌', `/surprise?${q}`, t.from(money(BOX_PRICES.surprise))],
    ...(isNewYearSeason() ? [['newyear', '🎆', '/builder/occasion?scn=newyear', t.free]] : []),
    ['box', '🎁', `/box?kind=bday&${q}`, t.free],
  ];
  return (
    <div className="hm">
      <Top t={t} />
      <main>
        <Link to="/" className="hm-back">← {t.back}</Link>
        <h1>{t.cTitle}</h1><p className="hm-sub">{t.cSub}</p>
        <div className="hm-rows">{rows.map(([id, icon, to, price]) => (
          <Link key={id} to={to} className={`hm-row hm-row-${id}`} onClick={() => track('congrats_click', { to: id })}>
            <span aria-hidden="true">{icon}</span><span><h2>{t.cItems[id][0]}</h2><p>{t.cItems[id][1]}</p></span><em>{price}</em>
          </Link>))}</div>
      </main>
      <Foot t={t} />
    </div>
  );
}
