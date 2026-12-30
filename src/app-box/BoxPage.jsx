/**
 * © 2026 Senti. Все права защищены.
 *
 * Новогодняя шкатулка: /box — завести, /b/:slug — написать письмо другу,
 * а для хозяина (ключ в браузере) — его шкатулка с подсказками и отсчётом.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { track } from '../lib/analytics.js';
import { canShareMessage, closeMiniApp, getInitData, haptic, shareMessage, showBackButton, telegramFirstName, miniAppDownload, setMiniAppColors, shareToTelegram } from '../lib/telegramMiniApp.js';
import { canSync, deviceAsked, deviceBotUrl, findMyLiveBox, isDeviceLinked, boxBotUrl, boxUrl, createBox, forgetBox, getBox, getBoxKey, getOwnerBox, createGroup, letterMedia, replyLetter, uploadMedia, getLettersTotal, guessAuthor, hideLetter, isBoxSeason, markSent, myLastBox, myLetters, prepareShareCard, readAuthor, readBoxLang, saveBoxLang, readDraft, readSeen, saveAuthor, saveDraft, saveSeen, sendStoryToChat, storyImageUrl, syncTelegramBox, wasSent, writeLetter } from '../lib/newyearBox.js';
import { BOX_TEXTS, boxDate, boxTexts } from './boxTexts.js';
import Follow from '../components/ui/Follow.jsx';
import { Bridge, LetterMedia, MediaPicker, MyBoxes, Replies, ReplyForm } from './BoxExtras.jsx';
import { Keepsake, KitCard, Offer, ThemePicker } from './ShopParts.jsx';
import { SHOP_TEXTS } from './shopTexts.js';
import { isNewYearSeason } from '../lib/newyearSeason.js';
import { boxStats, isRightGuess, LEVELS, levelOf, lettersToNext } from '../lib/boxLevels.js';
import { demoBox } from './boxDemo.js';
import { MOODS, joinFeel, mood, ownEmoji, pickEmoji, splitFeel } from '../lib/boxFeelings.js';
import { DeleteBox } from './DeleteBox.jsx';
import { chestSvg, storyBlob } from './boxArt.js';
import { placeToys, SPOTS, toySvg } from './treeArt.js';
import TreeScene from './TreeScene.jsx';
import './box.css';


/** Назад к письму друга: ?from=<slug> ведём через все экраны */
const FROM_RE = /^[a-z0-9]{8}$/;
function useBack(slug) {
  const [params] = useSearchParams();
  const from = params.get('from');
  return FROM_RE.test(from || '') && from !== slug ? from : null;
}

/** back — письмо друга, из которого пришли; home — есть путь на главную Senti */
export function Page({ lang, setLang, back, group, home = true, party, theme, children }) {
  const navigate = useNavigate();
  const t = BOX_TEXTS[lang];
  const to = back ? `/b/${back}` : group ? `/g/${group.slug}` : home ? '/' : null;
  useEffect(() => (to ? showBackButton(() => navigate(to)) : undefined), [to, navigate]);
  useEffect(() => { setMiniAppColors('#1B2558', '#0E1430'); return () => setMiniAppColors(); }, []);
  return (
    <div className={party ? 'bx bx-party' : 'bx'} data-theme={party ? theme || 'plum' : undefined} lang={lang}>
      <div className="bx-snow" aria-hidden="true" /><div className="bx-snow bx-snow2" aria-hidden="true" />
      <header className="bx-top">
        <Link to="/" className="bx-logo" aria-label="Senti"><img src="/logo.png" alt="Senti" /></Link>
        <div className="bx-lang" role="group" aria-label="Til / Язык">
          {['ru', 'uz'].map((l) => <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)}>{l.toUpperCase()}</button>)}
        </div>
      </header>
      <main className="bx-main">{to && <Link className="bx-back" to={to}>← {back ? t.backToLetter : group ? t.groupBack(group.name) : t.home}</Link>}{children}</main>
    </div>
  );
}

const sealIcon = (t, seal) => ownEmoji(seal) || t.seals[seal] || '💌';
const SAMPLE_TOYS = [['heart', 0], ['mandarin', 2], ['snow', 3], ['star', 7], ['own:🐱', 6], ['tree', 11]].map(([seal, spot]) => ({ seal, spot, gift: spot === 7 }));

/** letters — новогодняя шкатулка: вместо простого сундука ёлка с игрушками */
export function Chest({ count, locked = true, drop, dropKey, letters, className = '', ...tree }) {
  const svg = useMemo(() => (letters ? '' : chestSvg(count, { locked })), [count, locked, letters]);
  if (letters) return <TreeScene letters={letters} locked={locked} drop={drop} dropKey={dropKey} className={className} {...tree} />;
  return (
    <div className={`bx-chest ${className}`}>
      <div aria-hidden="true" dangerouslySetInnerHTML={{ __html: svg }} />
      {drop && <div key={dropKey} className="bx-drop" aria-hidden="true"><span>{drop}</span></div>}
    </div>
  );
}

function Countdown({ openAt, offset, t, onDone }) {
  const [left, setLeft] = useState(() => openAt - (Date.now() + offset));
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; });
  useEffect(() => {
    let fired = false;
    const id = setInterval(() => {
      const next = openAt - (Date.now() + offset);
      setLeft(next);
      if (next <= 0 && !fired) { fired = true; done.current?.(); }
    }, 1000);
    return () => clearInterval(id);
  }, [openAt, offset]);
  const s = Math.max(0, Math.ceil(left / 1000));
  const final = left > 0 && s <= 10;
  useEffect(() => { if (final) haptic(s <= 3 ? 'heavy' : 'medium'); }, [final, s]);
  const cells = [[Math.floor(s / 86400), t.days], [Math.floor(s / 3600) % 24, t.hours], [Math.floor(s / 60) % 60, t.mins], [s % 60, t.secs]];
  return (
    <div className="bx-count">
      <p>{t.until}</p>
      <div role="timer">{cells.map(([v, l]) => <span key={l}><b>{String(v).padStart(2, '0')}</b>{l}</span>)}</div>
      {final && <div className="bx-final" aria-hidden="true"><b key={s}>{s}</b></div>}
    </div>
  );
}

/** Салют при открытии: короткий, без библиотек */
function Fireworks() {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const x = c.getContext('2d');
    c.width = c.clientWidth; c.height = c.clientHeight;
    const colors = ['#F2C46B', '#FFFFFF', '#FF8DAD', '#8FE3FF', '#FFE7A8'];
    let sparks = []; let raf; let last = 0; let shots = 0;
    const loop = (now) => {
      if (shots < 9 && now - last > 420) {
        last = now; shots += 1;
        const cx = c.width * (0.15 + Math.random() * 0.7); const cy = c.height * (0.1 + Math.random() * 0.35); const col = colors[shots % 5];
        for (let i = 0; i < 60; i += 1) { const a = Math.random() * 6.283; const v = 1 + Math.random() * 4.5; sparks.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, c: col }); }
      }
      x.clearRect(0, 0, c.width, c.height);
      sparks = sparks.filter((p) => p.l > 0);
      sparks.forEach((p) => { p.x += p.vx; p.y += p.vy; p.vx *= 0.975; p.vy = p.vy * 0.975 + 0.04; p.l -= 0.013; x.globalAlpha = Math.max(0, p.l); x.fillStyle = p.c; x.fillRect(p.x, p.y, 3, 3); });
      if (shots < 9 || sparks.length) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="bx-fire" aria-hidden="true" />;
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

