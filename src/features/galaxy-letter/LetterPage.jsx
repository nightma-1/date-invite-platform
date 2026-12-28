/**
 * © 2026 Senti.
 * То, что видит получатель по личной ссылке /letter/:id — только само
 * письмо на весь экран, без настроек.
 */
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import GalaxyLetterScene from './GalaxyLetterScene.jsx';
import { readLetter } from './letterStore.js';

const NOTE = {
  ru: { gone: 'Это письмо уже недоступно', goneSub: 'Возможно, срок ссылки истёк или письмо удалили.', fail: 'Не получилось открыть письмо', retry: 'Попробовать ещё раз', title: 'Тебе письмо' },
  uz: { gone: 'Bu xat endi mavjud emas', goneSub: 'Havola muddati tugagan yoki xat oʻchirilgan boʻlishi mumkin.', fail: 'Xatni ochib boʻlmadi', retry: 'Qayta urinish', title: 'Senga xat bor' },
  en: { gone: 'This letter is no longer available', goneSub: 'The link may have expired, or the letter was deleted.', fail: 'Could not open the letter', retry: 'Try again', title: 'A letter for you' },
};

export default function LetterPage() {
  const { id } = useParams();
  const { i18n } = useTranslation();
  const [state, setState] = useState({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [runKey, setRunKey] = useState(0);
  const n = NOTE[(i18n.language || 'ru').slice(0, 2)] || NOTE.ru;

  useEffect(() => {
    let alive = true;
    setState({ status: 'loading' });
    readLetter(id).then(async (letter) => {
      // подписи сцены — на языке письма, а не телефона получателя
      if (letter?.lang) await i18n.changeLanguage(letter.lang);
      if (alive) setState(letter ? { status: 'ok', letter } : { status: 'gone' });
    }).catch(() => alive && setState({ status: 'fail' }));
    return () => { alive = false; };
  }, [id, attempt, i18n]);

  useEffect(() => {
    document.title = n.title;
    const meta = document.createElement('meta');
    meta.name = 'robots'; meta.content = 'noindex';
    document.head.appendChild(meta);
    return () => meta.remove();
  }, [n.title]);

  const { status, letter } = state;
  return (
    <div style={{ position: 'fixed', inset: 0, background: '#120a10' }}>
      {status === 'ok' && (
        <GalaxyLetterScene key={runKey} {...letter} onRestartRequest={() => setRunKey((k) => k + 1)} />
      )}
      {(status === 'gone' || status === 'fail') && (
        <div style={{
          height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          gap: 12, padding: 24, textAlign: 'center', color: '#f6e6ec', fontFamily: '"Manrope", sans-serif',
        }}>
          <div style={{ fontSize: 20, fontWeight: 600 }}>{status === 'gone' ? n.gone : n.fail}</div>
          {status === 'gone' && <div style={{ fontSize: 14, opacity: 0.7 }}>{n.goneSub}</div>}
          {status === 'fail' && (
            <button type="button" onClick={() => setAttempt((a) => a + 1)} style={{
              border: 'none', borderRadius: 999, padding: '12px 26px', background: '#d9688b', color: '#fff',
              fontWeight: 700, fontSize: 14, cursor: 'pointer',
            }}>{n.retry}</button>
          )}
        </div>
      )}
    </div>
  );
}
