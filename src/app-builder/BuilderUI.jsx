/**
 * © 2026 Senti. Все права защищены.
 * Shared design tokens and reusable UI components for the builder.
 */

import { forwardRef, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import SmartMedia from '../components/ui/SmartMedia.jsx';
import { loadGifCategoriesCached, categoryLabel } from '../lib/mediaLibrary.js';

// Design tokens matching onlyteplo.ru design system
export const T = {
  pink: '#DB2B66',
  pinkLight: '#fff5f8',
  pinkBorder: '#fbcadb',
  pinkMid: '#fbd6e4',
  dark: '#222222',
  darkPurple: '#2D1926',
  muted: '#6E6169',
  bg: '#fdffff',
  sectionBg: '#e8f0fb',
  card: '#ffffff',
  font: "'Comfortaa', sans-serif",
};

// Единый тёплый декор для фона страниц (как на главной и на экране выбора
// пола в конструкторе) — размытые розовые пятна + плавающие сердечко и
// искорка. Фиксируется к вьюпорту, поэтому виден одинаково при любой
// прокрутке длинной страницы. Использование: положить первым элементом
// внутри position:relative обёртки страницы, а сам контент — со своим
// position:relative, zIndex:1, чтобы быть поверх декора.
export function DecorativeBlobs() {
  return (
    <div style={{ position: 'fixed', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: 0 }}>
      <div style={{ position: 'absolute', top: -70, left: -70, width: 220, height: 220, borderRadius: '50%', background: T.pinkMid, opacity: 0.5, filter: 'blur(2px)' }} />
      <div style={{ position: 'absolute', top: 60, right: -60, width: 160, height: 160, borderRadius: '50%', background: T.pinkMid, opacity: 0.4, filter: 'blur(2px)' }} />
      <div style={{ position: 'absolute', bottom: -50, left: '10%', width: 140, height: 140, borderRadius: '50%', background: T.pinkBorder, opacity: 0.35 }} />
      <div style={{ position: 'absolute', bottom: '20%', right: '6%', width: 90, height: 90, borderRadius: '50%', background: T.pinkMid, opacity: 0.3 }} />
      <motion.span
        className="hidden md:block"
        initial={{ y: 0 }} animate={{ y: [0, -10, 0] }} transition={{ duration: 3.5, repeat: Infinity, ease: 'easeInOut' }}
        style={{ position: 'absolute', top: '14%', left: '7%', fontSize: 26, opacity: 0.5 }}
      >💗</motion.span>
      <motion.span
        initial={{ y: 0 }} animate={{ y: [0, 12, 0] }} transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut', delay: 0.5 }}
        style={{ position: 'absolute', bottom: '16%', right: '7%', fontSize: 22, opacity: 0.45 }}
      >✨</motion.span>
    </div>
  );
}

// SectionCard: light-blue card with №N badge top-right
export function SectionCard({ number, title, children }) {
  return (
    <div style={{
      background: T.sectionBg,
      borderRadius: 20,
      padding: '20px 16px 16px',
      marginBottom: 16,
      position: 'relative',
    }}>
      {/* №N badge top-right */}
      <div style={{
        position: 'absolute',
        top: 12,
        right: 14,
        background: T.pinkMid,
        borderRadius: 10,
        padding: '2px 8px',
        fontSize: 11,
        fontFamily: T.font,
        fontWeight: 700,
        color: T.darkPurple,
      }}>
        №{number}
      </div>
      {title && (
        <p style={{
          fontFamily: T.font,
          fontWeight: 700,
          fontSize: 14,
          color: T.darkPurple,
          marginBottom: 14,
          paddingRight: 40,
        }}>
          {title}
        </p>
      )}
      {children}
    </div>
  );
}

// FieldLabel: muted label above a field
export function FieldLabel({ children, style }) {
  return (
    <p style={{
      fontSize: 13,
      color: T.muted,
      marginBottom: 6,
      fontFamily: T.font,
      ...style,
    }}>
      {children}
    </p>
  );
}

// Inp: styled input
export const Inp = forwardRef(function Inp({ style, ...props }, ref) {
  return (
    <input
      ref={ref}
      style={{
        background: '#ffffff',
        borderRadius: 12,
        border: '1px solid #e0e0e0',
        fontFamily: T.font,
        fontSize: 14,
        color: T.dark,
        padding: '12px 14px',
        width: '100%',
        boxSizing: 'border-box',
        outline: 'none',
        ...style,
      }}
      {...props}
    />
  );
});

// TxtArea: styled textarea
export const TxtArea = forwardRef(function TxtArea({ style, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      style={{
        background: '#ffffff',
        borderRadius: 12,
        border: '1px solid #e0e0e0',
        fontFamily: T.font,
        fontSize: 14,
        color: T.dark,
        padding: '12px 14px',
        width: '100%',
        boxSizing: 'border-box',
        resize: 'vertical',
        outline: 'none',
        lineHeight: 1.5,
        ...style,
      }}
      {...props}
    />
  );
});

// CharCount: right-aligned "X/300" counter
export function CharCount({ value, max }) {
  const len = (value || '').length;
  return (
    <p style={{
      fontSize: 12,
      color: T.muted,
      textAlign: 'right',
      marginTop: 4,
      fontFamily: T.font,
    }}>
      {len}/{max}
    </p>
  );
}

// CardShapePicker: pick the outer "frame" shape used for every screen of the invitation
export const CARD_SHAPE_OPTIONS = [
  { value: 'classic', labelKey: 'builderUI.cardShapes.classic' },
  { value: 'arch', labelKey: 'builderUI.cardShapes.arch' },
  { value: 'envelope', labelKey: 'builderUI.cardShapes.envelope' },
  { value: 'polaroid', labelKey: 'builderUI.cardShapes.polaroid' },
  { value: 'blob', labelKey: 'builderUI.cardShapes.blob' },
];

function ShapeSwatch({ shape }) {
  const base = {
    width: '100%', height: '100%', background: '#fff',
    boxShadow: '0 3px 8px rgba(45,25,38,0.12)', boxSizing: 'border-box',
  };
  switch (shape) {
    case 'arch':
      return <div style={{ ...base, borderRadius: '46% 46% 8px 8px' }} />;
    case 'envelope':
      return (
        <div style={{ ...base, position: 'relative', borderRadius: 8, overflow: 'hidden' }}>
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '46%', background: `linear-gradient(135deg, ${T.pink}, #ffb27a)`, clipPath: 'polygon(0 0, 100% 0, 50% 100%)' }} />
        </div>
      );
    case 'polaroid':
      return (
        <div style={{ ...base, borderRadius: 3, padding: '10%', boxSizing: 'border-box', transform: 'rotate(-3deg)' }}>
          <div style={{ width: '100%', height: '68%', background: T.pinkLight, borderRadius: 2 }} />
        </div>
      );
    case 'blob':
      return <div style={{ ...base, borderRadius: '42% 58% 62% 38% / 48% 42% 58% 52%' }} />;
    default:
      return <div style={{ ...base, borderRadius: 10 }} />;
  }
}

