/**
 * © 2026 Senti.
 * Скрытая тестовая страница фичи galaxy-letter. Не в навигации, не в
 * builder/registry — доступна только тем, кто знает прямой адрес
 * /lab/galaxy-letter. Позволяет прогнать сцену целиком со своими данными
 * перед тем, как решать, подключать ли её к реальному конструктору.
 */
import { useState } from 'react';
import GalaxyLetterScene from './GalaxyLetterScene.jsx';
import { PALETTE_LIST } from './palettes.js';
import SharePanel from './SharePanel.jsx';
import { useTranslation } from 'react-i18next';
import { SUPPORTED_LANGUAGES } from '../../i18n/index.js';

const DEFAULT_PARAGRAPHS = [
  'Я много раз пытался сказать тебе это красиво. Писал, стирал, снова писал.',
  'А потом понял, что мне не хватает одного языка. Моего «люблю» для тебя больше, чем помещается в одно сообщение.',
  'Поэтому я собрал его на всех языках мира. И каждое слово там про тебя.',
];

export default function GalaxyLetterLabPage() {
  const [recipientName, setRecipientName] = useState('');
  // null = «ещё не трогали»: подставляем из имени. Примеры показаны подсказками
  // в полях, а не значениями, иначе чужое имя уедет в настоящее письмо.
  const [headingEdit, setLetterHeading] = useState(null);
  const [paragraphText, setParagraphText] = useState(DEFAULT_PARAGRAPHS.join('\n'));
  const [senderName, setSenderName] = useState('');
  const [captionEdit, setFinalCaption] = useState(null);
  const [finalSubcaption, setFinalSubcaption] = useState('');
  const { i18n } = useTranslation();
  const lang = (i18n.language || 'ru').slice(0, 2);
  const letterHeading = headingEdit ?? (recipientName.trim() ? `${recipientName.trim()}, ${{ ru: 'это тебе', uz: 'bu senga', en: 'this is for you' }[lang] || 'это тебе'}` : '');
  const finalCaption = captionEdit ?? recipientName.trim();
  const [photoUrl, setPhotoUrl] = useState(null);
  const [paletteId, setPaletteId] = useState('senti');
  const [cropZoom, setCropZoom] = useState(1);
  const [cropX, setCropX] = useState(0.5);
  const [cropY, setCropY] = useState(0.42);
  const [answersText, setAnswersText] = useState('');
  const [memories, setMemories] = useState([]);
  const [memoryCaptions, setMemoryCaptions] = useState('');
  const [skyDate, setSkyDate] = useState('');
  const [skyLat, setSkyLat] = useState('39.65');
  const [skyLon, setSkyLon] = useState('66.96');
  const [skyPlace, setSkyPlace] = useState('Самарканд');
  const [runKey, setRunKey] = useState(0);

  function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPhotoUrl(url);
  }

  // Ровно это же уходит получателю, поэтому предпросмотр и письмо не расходятся
  const letter = {
    lang,
    recipientName: recipientName.trim(),
    letterHeading,
    letterParagraphs: paragraphText.split('\n').map((l) => l.trim()).filter(Boolean),
    senderName: senderName.trim(),
    photoUrl,
    finalCaption,
    finalSubcaption,
    paletteId,
    memories: memories.map((url, i) => ({ url, caption: memoryCaptions.split('\n')[i]?.trim() || '' })),
    skyMoment: skyDate ? { date: skyDate, lat: skyLat, lon: skyLon, place: skyPlace } : null,
    answerStars: answersText.split('\n').map((l) => {
      const [label, value] = l.split('|').map((x) => x.trim());
      return value ? { label, value } : null;
    }).filter(Boolean),
    cropZoom,
    cropX,
    cropY,
  };

  return (
    <div style={{ minHeight: '100vh', background: '#0b0818', display: 'flex', flexWrap: 'wrap', gap: 24, padding: 20, fontFamily: '"Manrope", sans-serif' }}>
      <div style={{ width: 'min(320px, 100%)', flexShrink: 0, color: '#e6e2ff' }}>
        <h1 style={{ fontSize: 16, marginBottom: 4 }}>Космическое письмо</h1>
        <p style={{ fontSize: 12, opacity: 0.6, marginBottom: 20 }}>
          Заполните поля, посмотрите письмо в рамке телефона и создайте ссылку для отправки.
        </p>

        <Field label="Язык подсказок в письме">
          <select value={lang} onChange={(e) => i18n.changeLanguage(e.target.value)} style={inputStyle}>
            {SUPPORTED_LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
          </select>
        </Field>
        <Field label="Имя получателя">
          <input value={recipientName} onChange={(e) => setRecipientName(e.target.value)} placeholder="Амира" style={inputStyle} />
        </Field>
        <Field label="Заголовок письма">
          <input value={letterHeading} onChange={(e) => setLetterHeading(e.target.value)} placeholder="Амира, это тебе" style={inputStyle} />
        </Field>
        <Field label="Текст письма (строка = абзац)">
          <textarea value={paragraphText} onChange={(e) => setParagraphText(e.target.value)} rows={6} style={{ ...inputStyle, resize: 'vertical' }} />
        </Field>
        <Field label="Подпись отправителя">
          <input value={senderName} onChange={(e) => setSenderName(e.target.value)} placeholder="Данияр" style={inputStyle} />
        </Field>
        <Field label="Фото для портрета-из-частиц">
          <input type="file" accept="image/*" onChange={handleFile} style={{ fontSize: 12, color: '#cfc9ff' }} />
        </Field>
        <Field label="...или URL фото (для быстрого теста)">
          <input
            placeholder="https://..."
            onBlur={(e) => {
              if (e.target.value.trim()) setPhotoUrl(e.target.value.trim());
            }}
            style={inputStyle}
          />
        </Field>
        <Field label={`Кадр: приближение ${cropZoom.toFixed(2)}x`}>
          <input type="range" min="1" max="3" step="0.05" value={cropZoom}
            onChange={(e) => setCropZoom(+e.target.value)} style={{ width: '100%' }} />
        </Field>
        <Field label={`Кадр: по горизонтали ${cropX.toFixed(2)}`}>
          <input type="range" min="0" max="1" step="0.01" value={cropX}
            onChange={(e) => setCropX(+e.target.value)} style={{ width: '100%' }} />
        </Field>
        <Field label={`Кадр: по вертикали ${cropY.toFixed(2)}`}>
          <input type="range" min="0" max="1" step="0.01" value={cropY}
            onChange={(e) => setCropY(+e.target.value)} style={{ width: '100%' }} />
        </Field>
        <Field label="Созвездие: несколько фото (вместо портрета)">
          <input type="file" accept="image/*" multiple style={{ fontSize: 12, color: '#cfc9ff' }}
            onChange={(e) => setMemories(Array.from(e.target.files || []).slice(0, 7).map((file) => URL.createObjectURL(file)))} />
        </Field>
        <Field label="Подписи к фото (строка = фото)">
          <textarea value={memoryCaptions} onChange={(e) => setMemoryCaptions(e.target.value)} rows={3} placeholder={'первая встреча\nтвой смех\nнаше море'}
            style={{ ...inputStyle, resize: 'vertical' }} />
        </Field>
        <Field label="Звёзды с подписями (метка | значение, необязательно)">
          <textarea value={answersText} onChange={(e) => setAnswersText(e.target.value)} rows={4} placeholder={'дата | 15 ноября\nвремя | 19:00\nместо | кофейня на Регистане'}
            style={{ ...inputStyle, resize: 'vertical' }} />
        </Field>
        <Field label="Звёздная карта: ночь и место (необязательно)">
          <input type="datetime-local" value={skyDate} onChange={(e) => setSkyDate(e.target.value)} style={inputStyle} />
          <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
            <input value={skyLat} onChange={(e) => setSkyLat(e.target.value)} placeholder="широта" style={inputStyle} />
            <input value={skyLon} onChange={(e) => setSkyLon(e.target.value)} placeholder="долгота" style={inputStyle} />
          </div>
          <input value={skyPlace} onChange={(e) => setSkyPlace(e.target.value)} placeholder="место" style={{ ...inputStyle, marginTop: 6 }} />
        </Field>
        <Field label="Палитра космоса">
          <select value={paletteId} onChange={(e) => setPaletteId(e.target.value)} style={inputStyle}>
            {PALETTE_LIST.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
        </Field>
        <Field label="Подпись на портрете">
          <input value={finalCaption} onChange={(e) => setFinalCaption(e.target.value)} placeholder="Амира" style={inputStyle} />
        </Field>
        <Field label="Подпись мельче">
          <input value={finalSubcaption} onChange={(e) => setFinalSubcaption(e.target.value)} placeholder="я люблю тебя очень-очень сильно" style={inputStyle} />
        </Field>

        <button
          type="button"
          onClick={() => setRunKey((k) => k + 1)}
          style={{
            marginTop: 8, width: '100%', border: 'none', borderRadius: 10, padding: '10px 14px',
            background: '#5a3fc0', color: '#fff', fontWeight: 600, cursor: 'pointer',
          }}
        >
          ▶ Посмотреть сначала
        </button>

        <SharePanel letter={letter} />

        {!photoUrl && (
          <p style={{ fontSize: 11, color: '#f5c768', marginTop: 12, lineHeight: 1.5 }}>
            Без фото финальная сцена не соберёт частицы — загрузите любую фотографию. До создания ссылки она остаётся в вашем браузере.
          </p>
        )}
      </div>

      <div style={{
        width: 'min(375px, 100%)', height: 760, borderRadius: 36, overflow: 'hidden',
        boxShadow: '0 0 0 10px #1a1430, 0 30px 80px -20px rgba(0,0,0,0.7)',
        position: 'sticky', top: 20, alignSelf: 'flex-start', flexShrink: 0,
      }}>
        <GalaxyLetterScene
          key={runKey}
          {...letter}
          onRestartRequest={() => setRunKey((k) => k + 1)}
        />
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label style={{ display: 'block', marginBottom: 14 }}>
      <div style={{ fontSize: 11, opacity: 0.6, marginBottom: 5 }}>{label}</div>
      {children}
    </label>
  );
}

const inputStyle = {
  width: '100%', background: '#17122b', border: '1px solid #2e2550', borderRadius: 8,
  padding: '8px 10px', color: '#e6e2ff', fontSize: 13, fontFamily: 'inherit', boxSizing: 'border-box',
};
