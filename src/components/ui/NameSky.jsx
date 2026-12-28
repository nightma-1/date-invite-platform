/**
 * © 2026 Senti. Все права защищены.
 *
 * Ночное небо, где салют складывается в имя. names — по кругу, пока человек
 * не вписал своё. Рисует на canvas, замирает вне экрана и в фоновой вкладке;
 * при «уменьшить движение» просто показывает имя огоньками.
 */

import { useEffect, useRef } from 'react';

const COLORS = ['#F2C46B', '#FFE7A8', '#FF7FA6', '#FFB3CB', '#FFFFFF'];
const RISE = 0.95; const FLY = 0.9; const HOLD = 2.9; const FALL = 1.5; const REST = 0.5;
const outCubic = (t) => 1 - (1 - t) ** 3;

/** Точки букв: рисуем имя на невидимом холсте и берём закрашенные места */
function textPoints(text, w, h, max) {
  const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h);
  const g = c.getContext('2d', { willReadFrequently: true });
  let size = Math.min(h * 0.62, 150);
  const font = (s) => `700 ${s}px Comfortaa, sans-serif`;
  g.font = font(size);
  const tw = g.measureText(text).width;
  if (tw > w * 0.86) size *= (w * 0.86) / tw;
  g.font = font(size); g.textAlign = 'center'; g.textBaseline = 'middle';
  // обводка делает штрихи толще: точек больше, имя читается издалека
  g.lineWidth = size * 0.035; g.lineJoin = 'round'; g.fillText(text, w / 2, h / 2); g.strokeText(text, w / 2, h / 2);
  const data = g.getImageData(0, 0, c.width, c.height).data;
  let step = Math.max(2.4, size / 26); let pts = [];
  for (let tries = 0; tries < 6; tries += 1) {
    pts = [];
    for (let y = 0; y < c.height; y += step) for (let x = 0; x < c.width; x += step) if (data[(Math.floor(y) * c.width + Math.floor(x)) * 4 + 3] > 120) pts.push([x + (Math.random() - 0.5) * step * 0.55, y + (Math.random() - 0.5) * step * 0.55]);
    if (pts.length <= max) break;
    step *= 1.14;
  }
  return { pts, dot: Math.max(1.1, step * 0.36) };
}

/** Праздничная плашка с именем: экран «Готово» после публикации */
export function SkyCard({ name }) {
  if (!String(name || '').trim()) return null;
  return (
    <div style={{ borderRadius: 28, overflow: 'hidden', marginBottom: 20, background: 'radial-gradient(80% 70% at 78% 8%,#6B2358,transparent 70%),linear-gradient(180deg,#0E1430,#3A1640 80%,#6B2447)' }}>
      <NameSky names={[String(name).trim()]} className="ns-card" />
    </div>
  );
}

