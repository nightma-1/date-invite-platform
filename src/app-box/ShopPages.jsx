/**
 * © 2026 Senti. Все права защищены.
 * /surprise — заказать «Сюрприз от всех», /surprise/:slug — страница организатора,
 * /kit/:slug — праздничный набор, /buy/:giftId — ждём оплату и ведём дальше.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { takeToName } from '../lib/toName.js';
import { track } from '../lib/analytics.js';
import { supabase } from '../lib/supabaseClient.js';
import { BOX_PRICES, isBoxDate } from '../lib/boxShop.js';
import { boxUrl, getBox, getBoxKey, getSurprise, readAuthor } from '../lib/newyearBox.js';
import { shareToTelegram } from '../lib/telegramMiniApp.js';
import AuthGate from '../app-builder/AuthGate.jsx';
import { BOX_TEXTS, boxDate } from './boxTexts.js';
import { SHOP_TEXTS } from './shopTexts.js';
import { PayBlock } from './ShopParts.jsx';
import { Chest, Page, copyText, useBoxLang } from './BoxPage.jsx';

const DRAFT = 'senti_surprise_draft';
const isoDay = (ms) => new Date(ms + 5 * 3600e3).toISOString().slice(0, 10);
const readDraft = () => { try { return JSON.parse(localStorage.getItem(DRAFT) || '{}'); } catch { return {}; } };

export function SurprisePage() {
  const [lang, setLang] = useBoxLang(null); const t = SHOP_TEXTS[lang];
  const [form, setForm] = useState(() => { const d = readDraft(); return { date: '', host: readAuthor(), ...d, name: d.step === 'pay' ? d.name : takeToName('surprise', d.name || '') }; });
  const [error, setError] = useState('');
  // вход через Telegram уводит со страницы: заполненное возвращаем
  useEffect(() => { try { localStorage.setItem(DRAFT, JSON.stringify(form)); } catch { /* без черновика */ } }, [form]);
  useEffect(() => { track('surprise_view', {}); }, []);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const ready = form.step === 'pay' && form.name.trim() && form.host.trim() && isBoxDate(form.date);
  function next(e) {
    e.preventDefault();
    if (!form.name.trim() || !form.host.trim() || !isBoxDate(form.date)) { setError(t.need); return; }
    setError(''); track('surprise_form', {}); setForm((f) => ({ ...f, step: 'pay' }));
  }
  return (
    <Page lang={lang} setLang={setLang} party>
      <h1>{t.sTitle}</h1><p className="bx-sub">{t.sSub}</p><Chest count={5} />
      {ready ? (
        <section className="bx-card">
          <p className="bx-order"><b>{form.name}</b> · {boxDate(`${form.date}T00:00:00+05:00`, lang)}<button type="button" onClick={() => setForm((f) => ({ ...f, step: '' }))}>{t.edit}</button></p>
          <PayBlock order={{ product: 'surprise', name: form.name, host: form.host, date: form.date }} price={BOX_PRICES.surprise} lang={lang} />
        </section>
      ) : (
        <form className="bx-card" onSubmit={next}>
          <label className="bx-label" htmlFor="s-name">{t.sName}</label><input id="s-name" value={form.name} onChange={set('name')} maxLength={30} placeholder={t.sNamePh} autoComplete="off" />
          <label className="bx-label" htmlFor="s-date">{t.sDate}</label><input id="s-date" type="date" value={form.date} onChange={set('date')} min={isoDay(Date.now() + 864e5)} max={isoDay(Date.now() + 365 * 864e5)} />
          <label className="bx-label" htmlFor="s-host">{t.sHost}</label><input id="s-host" value={form.host} onChange={set('host')} maxLength={30} placeholder={t.sHostPh} autoComplete="given-name" />
          {error && <p className="bx-err" role="alert">{error}</p>}
          <button className="bx-btn">{t.next} · {t.sum(BOX_PRICES.surprise)}</button>
        </form>
      )}
      <Link className="bx-link" to="/box?demo=midnight">{t.demo}</Link>
      <ol className="bx-steps">{t.sSteps.map((s) => <li key={s}>{s}</li>)}</ol>
    </Page>
  );
}

export function KitPage() {
  const { slug } = useParams(); const key = getBoxKey(slug);
  const [lang, setLang] = useBoxLang(null); const t = SHOP_TEXTS[lang];
  const [box, setBox] = useState(undefined);
  useEffect(() => { getBox(slug).then(setBox).catch(() => setBox(null)); track('kit_view', {}); }, [slug]);
  return (
    <Page lang={lang} setLang={setLang} party theme={box?.theme}>
      <h1>{t.kTitle}</h1><p className="bx-sub">{t.kSub}</p><Chest count={5} />
      <ul className="bx-list-plain">{t.kItems.map((s) => <li key={s}>{s}</li>)}</ul>
      {box === null && <p className="bx-err" role="alert">{BOX_TEXTS[lang].err.not_found}</p>}
      {box && (box.kit ? <p className="bx-toast">{t.kNo}</p> : key ? <section className="bx-card"><PayBlock order={{ product: 'kit', slug, key }} price={BOX_PRICES.kit} lang={lang} /></section> : <p className="bx-sub">{t.kOwner}</p>)}
      <Link className="bx-link" to={`/b/${slug}`}>{t.back}</Link>
    </Page>
  );
}

