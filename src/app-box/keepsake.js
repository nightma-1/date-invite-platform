/**
 * © 2026 Senti. Все права защищены.
 * Все письма одним PDF: обложка и по странице на письмо. Страницы рисуем на
 * canvas и кладём в файл картинками — так кириллица и эмодзи выглядят как на сайте.
 */
import { ownEmoji } from '../lib/boxFeelings.js';
import { chestSvg } from './boxArt.js';

const W = 1240; const H = 1754;
const loadImage = (src) => new Promise((resolve, reject) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => resolve(i); i.onerror = reject; i.src = src; });

function lines(x, text, width) {
  const out = [];
  for (const part of text.split('\n')) {
    let line = '';
    for (const word of part.split(' ')) {
      let w = word;
      while (x.measureText(w).width > width) { // слово длиннее строки — режем
        let n = w.length; while (n > 1 && x.measureText(w.slice(0, n)).width > width) n -= 1;
        if (line) { out.push(line); line = ''; }
        out.push(w.slice(0, n)); w = w.slice(n);
      }
      const next = line ? `${line} ${w}` : w;
      if (line && x.measureText(next).width > width) { out.push(line); line = w; } else line = next;
    }
    out.push(line);
  }
  return out;
}

function sheet() {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.fillStyle = '#FFF6EE'; x.fillRect(0, 0, W, H);
  x.strokeStyle = '#D9A9B5'; x.lineWidth = 3; x.strokeRect(54, 54, W - 108, H - 108);
  return [c, x];
}
const jpeg = (c) => new Promise((resolve, reject) => { c.toBlob((b) => (b ? b.arrayBuffer().then((a) => resolve(new Uint8Array(a))) : reject(new Error('canvas'))), 'image/jpeg', 0.86); });

/** Самый простой PDF: каждая страница — одна картинка */
export function pdfFromJpegs(pages, w = W, h = H) {
  const enc = new TextEncoder(); const chunks = []; const offsets = []; let size = 0;
  const put = (d) => { const b = typeof d === 'string' ? enc.encode(d) : d; chunks.push(b); size += b.length; };
  const obj = (n, body, data) => { offsets[n] = size; put(`${n} 0 obj\n${body}\n`); if (data) { put('stream\n'); put(data); put('\nendstream\n'); } put('endobj\n'); };
  put('%PDF-1.4\n');
  obj(1, '<</Type/Catalog/Pages 2 0 R>>');
  obj(2, `<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`);
  pages.forEach((p, i) => {
    const n = 3 + i * 3; const draw = enc.encode('q 595 0 0 842 0 0 cm /I Do Q');
    obj(n, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents ${n + 1} 0 R/Resources<</XObject<</I ${n + 2} 0 R>>>>>>`);
    obj(n + 1, `<</Length ${draw.length}>>`, draw);
    obj(n + 2, `<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${p.length}>>`, p);
  });
  const start = size; const total = 3 + pages.length * 3;
  put(`xref\n0 ${total}\n0000000000 65535 f \n${offsets.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size ${total}/Root 1 0 R>>\nstartxref\n${start}\n%%EOF`);
  return new Blob(chunks, { type: 'application/pdf' });
}

export async function lettersPdf({ title, date, items, seals, voiceNote, loadMedia }) {
  const all = [title, date, voiceNote, ...items.flatMap((l) => [l.author, l.body])].join(' ');
  await Promise.all(['400 80px "Yeseva One"', '500 40px Onest'].map((f) => document.fonts.load(f, all).catch(() => null)));
  const pages = [];
  const [cover, x] = sheet(); x.textAlign = 'center'; x.fillStyle = '#5A163E';
  const art = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(chestSvg(5, { locked: false, level: 3 }))}`);
  x.drawImage(art, 220, 420, 800, 667);
  x.font = '400 88px "Yeseva One", Georgia, serif';
  lines(x, title, 960).forEach((l, i) => x.fillText(l, W / 2, 1230 + i * 104));
  x.font = '500 40px Onest, sans-serif'; x.fillStyle = '#7A5E6C'; x.fillText(`${date} · senti.uz`, W / 2, 1600);
  pages.push(await jpeg(cover));
  for (const l of items) {
    const [c, p] = sheet(); let y = 210;
    p.textAlign = 'center'; p.font = '84px serif'; p.fillText(ownEmoji(l.seal) || seals[l.seal] || '💌', W / 2, y); y += 100;
    if (l.photo && loadMedia) {
      const media = await loadMedia(l.id);
      if (media?.photo) { const img = await loadImage(media.photo); const k = Math.min(940 / img.width, 640 / img.height); p.drawImage(img, (W - img.width * k) / 2, y - 30, img.width * k, img.height * k); y += img.height * k + 50; }
    }
    p.textAlign = 'left'; p.fillStyle = '#2A0F20';
    const body = l.body === '🎤' || l.body === '📷' ? '' : l.body;
    let size = 50; let rows;
    do { size -= 2; p.font = `500 ${size}px Onest, sans-serif`; rows = lines(p, body, 960); } while (size > 26 && y + rows.length * size * 1.55 > H - 330);
    if (!l.photo) y = Math.max(y, (H - rows.length * size * 1.55) / 2 - 60); // короткое письмо — посередине листа
    rows.forEach((r) => { y += size * 1.55; p.fillText(r, 140, y); });
    if (l.voice) { p.font = '500 32px Onest, sans-serif'; p.fillStyle = '#7A5E6C'; p.fillText(`🎤 ${voiceNote}`, 140, H - 250); }
    p.textAlign = 'right'; p.font = '400 64px "Yeseva One", Georgia, serif'; p.fillStyle = '#8E2A5B'; p.fillText(l.author, W - 140, H - 150, 900);
    pages.push(await jpeg(c));
  }
  return pdfFromJpegs(pages);
}