export default function NameSky({ names, shot = 0, className = '' }) {
  const ref = useRef(null);
  const list = names.join('|');

  useEffect(() => {
    const canvas = ref.current; const ctx = canvas.getContext('2d');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const words = list.split('|').filter(Boolean);
    let W = 0; let H = 0; let raf = 0; let last = 0; let t = 0; let idx = 0; let scene = null; let visible = true; let live = true; let stars = [];

    function build() {
      const { pts, dot } = textPoints(words[idx % words.length], W, H, W < 520 ? 620 : 1100);
      const n = W < 520 ? 3 : 5;
      const xs = pts.map((p) => p[0]); const x0 = Math.min(...xs); const x1 = Math.max(...xs);
      const rockets = Array.from({ length: n }, (_, i) => ({
        x: x0 + ((x1 - x0) * (i + 0.5)) / n, y: H * (0.5 + (i % 2 ? 0.07 : -0.05)), from: W * (0.5 + (i - (n - 1) / 2) * 0.09), delay: i * 0.14,
      }));
      const parts = pts.map(([x, y]) => {
        const r = rockets[Math.min(n - 1, Math.max(0, Math.floor(((x - x0) / Math.max(1, x1 - x0)) * n)))];
        const a = Math.random() * 6.283; const d = 24 + Math.random() * 60;
        return { x, y, r, bx: r.x + Math.cos(a) * d, by: r.y + Math.sin(a) * d, c: COLORS[Math.floor(Math.random() ** 1.5 * COLORS.length)], s: dot * (0.75 + Math.random() * 0.5), ph: Math.random() * 6.283, vx: (Math.random() - 0.5) * 26, vy: Math.random() * 16 };
      });
      scene = { rockets, parts, end: RISE + (n - 1) * 0.14 + FLY + HOLD + FALL + REST, hold: RISE + (n - 1) * 0.14 + FLY + HOLD };
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#fff';
      for (const s of stars) { ctx.globalAlpha = still ? 0.5 : 0.25 + 0.35 * Math.abs(Math.sin(t * s[3] + s[2])); ctx.fillRect(s[0], s[1], s[4], s[4]); }
      if (!scene) return;
      ctx.globalCompositeOperation = 'lighter';
      for (const r of scene.rockets) {
        const k = (t - r.delay) / RISE;
        if (k > 0 && k < 1) {
          const e = outCubic(k); const x = r.from + (r.x - r.from) * e; const y = H + (r.y - H) * e;
          const g = ctx.createLinearGradient(x, y, x, y + 46 * (1 - k) + 8); g.addColorStop(0, '#FFE7A8'); g.addColorStop(1, '#F2C46B00');
          ctx.globalAlpha = 1; ctx.strokeStyle = g; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 46 * (1 - k) + 8); ctx.stroke();
        }
        const f = (t - r.delay - RISE) / 0.45;
        if (f > 0 && f < 1) {
          const R = 40 + 90 * f; const g = ctx.createRadialGradient(r.x, r.y, 0, r.x, r.y, R); g.addColorStop(0, '#FFE7A8'); g.addColorStop(1, '#FF7FA600');
          ctx.globalAlpha = (1 - f) * 0.55; ctx.fillStyle = g; ctx.fillRect(r.x - R, r.y - R, R * 2, R * 2);
        }
      }
      for (const p of scene.parts) {
        const k = still ? 1 : (t - p.r.delay - RISE) / FLY;
        if (k <= 0) continue;
        let x; let y; let a = 1; let s = p.s;
        if (k < 1) {
          // сначала разлёт шаром, потом каждая искра находит своё место в букве
          const b = Math.min(1, k / 0.38); const m = k < 0.38 ? 0 : (k - 0.38) / 0.62; const e = m * m * (3 - 2 * m); const o = outCubic(b);
          const ex = p.r.x + (p.bx - p.r.x) * o; const ey = p.r.y + (p.by - p.r.y) * o;
          x = ex + (p.x - ex) * e; y = ey + (p.y - ey) * e;
        } else {
          const q = still ? 0 : Math.max(0, t - scene.hold);
          x = p.x + p.vx * q; y = p.y + p.vy * q + 26 * q * q; a = Math.max(0, 1 - q / FALL);
          s *= still ? 1 : 0.82 + 0.3 * Math.sin(t * 5 + p.ph);
        }
        if (a <= 0) continue;
        ctx.globalAlpha = a; ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(x, y, Math.max(0.6, s), 0, 6.283); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }

    function frame(now) {
      raf = 0;
      if (!live) return;
      t += Math.min(0.05, (now - last) / 1000 || 0); last = now;
      if (scene && t > scene.end) { t = 0; idx += 1; build(); }
      draw(); run();
    }
    function run() { if (!raf && live && visible && !document.hidden && !still) raf = requestAnimationFrame(frame); }

    function resize() {
      const b = canvas.getBoundingClientRect();
      if (!b.width || (Math.abs(b.width - W) < 1 && Math.abs(b.height - H) < 1)) return;
      W = b.width; H = b.height; const d = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = W * d; canvas.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0);
      stars = Array.from({ length: Math.round(W / 14) }, () => [Math.random() * W, Math.random() * H, Math.random() * 6, 0.4 + Math.random(), Math.random() < 0.2 ? 2 : 1.2]);
      if (scene) { build(); if (still) draw(); }
    }

    const ro = new ResizeObserver(resize); ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; last = performance.now(); run(); }); io.observe(canvas);
    const onVis = () => { last = performance.now(); run(); };
    document.addEventListener('visibilitychange', onVis);
    resize();
    // Ждём шрифт, иначе имя соберётся чужими буквами; но не дольше секунды
    const font = document.fonts?.load ? document.fonts.load('700 60px Comfortaa', words.join('')) : Promise.resolve();
    Promise.race([font, new Promise((r) => { setTimeout(r, 1000); })]).catch(() => null).then(() => {
      if (!live) return;
      resize(); if (!W) return; build(); last = performance.now(); if (still) draw(); run();
    });
    return () => { live = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', onVis); };
  }, [list, shot]);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
