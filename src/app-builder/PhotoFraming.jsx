/**
 * © 2026 Senti. Все права защищены.
 * Кадрирование фото: сдвинуть пальцем, приблизить ползунком. Файл не режем,
 * храним только точку и масштаб: { x, y } в процентах, z от 1 до 3. Тот же
 * расчёт стоит в public/occasion.html (mediaEl), поэтому кадр совпадает.
 */
import { useRef, useState } from 'react';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function framingStyle(p) {
  const x = p.x ?? 50; const y = p.y ?? 50; const z = p.z ?? 1;
  return { objectFit: 'cover', objectPosition: `${x}% ${y}%`, transform: z > 1 ? `scale(${z})` : undefined, transformOrigin: `${x}% ${y}%` };
}

export default function PhotoFraming({ photo, isVideo, aspect = '5 / 4', t, colors, onChange, children }) {
  const box = useRef(null);
  const drag = useRef(null);
  const [size, setSize] = useState(null); // настоящие размеры фото
  const cur = { x: photo.x ?? 50, y: photo.y ?? 50, z: photo.z ?? 1 };

  // На сколько пикселей фото выходит за рамку: столько его и можно двигать
  function overflow() {
    const r = box.current.getBoundingClientRect();
    if (!size) return { x: 0, y: 0 };
    const k = Math.max(r.width / size.w, r.height / size.h) * cur.z;
    return { x: Math.max(0, size.w * k - r.width), y: Math.max(0, size.h * k - r.height) };
  }
  function move(dx, dy, from) {
    const o = overflow();
    onChange({ x: o.x ? Math.round(clamp(from.x - (dx / o.x) * 100, 0, 100) * 10) / 10 : from.x, y: o.y ? Math.round(clamp(from.y - (dy / o.y) * 100, 0, 100) * 10) / 10 : from.y });
  }
  const Media = isVideo ? 'video' : 'img';
  const known = isVideo
    ? { autoPlay: true, muted: true, loop: true, playsInline: true, onLoadedMetadata: (e) => setSize({ w: e.target.videoWidth, h: e.target.videoHeight }) }
    : { alt: '', draggable: false, onLoad: (e) => setSize({ w: e.target.naturalWidth, h: e.target.naturalHeight }) };
  const moved = cur.x !== 50 || cur.y !== 50 || cur.z !== 1;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div
        ref={box} tabIndex={0} role="group" aria-label={t.frameHint}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { px: e.clientX, py: e.clientY, from: cur }; }}
        onPointerMove={(e) => { const d = drag.current; if (d) move(e.clientX - d.px, e.clientY - d.py, d.from); }}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
        onKeyDown={(e) => {
          const s = { ArrowLeft: [12, 0], ArrowRight: [-12, 0], ArrowUp: [0, 12], ArrowDown: [0, -12] }[e.key];
          if (s) { e.preventDefault(); move(s[0], s[1], cur); }
        }}
        style={{ width: '100%', maxWidth: 320, margin: '0 auto', aspectRatio: aspect, borderRadius: 16, overflow: 'hidden', touchAction: 'none', cursor: 'grab', userSelect: 'none', background: colors.blush }}
      >
        <Media src={photo.url} {...known} style={{ width: '100%', height: '100%', display: 'block', pointerEvents: 'none', ...framingStyle(cur) }} />
      </div>
      <p style={{ margin: 0, textAlign: 'center', color: colors.muted, fontSize: 13.5 }}>{t.frameHint}</p>
      <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, fontWeight: 700 }}>
        {t.frameZoom}
        <input type="range" min={1} max={3} step={0.05} value={cur.z} onChange={(e) => onChange({ z: +e.target.value })} style={{ flex: 1, minWidth: 0, minHeight: 32, accentColor: '#C81E5B' }} />
      </label>
      <div style={{ display: 'flex', gap: 18, flexWrap: 'wrap', justifyContent: 'center' }}>
        {moved && <button type="button" onClick={() => onChange({ x: 50, y: 50, z: 1 })} style={{ background: 'none', border: 0, minHeight: 44, color: colors.muted, font: "700 14px 'Comfortaa', sans-serif", cursor: 'pointer' }}>{t.frameReset}</button>}
        {children}
      </div>
    </div>
  );
}
