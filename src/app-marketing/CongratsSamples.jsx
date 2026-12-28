/**
 * © 2026 Senti. Все права защищены.
 * Образцы внутри карточки «Поздравить»: снимки настоящих экранов, по нажатию —
 * само поздравление, как его увидит получатель. Ничего не сохраняется.
 */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import OccasionFrame from '../app-recipient/OccasionFrame.jsx';
import { track } from '../lib/analytics.js';
import { isPublicOccasion, occasionPrice } from '../lib/occasions.js';
import { isNewYearSeason } from '../lib/newyearSeason.js';
import { SAMPLES } from './samples.js';

function SampleDialog({ id, lang, t, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    document.documentElement.style.overflow = 'hidden';
    return () => { document.documentElement.style.overflow = ''; };
  }, []);
  return (
    <dialog ref={ref} className="hm-dialog" aria-label={t.samples[id]} onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current.close(); }}>
      <div className="hm-dialog-in">
        <OccasionFrame occasion={SAMPLES[lang][id]} isPreview style={{ height: 'auto', flex: 1, minHeight: 0 }} />
        <div className="hm-dialog-bar">
          <button type="button" onClick={() => ref.current.close()}>{t.sampleClose}</button>
          {isPublicOccasion(id)
            ? <Link to={`/builder/occasion?scn=${id}`} onClick={() => track('sample_make', { scn: id })}>{t.sampleMake}</Link>
            : <span>{t.sampleSoon}</span>}
        </div>
      </div>
    </dialog>
  );
}

export default function CongratsSamples({ t, lang }) {
  const [open, setOpen] = useState(null);
  const l = lang === 'uz' ? 'uz' : 'ru';
  const ids = [isNewYearSeason() && 'newyear', 'bday', 'sorry'].filter((id) => id && SAMPLES[l][id]);
  return (
    <div className="hm-samples">
      <p>{t.samplesHint}</p>
      <ul className={ids.length < 3 ? 'is-two' : undefined}>{ids.map((id) => (
        <li key={id}><button type="button" onClick={() => { setOpen(id); track('sample_open', { scn: id }); }}>
          <img src={`/samples/${id}-${l}.webp`} alt="" width="300" height="460" loading="lazy" decoding="async" />
          <b>{t.samples[id]}</b><small>{!isPublicOccasion(id) ? t.sampleSoon : occasionPrice(id) ? t.from(String(occasionPrice(id)).replace(/\B(?=(\d{3})+$)/g, ' ')) : t.free}</small>
        </button></li>))}</ul>
      {open && <SampleDialog id={open} lang={l} t={t} onClose={() => setOpen(null)} />}
    </div>
  );
}