// Внутри Telegram и Instagram обычное скачивание открывает картинку на весь
// экран без пути назад, поэтому там свои способы: чат с ботом и ссылка на файл.
const inApp = () => (getInitData() ? 'telegram' : /Instagram|FBAN|FBAV/.test(navigator.userAgent) ? 'instagram' : null);

/** Окно «В сторис»: картинка, скопированная ссылка и три шага. */
function StoryDialog({ letters, slug, boxKey, name, t, lang, count, opened, stats, copied, onClose }) {
  const ref = useRef(null);
  const [art, setArt] = useState({ status: 'busy' });
  const [linkOk, setLinkOk] = useState(copied);
  const [note, setNote] = useState('');
  const url = boxUrl(slug);
  const [app] = useState(inApp);
  const [chat, setChat] = useState('');
  const guess = stats ? `${stats.right}-${stats.tried}-${stats.words}` : '';
  const guessNote = stats ? t.storyGuess(stats) : '';
  const toysKey = letters ? JSON.stringify(letters.map((l) => ({ seal: l.seal, spot: l.spot, gift: Boolean(l.gift || l.photo || l.voice) }))) : '';
  const remote = storyImageUrl(slug, lang, count, opened, guess);
  useEffect(() => { ref.current?.showModal(); }, []);
  useEffect(() => { setLinkOk(copied); }, [copied]);
  useEffect(() => {
    if (app) { setArt({ status: 'ok', src: remote }); return undefined; }
    let live = true;
    const toys = toysKey ? JSON.parse(toysKey) : null;
    setArt({ status: 'busy' });
    storyBlob(opened
      ? { name, title: t.storyDone(count), sub: t.storyDoneSub, note: guessNote, count, opened, letters: toys }
      : { name, title: t.storyTitle, sub: t.storySub, note: t.storyNote(count), hint: t.storyHint, count, letters: toys })
      .then((blob) => new Promise((resolve, reject) => {
        // data: вместо blob: — иначе долгое нажатие в Telegram не предлагает сохранить
        const r = new FileReader();
        r.onload = () => resolve({ status: 'ok', src: r.result, file: new File([blob], 'senti-box.png', { type: 'image/png' }) });
        r.onerror = reject;
        r.readAsDataURL(blob);
      }))
      .then((a) => { if (live) setArt(a); })
      .catch((e) => { console.error('box: story image failed', e); if (live) setArt({ status: 'fail' }); });
    return () => { live = false; };
  }, [t, name, count, opened, app, remote, guessNote, toysKey]);

  const canShare = Boolean(!app && art.file && navigator.canShare?.({ files: [art.file] }));
  async function share() {
    track('box_story', { how: 'share' });
    try { await navigator.share({ files: [art.file] }); } catch (e) { if (e?.name !== 'AbortError') save(); }
  }
  function save() {
    track('box_story', { how: 'save' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(art.file); a.download = 'senti-box.png'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    setNote(t.saved);
  }
  async function toChat() {
    track('box_story', { how: 'chat' });
    setChat('busy');
    try { await sendStoryToChat(slug, boxKey, lang, guess); setChat('done'); } catch (e) { console.error('box: story to chat failed', e); setChat('fail'); }
  }
  function saveInTelegram() {
    track('box_story', { how: 'tg_download' });
    if (!miniAppDownload(`${remote}&dl=1`, 'senti-box.png')) toChat();
  }
  return (
    <dialog ref={ref} className="bx-story" aria-labelledby="bx-story-h" onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current.close(); }}>
      <div>
        <header><h2 id="bx-story-h">{t.storyHead}</h2><button type="button" aria-label={t.close} onClick={() => ref.current.close()}>×</button></header>
        <div className="bx-shot">
          {art.status === 'ok' ? <img src={art.src} onError={() => setArt({ status: 'fail' })} alt={`${name}. ${opened ? t.storyDone(count) : t.storyTitle}`} /> : <p role="status">{art.status === 'busy' ? t.preparing : t.storyFail}</p>}
        </div>
        {app === 'instagram' && art.status === 'ok' && <p className="bx-hold">{t.storyHold}</p>}
        {!opened && (
          <div className="bx-copied">
            <span>{linkOk ? `✓ ${t.linkCopied}` : url.replace(/^https?:\/\//, '')}</span>
            <button type="button" onClick={async () => setLinkOk(await copyText(url))}>{t.copyAgain}</button>
          </div>
        )}
        <ol className="bx-steps">{(opened ? t.storyStepsOpened : app === 'telegram' ? t.storyStepsChat : t.storySteps).map((s) => <li key={s}>{s}</li>)}</ol>
        {canShare && <button type="button" className="bx-btn" onClick={share}>{t.storyShare}</button>}
        {art.status === 'ok' && !app && <button type="button" className={canShare ? 'bx-btn2' : 'bx-btn'} onClick={save}>{t.storySave}</button>}
        {app === 'telegram' && (chat === 'done'
          ? <button type="button" className="bx-btn" onClick={closeMiniApp}>{t.storyChatOpen}</button>
          : <button type="button" className="bx-btn" disabled={chat === 'busy'} onClick={toChat}>{chat === 'busy' ? t.storyChatBusy : t.storyChat}</button>)}
        {app === 'telegram' && <button type="button" className="bx-btn2" onClick={saveInTelegram}>{t.storySave}</button>}
        {app === 'instagram' && <a className="bx-btn" href={remote} target="_blank" rel="noreferrer">{t.storyOpen}</a>}
        <p className="bx-note" role="status">{chat === 'done' ? t.storyChatDone : chat === 'fail' ? t.storyChatFail : note}</p>
      </div>
    </dialog>
  );
}

/** first — новая шкатулка: ссылку ещё никому не отправили, поэтому это главный шаг */
function Share({ first, letters, slug, boxKey, name, t, lang, count, opened, stats }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [story, setStory] = useState(null);
  const url = boxUrl(slug);
  async function openStory() {
    if (!opened) saveSeen(slug, { shared: true });
    track('box_share', { to: 'story', opened: Boolean(opened) });
    const copying = opened ? Promise.resolve(false) : copyText(url); // в самом нажатии: позже браузер копировать не даст
    setStory({ copied: false });
    const copied = await copying;
    setStory((v) => (v ? { copied } : v));
  }
  async function shareChat() {
    saveSeen(slug, { shared: true });
    track('box_share', { to: 'telegram', card: canShareMessage() });
    // Внутри Telegram — карточка с кнопками, которые открывают письмо тут же, без браузера
    if (getInitData() && canShareMessage()) {
      setBusy(true);
      try { shareMessage((await prepareShareCard(slug, boxKey, lang)).id); return; } catch (e) { console.error('box: share card failed', e); } finally { setBusy(false); }
    }
    shareToTelegram(url, t.shareText);
  }
  const dialog = story && <StoryDialog letters={letters} stats={stats} slug={slug} boxKey={boxKey} name={name} t={t} lang={lang} count={count} opened={opened} copied={story.copied} onClose={() => setStory(null)} />;
  if (opened) return <><button type="button" className="bx-btn" onClick={openStory}>{t.showStory}</button>{dialog}</>;
  return (
    <div className={first ? 'bx-card bx-share bx-first' : 'bx-share'}>
      {first && <><h2>{t.firstTitle}</h2><p>{t.ny ? t.firstNy : t.firstText}</p></>}
      <button type="button" className="bx-btn" disabled={busy} onClick={shareChat}>{busy ? t.shareBusy : t.shareTg}</button>
      <div className="bx-row">
        <button type="button" className="bx-btn2" onClick={openStory}>{t.story}</button>
        <button type="button" className="bx-btn2" onClick={async () => { saveSeen(slug, { shared: true }); track('box_share', { to: 'copy' }); setNote((await copyText(url)) ? t.copied : url); }}>{t.copy}</button>
      </div>
      <p className="bx-note" role="status">{note}</p>
      {dialog}
    </div>
  );
}

const isoDay = (ms) => new Date(ms + 5 * 3600e3).toISOString().slice(0, 10);

function CreateForm({ t, lang, from, defaultName, kind }) {
  const navigate = useNavigate();
  const group = kind === 'group';
  const [name, setName] = useState(defaultName);
  const [date, setDate] = useState(group && isBoxSeason() ? '2027-01-01' : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault();
    if (!name.trim()) { setError(t.err.empty_name); return; }
    if (kind !== 'ny' && !date) { setError(t.err.bad_date); return; }
    setBusy(true); setError('');
    try {
      const made = group ? await createGroup({ name, lang, date }) : await createBox({ name, lang, from, kind, date });
      track(group ? 'box_group_created' : 'box_created', { lang, kind, from: from ? 'letter' : 'direct' });
      navigate(group ? `/g/${made.slug}` : `/b/${made.slug}${from ? `?from=${from}` : ''}`);
    } catch (err) { setError(t.err[err.message] || t.err.network); setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="bx-card">
      <label className="bx-label" htmlFor="bx-name">{group ? t.groupName : t.yourName}</label>
      <input id="bx-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} placeholder={group ? t.groupPh : t.namePh} autoComplete={group ? 'off' : 'given-name'} />
      {kind !== 'ny' && (
        <><label className="bx-label" htmlFor="bx-date">{group ? t.groupDate : t.bdayDate}</label>
          <input id="bx-date" type="date" value={date} min={isoDay(Date.now() + 864e5)} max={isoDay(Date.now() + 365 * 864e5)} onChange={(e) => setDate(e.target.value)} /></>
      )}
      {error && <p className="bx-err" role="alert">{error}</p>}
      <button className="bx-btn" disabled={busy}>{busy ? t.creating : group ? t.groupCreate : t.create}</button>
      <p className="bx-small">{t.freeNote}</p>
    </form>
  );
}

export function useBoxLang(initial) {
  const { i18n } = useTranslation();
  const [params] = useSearchParams();
  const [chosen, setChosen] = useState(null);
  const fromUrl = ['ru', 'uz'].includes(params.get('lang')) ? params.get('lang') : null;
  const lang = chosen || fromUrl || readBoxLang() || initial || ((i18n.resolvedLanguage || 'ru').startsWith('uz') ? 'uz' : 'ru');
  return [lang, (l) => { saveBoxLang(l); setChosen(l); }];
}

export function BoxCreatePage() {
  const [params] = useSearchParams();
  return params.get('demo') === 'midnight' ? <DemoPage /> : <CreatePage params={params} />;
}

function CreatePage({ params }) {
  const [total, setTotal] = useState(null);
  useEffect(() => { getLettersTotal().then(setTotal); }, []);
  const [lang, setLang] = useBoxLang(null);
  const season = isBoxSeason();
  const asked = params.get('kind');
  const kind = ['bday', 'group'].includes(asked) || (asked === 'ny' && season) ? asked : season ? 'ny' : 'bday';
  const t = useMemo(() => boxTexts(lang, kind), [lang, kind]);
  const wantNew = params.has('new') || kind === 'group';
  const tab = (k) => { const q = new URLSearchParams(params); q.set('kind', k); return `/box?${q}`; };
  const back = useBack(null);
  const [found, setFound] = useState(() => ({ ready: !canSync() && !myLastBox(), slug: null, name: '' }));
  useEffect(() => {
    let live = true;
    const look = async (force) => {
      const r = await syncTelegramBox(force);
      const [ny, bday] = await Promise.all(['ny', 'bday'].map((k) => findMyLiveBox(k).catch(() => null)));
      if (live) setFound({ ready: true, slug: r?.box?.slug || myLastBox(), ny, bday, name: r?.name || '' });
    };
    if (canSync() || myLastBox()) look(false);
    // Вернулся из Telegram, где соединил браузер: шкатулка уже есть, новую не заводим
    const onShow = () => { if (!document.hidden && canSync()) look(true); };
    document.addEventListener('visibilitychange', onShow);
    return () => { live = false; document.removeEventListener('visibilitychange', onShow); };
  }, []);
  const mine = found[kind] || (asked ? null : found.slug);
  // Шкатулка уже есть — открываем её, а не спрашиваем имя заново
  if (mine && found.ready && !wantNew) return <Navigate to={`/b/${mine}${back ? `?from=${back}` : ''}`} replace />;
  if (!found.ready) return <Page lang={lang} setLang={setLang} back={back}><p className="bx-sub" role="status">{t.loading}</p></Page>;
  return (
    <Page lang={lang} setLang={setLang} back={back} party={kind !== 'ny'}>
      <nav className="bx-tabs">{['ny', 'bday', 'group'].filter((k) => k !== 'ny' || season).map((k) => <Link key={k} to={tab(k)} replace aria-current={k === kind ? 'page' : undefined}>{t.kinds[k]}</Link>)}</nav>
      <h1>{kind === 'group' ? t.groupTitle : t.newTitle}</h1>
      <p className="bx-sub">{kind === 'group' ? t.groupSub : t.newSub}</p>
      {total && <p className="bx-toast">{t.total(total)}</p>}
      <Chest count={3} letters={kind === 'ny' ? SAMPLE_TOYS : undefined} />
      <CreateForm key={kind} kind={kind} t={t} lang={lang} from={kind === 'group' ? null : back} defaultName={kind === 'group' || wantNew ? '' : readAuthor() || found.name} />
      {mine ? <Link className="bx-btn2" to={`/b/${mine}`}>{t.myBox}</Link> : kind !== 'group' && !isDeviceLinked() && <a className="bx-link" href={deviceBotUrl()} target="_blank" rel="noreferrer" onClick={() => { deviceAsked(); track('box_find_in_bot', {}); }}>{t.inBot}</a>}
      <ol className="bx-steps">{(kind === 'group' ? t.groupSteps : t.steps).map((x) => <li key={x}>{x}</li>)}</ol>
    </Page>
  );
}

// письмо без слов: в тексте только значок
const isMark = (body) => body === '🎤' || body === '📷';

/** Чувство автора: «🥺 скучаю» */
function Mood({ value, lang }) {
  const m = mood(value, lang);
  return m && <p className="bx-mood"><span aria-hidden="true">{m.icon}</span> {m.label}</p>;
}

function LetterDialog({ item, t, lang, onClose, onHide, onReply, loadMedia }) {
  const [ask, setAsk] = useState(null);
  const ref = useRef(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} className="bx-letter" onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current.close(); }}>
      <div tabIndex={-1}>
        <span className="bx-wax" aria-hidden="true">{sealIcon(t, item.seal)}</span>
        {!isMark(item.body) && <p className="bx-body">{item.body}</p>}
        {(item.photo || item.voice) && loadMedia && <LetterMedia load={loadMedia} t={t} />}
        {item.mood && <Mood value={item.mood} lang={lang} />}
        <p className="bx-author">{item.author}</p>
        {item.reply ? <p className="bx-myreply"><b>{t.replyDone}</b>{item.reply}</p> : item.can_reply && <ReplyForm t={t} onSend={(text) => onReply(item.id, text)} />}
        {ask ? (
          <div className="bx-ask"><p>{t.hideAsk}</p>
            <button type="button" onClick={() => onHide(item.id, ask === 'report')}>{t.yes}</button><button type="button" onClick={() => setAsk(null)}>{t.no}</button></div>
        ) : (
          <div className="bx-ask">
            <button type="button" onClick={() => ref.current.close()}>{t.close}</button>
            <button type="button" onClick={() => setAsk('hide')}>{t.hide}</button>
            <button type="button" onClick={() => setAsk('report')}>{t.report}</button></div>
        )}
      </div>
    </dialog>
  );
}

