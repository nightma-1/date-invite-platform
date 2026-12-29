/**
 * © 2026 Senti. Все права защищены (см. LICENSE в корне проекта).
 *
 * Конструктор поводов. День рождения, Новый год и «Ты меня простишь?» открыты
 * всем (цены — src/lib/occasions.js), остальные — 8 марта, годовщина,
 * «Горжусь тобой» — пока видит только владелец
 * сервиса (profiles.is_admin), и публикует их бесплатно. Цену и доступ
 * проверяет сервер (/api/click/create), здесь — только показ.
 *
 * Язык: конструктор и само поздравление всегда на одном языке (ru или uz).
 * Переключатель меняет язык всего сайта, а в поздравление уходит occasion.lang.
 *
 * Экраны получателя рисует public/occasion.html, превью справа — та же
 * страница в рамке, поэтому автор видит ровно то, что получит человек.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { SkyCard } from '../components/ui/NameSky.jsx';
import ShareToTelegram from '../components/ui/ShareToTelegram.jsx';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabaseClient.js';
import { track, trackBeforeLeaving } from '../lib/analytics.js';
import { inviteShareUrl } from '../lib/shareLink.js';
import { uploadMedia, validateMediaFile } from '../lib/uploadMedia.js';
import { getStoredPromo, storePromo, checkPromo, normalizePromo, discounted } from '../lib/promo.js';
import { PAYME_ENABLED } from '../lib/paymeConfig.js';
import { pixelInitiateCheckout } from '../lib/metaPixel.js';
import { occasionPrice, isPublicOccasion, isRichOccasion, isBilingualOccasion, nextNewYearDate } from '../lib/occasions.js';
import { useIsAdmin } from '../lib/useIsAdmin.js';
import { withRetry, isNetworkError } from './publishDraft.js';
import AuthGate from './AuthGate.jsx';
import { isVideoMediaUrl } from '../components/ui/SmartMedia.jsx';
import OccasionFrame from '../app-recipient/OccasionFrame.jsx';
import PhotoFraming, { framingStyle } from './PhotoFraming.jsx';
import GifGrid from './GifGrid.jsx';
import { ROLES, WISHES, WISHES_NY, PEACE, UI, sorryDefaults, SORRY_TEXT_MAX } from './occasionTexts.js';

// Цвета — через CSS-переменные: у Нового года своя тема (ночь, снег, золото), см. THEME_CSS
const C = {
  ground: 'var(--ob-ground, #FFF6F3)', surface: 'var(--ob-surface, #FFFFFF)', blush: 'var(--ob-blush, #FFDCE5)', ink: 'var(--ob-ink, #2A0F20)',
  muted: 'var(--ob-muted, #7A5E6C)', cherry: 'var(--ob-cherry, #B8204F)', line: 'var(--ob-line, #F2D5DE)', on: 'var(--ob-on, #FFFFFF)',
};
const THEME_CSS = `
.ob{background:linear-gradient(180deg,#fff 0%,#FFF5F8 55%,#FFEEF5 100%) fixed}
.ob-top{position:relative;z-index:2;display:flex;justify-content:space-between;align-items:center;min-height:62px;padding:8px 20px;background:var(--ob-surface,#fff)}
.ob-top img{height:28px;display:block}.ob-ny .ob-top img{filter:brightness(0) invert(1)}
.ob-bar{overflow-x:clip;position:relative;z-index:2;height:6px;background:var(--ob-blush,#FBD6E4)}.ob-bar i{display:block;height:100%;background:var(--ob-cherry,#F85589);transition:width .3s;position:relative;animation:none!important}.ob-bar span{position:absolute;right:-8px;top:-7px;font-size:15px;font-style:normal}
.ob-grid{max-width:480px;margin:0 auto;padding:0 16px;display:flex;flex-direction:column;min-height:calc(100dvh - 68px)}
.ob-form{display:contents}.ob-preview{order:1}.ob-row>[role=radiogroup]{align-self:flex-end!important}
.ob-two{display:grid;gap:22px;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));align-items:end}
.ob-step{margin:22px 0 4px;text-align:center;font-size:14px;font-weight:700;color:var(--ob-muted,#7A5E6C)}
.ob-form h1{font-size:28px;line-height:1.25;font-weight:700;text-align:center;text-wrap:balance;margin:0 0 20px}
.ob-fields{display:flex;flex-direction:column;gap:22px;background:var(--ob-surface,#fff);border:1.5px solid var(--ob-line,#FBCADB);border-radius:24px;padding:20px;margin-bottom:20px}
.ob-nav{order:2;position:sticky;bottom:0;margin:auto -16px 0;padding:12px 16px calc(12px + env(safe-area-inset-bottom));display:flex;gap:12px;background:var(--ob-surface,#fff);border-top:1px solid var(--ob-line,#FBCADB);z-index:3}
.ob-back{flex:none;width:52px;height:52px;border-radius:50%;border:1.5px solid var(--ob-line,#FBCADB);background:var(--ob-surface,#fff);color:var(--ob-cherry,#B8204F);font-size:20px;display:grid;place-items:center;text-decoration:none;cursor:pointer}
.ob-next{flex:1;min-height:52px;border:0;border-radius:99px;background:var(--ob-cherry,#C81E5B);color:var(--ob-on,#fff);font:700 16px 'Comfortaa',sans-serif;padding:8px 16px;cursor:pointer}.ob-next:disabled{opacity:.6}
.ob :focus-visible{outline:3px solid #2A7DE1;outline-offset:2px}
.ob-preview{display:none;min-width:0}.ob-preview.is-last{display:block;padding-bottom:28px}
.ob-sum{margin:0;display:grid}.ob-sum>div{display:grid;grid-template-columns:1fr auto;gap:0 12px;align-items:center;padding:12px 0;border-top:1px solid var(--ob-line,#FBCADB)}
.ob-sum dt{font-size:13.5px;color:var(--ob-muted,#7A5E6C)}.ob-sum dd{margin:0;font-weight:700;font-size:15px;line-height:1.45;overflow-wrap:anywhere;grid-column:1}.ob-sum button{grid-row:1/span 2;grid-column:2;min-height:44px;border:0;background:none;color:var(--ob-cherry,#B8204F);font:700 14px 'Comfortaa',sans-serif;cursor:pointer}
@media(min-width:960px){.ob-form{display:flex;flex-direction:column;min-width:0;min-height:calc(100dvh - 68px)}.ob-grid{display:grid;align-items:start;max-width:900px;grid-template-columns:minmax(0,1fr) 340px;gap:56px}.ob-preview,.ob-preview.is-last{display:block;position:sticky;top:20px;padding:22px 0}.ob-nav{margin:auto 0 24px;border:1.5px solid var(--ob-line,#FBCADB);border-radius:99px;padding:8px;bottom:16px}}
.ob-ny{--ob-ground:#0E1430;--ob-surface:#18214A;--ob-blush:#253064;--ob-ink:#F5F2FF;--ob-muted:#AEB6DA;--ob-cherry:#F2C46B;--ob-line:#2E3A72;--ob-on:#14183A;
  background:radial-gradient(90% 50% at 50% -10%,#2B3A84,transparent 65%),linear-gradient(180deg,#0E1430,#1C1A42)!important;position:relative;overflow:hidden;color-scheme:dark}
.ob-ny h1{text-shadow:0 0 28px rgba(242,196,107,.35)}
.ob-ny input::placeholder,.ob-ny textarea::placeholder{color:#7E88B8}
.ob-ny .ob-garland{display:block}
.ob-garland{display:none;position:absolute;top:0;left:0;right:0;height:46px;pointer-events:none;z-index:0}
.ob-garland i{animation:obgl 1.8s ease-in-out infinite}
@keyframes obgl{0%,100%{opacity:1;filter:drop-shadow(0 0 6px currentColor)}50%{opacity:.3;filter:none}}
.ob-snow{display:none;position:fixed;inset:0;pointer-events:none;z-index:0;
  background-image:radial-gradient(2px 2px at 20px 30px,#fff,transparent),radial-gradient(2px 2px at 140px 80px,#fff,transparent),radial-gradient(1.5px 1.5px at 260px 160px,#F2C46B,transparent),radial-gradient(2.5px 2.5px at 80px 220px,#fff,transparent),radial-gradient(1.5px 1.5px at 330px 280px,#fff,transparent);
  background-size:360px 320px;animation:obsnow 14s linear infinite;opacity:.75}
.ob-snow.s2{background-size:250px 260px;animation-duration:22s;opacity:.45}
.ob-ny .ob-snow{display:block}
@keyframes obsnow{to{background-position:40px 320px,-30px 320px,20px 320px,-20px 320px,30px 320px}}
.ob-ny .ob-wrap{position:relative;z-index:1}
@media (prefers-reduced-motion: reduce){.ob-snow,.ob-garland i{animation:none}}
`;
const GARLAND = [[4, 18, '#F2C46B'], [11, 30, '#FF6B8B'], [18, 14, '#8FE3FF'], [26, 26, '#F2C46B'], [34, 32, '#FF6B8B'], [42, 12, '#8FE3FF'], [50, 24, '#F2C46B'],
  [58, 32, '#FF6B8B'], [66, 14, '#8FE3FF'], [74, 26, '#F2C46B'], [82, 32, '#FF6B8B'], [90, 14, '#8FE3FF'], [97, 22, '#F2C46B']];
function ThemeDecor() {
  return (
    <>
      <style>{THEME_CSS}</style>
      <div className="ob-snow" aria-hidden="true" /><div className="ob-snow s2" aria-hidden="true" />
      <div className="ob-garland" aria-hidden="true">
        <svg viewBox="0 0 100 46" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>
          <path d="M0 8 Q12 40 25 14 T50 14 T75 14 T100 8" fill="none" stroke="#3A4580" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
        </svg>
        {GARLAND.map(([x, y, c], i) => (
          <i key={i} style={{ position: 'absolute', left: `${x}%`, top: y - 4, width: 8, height: 8, borderRadius: '50%', background: c, color: c, animationDelay: `${(i % 5) * 0.35}s` }} />
        ))}
      </div>
    </>
  );
}
const PHOTO_ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm';
const DISPLAY = "'Comfortaa', sans-serif"; // тот же шрифт, что в приглашении на свидание
const TEXT = DISPLAY;

// Поводы, ещё не открытые клиентам, видит только владелец и только по-русски
const SCENARIOS = [
  { id: 'bday', label: 'День рождения' },
  { id: 'sorry', label: 'Ты меня простишь?' },
  { id: 'women', label: '8 марта' },
  { id: 'anniv', label: 'Годовщина' },
  { id: 'proud', label: 'Горжусь тобой' },
  { id: 'newyear', label: 'Новый год' },
];

const DEFAULT_WISH = {
  women: 'С 8 марта! Пусть будет легко, тепло и много того, что радует.',
  anniv: 'Спасибо, что мы вместе. Каждый из этих дней — мой любимый.',
  proud: 'Я горжусь тобой. Не только результатом — тем, как всё было сделано.',
  newyear: 'С Новым годом! Пусть этот год будет лёгким и щедрым на всё, что ты любишь.',
};

const MAX_PHOTOS = 5;
const MAX_PEACE = 5; // купонов мира в одном извинении
const STEPS = 4; // кого · что скажем · фото и голос · проверка
// Извинение: один шаг конструктора — один экран получателя, в конце проверка
const SORRY_SCREENS = ['cover', 'confess', 'peace', 'ask', 'yes'];
const FORM_KEY = 'senti:occasion-form';
const DRAFT_KEY = 'senti:occasion-draft';

function readJson(key) {
  try { return JSON.parse(window.localStorage.getItem(key) || 'null'); } catch { return null; }
}
function writeJson(key, value) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch { /* без localStorage просто не переживёт перезагрузку */ }
}

