/**
 * © 2026 Senti. Все права защищены.
 *
 * Первое, что видит получатель: запечатанный конверт с его именем. Касание
 * ломает печать, клапан откидывается, письмо выезжает, и начинается само
 * приглашение. Один раз за вкладку: при обновлении страницы не мешаем.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { track } from '../lib/analytics.js';
import './envelope.css';

const key = (slug) => `senti:env:${slug}`;
export function envelopeSeen(slug) {
  try { return sessionStorage.getItem(key(slug)) === '1'; } catch { return false; }
}

/** onReveal — пора показывать приглашение под конвертом, onDone — конверт убрать */
export default function InviteEnvelope({ name, slug, tokens, onReveal, onDone }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const timers = useRef([]);
  const hearts = useMemo(() => Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * 6.283 + Math.random() * 0.4; const r = 90 + Math.random() * 120;
    return { '--x': `${Math.cos(a) * r}px`, '--y': `${Math.sin(a) * r - 60}px`, '--s': 0.6 + Math.random() * 0.9, '--r': `${Math.random() * 80 - 40}deg`, animationDelay: `${Math.random() * 0.12}s` };
  }), []);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  function start() {
    if (open) return;
    setOpen(true);
    if (slug) { try { sessionStorage.setItem(key(slug), '1'); } catch { /* покажем конверт ещё раз */ } track('invite_envelope_open', {}, { slug }); }
    try { navigator.vibrate?.(18); } catch { /* не поддерживается */ }
    const quick = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    timers.current = [setTimeout(onReveal, quick ? 0 : 1250), setTimeout(onDone, quick ? 50 : 1750)];
  }

  const who = String(name || '').trim();
  return (
    <button
      type="button" className={open ? 'env env-open' : 'env'} onClick={start}
      style={{ '--berry': tokens.berry, '--ink': tokens.ink, '--bg': tokens.bg, '--paper': tokens.card, '--display': tokens.fontDisplay, '--ui': tokens.fontUI }}
    >
      <span className="env-title">{who ? <><b>{who}</b><span>{t('invite.letterFor')}</span></> : <b>{t('invite.letterForYou')}</b>}</span>
      <span className="env-body" aria-hidden="true">
        <span className="env-back" />
        <span className="env-letter"><i /><i /><i /></span>
        <svg className="env-front" viewBox="0 0 300 200" preserveAspectRatio="none"><path d="M0 0L150 108L300 0V186Q300 200 286 200H14Q0 200 0 186Z" /><path className="env-fold" d="M6 197L118 86M294 197L182 86" /></svg>
        <svg className="env-flap" viewBox="0 0 300 126" preserveAspectRatio="none"><path d="M0 0H300L162 116Q150 126 138 116Z" /></svg>
        <span className="env-seal"><svg viewBox="0 0 40 40"><path d="M20 31L9.500 20.500a6.400 6.400 0 0 1 10.500-7 6.400 6.400 0 0 1 10.500 7Z" /></svg></span>
        {open && hearts.map((s, i) => <span key={i} className="env-heart" style={s}>❤</span>)}
      </span>
      <span className="env-cta">{t('invite.openLetter')}</span>
    </button>
  );
}
