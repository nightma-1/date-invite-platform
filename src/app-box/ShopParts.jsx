/**
 * © 2026 Senti. Все права защищены.
 * Платное внутри шкатулок: одно предложение на экран, карточка набора,
 * оформление, файл со всеми письмами и кнопки оплаты.
 */

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { track } from '../lib/analytics.js';
import { supabase } from '../lib/supabaseClient.js';
import { INVITATION_PRICE } from '../lib/promo.js';
import { BIRTHDAY_PRICE } from '../lib/occasions.js';
import { BOX_PRICES, BOX_THEMES } from '../lib/boxShop.js';
import { PAYME_ENABLED } from '../lib/paymeConfig.js';
import { boxUrl, letterMedia, setBoxTheme } from '../lib/newyearBox.js';
import { getInitData, openInBrowser } from '../lib/telegramMiniApp.js';
import AuthGate from '../app-builder/AuthGate.jsx';
import { SHOP_TEXTS } from './shopTexts.js';
import { boxDate } from './boxTexts.js';

const PRICES = { bday: BIRTHDAY_PRICE, date: INVITATION_PRICE, surprise: BOX_PRICES.surprise };

/** Одно предложение по ситуации: kind — bday, ny, date или reply */
export function Offer({ kind, lang, place }) {
  const t = SHOP_TEXTS[lang]; const [title, text, to, price] = t.offers[kind];
  return (
    <Link className="bx-offer" to={to} onClick={() => track('box_offer_click', { kind, place })}>
      <span><b>{title}</b>{text}</span><em>{t.sum(PRICES[price])}</em>
    </Link>
  );
}

export function KitCard({ slug, lang }) {
  const t = SHOP_TEXTS[lang];
  return (
    <section className="bx-card bx-kit">
      <h2>{t.kTitle} <em>{t.sum(BOX_PRICES.kit)}</em></h2><p>{t.kCard}</p>
      <Link className="bx-btn2" to={`/kit/${slug}`} onClick={() => track('box_kit_click', {})}>{t.kBtn}</Link>
    </section>
  );
}

export function ThemePicker({ slug, boxKey, theme, lang, onChange }) {
  const t = SHOP_TEXTS[lang]; const [busy, setBusy] = useState(false);
  async function pick(id) {
    setBusy(true);
    try { if (await setBoxTheme(slug, boxKey, id)) { track('box_theme', { theme: id }); await onChange(); } } catch (e) { console.error('box: theme failed', e); }
    setBusy(false);
  }
  return (
    <section className="bx-themes"><h2>{t.theme}</h2>
      <div>{BOX_THEMES.map((id) => <button key={id} type="button" disabled={busy} data-theme={id} aria-pressed={(theme || 'plum') === id} onClick={() => pick(id)}>{t.themes[id]}</button>)}</div>
    </section>
  );
}

export function Keepsake({ slug, boxKey, box, lang, seals }) {
  const t = SHOP_TEXTS[lang]; const [state, setState] = useState('');
  if (getInitData()) return <div className="bx-keep"><button type="button" className="bx-btn2" onClick={() => openInBrowser(`${boxUrl(slug)}?k=${boxKey}`)}>{t.keep}</button><p className="bx-small">{t.keepTg}</p></div>;
  async function save() {
    setState('busy'); track('box_keepsake', { letters: box.items.length });
    try {
      const { lettersPdf } = await import('./keepsake.js');
      const blob = await lettersPdf({ title: t.keepTitle(box.name), date: boxDate(box.open_at, lang), items: box.items, seals, voiceNote: t.keepVoice, loadMedia: (id) => letterMedia(slug, boxKey, id) });
      const file = new File([blob], 'senti-letters.pdf', { type: 'application/pdf' });
      if (/iPhone|iPad|Android/.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file] }); setState('ok'); return; } catch (e) { if (e?.name === 'AbortError') { setState(''); return; } }
      }
      const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      setState('ok');
    } catch (e) { console.error('box: keepsake failed', e); setState('fail'); }
  }
  return <div className="bx-keep"><button type="button" className="bx-btn2" disabled={state === 'busy'} onClick={save}>{state === 'busy' ? t.keepBusy : t.keep}</button><p className="bx-small" role="status">{state === 'ok' ? t.keepOk : state === 'fail' ? t.keepFail : ''}</p></div>;
}

/** Вход и кнопки оплаты. order — то, что покупаем; цену ставит сервер. */
export function PayBlock({ order, price, lang }) {
  const t = SHOP_TEXTS[lang];
  const [session, setSession] = useState(undefined);
  const [busy, setBusy] = useState(''); const [error, setError] = useState('');
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session || null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s || null));
    return () => sub.subscription.unsubscribe();
  }, []);
  async function pay(method) {
    setBusy(method); setError(''); track('box_buy_click', { product: order.product, method });
    try {
      const { data: fresh } = await supabase.auth.getSession();
      const res = await fetch('/api/click/create', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${fresh.session?.access_token}` },
        body: JSON.stringify({ purpose: 'box', method, lang, ...order }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.free) { window.location.href = `/buy/${data.giftId}`; return; }
      if (!res.ok || !data.paymentUrl) throw new Error(data.error || `pay ${res.status}`);
      window.location.href = data.paymentUrl;
    } catch (e) { console.error('box: payment failed', e); setError(t.payFail); setBusy(''); }
  }
  if (session === undefined) return null;
  if (!session) return <div className="bx-auth"><p>{t.login}</p><AuthGate context="checkout" onAuthenticated={() => {}} /></div>;
  const methods = ['invoice', 'card', ...(PAYME_ENABLED ? ['payme'] : [])];
  return (
    <div className="bx-pay">
      <p className="bx-price">{t.sum(price)}</p>
      {methods.map((m, i) => <button key={m} type="button" className={i ? 'bx-btn2' : 'bx-btn'} disabled={Boolean(busy)} onClick={() => pay(m)}>{busy === m ? t.going : t.pay[m]}</button>)}
      {error && <p className="bx-err" role="alert">{error}</p>}
      <p className="bx-small">{t.once}</p>
    </div>
  );
}
