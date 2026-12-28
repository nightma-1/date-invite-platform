/**
 * © 2026 Senti.
 * Кнопка «Создать ссылку» и список уже созданных в этом браузере писем.
 */
import { useState } from 'react';
import { createLetter, deleteLetter, myLetters } from './letterStore.js';

function problems(letter) {
  const p = [];
  if (!letter.recipientName) p.push('имя получателя');
  if (!letter.senderName) p.push('подпись отправителя');
  if (!letter.letterParagraphs.length) p.push('текст письма');
  if (!letter.photoUrl && !letter.memories.length) p.push('фото');
  return p;
}

function errorText(e) {
  const m = e?.message || '';
  if (m.includes('bad_photo')) return 'Не удалось прочитать фото. Попробуйте JPG или PNG.';
  if (m.includes('too_big')) return 'Письмо слишком тяжёлое. Уберите часть фото.';
  if (m.includes('daily_limit')) return 'На сегодня лимит писем исчерпан. Попробуйте завтра.';
  return 'Не получилось создать ссылку. Проверьте интернет и попробуйте ещё раз.';
}

const canShare = typeof navigator !== 'undefined' && !!navigator.share;

export default function SharePanel({ letter }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [mine, setMine] = useState(myLetters);
  const [copied, setCopied] = useState(null);
  const [confirmId, setConfirmId] = useState(null);

  async function create() {
    const missing = problems(letter);
    if (missing.length) { setError(`Заполните: ${missing.join(', ')}.`); return; }
    setBusy(true); setError('');
    try {
      const item = await createLetter(letter);
      setMine(myLetters().some((x) => x.id === item.id) ? myLetters() : [item, ...mine]);
    } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }

  async function copy(item) {
    try { await navigator.clipboard.writeText(item.url); setCopied(item.id); setTimeout(() => setCopied(null), 1800); }
    catch { setError('Не удалось скопировать. Выделите адрес и скопируйте вручную.'); }
  }

  async function remove(item) {
    if (confirmId !== item.id) { setConfirmId(item.id); return; }
    setConfirmId(null); setError('');
    try { await deleteLetter(item); setMine((l) => l.filter((x) => x.id !== item.id)); }
    catch { setError('Не удалось удалить. Попробуйте ещё раз.'); }
  }

  return (
    <div style={{ marginTop: 12 }}>
      <button type="button" onClick={create} disabled={busy} style={{
        width: '100%', border: 'none', borderRadius: 10, padding: '13px 14px', background: '#d9688b',
        color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer', opacity: busy ? 0.6 : 1,
      }}>
        {busy ? 'Создаю…' : 'Создать ссылку для отправки'}
      </button>
      <p style={{ fontSize: 11, opacity: 0.6, marginTop: 8, lineHeight: 1.5 }}>
        Письмо и фото сохранятся в Senti на 30 дней. Открыть их сможет любой, у кого есть ссылка.
      </p>
      {error && <p role="alert" style={{ fontSize: 12, color: '#ffb3a7', marginTop: 8, lineHeight: 1.5 }}>{error}</p>}

      {mine.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 8 }}>Созданные ссылки</div>
          {mine.map((item) => (
            <div key={item.id} data-letter style={{ background: '#17122b', border: '1px solid #2e2550', borderRadius: 10, padding: 10, marginBottom: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 600 }}>
                {item.name}
                <span style={{ opacity: 0.55, fontWeight: 400 }}> · до {new Date(item.expiresAt).toLocaleDateString('ru', { day: 'numeric', month: 'long' })}</span>
              </div>
              <div style={{ fontSize: 11, opacity: 0.7, wordBreak: 'break-all', margin: '4px 0 8px', userSelect: 'all' }}>{item.url}</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <button type="button" style={small} onClick={() => copy(item)}>{copied === item.id ? 'Скопировано' : 'Скопировать'}</button>
                {canShare && <button type="button" style={small} onClick={() => navigator.share({ url: item.url }).catch(() => {})}>Отправить</button>}
                <a style={{ ...small, textDecoration: 'none' }} href={item.url} target="_blank" rel="noreferrer">Открыть</a>
                <button type="button" style={{ ...small, color: '#ffb3a7' }} onClick={() => remove(item)}>
                  {confirmId === item.id ? 'Точно удалить?' : 'Удалить'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const small = {
  border: '1px solid #3a2f63', borderRadius: 8, padding: '7px 10px', background: 'transparent',
  color: '#e6e2ff', fontSize: 12, fontFamily: 'inherit', cursor: 'pointer',
};
