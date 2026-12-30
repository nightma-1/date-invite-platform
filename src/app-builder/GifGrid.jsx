/**
 * © 2026 Senti. Все права защищены.
 * Гифки Senti для экранов извинения: та же библиотека из админки, что и у
 * приглашения на свидание. Стикеры .tgs не показываем: страница получателя
 * (public/occasion.html) их не проигрывает.
 */
import { useEffect, useMemo, useState } from 'react';
import SmartMedia, { isTgsMediaUrl } from '../components/ui/SmartMedia.jsx';
import { listActiveGifs, loadGifCategoriesCached, categoryLabel } from '../lib/mediaLibrary.js';

let cache = null;
const loadGifs = () => {
  if (!cache) cache = listActiveGifs().then((l) => l.filter((g) => !isTgsMediaUrl(g.url))).catch((e) => { cache = null; throw e; });
  return cache;
};

export default function GifGrid({ t, lang, colors: C, current, onPick }) {
  const [gifs, setGifs] = useState(null);
  const [cats, setCats] = useState([]);
  const [cat, setCat] = useState('all');
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setFailed(false);
    loadGifs().then((l) => live && setGifs(l)).catch(() => live && setFailed(true));
    loadGifCategoriesCached().then((l) => live && setCats(l)).catch(() => null);
    return () => { live = false; };
  }, [attempt]);
  const tabs = useMemo(() => cats.filter((c) => gifs?.some((g) => g.category === c.slug)), [cats, gifs]);
  const shown = (gifs || []).filter((g) => cat === 'all' || g.category === cat);
  const chip = (on) => ({ flex: 'none', border: 0, borderRadius: 99, minHeight: 40, padding: '0 14px', background: on ? C.cherry : C.blush, color: on ? C.on : C.ink, font: "700 13px 'Comfortaa', sans-serif", cursor: 'pointer' });

  if (failed) return <button type="button" onClick={() => setAttempt((n) => n + 1)} style={chip(false)}>{t.gifRetry}</button>;
  if (!gifs) return <p style={{ margin: 0, color: C.muted, fontSize: 14 }}>{t.gifLoading}</p>;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {tabs.length > 1 && (
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 4 }}>
          <button type="button" aria-pressed={cat === 'all'} onClick={() => setCat('all')} style={chip(cat === 'all')}>{t.gifAll}</button>
          {tabs.map((c) => <button key={c.slug} type="button" aria-pressed={cat === c.slug} onClick={() => setCat(c.slug)} style={chip(cat === c.slug)}>{categoryLabel(c, lang)}</button>)}
        </div>
      )}
      {/* Прокрутка отдельно от сетки, квадрат держит отступ, а не aspect-ratio:
          Safari сжимал строки до высоты блока, и гифки ложились друг на друга. */}
      <div style={{ maxHeight: 290, overflowY: 'auto', WebkitOverflowScrolling: 'touch' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(84px, 1fr))', gridAutoRows: 'max-content', alignItems: 'start', gap: 8, padding: 3 }}>
          {shown.map((g) => (
            <button key={g.id} type="button" aria-label={g.title || 'GIF'} aria-pressed={current === g.url} onClick={() => onPick(g.url)}
              style={{ position: 'relative', display: 'block', width: '100%', minWidth: 0, margin: 0, padding: 0, border: 0, borderRadius: 12, overflow: 'hidden', background: C.blush, cursor: 'pointer', boxShadow: current === g.url ? `0 0 0 3px ${C.cherry}` : 'none' }}>
              <span aria-hidden="true" style={{ display: 'block', paddingTop: '100%' }} />
              <SmartMedia src={g.url} alt="" objectFit="cover" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', display: 'block' }} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
