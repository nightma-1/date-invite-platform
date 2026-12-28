/**
 * © 2026 Senti. Все права защищены.
 * «Моё»: шкатулки, компании-участия и сюрпризы. Видно и без входа —
 * шкатулки живут в браузере и в Telegram.
 */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { getBox, mySurprises, otherBoxes, syncTelegramBox } from '../lib/newyearBox.js';
import { boxDate, boxTexts } from '../app-box/boxTexts.js';
import { SHOP_TEXTS } from '../app-box/shopTexts.js';
import { T } from '../app-builder/BuilderUI.jsx';

export default function MyBoxesPanel({ signedIn }) {
  const { t, i18n } = useTranslation();
  const lang = (i18n.resolvedLanguage || 'ru').startsWith('uz') ? 'uz' : 'ru';
  const [rows, setRows] = useState([]);
  useEffect(() => {
    let live = true;
    (async () => {
      await syncTelegramBox();
      const boxes = await Promise.all(otherBoxes(null).map((slug) => getBox(slug).then((b) => b && { ...b, slug, to: `/b/${slug}` }).catch(() => null)));
      const gifts = (signedIn ? await mySurprises().catch((e) => { console.error('surprises load failed', e); return []; }) : []) || [];
      if (live) setRows([...gifts.map((g) => ({ ...g, to: `/surprise/${g.slug}`, surprise: true })), ...boxes.filter(Boolean)]);
    })();
    return () => { live = false; };
  }, [signedIn]);
  if (!rows.length) return null;
  return (
    <section style={{ marginBottom: 28, fontFamily: T.font }}>
      <h2 style={{ fontSize: 18, fontWeight: 700, color: T.darkPurple, marginBottom: 10 }}>{t('dashboard.boxesTitle')}</h2>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>{rows.map((b) => (
        <li key={b.to}><Link to={b.to} style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 60, padding: '10px 16px', borderRadius: 18, textDecoration: 'none', color: '#fff', background: b.surprise || b.kind !== 'ny' ? '#5A1D45' : '#1B2558' }}>
          <span aria-hidden="true" style={{ fontSize: 22 }}>{b.surprise ? '💌' : b.kind === 'bday' ? '🎂' : '🎁'}</span>
          <span style={{ flex: 1, minWidth: 0 }}><b style={{ display: 'block', fontSize: 15, overflowWrap: 'anywhere' }}>{b.surprise ? SHOP_TEXTS[lang].hTitle(b.name) : b.group ? `${b.name} · ${b.group.name}` : b.name}</b>
            <span style={{ fontSize: 13, color: '#EBD9E6' }}>{boxDate(b.open_at, lang)}, 00:00</span></span>
          <span style={{ fontSize: 13.5, fontWeight: 700, color: '#F2C46B', whiteSpace: 'nowrap' }}>{boxTexts(lang).letters(b.letters)}</span></Link></li>))}</ul>
    </section>
  );
}
