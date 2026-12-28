/**
 * © 2026 Senti. Все права защищены.
 *
 * Дата и время на одном экране получателя — раньше были два отдельных
 * шага (DateScreen + TimeScreen), теперь пользователь заполняет их
 * вместе и продолжает одним нажатием.
 */

import { useState } from 'react';
import { motion } from 'framer-motion';
import SmartMedia from '../ui/SmartMedia.jsx';
import { QuestionCardFrame } from './questionCardShapes.jsx';
import { useTranslation } from 'react-i18next';
import { humanDate } from '../../lib/humanDate.js';

export default function DateTimeScreen({ title, buttonText, mode = 'recipient_picks', fixedDate, fixedTime, mediaUrl, tokens, onContinue, cardShape = 'classic' }) {
  const { t, i18n } = useTranslation();
  const [selectedDate, setSelectedDate] = useState(fixedDate || '');
  const [selectedTime, setSelectedTime] = useState(fixedTime || '');
  const canContinue = mode === 'creator_sets' ? true : Boolean(selectedDate) && Boolean(selectedTime);
  // Нативные date/time-инпуты рисуют плейсхолдер и иконку календаря по
  // системной цветовой схеме браузера, а не по нашему CSS color — без
  // явного color-scheme на тёмной карточке (Dark Romance) получается
  // тёмное на тёмном, и поле выглядит пустым/невидимым, пока не выбрано значение.
  const isDarkTemplate = tokens.card !== '#FFFFFF';

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
    <QuestionCardFrame shape={cardShape} tokens={tokens} mediaUrl={cardShape === 'polaroid' ? mediaUrl : undefined}>
      {/* В "полароиде" фото уже показывает сама рамка карточки — не дублируем */}
      {cardShape !== 'polaroid' && (mediaUrl ? (
        <SmartMedia
          src={mediaUrl}
          objectFit="cover" objectPosition="center"
          style={{ width: 128, height: 128, borderRadius: 12, margin: '0 auto 16px', display: 'block' }}
        />
      ) : (
        <div style={{ fontSize: 40, marginBottom: 12 }}>🗓️</div>
      ))}
      <h1 style={{ fontFamily: tokens.fontDisplay, color: tokens.ink, fontSize: 22, fontWeight: 700, marginBottom: 8 }}>
        {title || t('screens.dateTitle')}
      </h1>

      {mode === 'creator_sets' ? (
        <p style={{ color: tokens.berry, fontFamily: tokens.fontUI, fontSize: 20, fontWeight: 700, margin: '16px 0 24px' }}>
          {humanDate(fixedDate, i18n.language) || t('screens.dateLabel')}{fixedDate && fixedTime ? ' · ' : ''}{fixedTime || (fixedDate ? '' : t('screens.dateNotChosen'))}
        </p>
      ) : (
        <div style={{ display: 'flex', gap: 10, margin: '16px 0 24px' }}>
          <input
            type="date"
            aria-label={t('screens.dateLabel')}
            min={new Date(Date.now() + 5 * 3600e3).toISOString().slice(0, 10)}
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            style={{
              flex: 1, minWidth: 0,
              padding: '12px 10px', borderRadius: 6,
              border: `1.5px solid ${tokens.ink}20`,
              fontFamily: tokens.fontUI, fontSize: 14,
              color: tokens.ink, background: tokens.bg || '#fff',
              colorScheme: isDarkTemplate ? 'dark' : 'light',
            }}
          />
          <input
            type="time"
            value={selectedTime}
            onChange={(e) => setSelectedTime(e.target.value)}
            style={{
              flex: 1, minWidth: 0,
              padding: '12px 10px', borderRadius: 6,
              border: `1.5px solid ${tokens.ink}20`,
              fontFamily: tokens.fontUI, fontSize: 14,
              color: tokens.ink, background: tokens.bg || '#fff',
              colorScheme: isDarkTemplate ? 'dark' : 'light',
            }}
          />
        </div>
      )}

      <motion.button
        whileHover={{ scale: 1.03 }}
        whileTap={{ scale: 0.97 }}
        type="button"
        disabled={!canContinue}
        onClick={() => onContinue({
          date: mode === 'creator_sets' ? fixedDate : selectedDate,
          time: mode === 'creator_sets' ? fixedTime : selectedTime,
        })}
        style={{
          background: `linear-gradient(135deg, ${tokens.berry}, ${tokens.amber || tokens.berry})`, color: '#fff',
          padding: '15px 30px', borderRadius: 100,
          fontFamily: tokens.fontUI, fontWeight: 700, fontSize: 15,
          border: 'none', cursor: canContinue ? 'pointer' : 'not-allowed',
          opacity: canContinue ? 1 : 0.4,
          boxShadow: canContinue ? `0 14px 30px -8px ${tokens.berry}60` : 'none',
        }}
      >
        {String(buttonText || '').trim() || t('screens.dateContinue')}
      </motion.button>
    </QuestionCardFrame>
    </motion.div>
  );
}