/** После полуночи: игрушка переворачивается, на обороте — от кого она */
function ToyDialog({ item, t, lang, loadMedia, onRead, onClose }) {
  const ref = useRef(null);
  const [gift, setGift] = useState(null);
  const loader = useRef(loadMedia);
  const hasGift = item.photo || item.voice;
  useEffect(() => {
    let live = true;
    if (hasGift && loader.current) loader.current().then((m) => { if (live) setGift(m); }).catch((e) => console.error('box: gift failed', e));
    return () => { live = false; };
  }, [hasGift]);
  useEffect(() => {
    ref.current?.showModal();
    const id = setTimeout(() => haptic('success'), calm() ? 0 : 900);
    return () => clearTimeout(id);
  }, []);
  return (
    <dialog ref={ref} className="bx-flip" aria-label={`${t.toyFrom} ${item.author}`} onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current.close(); }}>
      <div>
        <div className="bx-flipper" aria-hidden="true">
          <span className="bx-flip-front" dangerouslySetInnerHTML={{ __html: toySvg(item.seal) }} />
          <span className={`bx-flip-back${gift?.photo ? ' has-photo' : ''}`} style={gift?.photo ? { backgroundImage: `linear-gradient(#0000 45%, #2A0F20d9 82%), url("${gift.photo}")` } : undefined}><small>{t.toyFrom}</small><b style={{ fontSize: item.author.length > 9 ? 22 : 32 }}>{item.author}</b></span>
        </div>
        <div className="bx-flip-after">
          {item.mood && <Mood value={item.mood} lang={lang} />}
          {gift?.voice && <audio controls src={gift.voice} aria-label={t.voice} />}
          {item.guess && <p>{isRightGuess(item.guess, item.author) ? `✓ ${t.right}` : t.wrong(item.guess)}</p>}
          <button type="button" className="bx-btn" onClick={onRead}>{t.readLetter}</button>
          <button type="button" className="bx-link" onClick={() => ref.current.close()}>{t.close}</button>
        </div>
      </div>
    </dialog>
  );
}