export function CardShapePicker({ value, onChange }) {
  const { t } = useTranslation();
  return (
    <div style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 2 }}>
      {CARD_SHAPE_OPTIONS.map((opt) => {
        const selected = (value || 'classic') === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            style={{
              flexShrink: 0, width: 68, border: 'none', background: 'none', cursor: 'pointer',
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: 0,
            }}
          >
            <div style={{
              width: 56, height: 56, padding: 6, boxSizing: 'border-box',
              border: selected ? `3px solid ${T.pink}` : '2px solid transparent',
              borderRadius: 14, background: T.sectionBg,
              transform: selected ? 'scale(1.06)' : 'scale(1)',
              boxShadow: selected ? `0 0 0 2px ${T.pink}55, 0 6px 16px ${T.pink}35` : 'none',
              transition: 'transform 0.18s, box-shadow 0.18s, border-color 0.18s',
            }}>
              <ShapeSwatch shape={opt.value} />
            </div>
            <span style={{
              fontFamily: T.font, fontSize: 11, textAlign: 'center', lineHeight: 1.2,
              color: selected ? T.pink : T.muted, fontWeight: selected ? 700 : 500,
            }}>
              {t(opt.labelKey)}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// GifImagePicker: image picker with gif grid and file upload
export function GifImagePicker({
  currentUrl,
  gifs,
  gifsLoading,
  gifsError,
  onSelect,
  onRemove,
  onUploadClick,
  fileInputRef,
}) {
  const { t, i18n } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const [activeCategory, setActiveCategory] = useState('all');
  // Названия категорий задаются в админке сразу на трёх языках и лежат в
  // таблице gif_categories; i18n остаётся запасным вариантом для базовых.
  const [categoryMeta, setCategoryMeta] = useState([]);

  useEffect(() => {
    loadGifCategoriesCached().then(setCategoryMeta).catch(() => setCategoryMeta([]));
  }, []);

  const CATEGORY_LABELS = t('builderUI.gifCategories', { returnObjects: true });
  const lang = (i18n.language || 'ru').slice(0, 2);
  const presentCategories = new Set((gifs || []).map((g) => g.category).filter(Boolean));
  // Порядок берём из админки, а показываем только непустые категории.
  const ordered = categoryMeta.filter((c) => presentCategories.has(c.slug)).map((c) => c.slug);
  const orphans = [...presentCategories].filter((slug) => !categoryMeta.some((c) => c.slug === slug));
  const categories = ['all', ...ordered, ...orphans];

  function labelFor(slug) {
    if (slug === 'all') return CATEGORY_LABELS.all || 'Все';
    const meta = categoryMeta.find((c) => c.slug === slug);
    return meta ? categoryLabel(meta, lang) : (CATEGORY_LABELS[slug] || slug);
  }
  const visibleGifs = activeCategory === 'all' ? (gifs || []) : (gifs || []).filter((g) => g.category === activeCategory);
  const previewGifs = (gifs || []).slice(0, 3);

  return (
    <div>
      {/* Selected image thumbnail */}
      {currentUrl && (
        <div style={{ marginBottom: 12, position: 'relative', display: 'inline-block' }}>
          <SmartMedia
            src={currentUrl}
            alt={t('builderUI.preview')}
            objectFit="cover" objectPosition="top"
            style={{ width: 60, height: 60, borderRadius: 10, display: 'block' }}
          />
          <button
            type="button"
            onClick={onRemove}
            style={{
              position: 'absolute', top: -6, right: -6,
              background: '#C0392B', color: '#fff',
              border: 'none', borderRadius: '50%',
              width: 20, height: 20, cursor: 'pointer',
              fontSize: 11, display: 'flex', alignItems: 'center', justifyContent: 'center',
              lineHeight: 1,
            }}
          >
            ✕
          </button>
        </div>
      )}

      {!expanded ? (
        <>
          {/* Collapsed: 3 thumbnails + "Ещё" button */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
            {previewGifs.map((gif) => {
              const selected = currentUrl === gif.url;
              return (
                <button
                  key={gif.id}
                  type="button"
                  onClick={() => onSelect(gif.url)}
                  style={{
                    width: 80, height: 80, padding: 0,
                    border: selected ? `3px solid ${T.pink}` : '2px solid transparent',
                    borderRadius: 16, overflow: 'visible', cursor: 'pointer',
                    background: '#f0f0f0', flexShrink: 0, position: 'relative',
                    transform: selected ? 'scale(1.08)' : 'scale(1)',
                    boxShadow: selected ? `0 0 0 2px ${T.pink}60, 0 6px 18px ${T.pink}40` : 'none',
                    transition: 'transform 0.18s, box-shadow 0.18s, border-color 0.18s',
                  }}
                >
                  <SmartMedia src={gif.url} alt={gif.title || 'gif'} objectFit="cover" objectPosition="top" style={{ width: '100%', height: '100%', display: 'block', borderRadius: 13 }} />
                  {selected && (
                    <div style={{
                      position: 'absolute', top: -6, right: -6,
                      background: T.pink, color: '#fff', borderRadius: '50%',
                      width: 20, height: 20, fontSize: 11,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontWeight: 700, boxShadow: '0 2px 6px rgba(0,0,0,0.25)',
                    }}>✓</div>
                  )}
                </button>
              );
            })}
            {gifsLoading && previewGifs.length === 0 && (
              <div style={{ width: 80, height: 80, borderRadius: 16, background: '#f0f0f0', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, color: T.muted, flexShrink: 0 }}>
                …
              </div>
            )}
            <button
              type="button"
              onClick={() => setExpanded(true)}
              style={{
                width: 80, height: 80, border: '1.5px solid #e0e0e0', borderRadius: 16,
                background: 'white', cursor: 'pointer', fontSize: 12, color: T.muted,
                fontFamily: T.font, display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexDirection: 'column', gap: 4, flexShrink: 0,
              }}
            >
              <span style={{ fontSize: 20 }}>🖼️</span>
              <span>{t('builderUI.more')}</span>
            </button>
          </div>

          {/* Upload card */}
          <button
            type="button"
            onClick={onUploadClick}
            style={{
              width: '100%', border: '1.5px dashed #e0e0e0', borderRadius: 12,
              background: 'white', cursor: 'pointer', padding: '12px 14px',
              display: 'flex', alignItems: 'center', gap: 10, boxSizing: 'border-box',
            }}
          >
            <span style={{ fontSize: 20 }}>📁</span>
            <div style={{ textAlign: 'left' }}>
              <p style={{ fontFamily: T.font, fontSize: 14, color: T.dark, margin: 0 }}>{t('builderUI.uploadOwnFile')}</p>
              <p style={{ fontFamily: T.font, fontSize: 12, color: T.muted, margin: 0 }}>{t('builderUI.photoUpTo10')}</p>
            </div>
          </button>
          <p style={{ fontFamily: T.font, fontSize: 11.5, color: T.muted, margin: '6px 2px 0', lineHeight: 1.4 }}>
            {t('builderUI.telegramStickerHint')}
          </p>
        </>
      ) : (
        <>
          {/* Expanded: category filter + full grid */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                style={{
                  padding: '5px 12px', borderRadius: 20, fontSize: 12,
                  border: `1.5px solid ${activeCategory === cat ? T.pink : '#e0e0e0'}`,
                  background: activeCategory === cat ? T.pink : 'white',
                  color: activeCategory === cat ? '#fff' : T.dark,
                  fontFamily: T.font, cursor: 'pointer',
                }}
              >
                {labelFor(cat)}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setExpanded(false)}
              style={{
                padding: '5px 12px', borderRadius: 20, fontSize: 12,
                border: '1.5px solid #e0e0e0', background: 'white',
                color: T.muted, fontFamily: T.font, cursor: 'pointer',
              }}
            >
              {t('builderUI.hide')}
            </button>
          </div>

          {gifsLoading && (
            <p style={{ fontSize: 12, color: T.muted, marginBottom: 8 }}>{t('builderUI.loadingGifs')}</p>
          )}
          {gifsError && (
            <p style={{ color: '#C0392B', fontSize: 12, marginBottom: 8 }}>{gifsError}</p>
          )}
          {!gifsLoading && !gifsError && visibleGifs.length === 0 && (
            <p style={{ fontSize: 12, color: T.muted, marginBottom: 8 }}>{t('builderUI.noGifsYet')}</p>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 10 }}>
            {visibleGifs.map((gif) => {
              const selected = currentUrl === gif.url;
              return (
                <button
                  key={gif.id}
                  type="button"
                  onClick={() => { onSelect(gif.url); setExpanded(false); }}
                  style={{
                    padding: 0,
                    border: selected ? `3px solid ${T.pink}` : '2px solid transparent',
                    borderRadius: 12, overflow: 'visible', cursor: 'pointer',
                    background: 'none', aspectRatio: '1', position: 'relative',
                    transform: selected ? 'scale(1.06)' : 'scale(1)',
                    boxShadow: selected ? `0 0 0 2px ${T.pink}55, 0 4px 14px ${T.pink}35` : 'none',
                    transition: 'transform 0.18s, box-shadow 0.18s',
                  }}
                >
                  <SmartMedia src={gif.url} alt={gif.title || 'gif'} objectFit="cover" objectPosition="top" style={{ width: '100%', height: '100%', display: 'block', borderRadius: 9 }} />
                  {selected && (
                    <div style={{
                      position: 'absolute', top: -6, right: -6,
                      background: T.pink, color: '#fff', borderRadius: '50%',
                      width: 18, height: 18, fontSize: 10,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontWeight: 700, boxShadow: '0 2px 5px rgba(0,0,0,0.25)',
                    }}>✓</div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Upload card in expanded view */}
          <button
            type="button"
            onClick={onUploadClick}
            style={{
              width: '100%', border: '1.5px dashed #e0e0e0', borderRadius: 12,
              background: 'white', cursor: 'pointer', padding: '12px 14px',
              display: 'flex', alignItems: 'center', gap: 10, boxSizing: 'border-box',
            }}
          >
            <span style={{ fontSize: 20 }}>📁</span>
            <div style={{ textAlign: 'left' }}>
              <p style={{ fontFamily: T.font, fontSize: 14, color: T.dark, margin: 0 }}>{t('builderUI.uploadOwnFile')}</p>
              <p style={{ fontFamily: T.font, fontSize: 12, color: T.muted, margin: 0 }}>{t('builderUI.photoUpTo10')}</p>
            </div>
          </button>
          <p style={{ fontFamily: T.font, fontSize: 11.5, color: T.muted, margin: '6px 2px 0', lineHeight: 1.4 }}>
            {t('builderUI.telegramStickerHint')}
          </p>
        </>
      )}
    </div>
  );
}

/**
 * Тексты кнопок свёрнуты в одну строку «+ Кнопка: «…» — изменить»: их почти
 * никто не меняет, а открытые поля удлиняют каждый шаг. В свёрнутой строке
 * видно, что сейчас написано на кнопке, — превью не застанет врасплох.
 * fields: [{ label, value, fallback, onChange, placeholder }]
 */
export function ButtonTextEditor({ fields, hint, style }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const shown = fields.map((f) => `«${String(f.value || '').trim() || f.fallback || ''}»`).join(' / ');
  return (
    <div style={{ marginTop: 14, ...style }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        style={{
          display: 'block', width: '100%', textAlign: 'left', padding: 0, border: 'none', background: 'none',
          cursor: 'pointer', fontFamily: T.font, fontSize: 13, lineHeight: 1.45, color: T.muted,
        }}
      >
        <span style={{ color: T.pink, fontWeight: 700 }}>{open ? '−' : '+'} </span>
        {fields.length > 1 ? t('builderUI.buttonsSummary') : t('builderUI.buttonSummary')}: <span style={{ color: T.darkPurple, fontWeight: 600 }}>{shown}</span>
        {!open && <span style={{ color: T.pink, fontWeight: 700 }}> — {t('builderUI.change')}</span>}
      </button>
      {open && (
        <div style={{ marginTop: 8 }}>
          {fields.map((f, i) => (
            <div key={i} style={{ marginTop: i ? 12 : 0 }}>
              <FieldLabel>{f.label}</FieldLabel>
              <Inp type="text" value={f.value || ''} onChange={(e) => f.onChange(e.target.value)} placeholder={f.placeholder || f.fallback} maxLength={60} />
            </div>
          ))}
          {hint && <p style={{ fontSize: 12, color: T.muted, marginTop: 4, lineHeight: 1.4, fontFamily: T.font }}>{hint}</p>}
        </div>
      )}
    </div>
  );
}
