/**
 * © 2026 Senti. Все права защищены.
 * Шкатулка: ответы на письма, фото и голос, мостик к приглашениям, список своих шкатулок.
 */

import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { track } from '../lib/analytics.js';
import { INVITATION_PRICE } from '../lib/promo.js';
import { BIRTHDAY_PRICE } from '../lib/occasions.js';
import { getBox, isBoxSeason, getBoxKey, letterStatus, listMyBoxes, myLetters, replyBotUrl } from '../lib/newyearBox.js';
import { getInitData } from '../lib/telegramMiniApp.js';
import { DeleteBox } from './DeleteBox.jsx';
import { boxDate } from './boxTexts.js';

/** После писем: приглашение или поздравление, цены видны сразу */
export function Bridge({ t, place }) {
  const rows = [['💌', t.bridgeDate, INVITATION_PRICE, '/builder'], ['🎂', t.bridgeBday, BIRTHDAY_PRICE, '/builder/occasion?scn=bday']];
  return (
    <section className="bx-card bx-bridge">
      <h2>{t.bridgeTitle}</h2>{place === 'owner' && <p>{t.bridgeSub}</p>}
      {rows.map(([icon, label, price, to]) => (
        <Link key={to} to={to} onClick={() => track('box_bridge_click', { to, place })}><span aria-hidden="true">{icon}</span><b>{label}</b><em>{t.sum(price)}</em></Link>
      ))}
    </section>
  );
}

export function ReplyForm({ t, onSend }) {
  const [text, setText] = useState('');
  const [state, setState] = useState('');
  async function submit(e) {
    e.preventDefault();
    if (!text.trim()) return;
    setState('busy');
    try { await onSend(text.trim()); } catch (err) { setState(t.err[err.message] || t.err.network); }
  }
  return (
    <form className="bx-reply" onSubmit={submit}>
      <label className="bx-label" htmlFor="bx-r">{t.replyTitle}</label>
      <textarea id="bx-r" rows={2} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} placeholder={t.replyPh} />
      {state && state !== 'busy' && <p className="bx-err" role="alert">{state}</p>}
      <button className="bx-btn" disabled={state === 'busy' || !text.trim()}>{t.replySend}</button>
      <p className="bx-small">{t.replyNote}</p>
    </form>
  );
}

/** Для автора письма: ответ хозяина или предложение узнать о нём в Telegram */
export function Replies({ slug, box, t, waiting, offer = null }) {
  const [list, setList] = useState([]);
  useEffect(() => {
    let live = true;
    Promise.all(myLetters(slug).map((l) => letterStatus(l).then((s) => s && { ...s, key: l.key }).catch(() => null))).then((r) => { if (live) setList(r.filter(Boolean)); });
    return () => { live = false; };
  }, [slug, box.letters]);
  if (!list.length) return null;
  const answered = list.filter((l) => l.reply);
  const last = list[list.length - 1];
  const linked = last.telegram || Boolean(getInitData());
  return (
    <>
      {answered.map((l) => <section key={l.id} className="bx-paper bx-answer"><b>{t.replyFrom(l.name)}</b><p>{l.reply}</p></section>)}
      {answered.length > 0 && offer}
      {!last.reply && (
        <section className="bx-card bx-center">
          {waiting ? <h2>{t.replyWait}</h2> : <p>{t.replyOpened(last.name)}</p>}
          {linked ? <p className="bx-small">{t.replyWaitOn}</p> : <a className="bx-btn2" href={replyBotUrl(last)} target="_blank" rel="noreferrer" onClick={() => track('box_reply_wait', {})}>{t.replyWaitBtn}</a>}
        </section>
      )}
    </>
  );
}

export function MyBoxes({ slug, t, lang, kind }) {
  const [list, setList] = useState([]);
  // На каждый праздник своя шкатулка одна: вторую не предлагаем
  const taken = (k) => k !== 'group' && (k === kind || list.some((b) => b.kind === k && !b.group && !b.host && !b.opened));
  useEffect(() => {
    let live = true;
    listMyBoxes(slug).then((r) => { if (live) setList(r); }).catch(() => null);
    return () => { live = false; };
  }, [slug]);
  return (
    <section className="bx-more">
      {list.length > 0 && <><h2>{t.myBoxes}</h2><ul>{list.map((b) => <li key={b.slug}><Link to={`/b/${b.slug}`}><b>{b.group ? `${b.name} · ${b.group.name}` : b.name}</b><span>{boxDate(b.open_at, lang)} · {t.letters(b.letters)}</span></Link>{!b.host && <DeleteBox small slug={b.slug} boxKey={getBoxKey(b.slug)} box={b} t={t} lang={lang} onDone={() => setList((v) => v.filter((x) => x.slug !== b.slug))} />}</li>)}</ul></>}
      <h2>{t.newFor}</h2>
      <div className="bx-tabs">{['ny', 'bday', 'group'].filter((k) => (k !== 'ny' || isBoxSeason()) && !taken(k)).map((k) => <Link key={k} to={`/box?kind=${k}`}>{t.kinds[k]}</Link>)}</div>
    </section>
  );
}