/** Полоска роста: сколько писем до следующего украшения */
function Growth({ count, t }) {
  const next = lettersToNext(count); const level = levelOf(count);
  return (
    <div className="bx-grow">
      <div className="bx-dots" aria-hidden="true">{LEVELS.map((n, i) => {
        const from = i ? LEVELS[i - 1] : 0;
        return <span key={n} className={count >= n ? 'is-on' : ''}><i style={{ width: `${Math.max(0, Math.min(1, (count - from) / (n - from))) * 100}%` }} /></span>;
      })}</div>
      <p>{next ? t.growNext(next, t.grow[level]) : t.growMax}</p>
      {t.ny && <p className="bx-treenote">{count ? t.treeTap : t.treeNote}</p>}
    </div>
  );
}

/** Подсказки об авторе и догадка хозяина. Имя и текст сюда до полуночи не приходят. */
function GuessDialog({ item, t, lang, onSave, onClose }) {
  const ref = useRef(null);
  const [value, setValue] = useState(item.guess || '');
  const [state, setState] = useState('');
  // фокус на окно, а не на поле: иначе клавиатура закроет подсказки
  useEffect(() => { ref.current?.showModal(); ref.current?.firstElementChild.focus(); haptic('medium'); }, []);
  const clues = [t.clueInitial(item.initial), item.last && t.clueLast(item.last), item.name_len && t.clueLen(item.name_len), t.cluePart[item.part], item.words > 0 && t.clueWords(item.words), item.voice && t.clueVoice, item.photo && t.cluePhoto, item.longest && t.clueLongest].filter(Boolean);
  async function save(text) {
    setState('busy');
    try { await onSave(item.id, text); haptic('success'); if (text) setState('saved'); else ref.current.close(); } catch (e) { setState(t.err[e.message] || t.err.network); }
  }
  return (
    <dialog ref={ref} className="bx-letter bx-guess" aria-labelledby="bx-guess-h" onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current.close(); }}>
      <div tabIndex={-1}>
        <span className="bx-wax bx-shake" aria-hidden="true">{sealIcon(t, item.seal)}</span>
        {item.mood && <p className="bx-says">{mood(item.mood, lang)?.says}</p>}
        <ul>{clues.map((c) => <li key={c}>{c}</li>)}</ul>
        {state === 'saved' ? <p className="bx-saved" role="status"><b>{value}</b>{t.guessSaved}</p> : (
          <form onSubmit={(e) => { e.preventDefault(); if (value.trim()) save(value.trim()); }}>
            <label className="bx-label" htmlFor="bx-g">{t.guessAsk}</label>
            <input id="bx-g" value={value} onChange={(e) => setValue(e.target.value)} maxLength={30} placeholder={t.guessPh} autoComplete="off" />
            <button className="bx-btn" disabled={state === 'busy' || !value.trim()}>{t.guessSave}</button>
            {state && state !== 'busy' && <p className="bx-err" role="alert">{state}</p>}
          </form>
        )}
        <div className="bx-ask">
          {item.guess && state !== 'saved' && <button type="button" onClick={() => save('')}>{t.guessClear}</button>}
          <button type="button" onClick={() => ref.current.close()}>{t.close}</button></div>
      </div>
    </dialog>
  );
}

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Полночь: шкатулка дрожит, замок лопается, письма вылетают */
function Midnight({ count, letters, t, onDone }) {
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; });
  useEffect(() => {
    const beats = [0, 450, 900, 1300].map((ms) => setTimeout(() => haptic('medium'), ms));
    const boom = setTimeout(() => haptic('success'), 1700);
    const end = setTimeout(() => done.current(), 4300);
    return () => { beats.forEach(clearTimeout); clearTimeout(boom); clearTimeout(end); };
  }, []);
  const n = Math.min(12, count);
  return (
    <div className="bx-midnight">
      <p className="bx-sub" role="status">{t.unlock}</p>
      <div className="bx-stage">
        <Chest count={count} letters={letters} className="bx-burst" />
        <span className="bx-flash" aria-hidden="true" />
        {Array.from({ length: n }, (_, i) => {
          const a = Math.PI * (0.08 + (0.84 * (i + 0.5)) / n);
          return <span key={i} className="bx-fly" aria-hidden="true" style={{ '--x': `${Math.cos(a) * 190}px`, '--y': `${-Math.sin(a) * 260}px`, '--r': `${(i % 2 ? 1 : -1) * (20 + i * 9)}deg`, animationDelay: `${1.75 + i * 0.07}s` }}>💌</span>;
        })}
      </div>
      <button type="button" className="bx-link bx-skip" onClick={onDone}>{t.skip}</button>
    </div>
  );
}

