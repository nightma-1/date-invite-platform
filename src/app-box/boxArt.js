/**
 * © 2026 Senti. Все права защищены.
 * Рисунок шкатулки и картинка для сторис. SVG строкой: один и тот же рисунок
 * идёт и на страницу, и на canvas.
 */

export const SEALS = { heart: '❤️', snow: '❄️', star: '⭐', tree: '🎄', mandarin: '🍊', clover: '🍀' };

const HEART = 'M0 7C-9 0-11-4-9-8c2-4 7-4 9 0 2-4 7-4 9 0 2 4 0 8-9 15z';
const PAPERS = ['#FFF3EC', '#FFDCE5', '#FFF8E3', '#E9E6FF', '#FFE9D6'];
// x, y, наклон, масштаб — от дальних к ближним
const SPOTS = [[180, 92, 2, 1], [118, 108, -15, 0.94], [242, 106, 14, 0.94], [150, 122, -6, 1], [212, 124, 8, 1]];

function envelope([x, y, r, s], i) {
  return `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><g class="bx-env" style="animation-delay:${i * 0.35}s">
    <rect x="-46" y="-32" width="92" height="64" rx="6" fill="${PAPERS[i]}"/>
    <path d="M-46-26L0 8 46-26" fill="none" stroke="#D9A9B5" stroke-width="2" stroke-linejoin="round"/>
    <circle cx="0" cy="6" r="11" fill="#B8204F"/><path d="${HEART}" transform="translate(0 6) scale(.55)" fill="#FFDCE5"/></g></g>`;
}