export function BuyStatus() {
  const { giftId } = useParams(); const navigate = useNavigate();
  const [lang, setLang] = useBoxLang(null); const t = SHOP_TEXTS[lang]; const [late, setLate] = useState(false);
  useEffect(() => {
    let live = true; let n = 0; let timer;
    async function poll() {
      n += 1;
      const { data } = await supabase.from('gift_codes').select('status, product, box_slug').eq('id', giftId).maybeSingle();
      if (!live) return;
      if (data?.status === 'redeemed' && data.box_slug) {
        track('box_paid', { product: data.product });
        try { localStorage.removeItem(DRAFT); } catch { /* нечего чистить */ }
        navigate(data.product === 'surprise' ? `/surprise/${data.box_slug}` : `/b/${data.box_slug}`, { replace: true }); return;
      }
      if (n >= 48) { setLate(true); return; }
      timer = setTimeout(poll, 2500);
    }
    poll();
    return () => { live = false; clearTimeout(timer); };
  }, [giftId, navigate]);
  return (
    <Page lang={lang} setLang={setLang} party>
      <h1>{late ? t.late : t.checking}</h1><p className="bx-sub" role="status">{late ? t.lateSub : t.checkingSub}</p><Chest count={3} />
      {late && <button type="button" className="bx-btn" onClick={() => window.location.reload()}>{t.refresh}</button>}
    </Page>
  );
}

function LinkRow({ url, text, label, t }) {
  const [note, setNote] = useState('');
  return (
    <><button type="button" className="bx-btn" onClick={() => shareToTelegram(url, text)}>{label}</button>
      <button type="button" className="bx-btn2" onClick={async () => setNote((await copyText(url)) ? t.copied : url)}>{t.copy}</button><p className="bx-note" role="status">{note}</p></>
  );
}

export function SurpriseHost() {
  const { slug } = useParams(); const [lang, setLang] = useBoxLang(null); const t = SHOP_TEXTS[lang];
  const [s, setS] = useState({ status: 'loading' });
  const load = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (!data.session) { setS({ status: 'login' }); return; }
    try { const box = await getSurprise(slug); setS(box ? { status: 'ok', box } : { status: 'missing' }); } catch (e) { console.error('surprise load failed', e); setS((v) => (v.box ? v : { status: 'missing' })); }
  }, [slug]);
  useEffect(() => {
    load();
    const { data: sub } = supabase.auth.onAuthStateChange((e) => { if (e === 'SIGNED_IN') setTimeout(load, 0); });
    const id = setInterval(() => { if (!document.hidden) load(); }, 20000);
    return () => { sub.subscription.unsubscribe(); clearInterval(id); };
  }, [load]);
  const b = s.box; const day = useMemo(() => (b ? boxDate(b.open_at, lang) : ''), [b, lang]);
  return (
    <Page lang={lang} setLang={setLang} party theme={b?.theme}>
      {s.status === 'loading' && <p className="bx-sub" role="status">{BOX_TEXTS[lang].loading}</p>}
      {s.status === 'login' && <section className="bx-card"><div className="bx-auth"><p>{t.login}</p><AuthGate context="dashboard" onAuthenticated={load} /></div></section>}
      {s.status === 'missing' && <><h1>{t.sTitle}</h1><p className="bx-sub">{t.hMissing}</p><Chest count={0} /><Link className="bx-btn" to="/dashboard">{BOX_TEXTS[lang].myBoxes}</Link></>}
      {b && (
        <>
          <h1>{t.hTitle(b.name)}</h1><p className="bx-sub">{b.opened ? t.hOpened : t.hOpens(b.name, day)}</p><Chest count={b.authors.length} locked={!b.opened} />
          {!b.opened && <section className="bx-card"><h2>{t.hCollect}</h2><p>{t.hCollectSub}</p><LinkRow url={boxUrl(slug)} text={t.hShareText(b.name)} label={t.hShare} t={t} /></section>}
          <section className="bx-hints"><h2>{t.hWho(b.authors.length)}</h2><ul>{b.authors.map((a, i) => <li key={i}>{a}</li>)}</ul></section>
          <section className="bx-card"><h2>{t.hGift}</h2>{b.authors.length ? <><p>{t.hGiftSub(b.name, day)}</p><LinkRow url={`${boxUrl(slug)}?k=${b.key}`} text={t.hGiftText(b.name)} label={t.hGiftBtn} t={t} /></> : <p>{t.hGiftEmpty}</p>}</section>
        </>
      )}
    </Page>
  );
}