function OwnerView({ slug, boxKey, box, reload, t, lang, demo }) {
  const offset = useMemo(() => Date.parse(box.now) - Date.now(), [box.now]);
  const [reading, setReading] = useState(null);
  const [read, setRead] = useState(() => new Set());
  const [show, setShow] = useState(() => box.opened && box.items.length > 0 && !demo && !readSeen(slug).opened && !calm());
  const wasOpen = useRef(box.opened);
  if (box.opened && !wasOpen.current) { wasOpen.current = true; if (box.items.length && !calm()) setShow(true); }
  useEffect(() => { if (box.opened && !demo) { saveSeen(slug, { opened: 1 }); track('box_midnight', {}); } }, [box.opened, slug, demo]);
  useEffect(() => {
    if (demo) return undefined;
    const id = setInterval(() => { if (!document.hidden && !box.opened) reload(); }, 25000);
    const onShow = () => { if (!document.hidden) reload(); };
    document.addEventListener('visibilitychange', onShow);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onShow); };
  }, [reload, box.opened, demo]);
  const item = box.items.find((l) => l.id === reading);

  // Новые письма влетают по одному: сначала шкатулка такая, какой её видели в прошлый раз
  const total = box.items.length;
  const lastId = total ? box.items[total - 1].id : 0;
  const [seenId, setSeenId] = useState(() => (demo ? lastId : readSeen(slug).id || 0));
  const fresh = box.items.filter((l) => l.id > seenId);
  const [flown, setFlown] = useState(0);
  const [toast, setToast] = useState('');
  // решаем один раз при открытии: карточка не должна прыгать под пальцем после нажатия
  const [first] = useState(() => !box.items.length && !readSeen(slug).shared);
  const [hung, setHung] = useState(null); // ветка, куда только что повесили игрушку
  const [party, setParty] = useState(0);
  const flying = !box.opened && fresh.length > flown;
  const count = box.opened ? total : total - fresh.length + flown;
  useEffect(() => {
    if (!flying) return undefined;
    const quick = calm() || document.hidden;
    // много писем: летят последние пять, остальные уже внутри
    if (fresh.length - flown > 5 || quick) { const id = setTimeout(() => setFlown(quick ? fresh.length : fresh.length - 5), 0); return () => clearTimeout(id); }
    const id = setTimeout(() => { haptic('light'); setHung(fresh[flown]?.spot ?? null); setFlown((n) => n + 1); }, 1150);
    return () => clearTimeout(id);
  }, [flying, flown, fresh.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (box.opened || flying || !fresh.length) return;
    const before = levelOf(total - fresh.length); const now = levelOf(total);
    setToast(now > before ? t.grown[now - 1] : (fresh.length === 1 && mood(fresh[0].mood, lang)?.says) || t.arrived(fresh.length));
    if (now > before) { setParty((n) => n + 1); haptic('success'); track('box_level', { level: now }); }
    saveSeen(slug, { id: lastId }); setSeenId(lastId); setFlown(0);
  }, [box.opened, flying, fresh.length, total, lastId, slug, t, lang]);

  async function saveGuess(id, text) {
    if (!demo && !(await guessAuthor(slug, boxKey, id, text))) throw new Error('closed');
    track('box_guess', { clear: !text });
    await reload({ id, guess: text });
  }

  async function saveReply(id, text) {
    if (!demo && !(await replyLetter(slug, boxKey, id, text))) throw new Error('network');
    track('box_reply', {});
    await reload({ id, reply: text });
  }

  // Новый год: имя спрятано на обороте игрушки, пока её не перевернули
  const [turned, setTurned] = useState(() => new Set(demo ? [] : readSeen(slug).turned || []));
  const [flip, setFlip] = useState(null);
  const known = (l) => !t.ny || turned.has(l.id);
  const flipped = flip && box.items.find((l) => l.id === flip);
  const openLetter = (id) => {
    if (t.ny && !turned.has(id)) { setFlip(id); const next = new Set(turned).add(id); setTurned(next); if (!demo) saveSeen(slug, { turned: [...next] }); track('box_toy_flip', {}); return; }
    readLetter(id);
  };
  const readLetter = (id) => { setFlip(null); setReading(id); setRead(new Set(read).add(id)); track('box_letter_read', {}); };

  if (box.opened && show) return <Midnight count={total} letters={t.ny ? box.items : undefined} t={t} onDone={() => setShow(false)} />;
  if (box.opened) {
    const stats = boxStats(box.items);
    return (
      <>
        <Fireworks />
        <h1>{t.openedTitle}</h1>
        <p className="bx-sub">{t.openedSub(total)}</p>
        {total > 0 && <div className="bx-stats">{t.stats(stats).map(([v, l]) => <span key={l}><b>{v}</b>{l}</span>)}</div>}
        <Chest count={total} locked={false} letters={t.ny ? box.items : undefined} star onOpen={openLetter} tags={(l) => known(l) && l.id !== flip && l.author} known={known} t={t} />
        <ul className="bx-list bx-open">
          {box.items.map((l, i) => (
            <li key={l.id} style={{ animationDelay: `${Math.min(i, 12) * 0.06}s` }}><button type="button" className={read.has(l.id) ? 'is-read' : ''} onClick={() => { openLetter(l.id); }}>
              <span aria-hidden="true">{sealIcon(t, l.seal)}</span><b>{known(l) ? l.author : t.whoIs}</b>
              {known(l) && l.guess && (isRightGuess(l.guess, l.author) ? <em className="is-right">✓ {t.right}</em> : <em>{t.wrong(l.guess)}</em>)}
              {known(l) && <q>{l.photo && '📷 '}{l.voice && '🎤 '}{!isMark(l.body) && l.body}</q>}<i>{!known(l) ? t.turnIt : read.has(l.id) ? t.reread : t.readIt}</i></button></li>
          ))}
        </ul>
        {total > 0 && !demo && <Share letters={t.ny ? box.items : undefined} slug={slug} boxKey={boxKey} name={box.name} t={t} lang={lang} count={total} stats={stats} opened />}
        {total > 0 && !demo && box.kit && <Keepsake slug={slug} boxKey={boxKey} box={box} lang={lang} seals={t.seals} />}
        {!demo && <Follow lang={lang} place="opened" />}
        {total > 0 && <Bridge t={t} place="owner" />}
        {t.ny && isNewYearSeason() && <Link className="bx-btn2" to="/builder/occasion?scn=newyear">{t.greet}</Link>}
        {!demo && <><MyBoxes slug={slug} t={t} lang={lang} kind={box.group || box.host ? null : box.kind} /><DeleteBox slug={slug} boxKey={boxKey} box={box} t={t} lang={lang} /></>}
        {flipped && <ToyDialog key={`flip${flip}`} item={flipped} t={t} lang={lang} loadMedia={demo ? null : () => letterMedia(slug, boxKey, flip)} onRead={() => readLetter(flip)} onClose={() => setFlip(null)} />}
        {item && <LetterDialog key={item.id} item={item} t={t} lang={lang} loadMedia={demo ? null : () => letterMedia(slug, boxKey, item.id)} onReply={saveReply} onClose={() => setReading(null)} onHide={async (id, report) => { if (!demo) await hideLetter(slug, boxKey, id, report).catch(() => null); setReading(null); reload(); }} />}
      </>
    );
  }
  const guessed = box.items.filter((l) => l.guess).length;
  const feelings = box.items.slice(0, count).filter((l) => mood(l.mood, lang)).slice(-3).reverse();
  return (
    <>
      {party > 0 && <Fireworks key={party} />}
      <h1>{t.ownerTitle(box.name)}</h1>
      {box.host && <p className="bx-sub">{SHOP_TEXTS[lang].ownerSub(box.host)}</p>}
      <p className="bx-sub" aria-live="polite">{count ? t.ownerCount(count) : !first && t.ownerEmpty}</p>
      {!demo && !box.host && first && <Share first slug={slug} letters={t.ny ? box.items : undefined} boxKey={boxKey} name={box.name} t={t} lang={lang} count={total} />}
      {toast && !flying && <p className="bx-toast" role="status" key={toast}>{toast}</p>}
      <Chest count={count} drop={flying ? fresh[flown] && sealIcon(t, fresh[flown].seal) : null} dropKey={flown} letters={t.ny ? box.items.slice(0, count) : undefined} fresh={hung} onOpen={setReading} tags={(l) => l.guess && `${l.guess}?`} t={t} />
      {feelings.length > 0 && <ul className="bx-feel" aria-label={t.feelTitle}>{feelings.map((l) => <li key={l.id}><button type="button" onClick={() => setReading(l.id)}><span aria-hidden="true">{mood(l.mood, lang).icon}</span>{mood(l.mood, lang).says}</button></li>)}</ul>}
      <Growth count={count} t={t} />
      <Countdown openAt={Date.parse(box.open_at)} offset={offset} t={t} onDone={() => { [600, 2500, 6000].forEach((ms) => setTimeout(reload, ms + Math.random() * 400)); }} />
      {/* Сайт сам написать человеку не может: без бота он не узнает о письмах. Поэтому это первым, до «Поделиться» */}
      {!demo && !box.telegram && (
        <section className="bx-card bx-tgcard">
          <h2>{t.tgTitle}</h2><p>{t.tgText}</p>
          <a className="bx-btn bx-btn-tg" href={boxBotUrl(slug, boxKey)} target="_blank" rel="noreferrer" onClick={() => { deviceAsked(); track('box_telegram_click', { letters: total }); }}>{t.tgBtn}</a>
        </section>
      )}
      {demo ? <p className="bx-small">{t.demoNote}</p> : !box.host && !first && <Share letters={t.ny ? box.items : undefined} slug={slug} boxKey={boxKey} name={box.name} t={t} lang={lang} count={total} />}
      {total > 0 && (
        <section className="bx-hints">
          <h2>{t.guessTitle}</h2>
          <p className="bx-hintp">{t.guessHow} {Date.parse(box.open_at) - Date.now() - offset > 864e5 && t.guessNew}</p>
          <ul className="bx-list bx-sealed">{box.items.map((l) => (
            <li key={l.id}><button type="button" onClick={() => setReading(l.id)}>
              <span aria-hidden="true">{sealIcon(t, l.seal)}</span><b>{l.guess ? `${l.guess}?` : `${l.initial}…`}</b></button></li>))}</ul>
          <p className="bx-small">{guessed > 0 && `${t.guessCount(guessed, total)}. `}{t.hintsNote}</p>
        </section>
      )}
      {!demo && !t.ny && (box.kit ? <ThemePicker slug={slug} boxKey={boxKey} theme={box.theme} lang={lang} onChange={reload} /> : <KitCard slug={slug} lang={lang} />)}
      {!demo && box.telegram && <p className="bx-small">{t.tgOn}</p>}
      {!demo && !first && <Follow lang={lang} place="box" />}
      {!demo && box.telegram && !isDeviceLinked() && <JoinCard t={t} />}
      {demo ? <Link className="bx-link" to="/box?new=1">{t.makeOwn}</Link> : <><MyBoxes slug={slug} t={t} lang={lang} kind={box.group || box.host ? null : box.kind} /><DeleteBox slug={slug} boxKey={boxKey} box={box} t={t} lang={lang} /></>}
      {item && <GuessDialog key={item.id} item={item} t={t} lang={lang} onSave={saveGuess} onClose={() => setReading(null)} />}
    </>
  );
}