/** Шкатулка: сливовый лак, золотая роспись, замок-сердечко. count — сколько писем внутри. */
export function chestSvg(count = 0, { locked = true } = {}) {
  const n = Math.max(0, Math.min(5, Number(count) || 0));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 300" width="360" height="300">
  <defs>
    <linearGradient id="bxLid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8E2A5B"/><stop offset="1" stop-color="#5C1740"/></linearGradient>
    <linearGradient id="bxBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A1316A"/><stop offset="1" stop-color="#5A163E"/></linearGradient>
    <linearGradient id="bxGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE7A8"/><stop offset=".5" stop-color="#F2C46B"/><stop offset="1" stop-color="#C98F35"/></linearGradient>
    <radialGradient id="bxGlow"><stop offset="0" stop-color="#FFE7A8" stop-opacity=".75"/><stop offset="1" stop-color="#F2C46B" stop-opacity="0"/></radialGradient>
  </defs>
  <ellipse cx="180" cy="282" rx="150" ry="12" fill="#070B20" opacity=".45"/>
  <ellipse cx="180" cy="118" rx="170" ry="112" fill="url(#bxGlow)"/>
  <path d="M62 150L82 52Q86 34 106 34H254Q274 34 278 52L298 150Z" fill="url(#bxLid)" stroke="url(#bxGold)" stroke-width="4"/>
  <path d="M84 146L99 66Q101 54 114 54H246Q259 54 261 66L276 146Z" fill="#FF8DAD" opacity=".9"/>
  <path d="M84 146L99 66Q101 54 114 54H246Q259 54 261 66L276 146Z" fill="none" stroke="#D95F87" stroke-width="2" stroke-dasharray="2 7" stroke-linecap="round"/>
  <path d="M56 150H304L296 168H64Z" fill="#3B0D2A"/>
  ${SPOTS.slice(0, n).map(envelope).join('')}
  <path d="M48 160H312L302 262Q300 276 286 276H74Q60 276 58 262Z" fill="url(#bxBody)" stroke="url(#bxGold)" stroke-width="4" stroke-linejoin="round"/>
  <path d="M50 178H310" stroke="url(#bxGold)" stroke-width="3"/><path d="M59 258H301" stroke="url(#bxGold)" stroke-width="2" opacity=".7"/>
  <g fill="none" stroke="url(#bxGold)" stroke-width="2.4" stroke-linecap="round">
    <path d="M78 240c4-28 26-34 40-22 10 9 2 22-8 18-8-3-5-13 2-12"/><path d="M282 240c-4-28-26-34-40-22-10 9-2 22 8 18 8-3 5-13-2-12"/>
    <path d="M92 198q16-10 34 2M268 198q-16-10-34 2"/></g>
  <g fill="#FFE7A8"><circle cx="78" cy="196" r="3"/><circle cx="282" cy="196" r="3"/><circle cx="134" cy="242" r="2.4"/><circle cx="226" cy="242" r="2.4"/></g>
  <g transform="translate(180 212)"><circle r="31" fill="url(#bxGold)"/><circle r="25" fill="#7A1F4F"/><path d="${HEART}" transform="scale(1.7)" fill="url(#bxGold)"/>
  ${locked ? '<circle cy="-3" r="3.6" fill="#5A163E"/><path d="M-1.8-1h3.6l1.4 9h-6.4z" fill="#5A163E"/>' : ''}</g></svg>`;
}

function loadSvg(svg) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

function wrap(ctx, text, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) { lines.push(line); line = word; } else line = next;
  }
  return [...lines, line];
}

/** Картинка 1080×1920. Верхние 250 и нижние 300 px пустые: там интерфейс сторис. */
export async function storyBlob({ name, title, sub, note, hint, count, opened }) {
  const all = [name, title, sub, note, hint, 'senti.uz'].join(' ');
  await Promise.all(['400 90px "Yeseva One"', '700 44px Onest'].map((f) => document.fonts.load(f, all).catch(() => null)));
  const c = document.createElement('canvas');
  c.width = 1080; c.height = 1920;
  const x = c.getContext('2d');
  const bg = x.createLinearGradient(0, 0, 0, 1920);
  bg.addColorStop(0, '#2B3A84'); bg.addColorStop(0.45, '#0E1430'); bg.addColorStop(1, '#3A1640');
  x.fillStyle = bg; x.fillRect(0, 0, 1080, 1920);
  for (let i = 0; i < 150; i += 1) {
    const sx = (i * 397) % 1080; const sy = (i * 761) % 1920;
    if (sx > 70 && sx < 1010 && ((sy > 240 && sy < 610) || (sy > 1240 && sy < 1620))) continue; // под текстом пусто
    x.globalAlpha = 0.25 + ((i * 37) % 60) / 100;
    x.fillStyle = i % 9 ? '#fff' : '#F2C46B';
    x.beginPath(); x.arc(sx, sy, 1.5 + (i % 5) * 1.1, 0, 7); x.fill();
  }
  x.globalAlpha = 1; x.textAlign = 'center';
  // Подбираем размер, чтобы текст влез в заданное число строк
  const fit = (text, family, from, maxLines) => {
    let size = from + 4; let lines;
    do { size -= 4; x.font = `${family === 'Onest' ? 700 : 400} ${size}px "${family}", Georgia, serif`; lines = wrap(x, text, 920); }
    while (size > 40 && (lines.length > maxLines || lines.some((l) => x.measureText(l).width > 930)));
    return { size, lines };
  };
  x.fillStyle = '#F2C46B';
  let f = fit(name, 'Onest', 60, 1);
  x.fillText(f.lines[0], 540, 320);
  x.fillStyle = '#FFF6F3';
  f = fit(title, 'Yeseva One', 96, 2);
  let y = 340 + f.size;
  f.lines.forEach((l) => { x.fillText(l, 540, y); y += f.size * 1.2; });
  x.drawImage(await loadSvg(chestSvg(Math.max(3, count), { locked: !opened })), 170, 610, 740, 617);
  x.font = '700 46px Onest, sans-serif'; x.fillStyle = '#FFF6F3';
  x.fillText(sub, 540, 1300, 940);
  if (note) { x.font = '700 42px Onest, sans-serif'; x.fillStyle = '#F2C46B'; x.fillText(note, 540, 1366, 940); }
  if (hint) {
    // Рамка под стикер «Ссылка»
    x.strokeStyle = 'rgba(255,246,243,.75)'; x.lineWidth = 4; x.setLineDash([16, 13]);
    x.beginPath(); x.roundRect(290, 1410, 500, 110, 55); x.stroke(); x.setLineDash([]);
    x.font = '700 40px Onest, sans-serif'; x.fillStyle = '#FFF6F3'; x.fillText(hint, 540, 1479, 440);
  }
  x.font = '700 44px Onest, sans-serif'; x.fillStyle = '#FFF6F3'; x.fillText('senti.uz', 540, 1592);
  return new Promise((resolve, reject) => { c.toBlob((b) => (b ? resolve(b) : reject(new Error('canvas'))), 'image/png'); });
}