export function LetterMedia({ load, t }) {
  const [media, setMedia] = useState(null);
  const [failed, setFailed] = useState(false);
  const loader = useRef(load);
  useEffect(() => { let live = true; loader.current().then((m) => { if (live) setMedia(m); }).catch((e) => { console.error('box: media failed', e); if (live) setFailed(true); }); return () => { live = false; }; }, []);
  if (failed) return <p className="bx-err" role="alert">{t.mediaErr}</p>;
  if (!media) return <p className="bx-small" role="status">{t.mediaLoading}</p>;
  return <div className="bx-media">{media.photo && <img src={media.photo} alt={t.photo} />}{media.voice && <audio controls src={media.voice} aria-label={t.voice} />}</div>;
}

// ── Фото и голос при написании ────────────────────────────────────────────

/** Уменьшаем до 1400 px и пересохраняем: заодно пропадают координаты съёмки */
async function shrinkPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; img.src = url; });
    const k = Math.min(1, 1400 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((resolve, reject) => { c.toBlob((b) => (b ? resolve(b) : reject(new Error('canvas'))), 'image/jpeg', 0.82); });
  } finally { URL.revokeObjectURL(url); }
}

const MAX_SEC = 60;
// mp4 слушается и на айфоне, и на андроиде, поэтому он первый
const voiceType = () => ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((m) => window.MediaRecorder?.isTypeSupported?.(m));
const canRecord = () => Boolean(navigator.mediaDevices?.getUserMedia && voiceType());

export function MediaPicker({ value, onChange, t }) {
  const [sec, setSec] = useState(null); // null — не пишем
  const [note, setNote] = useState('');
  const rec = useRef(null);
  const input = useRef(null);
  const alive = useRef(true);
  const latest = useRef(value);
  useEffect(() => { latest.current = value; });
  useEffect(() => { alive.current = true; return () => { alive.current = false; if (rec.current?.state === 'recording') rec.current.stop(); }; }, []);
  useEffect(() => {
    if (sec === null) return undefined;
    if (sec >= MAX_SEC) { rec.current?.stop(); return undefined; }
    const id = setTimeout(() => setSec((s) => (s === null ? s : s + 1)), 1000);
    return () => clearTimeout(id);
  }, [sec]);
  const put = (part) => onChange({ ...latest.current, ...part });
  const drop = (k) => { URL.revokeObjectURL(value[k].url); put({ [k]: null }); };

  async function pick(e) {
    const file = e.target.files?.[0]; e.target.value = '';
    if (!file) return;
    setNote('');
    try { const blob = await shrinkPhoto(file); put({ photo: { blob, url: URL.createObjectURL(blob) } }); } catch (err) { console.error('box: photo failed', err); setNote(t.badPhoto); }
  }
  async function record() {
    setNote('');
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (err) { console.error('box: mic', err); setNote(t.micOff); return; }
    if (!alive.current) { stream.getTracks().forEach((x) => x.stop()); return; }
    const mimeType = voiceType(); const chunks = [];
    const r = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 48000 });
    rec.current = r;
    r.ondataavailable = (ev) => { if (ev.data.size) chunks.push(ev.data); };
    r.onstop = () => {
      stream.getTracks().forEach((x) => x.stop());
      if (!alive.current) return;
      setSec(null);
      const mp4 = mimeType.includes('mp4');
      const blob = new Blob(chunks, { type: mp4 ? 'audio/mp4' : 'audio/webm' });
      if (blob.size) put({ voice: { blob, url: URL.createObjectURL(blob), type: mp4 ? 'm4a' : 'webm' } });
    };
    r.start(); setSec(0);
  }
  return (
    <div className="bx-attach">
      <input ref={input} type="file" accept="image/*" hidden onChange={pick} />
      <div>
        {!value.photo && <button type="button" onClick={() => input.current.click()}>📷 {t.photo}</button>}
        {!value.voice && canRecord() && (sec === null
          ? <button type="button" onClick={record}>🎤 {t.voice}</button>
          : <button type="button" className="is-rec" onClick={() => rec.current.stop()}>{t.voiceStop(`0:${String(sec).padStart(2, '0')}`)}</button>)}
      </div>
      {value.photo && <figure><img src={value.photo.url} alt={t.photo} /><button type="button" onClick={() => drop('photo')}>{t.removeMedia}</button></figure>}
      {value.voice && <figure><audio controls src={value.voice.url} aria-label={t.voice} /><button type="button" onClick={() => drop('voice')}>{t.removeMedia}</button></figure>}
      {note && <p className="bx-err" role="alert">{note}</p>}
    </div>
  );
}