/** /box?demo=midnight — посмотреть полночь заранее, на выдуманных письмах */
function DemoPage() {
  const [lang, setLang] = useBoxLang(null);
  const t = useMemo(() => boxTexts(lang), [lang]);
  const [box, setBox] = useState(() => demoBox(lang));
  // язык переключили — письма примера тоже меняем, отсчёт не сбиваем
  useEffect(() => { setBox((b) => (b.lang === lang ? b : { ...demoBox(lang), open_at: b.open_at, opened: b.opened })); }, [lang]);
  const reload = useCallback((g) => setBox((b) => {
    const items = b.items.map((l) => (l.id === g?.id ? { ...l, ...('reply' in g ? { reply: g.reply } : { guess: g.guess || null }) } : l));
    return { ...b, items, now: new Date().toISOString(), opened: Date.now() >= Date.parse(b.open_at) };
  }), []);
  return <Page lang={lang} setLang={setLang}><OwnerView demo slug="primer00" box={box} reload={reload} t={t} lang={lang} /></Page>;
}

/** Чувство к письму: свёрнутая строка, раскроет только тот, кому нужно */
function FeelPicker({ value, onChange, t, lang }) {
  const [open, setOpen] = useState(false);
  const own = value?.startsWith('own:');
  const mine = own ? splitFeel(value) : null;
  const picked = mood(value, lang);
  return (
    <div className="bx-fold">
      <button type="button" className="bx-foldbtn" aria-expanded={open} aria-controls="bx-feel" onClick={() => setOpen(!open)}>
        <span>{picked ? <>{t.feelPicked} <b>{picked.icon} {picked.label}</b></> : <>{t.feelAsk} <small>{t.optional}</small></>}</span>
        <svg viewBox="0 0 12 8" width="14" height="10" aria-hidden="true"><path d="M1 1.5 6 6.5 11 1.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && (
        <div id="bx-feel">
          <div className="bx-ideas bx-feels">
            {MOODS.map((id) => { const m = mood(id, lang); return <button key={id} type="button" aria-pressed={value === id} onClick={() => { onChange(value === id ? null : id); if (value !== id) setOpen(false); }}><span aria-hidden="true">{m.icon}</span> {m.label}</button>; })}
            <button type="button" aria-pressed={Boolean(own)} onClick={() => onChange(own ? null : 'own:')}>💭 {t.feelOwn}</button>
          </div>
          {own && (
            <div className="bx-ownfeel">
              <input className="bx-feelemo" value={mine.emoji} placeholder="💭" aria-label={t.feelEmoji} autoComplete="off" onFocus={(e) => e.target.select()} onChange={(e) => onChange(joinFeel(pickEmoji(e.target.value), mine.word))} />
              {/* в базе на чувство 24 знака вместе с эмодзи */}
              <input value={mine.word} onChange={(e) => onChange(joinFeel(mine.emoji, e.target.value))} maxLength={mine.emoji ? 23 - [...mine.emoji].length : 24} placeholder={t.feelPh} aria-label={t.feelOwn} autoFocus />
              <p className="bx-fieldnote">{t.feelEmojiNote}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Своя игрушка: любой эмодзи в стеклянном шаре */
function OwnToy({ value, onChange, t }) {
  const emoji = ownEmoji(value);
  const [open, setOpen] = useState(Boolean(emoji));
  const [had] = useState(open); // открыли кнопкой — сразу показываем клавиатуру
  const [bad, setBad] = useState(false);
  const active = open && Boolean(emoji);
  function type(e) {
    const next = pickEmoji(e.target.value);
    setBad(!next && Boolean(e.target.value.trim()));
    if (next) onChange(`own:${next}`);
  }
  if (!open) return <button type="button" className="bx-ownbtn" onClick={() => setOpen(true)}>＋ {t.ownToy}</button>;
  return (
    <div className="bx-own">
      <div><span className={`bx-ownball${active ? ' is-on' : ''}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: toySvg(emoji ? value : 'own:✨') }} />
        <input value={emoji} onChange={type} onFocus={(e) => e.target.select()} autoFocus={!had} placeholder={t.ownPh} aria-label={t.ownToy} autoComplete="off" /></div>
      <p className="bx-fieldnote" role={bad ? 'alert' : undefined}>{bad ? t.ownBad : t.ownNote}</p>
    </div>
  );
}

function GuestView({ slug, box, t, lang }) {
  const top = useRef(null);
  const [error, setError] = useState('');
  const [draft] = useState(() => readDraft(slug));
  const [body, setBody] = useState(draft?.body || '');
  const [author, setAuthor] = useState(() => draft?.author || readAuthor() || telegramFirstName());
  const [seal, setSeal] = useState(draft?.seal || 'heart');
  const [feel, setFeel] = useState(draft?.feel || null);
  // Уже отправил и вернулся (например, из своей шкатулки) — показываем, что письмо внутри
  const [state, setState] = useState(() => (wasSent(slug) && !draft ? 'sent' : 'write'));
  const [justSent, setJustSent] = useState(0);
  const [hasOwn] = useState(() => Boolean(myLastBox()));
  // Новый год: игрушки на ёлке и шаг, на котором друг вешает свою
  const [toys, setToys] = useState(() => box.toys || []);
  const [hang, setHang] = useState(false);
  const [spot, setSpot] = useState(null);
  const [mine, setMine] = useState(() => myLetters(slug).filter((l) => l.spot !== undefined && l.spot !== null));
  const [hung, setHung] = useState(null);
  const free = useCallback((list) => { const { taken } = placeToys(list); return SPOTS.findIndex((_, i) => !taken.has(i)); }, []);
  const toWrite = useCallback(() => { setHang(false); setError(''); }, []);
  useEffect(() => (hang ? showBackButton(toWrite) : undefined), [hang, toWrite]);
  async function startHang() {
    setSpot(free(toys)); setHang(true); haptic('light');
    requestAnimationFrame(() => top.current?.scrollIntoView());
    // пока писали, ёлку могли украсить другие
    const now = await getBox(slug).catch(() => null);
    if (now?.toys) { setToys(now.toys); const { taken } = placeToys(now.toys); setSpot((s) => (taken.has(s) ? free(now.toys) : s)); }
  }
  useEffect(() => { if (state === 'write') saveDraft(slug, { body, author, seal, feel }); }, [slug, state, body, author, seal, feel]);
  const toSent = useCallback(() => setState('sent'), []);
  const canGoBack = state === 'write' && wasSent(slug);
  useEffect(() => (canGoBack ? showBackButton(toSent) : undefined), [canGoBack, toSent]);
  const area = useRef(null);

  const [media, setMedia] = useState({ photo: null, voice: null });
  const makeOwn = hasOwn ? `/b/${myLastBox()}?from=${slug}&lang=${lang}` : `/box?from=${slug}&lang=${lang}${t.ny ? '' : '&kind=bday'}`;

  if (box.opened) {
    return (
      <>
        <h1>{t.guestClosed}</h1><p className="bx-sub">{t.guestClosedSub}</p><Chest count={box.letters} locked={false} letters={t.ny ? box.toys : undefined} star />
        <Replies slug={slug} box={box} t={t} offer={<Offer kind="reply" lang={lang} place="reply" />} />
        <Link className="bx-btn" to={hasOwn ? makeOwn : '/box?kind=bday'}>{hasOwn ? t.myBox : t.bdayNew}</Link>
      </>
    );
  }
  async function submit(e) {
    e.preventDefault();
    if (!body.trim() && !media.photo && !media.voice) { setError(t.err.empty_body); area.current?.focus(); return; }
    if (!author.trim()) { setError(t.err.empty_name); return; }
    if (t.ny && !hang && free(toys) >= 0) { setError(''); startHang(); return; }
    setState('busy'); setError('');
    try {
      let photo = null; let voice = null;
      try {
        if (media.photo) photo = await uploadMedia(slug, media.photo.blob, 'photo');
        if (media.voice) voice = await uploadMedia(slug, media.voice.blob, media.voice.type);
      } catch (err) { console.error('box: media upload failed', err); setError(t.mediaFail); setState('write'); return; }
      const sent = await writeLetter(slug, { author, body, seal, photo, voice, spot: t.ny && hang ? spot : null, mood: mood(feel, lang) ? feel : null });
      track('box_letter_sent', { lang, seal, length: body.length, photo: Boolean(photo), voice: Boolean(voice) });
      setMedia({ photo: null, voice: null });
      saveDraft(slug, null); saveAuthor(author); markSent(slug);
      if (t.ny) { const put = { seal, spot: sent.spot ?? null, gift: Boolean(photo || voice) }; setToys((list) => [...list, put]); setHung(put.spot); if (put.spot !== null) setMine((m) => [...m, put]); setHang(false); haptic('success'); }
      setJustSent((n) => n + 1); setBody(''); setFeel(null);
      setState('sent');
      top.current?.scrollIntoView({ behavior: 'smooth' });
    } catch (err) { setError(t.err[err.message] || t.err.network); setState('write'); }
  }
  if (state === 'sent') {
    return (
      <div ref={top}>
        <h1>{t.ny && mine.length ? t.hungTitle : t.sentTitle}</h1><p className="bx-sub">{t.ny && mine.length ? t.hungSub(box.name) : t.sentSub(box.name)}</p>
        <Chest count={box.letters + justSent} drop={justSent && !t.ny ? t.seals[seal] : null} letters={t.ny ? toys : undefined} fresh={hung} tags={(l) => mine.some((m) => m.spot === l.spot && m.seal === l.seal) && t.yours} />
        <Replies slug={slug} box={box} t={t} waiting />
        <section className="bx-card bx-center">
          <h2>{t.wantOwn}</h2>
          <Link className="bx-btn" to={makeOwn} onClick={() => track('box_make_own_click', { place: 'sent' })}>{hasOwn ? t.myBox : t.makeOwn}</Link>
          {!hasOwn && <p className="bx-small">{t.freeNote}</p>}
        </section>
        <Follow lang={lang} place="sent" />
        <button type="button" className="bx-btn2" onClick={() => { setState('write'); top.current?.scrollIntoView(); }}>{t.another}</button>
        <Offer kind={box.group && !t.ny ? 'date' : t.ny ? 'ny' : 'bday'} lang={lang} place="sent" />
      </div>
    );
  }
  if (hang) {
    return (
      <div ref={top}>
        <button type="button" className="bx-back" onClick={toWrite}>← {t.backToLetter}</button>
        <h1>{t.hangTitle}</h1><p className="bx-sub">{t.hangSub(box.name)}</p>
        <Chest letters={[...toys, { seal, spot, gift: Boolean(media.photo || media.voice) }]} fresh={spot} pick={spot} onPick={(i) => { setSpot(i); haptic('light'); }} t={t} />
        {error && <p className="bx-err" role="alert">{error}</p>}
        <button type="button" className="bx-btn" disabled={state === 'busy'} onClick={submit}>{state === 'busy' ? t.hanging : t.hangBtn}</button>
        <p className="bx-small">{t.hangNote}</p>
      </div>
    );
  }
  return (
    <div ref={top}>
      {canGoBack && <button type="button" className="bx-back" onClick={toSent}>← {t.back}</button>}
      <h1>{box.host ? SHOP_TEXTS[lang].guestTitle(box.name) : t.guestTitle(box.name)}</h1><p className="bx-sub">{box.host ? SHOP_TEXTS[lang].guestSub(box.host, box.name, boxDate(box.open_at, lang)) : t.guestSub(box.name)}</p>
      <Chest count={box.letters} letters={t.ny ? toys : undefined} />
      <form onSubmit={submit} className="bx-paper">
        <div className="bx-ideas">{t.ideas.map(([label, start]) => (
          <button key={label} type="button" onClick={() => { setBody((v) => (v.trim() ? `${v.trimEnd()}\n${start}` : start).slice(0, 500)); area.current?.focus(); }}>{label}</button>))}</div>
        <textarea ref={area} value={body} onChange={(e) => setBody(e.target.value)} maxLength={500} rows={6} placeholder={t.bodyPh} aria-label={t.bodyPh} />
        <span className="bx-len">{body.trim() && `${t.draftSaved} · `}{body.length}/500</span>
        <label className="bx-label" htmlFor="bx-from">{t.from}</label>
        <input id="bx-from" value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={30} placeholder={t.fromPh} autoComplete="given-name" />
        <fieldset><legend className="bx-label">{t.ny ? t.chooseToy : t.chooseSeal}</legend>
          <div className="bx-seals">{Object.entries(t.seals).map(([id, e]) => <button key={id} type="button" aria-pressed={seal === id} aria-label={t.sealNames[id]} onClick={() => setSeal(id)}>{t.ny ? <span className="bx-toybtn" dangerouslySetInnerHTML={{ __html: toySvg(id) }} /> : e}</button>)}</div>
          {t.ny && <OwnToy value={seal} onChange={setSeal} t={t} />}</fieldset>
        <FeelPicker value={feel} onChange={setFeel} t={t} lang={lang} />
        {box.kit && (t.ny
          ? <fieldset><legend className="bx-label">{t.giftTitle} <small>{t.optional}</small></legend><p className="bx-fieldnote">{t.giftNote}</p><MediaPicker value={media} onChange={setMedia} t={t} /></fieldset>
          : <MediaPicker value={media} onChange={setMedia} t={t} />)}
        {error && <p className="bx-err" role="alert">{error}</p>}
        <button className="bx-btn" disabled={state === 'busy'}>{state === 'busy' ? t.sealing : t.ny && free(toys) >= 0 ? t.toTree : t.seal}</button>
        {!t.ny && <p className="bx-small">{t.cantEdit}</p>}
      </form>
      <Link className="bx-btn2" to={makeOwn} onClick={() => track('box_make_own_click', { place: 'write' })}>{hasOwn ? t.myBox : t.makeOwn}</Link>
    </div>
  );
}

/** Шкатулка этого человека, но браузер о ней знает не всё: соединить с Telegram */
function JoinCard({ t, lost }) {
  return (
    <section className="bx-card bx-tgcard">
      <h2>{lost ? t.lostTitle : t.joinTitle}</h2><p>{lost ? t.lostText : t.joinText}</p>
      <a className="bx-btn bx-btn-tg" href={deviceBotUrl()} target="_blank" rel="noreferrer" onClick={() => { deviceAsked(); track('box_join_click', { lost: Boolean(lost) }); }}>{t.joinBtn}</a>
    </section>
  );
}

export function BoxPage() {
  const { slug } = useParams();
  const boxKey = getBoxKey(slug);
  const [data, setData] = useState({ status: 'loading' });
  const [lang, setLang] = useBoxLang(data.box?.lang);
  const { kind, open_at: openAt } = data.box || {};
  const t = useMemo(() => boxTexts(lang, kind, openAt), [lang, kind, openAt]);
  const back = useBack(slug);

  const navigate = useNavigate();
  const reload = useCallback(async () => {
    try {
      const key = getBoxKey(slug); // читаем каждый раз: после соединения с Telegram ключ новый
      const own = key ? await getOwnerBox(slug, key) : null;
      const box = own || await getBox(slug);
      if (box?.moved) { navigate(`/b/${box.moved}${window.location.search}`, { replace: true }); return; }
      if (!box) forgetBox(slug);
      setData(box ? { status: 'ok', box, owner: Boolean(own), lost: Boolean(key && !own) } : { status: 'missing' });
    } catch (e) {
      console.error('box: load failed', e);
      setData((d) => (d.status === 'ok' ? d : { status: 'error' }));
    }
  }, [slug, navigate]);
  // Сайт и Telegram держим вместе: при открытии и когда человек вернулся из бота
  useEffect(() => {
    let live = true;
    const sync = async (force) => { if (canSync() && await syncTelegramBox(force) && live) reload(); };
    sync(false);
    const onShow = () => { if (!document.hidden) sync(true); };
    document.addEventListener('visibilitychange', onShow);
    return () => { live = false; document.removeEventListener('visibilitychange', onShow); };
  }, [reload]);
  useEffect(() => { setData({ status: 'loading' }); reload(); }, [reload]);
  useEffect(() => { if (data.status === 'ok') track('box_view', { owner: data.owner, opened: data.box.opened }); }, [data.status, data.owner, data.box?.opened]);

  return (
    <Page lang={lang} setLang={setLang} back={back} group={data.box?.group} party={!t.ny} theme={data.box?.theme} home={data.status === 'missing' || Boolean(data.owner)}>
      {data.status === 'loading' && <p className="bx-sub" role="status">{t.loading}</p>}
      {data.status === 'error' && <><p className="bx-sub" role="alert">{t.err.network}</p><button type="button" className="bx-btn" onClick={reload}>{t.retry}</button></>}
      {data.status === 'missing' && <><h1>{t.notFound}</h1><p className="bx-sub">{t.err.not_found}</p><Chest count={0} /><Link className="bx-btn" to="/box">{t.makeOwn}</Link></>}
      {data.status === 'ok' && (data.owner
        ? <OwnerView slug={slug} boxKey={boxKey} box={data.box} reload={reload} t={t} lang={lang} />
        : <>{data.lost && !data.box.host && <JoinCard t={t} lost />}<GuestView key={slug} slug={slug} box={data.box} t={t} lang={lang} /></>)}
    </Page>
  );
}