const fmt = (n) => n.toLocaleString('ru-RU');

export default function OccasionBuilder() {
  const { i18n } = useTranslation();
  const lang = i18n.language?.startsWith('uz') ? 'uz' : 'ru';
  const isAdmin = useIsAdmin();
  const t = UI[lang];

  // Форма переживает уход на вход через Telegram и обратно (без файлов фото)
  // ?edit=<id> — правка своего поздравления (из «Моих приглашений»)
  const [searchParams] = useSearchParams();
  const editId = searchParams.get('edit');
  const [editLoad, setEditLoad] = useState(editId ? 'loading' : null); // loading | ready | error
  const saved = useMemo(() => (editId ? null : readJson(FORM_KEY)), [editId]);
  // ?scn=newyear — ссылка из рекламы и сторис ведёт сразу на нужный повод
  const linkScn = isPublicOccasion(searchParams.get('scn')) ? searchParams.get('scn') : null;
  const sameScn = !linkScn || linkScn === saved?.scn; // вернулись со входа на тот же повод
  const [scn, setScn] = useState(linkScn || saved?.scn || 'bday');
  const [step, setStep] = useState(sameScn && saved?.resume ? ((linkScn || saved?.scn) === 'sorry' ? SORRY_SCREENS.length : STEPS - 1) : 0);
  const formTop = useRef(null);
  const [to, setTo] = useState(saved?.to || '');
  const [toF, setToF] = useState(saved?.toF ?? true);
  const [from, setFrom] = useState(saved?.from || '');
  const [fromF, setFromF] = useState(saved?.fromF ?? false);
  const [rel, setRel] = useState(saved?.rel || 'friend');
  const [wish, setWish] = useState(saved?.wish && sameScn ? saved.wish : ((linkScn || saved?.scn) === 'newyear' ? WISHES_NY : WISHES)[lang][saved?.rel || 'friend'][0]);
  const [otherWishes, setOtherWishes] = useState(DEFAULT_WISH);
  const [age, setAge] = useState(saved?.age || '');
  const [gift, setGift] = useState(saved?.gift || '');
  const [since, setSince] = useState('');
  const [reason, setReason] = useState(saved?.reason || '');
  const [peace, setPeace] = useState(() => saved?.peace || []); // пусто: купон не появится без выбора автора
  const [ownPeace, setOwnPeace] = useState('');
  const [texts, setTexts] = useState(() => saved?.texts || {}); // только то, что автор поменял сам
  const [gifsOpen, setGifsOpen] = useState(false);
  // Фото и GIF: до публикации — локальные blob: для превью, в хранилище
  // файлы уходят при оплате. Первое — обложка, остальные — слайдшоу.
  const [photos, setPhotos] = useState([]); // [{ file, url, slot?, x?, y?, z? }] — кадр см. PhotoFraming
  const [framing, setFraming] = useState(null); // url фото, которое сейчас кадрируют
  const [photoError, setPhotoError] = useState(saved?.hadPhotos ? 'again' : null);
  const [voice, setVoice] = useState(null); // { blob, url, type, dur }
  const [song, setSong] = useState(null); // { file, url, type, name }
  const [demoMidnight, setDemoMidnight] = useState(0);
  const [openMode, setOpenMode] = useState(saved?.openMode || 'now');
  const [openAt, setOpenAt] = useState(saved?.openAt || '');

  const [stage, setStage] = useState('form'); // form | pay | auth
  const [pendingMethod, setPendingMethod] = useState('invoice');
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);

  const [promoInput, setPromoInput] = useState(() => getStoredPromo());
  const [promo, setPromo] = useState(null);
  const [promoOpen, setPromoOpen] = useState(() => Boolean(getStoredPromo()));
  const [promoStatus, setPromoStatus] = useState(null);

  // Не владелец и повод закрыт — возвращаем на день рождения
  const scenario = isAdmin || isPublicOccasion(scn) ? scn : 'bday';
  const isBday = scenario === 'bday';
  const isNy = scenario === 'newyear';
  const isSorry = scenario === 'sorry';
  const bilingual = isBilingualOccasion(scenario);
  // У извинения фото привязано к экрану, у остальных поводов идёт по порядку
  const slots = isSorry ? ['cover', 'confess', ...(peace.length ? ['peace'] : []), 'ask', 'yes'] : null;
  const slotOf = (p) => p.slot || 'cover';
  const usedPhotos = slots
    ? slots.map((s) => { const p = photos.find((x) => slotOf(x) === s); return p && { ...p, slot: s }; }).filter(Boolean)
    : photos.slice(0, MAX_PHOTOS);
  // День рождения и Новый год: язык ru/uz, роли, голосовое, музыка, открытие в 00:00
  const rich = isRichOccasion(scenario);
  const presets = isNy ? WISHES_NY : WISHES;
  const price = occasionPrice(scenario) ?? occasionPrice('bday');
  const free = isAdmin === true || price === 0;
  // Новогоднее «в полночь» имеет смысл только в декабре (по Ташкенту)
  const nyDate = nextNewYearDate();
  const nyMidnightOk = new Date(Date.now() + 5 * 3600e3).getUTCMonth() === 11;

  useEffect(() => {
    if (!editId) return;
    let cancelled = false;
    (async () => {
      const { data, error: loadErr } = await supabase
        .from('invitations')
        .select('id, slug, status, occasion')
        .eq('id', editId)
        .maybeSingle();
      if (cancelled) return;
      const o = data?.occasion;
      if (loadErr || !o) { setEditLoad('error'); return; }
      if (o.lang && o.lang !== lang) i18n.changeLanguage(o.lang);
      lastLang.current = o.lang || lang;
      setScn(o.scn || 'bday');
      setTo(o.to || ''); setToF(Boolean(o.toF)); setFrom(o.from || ''); setFromF(Boolean(o.fromF));
      if (o.rel) setRel(o.rel);
      if (o.wish) setWish(o.wish);
      setAge(o.age || ''); setGift(o.gift || '');
      setReason(o.reason || ''); setPeace(Array.isArray(o.peace) ? o.peace : []); setTexts(o.texts || {});
      setOpenMode(o.openAt ? 'midnight' : 'now'); setOpenAt(o.openAt || '');
      const list = Array.isArray(o.photos) && o.photos.length ? o.photos : (o.photo ? [{ url: o.photo, type: o.photoType || '' }] : []);
      setPhotos(list.map((x) => ({ ...x, type: x.type || '', existing: true })));
      if (o.voice?.url) setVoice({ url: o.voice.url, type: o.voice.type, dur: o.voice.dur, existing: true });
      if (o.song?.url) setSong({ url: o.song.url, type: o.song.type, name: o.song.name || '🎵', existing: true });
      setEditLoad('ready');
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editId]);

  useEffect(() => {
    track('builder_start', { kind: 'occasion', lang });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Смена языка или роли: если текст не правили руками, подставляем первый
  // готовый вариант под новую роль и язык.
  const allPresets = useMemo(() => [WISHES, WISHES_NY].flatMap((set) => Object.values(set).flatMap((byRole) => Object.values(byRole).flat())), []);
  const lastLang = useRef(lang);
  useEffect(() => {
    if (lastLang.current === lang) return;
    // купоны мира — на том же языке, что и всё письмо
    const other = lang === 'uz' ? 'ru' : 'uz';
    setPeace((cur) => cur.map((p) => (PEACE[other].includes(p) ? PEACE[lang][PEACE[other].indexOf(p)] : p)));
    lastLang.current = lang;
    if (!wish.trim() || allPresets.includes(wish)) setWish(presets[lang][rel][0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);
  function pickRole(r) {
    setRel(r);
    if (!wish.trim() || allPresets.includes(wish)) setWish(presets[lang][r][0]);
  }
  // Смена повода (день рождения ↔ Новый год): готовый текст — под новый повод
  function pickScenario(next) {
    setScn(next);
    if (isRichOccasion(next) && (!wish.trim() || allPresets.includes(wish))) {
      setWish((next === 'newyear' ? WISHES_NY : WISHES)[lang][rel][0]);
    }
    if (next === 'newyear') { setOpenAt(nyDate); if (!nyMidnightOk) setOpenMode('now'); }
    else if (openAt === nyDate) setOpenAt('');
    track('occasion_scenario', { scn: next });
  }

  useEffect(() => {
    if (editId) return; // правка не должна оседать в черновике новой формы
    // hadPhotos — только на время входа: после ухода в Telegram файлов уже нет
    writeJson(FORM_KEY, { resume: stage === 'auth', scn, to, toF, from, fromF, rel, wish, age, gift, reason, peace, texts, openMode, openAt, hadPhotos: stage === 'auth' && (photos.length > 0 || Boolean(voice) || Boolean(song)) });
  }, [scn, to, toF, from, fromF, rel, wish, age, gift, reason, peace, texts, openMode, openAt, photos.length, voice, song, stage]);

  const occasion = useMemo(() => {
    const base = { scn: scenario, lang: bilingual ? lang : 'ru', to: to.trim(), toF, from: from.trim(), fromF };
    if (scenario === 'sorry') return { ...base, reason: reason.trim(), peace, texts: Object.fromEntries(Object.entries(texts).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v)) };
    if (rich) {
      const at = openMode !== 'midnight' ? '' : isNy ? (nyMidnightOk ? nyDate : '') : openAt;
      return { ...base, rel, wish: wish.trim(), age: isBday ? String(age).trim() : '', gift: gift.trim(), openAt: at };
    }
    const extra = { wish: (otherWishes[scenario] || '').trim() };
    if (scenario === 'anniv') return { ...base, ...extra, since };
    return { ...base, ...extra };
  }, [scenario, rich, bilingual, isBday, isNy, nyDate, nyMidnightOk, lang, to, toF, from, fromF, rel, wish, otherWishes, age, gift, since, reason, peace, texts, openMode, openAt]);

  useEffect(() => () => photos.forEach((p) => URL.revokeObjectURL(p.url)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const SONG_TYPES = ['audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/ogg', 'audio/wav', 'audio/webm'];
  function pickSong(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    // Некоторые телефоны отдают mp3 без типа — определяем по расширению
    const ext = file.name.split('.').pop()?.toLowerCase();
    const type = file.type || { mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg', wav: 'audio/wav', aac: 'audio/aac' }[ext] || '';
    if (!SONG_TYPES.includes(type) || file.size > 10 * 1024 * 1024) {
      setPhotoError(t.songBad);
      return;
    }
    if (song?.url) URL.revokeObjectURL(song.url);
    setPhotoError(null);
    setSong({ file, url: URL.createObjectURL(file), type, name: file.name.replace(/\.[^.]+$/, '').slice(0, 80) });
    track('occasion_song_added', { type });
  }
  function removeSong() {
    if (song?.url) URL.revokeObjectURL(song.url);
    setSong(null);
  }

  function setRecorded(blob, dur) {
    if (voice?.url) URL.revokeObjectURL(voice.url);
    if (!blob) { setVoice(null); return; }
    // Запись приходит с типом вроде audio/webm;codecs=opus — в хранилище кладём базовый
    const type = (blob.type || 'audio/mp4').split(';')[0];
    setVoice({ blob, url: URL.createObjectURL(blob), type, dur });
    track('occasion_voice_recorded', { dur });
  }

  // Одно фото на выбранный экран извинения: новое заменяет прежнее
  function pickSlot(e, slot) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const err = validateMediaFile(file);
    if (err) { setPhotoError(err); return; }
    setPhotoError(null);
    const url = URL.createObjectURL(file);
    setPhotos((cur) => [...cur.filter((p) => slotOf(p) !== slot), { file, url, slot }]);
    setGifsOpen(false);
    track('occasion_slot_photo', { slot });
  }
  // Гифка из библиотеки Senti: файл уже лежит в хранилище, загружать нечего
  function pickGif(url, slot) {
    setPhotoError(null);
    setPhotos((cur) => [...cur.filter((p) => slotOf(p) !== slot), { url, slot, type: isVideoMediaUrl(url) ? 'video/webm' : 'image/webp', existing: true }]);
    track('occasion_slot_gif', { slot });
  }
  // Одна гифка может стоять на нескольких экранах, поэтому здесь ищем по экрану, а не по адресу
  function patchSlot(slot, patch) { setPhotos((cur) => cur.map((p) => (slotOf(p) === slot ? { ...p, ...patch } : p))); }
  function removeSlot(slot) { setPhotos((cur) => cur.filter((p) => slotOf(p) !== slot)); }
  function patchPhoto(url, patch) { setPhotos((cur) => cur.map((p) => (p.url === url ? { ...p, ...patch } : p))); }
  function pickPhotos(e) {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    const room = MAX_PHOTOS - photos.length;
    const next = [];
    for (const file of files.slice(0, room)) {
      const err = validateMediaFile(file);
      if (err) { setPhotoError(err); continue; }
      next.push({ file, url: URL.createObjectURL(file) });
    }
    if (next.length) {
      setPhotoError(null);
      setPhotos((cur) => [...cur, ...next].slice(0, MAX_PHOTOS));
    }
  }
  function removePhoto(url) {
    URL.revokeObjectURL(url);
    setPhotos((cur) => cur.filter((p) => p.url !== url));
    if (framing === url) setFraming(null);
  }
  function makeCover(url) {
    setPhotos((cur) => [cur.find((p) => p.url === url), ...cur.filter((p) => p.url !== url)]);
  }

  const mediaType = (p) => p.type || p.file?.type || '';
  const frameOf = (p) => ({ ...(p.slot ? { slot: p.slot } : {}), ...(p.x != null ? { x: p.x } : {}), ...(p.y != null ? { y: p.y } : {}), ...(p.z != null ? { z: p.z } : {}) });
  const previewPhotos = usedPhotos.map((p) => ({ url: p.url, type: mediaType(p), ...frameOf(p) }));
  const framed = !isSorry && step === 2 ? usedPhotos.find((p) => p.url === framing) : null;
  // Превью показывает тот экран, для которого сейчас выбирают кадр
  const previewStep = isSorry ? SORRY_SCREENS[step] || 'cover'
    : framed ? (usedPhotos.indexOf(framed) === 0 ? 'cover' : 'msg') : step === 1 ? 'msg' : step === 3 ? 'cover' : '';

  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
  const missing = !to.trim() ? t.needTo
    : !from.trim() ? t.needFrom
      : isBday && openMode === 'midnight' && !openAt ? t.needDate
        : null;

  function onPublishClick() {
    if (missing) {
      setError(missing);
      if (missing !== t.needDate) setStep(0);
      return;
    }
    setError(null);
    track('builder_publish_click', { kind: 'occasion', scn: scenario, lang, photos: photos.length, rel });
    if (free || editId) {
      startPublish(editId ? null : 'invoice');
      return;
    }
    setStage('pay');
  }

  // Свой купон мира. Если человек вписал и сразу нажал «Дальше», тоже добавляем.
  function addOwnPeace() {
    const text = ownPeace.replace(/\s+/g, ' ').trim();
    if (!text) return true;
    if (!peace.some((p) => p.toLowerCase() === text.toLowerCase())) {
      if (peace.length >= MAX_PEACE) { setError(t.sorry.ownFull); return false; }
      setPeace([...peace, text]);
      track('occasion_peace_own');
    }
    setOwnPeace('');
    setError(null);
    return true;
  }
  function togglePeace(p) {
    if (peace.includes(p)) { setPeace(peace.filter((x) => x !== p)); setError(null); return; }
    if (peace.length >= MAX_PEACE) { setError(t.sorry.ownFull); return; }
    setPeace([...peace, p]);
  }

  function goStep(next) {
    if (isSorry && step === 2 && next > 2 && !addOwnPeace()) return;
    if (next > 0 && step === 0 && (!to.trim() || !from.trim())) { setError(!to.trim() ? t.needTo : t.needFrom); return; }
    setError(null);
    setStep(next);
    setGifsOpen(false);
    if (next > step) track('occasion_step', { step: next + 1, scn: scenario });
    formTop.current?.scrollIntoView({ block: 'start' });
  }

  async function applyPromo(code = promoInput) {
    const c = normalizePromo(code);
    if (!c) { setPromo(null); setPromoStatus(null); storePromo(''); return; }
    setPromoStatus('checking');
    try {
      const res = await checkPromo(c);
      setPromo(res);
      setPromoStatus(res ? null : 'invalid');
      storePromo(res ? res.code : '');
      track(res ? 'promo_applied' : 'promo_invalid', { code: c, kind: 'occasion' });
    } catch {
      setPromoStatus('invalid');
    }
  }
  useEffect(() => {
    if (stage === 'pay' && promoInput && !promo && promoStatus === null) applyPromo(promoInput);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);

  async function startPublish(method) {
    setPendingMethod(method);
    if (method) track('payment_method_choose', { method, kind: 'occasion' });
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      setStage('auth');
      return;
    }
    await runPublish(data.session.user, method);
  }

  async function runPublish(user, method) {
    setStage('form');
    setError(null);
    setPublishing(true);
    try {
      // Черновик из прошлой попытки (оборвалась связь, вернулись с Click)
      // переиспользуем, а не плодим новые строки.
      const reuse = readJson(DRAFT_KEY);
      const uploaded = [];
      // уже загруженные (при правке) оставляем как есть, догружаем только новые
      for (const p of usedPhotos) uploaded.push({ ...(p.file ? { url: await uploadMedia(p.file, user.id), type: p.file.type || '' } : { url: p.url, type: p.type || '' }), ...frameOf(p) });
      let finalOccasion = uploaded.length
        ? { ...occasion, photos: uploaded, photo: uploaded[0].url, photoType: uploaded[0].type }
        : occasion;
      if (rich && voice?.blob) {
        const ext = voice.type.split('/')[1].replace(/[^a-z0-9]/g, '') || 'webm';
        const path = `${user.id}/occasion/voice-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error: upErr } = await supabase.storage.from('invitation-media')
          .upload(path, voice.blob, { contentType: voice.type, cacheControl: '31536000', upsert: false });
        if (upErr) throw upErr;
        const url = supabase.storage.from('invitation-media').getPublicUrl(path).data.publicUrl;
        finalOccasion = { ...finalOccasion, voice: { url, type: voice.type, dur: voice.dur } };
      }
      if (rich && voice?.existing) finalOccasion = { ...finalOccasion, voice: { url: voice.url, type: voice.type, dur: voice.dur } };
      if (rich && song?.existing) finalOccasion = { ...finalOccasion, song: { url: song.url, type: song.type, name: song.name } };
      if (rich && song?.file) {
        const ext = song.type.split('/')[1].replace('mpeg', 'mp3').replace(/[^a-z0-9]/g, '') || 'mp3';
        const path = `${user.id}/occasion/song-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const { error: songErr } = await supabase.storage.from('invitation-media')
          .upload(path, song.file, { contentType: song.type, cacheControl: '31536000', upsert: false });
        if (songErr) throw songErr;
        const url = supabase.storage.from('invitation-media').getPublicUrl(path).data.publicUrl;
        finalOccasion = { ...finalOccasion, song: { url, type: song.type, name: song.name } };
      }

      // Черновик сохраняет сервер: он проверяет повод и поля (api/click/create, purpose occasion-draft)
      const { data: sessionData } = await supabase.auth.getSession();
      const authHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionData.session?.access_token}` };

      // Правка опубликованного: сохраняем без оплаты, ссылка та же
      if (editId) {
        const r = await fetch('/api/click/create', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({ purpose: 'occasion-edit', invitationId: editId, occasion: finalOccasion }),
        });
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error || 'save');
        track('occasion_edited', { scn: scenario, lang });
        setResult({ slug: d.slug, url: inviteShareUrl(d.slug, occasion.to, 'romantic'), edited: true });
        return;
      }
      const draft = await withRetry(async () => {
        const r = await fetch('/api/click/create', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            purpose: 'occasion-draft',
            occasion: finalOccasion,
            invitationId: reuse?.userId === user.id ? reuse.invitationId : undefined,
          }),
        });
        return { r, d: await r.json().catch(() => ({})) };
      });
      if (!draft.r.ok || !draft.d.id) throw new Error(draft.d.error || 'draft');
      const inv = draft.d;
      if (reuse?.invitationId !== inv.id) {
        writeJson(DRAFT_KEY, { invitationId: inv.id, slug: inv.slug, userId: user.id });
        track('draft_created', { kind: 'occasion', scn: scenario, lang });
      }

      const { res, data } = await withRetry(async () => {
        const r = await fetch('/api/click/create', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({ invitationId: inv.id, method, promoCode: getStoredPromo() || undefined, lang }),
        });
        return { res: r, data: await r.json().catch(() => ({})) };
      });

      // Владелец или промокод на 100%: сервер уже опубликовал
      if (res.ok && data.published) {
        track('occasion_published', { scn: scenario, lang, free: true, promo: data.promo || null });
        if (data.promo) storePromo('');
        writeJson(DRAFT_KEY, null);
        writeJson(FORM_KEY, null);
        const slug = data.slug || inv.slug;
        setResult({ slug, url: inviteShareUrl(slug, occasion.to, 'romantic') });
        return;
      }
      if (data.promoInvalid) {
        storePromo('');
        setPromo(null);
        throw new Error(data.error || t.promoBad);
      }
      if (!res.ok || !data.paymentUrl) throw new Error(data.error || 'payment');

      // Публикует вебхук оплаты; со страницы Click человек вернётся на /payment/:id
      writeJson(DRAFT_KEY, null);
      writeJson(FORM_KEY, null);
      pixelInitiateCheckout();
      await trackBeforeLeaving('payment_redirect', { method, kind: 'occasion', scn: scenario });
      window.location.href = data.paymentUrl;
    } catch (e) {
      const network = isNetworkError(e);
      console.error('occasion publish failed', e);
      track('publish_error', { kind: 'occasion', message: String(e.message || '').slice(0, 120), network });
      setError(network ? t.network : `${t.failed}${e.message || e}`);
    } finally {
      setPublishing(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(result.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* буфер обмена недоступен — ссылку видно на экране */
    }
  }

  if (result) {
    return (
      <Shell ny={isNy}>
        {result.edited ? <p style={labelStyle}>{t.done}</p> : <SkyCard name={to} />}
        <h1 style={{ fontFamily: DISPLAY, fontSize: 34, margin: '6px 0 12px' }}>{result.edited ? t.savedEdit : t.linkReady}</h1>
        <p style={{ color: C.muted, margin: '0 0 16px' }}>{t.linkHint}</p>
        <div style={{ ...cardStyle, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <code style={{ flex: 1, minWidth: 0, wordBreak: 'break-all', fontSize: 14 }}>{result.url}</code>
          <button type="button" onClick={copy} style={yesStyle}>{copied ? t.copied : t.copy}</button>
        </div>
        <div style={{ marginTop: 16 }}><ShareToTelegram url={result.url} slug={result.slug} /></div>
        <div style={{ display: 'flex', gap: 16, marginTop: 18, flexWrap: 'wrap' }}>
          <a href={`/i/${result.slug}`} target="_blank" rel="noreferrer" style={linkStyle}>{t.openAs}</a>
          <Link to="/dashboard" style={linkStyle}>{t.myInv}</Link>
          <button type="button" onClick={() => setResult(null)} style={{ ...linkStyle, background: 'none', border: 0, padding: 0, cursor: 'pointer' }}>{t.another}</button>
        </div>
      </Shell>
    );
  }

  if (stage === 'auth') {
    return (
      <Shell ny={isNy}>
        <AuthGate
          context="checkout"
          title={t.loginTitle}
          onAuthenticated={(user) => runPublish(user, pendingMethod)}
        />
        <button type="button" onClick={() => setStage('pay')} style={{ ...ghostLink, marginTop: 16 }}>{t.cancel}</button>
      </Shell>
    );
  }

  if (stage === 'pay') {
    const promoFree = promo?.discount_percent === 100;
    const btn = (label, method, style) => (
      <button type="button" onClick={() => startPublish(method)} style={{ ...yesStyle, width: '100%', marginBottom: 10, ...style }}>{label}</button>
    );
    return (
      <Shell ny={isNy}>
        <div style={{ ...cardStyle, maxWidth: 380, margin: '0 auto', textAlign: 'center' }}>
          <h1 style={{ fontFamily: DISPLAY, fontSize: 26, margin: '0 0 6px' }}>{promoFree ? t.free : t.payTitle}</h1>
          <p style={{ margin: '0 0 18px', fontSize: 16 }}>
            {promo ? (
              <>
                <span style={{ textDecoration: 'line-through', color: C.muted, marginRight: 8 }}>{fmt(price)} {t.sum}</span>
                <b style={{ color: C.cherry }}>{promoFree ? t.free : `${fmt(discounted(price, promo.discount_percent))} ${t.sum}`}</b>
              </>
            ) : <b>{fmt(price)} {t.sum}</b>}
          </p>
          {promoFree ? btn(t.publishPromo, 'invoice') : (
            <>
              {btn(t.payClick, 'invoice')}
              {btn(t.payCard, 'card', { background: C.surface, color: C.ink, border: `1.5px solid ${C.line}`, boxShadow: 'none' })}
              {PAYME_ENABLED && btn(t.payPayme, 'payme', { background: '#33CCCC', boxShadow: 'none' })}
            </>
          )}
          <div style={{ margin: '6px 0 14px', textAlign: 'left' }}>
            {!promoOpen ? (
              <button type="button" onClick={() => setPromoOpen(true)} style={{ ...ghostLink, color: C.cherry, width: '100%' }}>{t.promoHave}</button>
            ) : (
              <>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    value={promoInput}
                    onChange={(e) => { setPromoInput(normalizePromo(e.target.value)); setPromoStatus(null); }}
                    onKeyDown={(e) => { if (e.key === 'Enter') applyPromo(); }}
                    placeholder={t.promoPh}
                    aria-label={t.promoPh}
                    style={{ ...inputStyle, textTransform: 'uppercase', borderColor: promoStatus === 'invalid' ? '#e5484d' : C.line }}
                  />
                  <button type="button" onClick={() => applyPromo()} disabled={promoStatus === 'checking' || !promoInput}
                    style={{ ...yesStyle, padding: '0 16px', background: C.ink, boxShadow: 'none', opacity: promoInput ? 1 : 0.5 }}>
                    {promoStatus === 'checking' ? '…' : t.promoApply}
                  </button>
                </div>
                {promoStatus === 'invalid' && <p style={{ margin: '6px 2px 0', fontSize: 13, color: '#e5484d' }}>{t.promoBad}</p>}
                {promo && <p style={{ margin: '6px 2px 0', fontSize: 13, color: '#2f9e5b' }}>{t.promoOk(promo.discount_percent)}</p>}
              </>
            )}
          </div>
          <button type="button" onClick={() => setStage('form')} style={ghostLink}>{t.cancel}</button>
        </div>
      </Shell>
    );
  }

  if (editLoad === 'loading' || editLoad === 'error') {
    return (
      <Shell ny={isNy}>
        <p style={{ color: C.muted }}>{editLoad === 'loading' ? t.saving : t.editMissing}</p>
        <Link to="/dashboard" style={linkStyle}>{t.myInv}</Link>
      </Shell>
    );
  }

  const defaults = sorryDefaults(lang, { to: to.trim() || t.toPh, fromF });
  // Заголовок экрана: сначала готовый текст, его можно переписать. Пустое поле вернёт готовый.
  const titleField = (key, label = t.sorry.title) => (
    <Field key={key} label={label}>
      <input value={texts[key] ?? defaults[key]} maxLength={SORRY_TEXT_MAX[key]} placeholder={defaults[key]} style={inputStyle}
        onChange={(e) => { const v = e.target.value; setTexts((cur) => { const n = { ...cur }; if (v === defaults[key]) delete n[key]; else n[key] = v; return n; }); }}
        onBlur={() => { if (texts[key] !== undefined && !texts[key].trim()) setTexts((cur) => { const n = { ...cur }; delete n[key]; return n; }); }} />
    </Field>
  );
  // Фото текущего экрана извинения: добавить, сдвинуть, приблизить, заменить
  const slotField = (slot) => {
    const p = usedPhotos.find((x) => x.slot === slot);
    const input = <input key={slot} type="file" accept={PHOTO_ACCEPT} aria-label={p ? t.sorry.photoSwap : t.sorry.photoAdd} onChange={(e) => pickSlot(e, slot)} style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }} />;
    const link = { ...ghostLink, minHeight: 44, fontSize: 14, fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center' };
    return (
      <Field label={t.sorry.photo}>
        {p ? (
          <PhotoFraming key={p.url} photo={p} isVideo={mediaType(p).startsWith('video/')} t={t} colors={C} aspect={slot === 'confess' || slot === 'peace' ? '8 / 5' : '5 / 4'} onChange={(patch) => patchSlot(slot, patch)}>
            <label style={{ ...link, position: 'relative', color: C.cherry }}>{t.sorry.photoSwap}{input}</label>
            <button type="button" onClick={() => removeSlot(slot)} style={link}>{t.remove}</button>
          </PhotoFraming>
        ) : (
          <>
            <label style={{ position: 'relative', display: 'grid', placeItems: 'center', minHeight: 92, borderRadius: 16, border: `1.5px dashed ${C.cherry}`, background: C.ground, color: C.cherry, fontWeight: 700, fontSize: 15, cursor: 'pointer', textAlign: 'center', padding: 12 }}>+ {t.sorry.photoAdd}{input}</label>
            <span style={{ color: C.muted, fontSize: 13 }}>{t.sorry.photoHint} {t.fileTypes}.</span>
          </>
        )}
        <button type="button" aria-expanded={gifsOpen} onClick={() => setGifsOpen(!gifsOpen)} style={{ border: `1.5px solid ${C.line}`, borderRadius: 99, minHeight: 48, background: C.surface, color: C.cherry, font: "700 15px 'Comfortaa', sans-serif", cursor: 'pointer' }}>{gifsOpen ? t.gifHide : t.gifPick}</button>
        {gifsOpen && <GifGrid t={t} lang={lang} colors={C} current={p?.url} onPick={(url) => pickGif(url, slot)} />}
        {photoError && <span role="alert" style={{ color: C.cherry, fontSize: 13 }}>{photoError === 'again' ? t.photoAgain : photoError}</span>}
      </Field>
    );
  };

  const nothingAdded = !usedPhotos.length && !(rich && (voice || song));
  const steps = isSorry ? SORRY_SCREENS.length + 1 : STEPS;
  const last = step === steps - 1;
  const backTo = editId ? '/dashboard' : '/';
  const testScenarios = SCENARIOS.filter((s) => !isPublicOccasion(s.id));
  return (
    <div className={isNy ? 'ob ob-ny' : 'ob'} style={{ minHeight: '100dvh', color: C.ink, fontFamily: TEXT }}>
      <ThemeDecor />
      <header className="ob-top">
        <Link to="/" aria-label="Senti"><img src="/logo.png" alt="Senti" /></Link>
        {bilingual && <Toggle options={[['Русский', 'ru'], ['O‘zbekcha', 'uz']]} value={lang} onChange={(v) => { i18n.changeLanguage(v); track('occasion_lang', { lang: v }); }} />}
      </header>
      <div className="ob-bar" role="progressbar" aria-valuemin={1} aria-valuemax={steps} aria-valuenow={step + 1} aria-label={t.stepOf(step + 1, steps)}><i style={{ width: `${((step + 1) / steps) * 100}%` }}><span aria-hidden="true">{isNy ? '⭐' : '❤️'}</span></i></div>

      <div className="ob-wrap ob-grid" ref={formTop}>
        <section className="ob-form">
          <p className="ob-step">{t.stepOf(step + 1, steps)}</p>
          <h1>{scenario === 'sorry' ? t.stepsSorry[step] : t.steps[step]}</h1>
          <div className="ob-fields" key={step}>
            {step === 0 && !editId && (
              <Field label={t.occasion}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <Chip on={isBday} onClick={() => pickScenario('bday')}>🎂 {t.occBday} · {fmt(occasionPrice('bday'))}</Chip>
                  {isPublicOccasion('newyear') && <Chip on={isNy} onClick={() => pickScenario('newyear')}>{t.occNy} · {t.free}</Chip>}
                  <Chip on={isSorry} onClick={() => pickScenario('sorry')}>🤍 {t.occSorry} · {fmt(occasionPrice('sorry'))}</Chip>
                </div>
                {isAdmin && (
                  <details open={!isPublicOccasion(scenario)} style={{ marginTop: 4 }}>
                    <summary style={{ color: C.muted, fontSize: 13.5, cursor: 'pointer', padding: '6px 0' }}>{t.adminMore}</summary>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 6 }}>
                      {testScenarios.map((x) => <Chip key={x.id} on={scenario === x.id} onClick={() => pickScenario(x.id)}>{x.label}</Chip>)}
                    </div>
                  </details>
                )}
              </Field>
            )}
            {step === 0 && (
              <>
              <Row>
                <Field label={t.to}>
                  <input value={to} onChange={(e) => setTo(e.target.value)} maxLength={16} placeholder={t.toPh} style={inputStyle} />
                </Field>
                {lang === 'ru' && <Toggle options={[[t.her, true], [t.him, false]]} value={toF} onChange={setToF} />}
              </Row>
              <Row>
                <Field label={t.from}>
                  <input value={from} onChange={(e) => setFrom(e.target.value)} maxLength={16} placeholder={t.fromPh} style={inputStyle} />
                </Field>
                {lang === 'ru' && <Toggle options={[[t.he, false], [t.she, true]]} value={fromF} onChange={setFromF} />}
              </Row>

              {rich && (
                <Field label={t.rel}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {ROLES.map((r) => <Chip key={r} on={rel === r} onClick={() => pickRole(r)}>{t.roles[r]}</Chip>)}
                  </div>
                </Field>
              )}
              </>
            )}
            {(step === 1 || (isSorry && step === 2)) && (
              <>
              {isSorry && step === 1 && titleField('wrong')}
              {isSorry && step === 2 && peace.length > 0 && titleField('instead')}
              {isSorry ? (step === 1 ? (
                  <Field label={t.sorry.reason}>
                    <textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={160} rows={3}
                      placeholder={t.sorry.reasonPh} style={{ ...inputStyle, resize: 'vertical' }} />
                  </Field>
              ) : (
                  <Field label={t.sorry.peace}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {PEACE[lang].map((p) => (
                        <Chip key={p} on={peace.includes(p)} onClick={() => togglePeace(p)}>{p}</Chip>
                      ))}
                      {peace.filter((p) => !PEACE[lang].includes(p)).map((p) => (
                        <Chip key={p} on onClick={() => togglePeace(p)}>{p} <span aria-hidden="true" style={{ marginLeft: 4 }}>×</span></Chip>
                      ))}
                    </div>
                    <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                      <input value={ownPeace} onChange={(e) => setOwnPeace(e.target.value)} maxLength={40} enterKeyHint="done"
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addOwnPeace(); } }}
                        placeholder={t.sorry.ownPh} aria-label={t.sorry.ownPh} style={{ ...inputStyle, minWidth: 0 }} />
                      <button type="button" onClick={addOwnPeace} disabled={!ownPeace.trim()}
                        style={{ ...yesStyle, flex: 'none', padding: '0 18px', minHeight: 48, fontSize: 15, boxShadow: 'none', opacity: ownPeace.trim() ? 1 : 0.5 }}>{t.sorry.ownAdd}</button>
                    </div>
                    <span style={{ color: C.muted, fontSize: 13 }}>{t.sorry.peaceHint}</span>
                  </Field>
              )
              ) : rich ? (
                <Field label={t.wish}>
                  <textarea value={wish} onChange={(e) => setWish(e.target.value)} maxLength={220} rows={4} style={{ ...inputStyle, resize: 'vertical' }} />
                  <span style={{ color: C.muted, fontSize: 12 }}>{t.variants}</span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {presets[lang][rel].map((w, i) => (
                      <Chip key={w} on={wish === w} onClick={() => { setWish(w); track('occasion_wish_preset', { rel, i }); }}>{t.variant(i + 1)}</Chip>
                    ))}
                  </div>
                </Field>
              ) : (
                <Field label="Поздравление">
                  <textarea value={otherWishes[scenario] || ''} onChange={(e) => setOtherWishes((w) => ({ ...w, [scenario]: e.target.value }))}
                    maxLength={220} rows={4} style={{ ...inputStyle, resize: 'vertical' }} />
                </Field>
              )}
              </>
            )}
            {isSorry && step === 3 && <p style={{ color: C.muted, fontSize: 15, lineHeight: 1.55, margin: 0 }}>{t.sorry.calm}</p>}
            {isSorry && step === 4 && <p style={{ color: C.muted, fontSize: 15, lineHeight: 1.55, margin: 0 }}>{t.sorry.yesHint}</p>}
            {isSorry && step === 0 && titleField('cover')}
            {isSorry && step === 3 && <>{titleField('q')}{titleField('yes', t.sorry.yesBtn)}</>}
            {isSorry && step === 4 && titleField('peace')}
            {isSorry && !last && (step !== 2 || peace.length > 0) && slotField(SORRY_SCREENS[step])}
            {!isSorry && step === 2 && (
              <>
              <Field label={t.photos}>
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-start' }}>
                  {usedPhotos.map((p, i) => {
                    const key = p.url;
                    const name = i === 0 ? t.cover : '';
                    const box = { width: 84, height: 68, borderRadius: 12, overflow: 'hidden', display: 'block' };
                    return (
                      <div key={key} style={{ position: 'relative', width: 84 }}>
                          <button type="button" onClick={() => setFraming(framing === p.url ? null : p.url)} aria-label={`${name} ${t.frameEdit}`} aria-expanded={framing === p.url}
                            style={{ ...box, padding: 0, border: 0, background: C.blush, cursor: 'pointer', boxShadow: framing === p.url ? `0 0 0 3px ${C.cherry}` : 'none' }}>
                            {mediaType(p).startsWith('video/')
                              ? <video src={p.url} muted autoPlay loop playsInline style={{ width: '100%', height: '100%', display: 'block', ...framingStyle(p) }} />
                              : <img src={p.url} alt="" style={{ width: '100%', height: '100%', display: 'block', ...framingStyle(p) }} />}
                          </button>
                        {<button type="button" aria-label={`${t.remove} ${name}`} onClick={() => removePhoto(p.url)}
                          style={{ position: 'absolute', top: -8, right: -8, width: 28, height: 28, borderRadius: 14, border: 0, background: C.ink, color: '#fff', cursor: 'pointer', fontSize: 15, lineHeight: '28px', padding: 0 }}>×</button>}
                        {name && <span style={{ display: 'block', textAlign: 'center', fontSize: 12, marginTop: 5, lineHeight: 1.25, color: p ? C.cherry : C.muted, fontWeight: 700 }}>{name}</span>}
                      </div>
                    );
                  })}
                  {photos.length < MAX_PHOTOS && (
                    <label style={{ ...inputStyle, width: 'auto', cursor: 'pointer', color: C.muted }}>
                      {t.add}
                      <input type="file" multiple accept={PHOTO_ACCEPT} onChange={pickPhotos} style={{ display: 'none' }} />
                    </label>
                  )}
                </div>
                {framed && (
                  <div style={{ marginTop: 10 }}>
                    <PhotoFraming key={framed.url} photo={framed} isVideo={mediaType(framed).startsWith('video/')} t={t} colors={C}
                      aspect={usedPhotos.indexOf(framed) > 0 ? '1 / 1' : '5 / 4'} onChange={(patch) => patchPhoto(framed.url, patch)}>
                      {usedPhotos.indexOf(framed) > 0 && <button type="button" onClick={() => makeCover(framed.url)} style={{ ...ghostLink, minHeight: 44, fontSize: 14, fontWeight: 700, textDecoration: 'none' }}>{t.makeCover}</button>}
                      <button type="button" onClick={() => setFraming(null)} style={{ ...ghostLink, minHeight: 44, fontSize: 14, fontWeight: 700, color: C.cherry, textDecoration: 'none' }}>{t.frameDone}</button>
                    </PhotoFraming>
                  </div>
                )}
                <span style={{ color: C.muted, fontSize: 12 }}>{t.photosHint} {t.fileTypes}.</span>
                {photoError && <span style={{ color: C.cherry, fontSize: 13 }}>{photoError === 'again' ? t.photoAgain : photoError}</span>}
              </Field>
              {rich && (
                <Field label={t.voice}>
                  <VoiceField t={t} voice={voice} onDone={setRecorded} onError={setPhotoError} />
                  <span style={{ color: C.muted, fontSize: 12 }}>{t.voiceHint}</span>
                </Field>
              )}

              {rich && (
                <Field label={t.song}>
                  {song ? (
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 14, fontWeight: 600, maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>🎵 {song.name}</span>
                      <audio src={song.url} controls style={{ height: 36, maxWidth: '100%' }} />
                      <button type="button" onClick={removeSong} style={ghostLink}>{t.remove}</button>
                    </div>
                  ) : (
                    <label style={{ ...inputStyle, width: 'auto', alignSelf: 'flex-start', cursor: 'pointer', color: C.ink, fontWeight: 600 }}>
                      {t.songPick}
                      <input type="file" accept="audio/*,.mp3,.m4a" onChange={pickSong} style={{ display: 'none' }} />
                    </label>
                  )}
                  <span style={{ color: C.muted, fontSize: 12 }}>{isNy ? t.songHintNy : t.songHint}</span>
                </Field>
              )}
              </>
            )}
            {last && (
              <>
              {isNy && nyMidnightOk && (
                <Field label={t.when}>
                  <Toggle options={[[t.now, 'now'], [t.midnightNy, 'midnight']]} value={openMode} onChange={setOpenMode} />
                  {openMode === 'midnight' && <span style={{ color: C.muted, fontSize: 12 }}>{t.whenHintNy}</span>}
                </Field>
              )}
              {isNy && (
                <Field label={t.gift}>
                  <input value={gift} onChange={(e) => setGift(e.target.value)} maxLength={50} placeholder={t.giftPh} style={inputStyle} />
                </Field>
              )}
              {isBday && (
                <Field label={t.when}>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                    <Toggle options={[[t.now, 'now'], [t.midnight, 'midnight']]} value={openMode} onChange={setOpenMode} />
                    {openMode === 'midnight' && (
                      <input type="date" min={tomorrow} value={openAt} onChange={(e) => setOpenAt(e.target.value)} style={{ ...inputStyle, width: 'auto' }} />
                    )}
                  </div>
                  {openMode === 'midnight' && <span style={{ color: C.muted, fontSize: 12 }}>{t.whenHint}</span>}
                </Field>
              )}
              {isBday && (
                <div className="ob-two">
                  <Field label={t.age}>
                    <input type="number" min={1} max={120} value={age} onChange={(e) => setAge(e.target.value)} placeholder={t.agePh} style={inputStyle} />
                  </Field>
                  <Field label={t.gift}>
                    <input value={gift} onChange={(e) => setGift(e.target.value)} maxLength={50} placeholder={t.giftPh} style={inputStyle} />
                  </Field>
                </div>
              )}
              {scenario === 'anniv' && (
                <Field label="Дата первого свидания">
                  <input type="date" value={since} onChange={(e) => setSince(e.target.value)} style={inputStyle} />
                </Field>
              )}
                <dl className="ob-sum">
                  <div><dt>{t.to}</dt><dd>{to || '—'}</dd><button type="button" onClick={() => goStep(0)}>{t.change}</button></div>
                  <div><dt>{isSorry ? t.sorry.reason : t.wish}</dt><dd>{(scenario === 'sorry' ? reason : rich ? wish : otherWishes[scenario]) || '—'}</dd><button type="button" onClick={() => goStep(1)}>{t.change}</button></div>
                  {isSorry && <div><dt>{t.sorry.peace}</dt><dd>{peace.join(', ') || '—'}</dd><button type="button" onClick={() => goStep(2)}>{t.change}</button></div>}
                  <div><dt>{isSorry ? t.sumPhotos : t.steps[2]}</dt><dd>{nothingAdded ? t.sumNone : [usedPhotos.length ? `${t.sumPhotos}: ${usedPhotos.length}` : null, rich && voice ? t.sumVoice : null, rich && song ? t.sumSong : null].filter(Boolean).join(', ')}</dd><button type="button" onClick={() => goStep(isSorry ? 0 : 2)}>{t.change}</button></div>
                </dl>
              </>
            )}
            {error && <p role="alert" style={{ color: C.cherry, margin: 0, fontWeight: 700 }}>{error}</p>}
          </div>
          <div className="ob-nav">
            {step === 0
              ? <Link to={backTo} className="ob-back" aria-label={t.prev}>←</Link>
              : <button type="button" className="ob-back" aria-label={t.prev} onClick={() => goStep(step - 1)}>←</button>}
            <button type="button" className="ob-next" disabled={publishing || (last && isAdmin === null)} onClick={() => (last ? onPublishClick() : goStep(step + 1))}>
              {last ? (publishing ? t.saving : editId ? t.saveEdit : free ? t.publishFree : t.pay(fmt(price))) : !isSorry && step === 2 && nothingAdded ? t.skip : t.next}
            </button>
          </div>
        </section>

          <section aria-label={t.preview} className={last || isSorry ? 'ob-preview is-last' : 'ob-preview'}>
            <p style={{ ...labelStyle, margin: '0 0 8px', textAlign: 'center' }}>{t.preview}</p>
            <div style={{ height: 'min(760px, 80vh)', borderRadius: 28, overflow: 'hidden', background: '#1C0B16' }}>
              <OccasionFrame
                key={demoMidnight}
                live
                occasion={{
                  ...occasion,
                  to: occasion.to || t.toPh,
                  // имени автора ещё нет — экраны пишут без рода («тебе приготовили»)
                  from: occasion.from || '',
                  // в превью сразу показываем сам повод; полночь — по кнопке ниже
                  openAt: '',
                  demoMidnight: demoMidnight > 0,
                  photos: previewPhotos,
                  previewStep,
                  voice: rich && voice ? { url: voice.url, type: voice.type, dur: voice.dur } : undefined,
                  song: rich && song ? { url: song.url, type: song.type, name: song.name } : undefined,
                }}
                isPreview
              />
            </div>
            {rich && (
              <button type="button" onClick={() => { setDemoMidnight((n) => n + 1); track('occasion_midnight_demo'); }}
                style={{ ...ghostLink, color: C.cherry, fontWeight: 600, fontSize: 14, marginTop: 12, textDecoration: 'none' }}>
                {t.midnightDemo}
              </button>
            )}
          </section>
      </div>
    </div>
  );
}

const MAX_VOICE_SECONDS = 30;

// Запись голоса прямо в конструкторе. Микрофон запрашивается только по нажатию.
function VoiceField({ t, voice, onDone, onError }) {
  const [seconds, setSeconds] = useState(null);
  const stopRef = useRef(null);
  useEffect(() => () => stopRef.current?.(), []);

  async function start() {
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      onError(t.micDenied);
      return;
    }
    const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((m) => window.MediaRecorder?.isTypeSupported(m));
    let recorder;
    try {
      recorder = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    } catch {
      stream.getTracks().forEach((tr) => tr.stop());
      onError(t.micDenied);
      return;
    }
    const chunks = [];
    let elapsed = 0;
    recorder.ondataavailable = (e) => { if (e.data?.size) chunks.push(e.data); };
    recorder.onstop = () => {
      stream.getTracks().forEach((tr) => tr.stop());
      if (chunks.length) onDone(new Blob(chunks, { type: recorder.mimeType || type || 'audio/webm' }), Math.max(1, elapsed));
    };
    setSeconds(0);
    const timer = setInterval(() => {
      elapsed += 1;
      setSeconds(elapsed);
      if (elapsed >= MAX_VOICE_SECONDS) stopRef.current?.();
    }, 1000);
    stopRef.current = () => {
      clearInterval(timer);
      stopRef.current = null;
      setSeconds(null);
      if (recorder.state !== 'inactive') recorder.stop();
    };
    onError(null);
    recorder.start();
  }

  if (seconds !== null) {
    return (
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <button type="button" onClick={() => stopRef.current?.()} style={{ ...yesStyle, padding: '10px 18px', fontSize: 14 }}>{t.stop}</button>
        <span style={{ color: C.cherry, fontSize: 14, fontWeight: 600 }}>● {t.recording(seconds)}</span>
      </div>
    );
  }
  if (voice) {
    return (
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <audio src={voice.url} controls style={{ height: 36, maxWidth: '100%' }} />
        <button type="button" onClick={start} style={{ ...ghostLink, color: C.cherry }}>{t.reRecord}</button>
        <button type="button" onClick={() => onDone(null)} style={ghostLink}>{t.remove}</button>
      </div>
    );
  }
  return (
    <button type="button" onClick={start}
      style={{ ...inputStyle, width: 'auto', alignSelf: 'flex-start', cursor: 'pointer', color: C.ink, fontWeight: 600 }}>
      {t.record}
    </button>
  );
}

function Shell({ children, ny }) {
  return (
    <div className={ny ? 'ob-ny' : undefined} style={{ minHeight: '100vh', background: C.ground, color: C.ink, fontFamily: TEXT }}>
      <ThemeDecor />
      <div className="ob-wrap" style={{ maxWidth: 640, margin: '0 auto', padding: '16px 16px 40px' }}><Link to="/" aria-label="Senti" style={{ display: 'inline-block', marginBottom: 24 }}><img src="/logo.png" alt="Senti" className="ob-logo" style={{ height: 28 }} /></Link>{children}</div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div role="group" aria-label={label} style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1, minWidth: 0 }}>
      <span style={labelStyle}>{label}</span>
      {children}
    </div>
  );
}

function Row({ children }) {
  return <div className="ob-row" style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>{children}</div>;
}

function Chip({ on, onClick, children }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      style={{ border: 0, borderRadius: 999, padding: '10px 16px', minHeight: 44, fontFamily: TEXT, fontSize: 14, fontWeight: 700, cursor: 'pointer',
        background: on ? C.cherry : C.blush, color: on ? C.on : C.ink }}>
      {children}
    </button>
  );
}

function Toggle({ options, value, onChange }) {
  return (
    <div role="radiogroup" style={{ display: 'inline-flex', background: C.blush, borderRadius: 999, padding: 4, gap: 4, alignSelf: 'flex-start' }}>
      {options.map(([label, v]) => (
        <button key={label} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}
          style={{ border: 0, borderRadius: 999, padding: '9px 16px', fontFamily: TEXT, fontSize: 14, fontWeight: 600, cursor: 'pointer',
            background: value === v ? C.surface : 'transparent', color: C.ink }}>
          {label}
        </button>
      ))}
    </div>
  );
}

const labelStyle = { fontSize: 15, fontWeight: 700, color: C.ink, margin: 0 };
const cardStyle = { background: C.surface, borderRadius: 24, padding: 20, boxShadow: '0 24px 40px -28px rgba(42,15,32,.35)' };
const inputStyle = { width: '100%', boxSizing: 'border-box', fontFamily: TEXT, fontSize: 16, color: C.ink, background: C.ground,
  border: `1.5px solid ${C.line}`, borderRadius: 12, padding: '11px 14px', outline: 'none' };
const yesStyle = { border: 0, borderRadius: 999, background: C.cherry, color: C.on, fontFamily: TEXT, fontSize: 16, fontWeight: 600,
  padding: '14px 26px', cursor: 'pointer', boxShadow: '0 12px 24px -10px rgba(184,32,79,.55)' };
const linkStyle = { color: C.cherry, fontWeight: 600, fontSize: 15, textDecoration: 'underline', textUnderlineOffset: 3, fontFamily: TEXT };
const ghostLink = { background: 'none', border: 0, padding: 0, color: C.muted, fontFamily: TEXT, fontSize: 13, textDecoration: 'underline', cursor: 'pointer' };

