/**
 * © 2026 Senti. Все права защищены.
 * Новогодняя сцена: сияющая ёлка, под ней шкатулка и снеговик. Каждое письмо —
 * игрушка, которую друг сам повесил на ветку. SVG строкой: одна сцена идёт на
 * страницу, в картинку для сторис и на сервер (ogCards.js).
 */
import { ownEmoji } from '../lib/boxFeelings.js';
import { chestSvg } from './boxArt.js';

export const STAR_AT = 10;
export const SCENE = [428, 500];
// Номер ветки = индекс. Их столько же, сколько в базе (ny_free_spot): 20.
export const SPOTS = [[214, 176], [182, 138], [248, 132], [150, 192], [280, 188], [214, 98], [152, 262], [278, 258], [184, 224], [246, 220],
  [116, 230], [312, 226], [102, 286], [326, 282], [214, 264], [106, 330], [324, 328], [62, 366], [366, 362], [38, 389]];
const TIERS = [[398, 244, 206], [316, 168, 168], [232, 100, 126], [154, 44, 78]]; // низ, верх, полуширина
const LIGHTS = ['#FFE27A', '#FF7A9C', '#7FE0C4', '#8FD3FF', '#FFB067'];

function tier([bottom, top, w]) {
  const n = 6; const step = (w * 2) / n; const mid = (top + bottom) / 2;
  let d = `M214 ${top}Q${214 + w * 0.56} ${mid} ${214 + w} ${bottom}`;
  for (let i = 0; i < n; i += 1) d += `q${-step / 2} ${i % 2 ? 15 : 19} ${-step} 0`;
  return `${d}Q${214 - w * 0.56} ${mid} 214 ${top}Z`;
}
const starPath = (r, k = 0.46) => Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 5; const q = i % 2 ? r * k : r;
  return `${i ? 'L' : 'M'}${(Math.cos(a) * q).toFixed(1)} ${(Math.sin(a) * q).toFixed(1)}`;
}).join('') + 'Z';

// Гирлянда горит всегда: огоньки идут по дугам, между игрушками
const SWAGS = [[176, 116, 252, 112, 16], [134, 210, 296, 204, 30], [92, 300, 336, 296, 14], [40, 380, 388, 378, 8]];
const garland = () => SWAGS.map(([x1, y1, x2, y2, sag], s) => {
  const n = 4 + s * 2; const cx = (x1 + x2) / 2; const cy = (y1 + y2) / 2 + sag * 2;
  const at = (t) => [(1 - t) ** 2 * x1 + 2 * t * (1 - t) * cx + t * t * x2, (1 - t) ** 2 * y1 + 2 * t * (1 - t) * cy + t * t * y2];
  return `<path d="M${x1} ${y1}Q${cx} ${cy} ${x2} ${y2}" fill="none" stroke="#F2C46B" stroke-width="1.6" stroke-opacity=".5"/>${Array.from({ length: n + 1 }, (_, i) => {
    const [x, y] = at(i / n).map((v) => v.toFixed(1)); const c = LIGHTS[(i + s) % 5];
    return `<g class="bx-spark" style="animation-delay:${((i * 7 + s * 3) % 10) * 0.23}s"><circle cx="${x}" cy="${y}" r="7" fill="${c}" opacity=".28"/><circle cx="${x}" cy="${y}" r="2.8" fill="${c}"/></g>`;
  }).join('')}`;
}).join('');

const HEART = 'M0 12C-15 1-17-7-14-12c4-6 11-5 14 1 3-6 10-7 14-1 3 5 1 13-14 24z';
const ball = (fill, edge) => `<circle r="13.5" fill="${fill}" stroke="${edge}" stroke-width="1.5"/>`;
const shine = '<ellipse cx="-5" cy="-6" rx="4" ry="2.6" transform="rotate(-35 -5 -6)" fill="#fff" opacity=".8"/>';
const TOYS = {
  heart: `<path d="${HEART}" fill="#F0386B" stroke="#FFB3C6" stroke-width="1.5"/><ellipse cx="-7" cy="-7" rx="3.5" ry="2.4" transform="rotate(-35 -7 -7)" fill="#fff" opacity=".85"/>`,
  snow: `${ball('#5AA8F2', '#D6ECFF')}<g stroke="#fff" stroke-width="2" stroke-linecap="round">${[0, 60, 120].map((a) => `<path transform="rotate(${a})" d="M0-9V9M-3-7L0-4.5 3-7M-3 7L0 4.5 3 7"/>`).join('')}</g>`,
  star: `<path d="${starPath(16.5, 0.52)}" fill="#FFD84D" stroke="#FFF3B8" stroke-width="1.8" stroke-linejoin="round"/><ellipse cx="-4" cy="-4" rx="2.6" ry="1.8" fill="#fff" opacity=".9"/>`,
  tree: `${ball('#C9285A', '#FFC2D2')}<path d="M0-9.5L7-1H3.5L8.5 6H-8.5L-3.5-1H-7Z" fill="#E9FFF4"/><path d="M-1.5 6h3v3h-3z" fill="#E9FFF4"/>`,
  mandarin: `${ball('#FF8F2B', '#FFD0A0')}<path d="M0-10q7-7 12-2-5 5-12 2z" fill="#5CC97B"/><g fill="#D96A10"><circle cx="4" cy="3" r="1"/><circle cx="-2" cy="7" r="1"/><circle cx="-6" cy="2" r="1"/></g>${shine}`,
  clover: `${ball('#FFF7E3', '#F2C46B')}<g fill="#2FA35F">${[0, 90, 180, 270].map((a) => `<path transform="rotate(${a})" d="M0 0C-7-2-6-9-2.5-8.5-1-8.3 0-7 0-7s1-1.3 2.5-1.5C6-9 7-2 0 0z"/>`).join('')}</g>`,
  bell: `<path d="M0-13C8-13 9-5 10 1 10.5 5 12 6 13 8H-13C-12 6-10.5 5-10 1-9-5-8-13 0-13Z" fill="#FFC93C" stroke="#FFF0B8" stroke-width="1.50" stroke-linejoin="round"/><path d="M-10 2Q0 6 10 2" fill="none" stroke="#C98516" stroke-width="2"/><circle cy="10.50" r="3.40" fill="#C98516"/><ellipse cx="-4.50" cy="-5" rx="2" ry="4" transform="rotate(14 -4.5 -5)" fill="#fff" opacity=".75"/>`,
  candy: `<g fill="none" stroke-linecap="round"><path d="M-5 12V-5a7 7 0 0 1 14 0v2" stroke="#F58FA8" stroke-width="9.4"/><path d="M-5 12V-5a7 7 0 0 1 14 0v2" stroke="#fff" stroke-width="7"/><path d="M-5 12V-5a7 7 0 0 1 14 0v2" stroke="#EE2F5B" stroke-width="7" stroke-linecap="butt" stroke-dasharray="4.2 4.60"/></g><path d="M-5 5c-7-5-9 2-1 2 8 0 6-7 1-2z" fill="#2FA35F" stroke="#D8F5E3" stroke-width=".8"/>`,
  ginger: `<g fill="#C77A3C" stroke="#FFE9CF" stroke-width="1.40"><path d="M-3-3.5-11.5-2.5a3.2 3.2 0 0 0 0 6.3L-5.5 4-9 10.5a3.3 3.3 0 0 0 5.8 3.2L0 8.5l3.2 5.2A3.3 3.3 0 0 0 9 10.5L5.5 4l6-.2a3.2 3.2 0 0 0 0-6.3L3-3.5Z" stroke-linejoin="round"/><circle cy="-8" r="6.60"/></g><g fill="#3B1B0C"><circle cx="-2.30" cy="-9" r="1.10"/><circle cx="2.30" cy="-9" r="1.10"/></g><path d="M-2.6-6Q0-3.8 2.6-6" fill="none" stroke="#3B1B0C" stroke-width="1.20" stroke-linecap="round"/><circle cy="1" r="1.50" fill="#F0386B"/><circle cy="5.50" r="1.50" fill="#2FA35F"/>`,
  penguin: `<ellipse cy="1" rx="11.50" ry="14" fill="#27346F" stroke="#C9D6FF" stroke-width="1.40"/><path d="M0-7C6-13 9-5 8 3 7.5 10 4 13 0 13S-7.5 10-8 3C-9-5-6-13 0-7Z" fill="#fff"/><circle cx="-3.20" cy="-4.50" r="1.50" fill="#141B3F"/><circle cx="3.20" cy="-4.50" r="1.50" fill="#141B3F"/><path d="M-2.8-2h5.6L0 1.5Z" fill="#FF9D2E"/><path d="M-10 3Q0 8 10 3l.6 3.4Q0 11.5-10.6 6.4Z" fill="#F0386B"/><path d="M-7 14.5h5M2 14.5h5" stroke="#FF9D2E" stroke-width="3" stroke-linecap="round"/>`,
  mitten: `<path d="M-6-4C-6-15 9-15 9-4V6H-6V3C-10 3-14-1-12.5-4-11-7-8-5-6-3Z" fill="#2BA8A0" stroke="#C9FFF9" stroke-width="1.50" stroke-linejoin="round"/><rect x="-8" y="6" width="19" height="7.50" rx="3.50" fill="#fff" stroke="#6CC9C2" stroke-width="1.3"/><path d="${HEART}" transform="translate(1.7 -3) scale(.28)" fill="#fff"/>`,
  rocket: `<g transform="rotate(35)"><path d="M-4 9Q0 20 4 9Z" fill="#FFB02E"/><path d="M-6 2-11.5 10-5 9ZM6 2 11.5 10 5 9Z" fill="#F0386B" stroke="#FFC2D2" stroke-width="1" stroke-linejoin="round"/><path d="M0-16C7-10 7.5 1 5.5 10h-11C-7.5 1-7-10 0-16Z" fill="#F4F7FF" stroke="#BFD0F5" stroke-width="1.30"/><path d="M0-16c3 2.5 5 5.5 5.8 8.5H-5.8C-5-10.5-3-13.5 0-16Z" fill="#F0386B"/><circle cy="-1.50" r="3.40" fill="#4F9BF0" stroke="#27346F" stroke-width="1.30"/></g>`,
};
// своя игрушка: эмодзи в стеклянном шаре. plain — без самого эмодзи (сервер кладёт его поверх)
const glass = (e, plain) => `<circle r="15" fill="#DDEBFF" fill-opacity=".3" stroke="#F4F9FF" stroke-width="1.6"/>${plain ? '' : `<text y="6.2" text-anchor="middle" font-size="17.5" font-family="'Apple Color Emoji','Segoe UI Emoji','Noto Color Emoji',sans-serif">${e}</text>`}<path d="M-10.5-6.5A12.5 12.5 0 0 1-3-12" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity=".9"/>`.replaceAll('12.5', '12.5');
const toyArt = (seal, plain) => { const e = ownEmoji(seal); return e ? glass(e, plain) : TOYS[seal] || TOYS.heart; };
// внутри подарок: золотой бант и искры
const bow = '<g class="bx-gift"><path d="M0-15C-9-23-13-15-10-12-7-10-3-12 0-15ZM0-15C9-23 13-15 10-12 7-10 3-12 0-15Z" fill="#FFD25E" stroke="#B9812C" stroke-width="1"/><circle cy="-14.5" r="2.6" fill="#FFF3CE"/><path class="bx-glint" d="M15 3Q16 8 21 9 16 10 15 15 14 10 9 9 14 8 15 3ZM-15-6Q-14.5-3-11.5-2.5-14.5-2-15 1-15.5-2-18.5-2.5-15.5-3-15-6Z" fill="#FFF6D0"/></g>'.replaceAll('.5', '.5');
/** Одна игрушка отдельной картинкой: кнопки выбора */
export const toySvg = (seal) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-19 -20 38 38" width="38" height="38">${toyArt(seal)}</svg>`;

/** Письма → игрушки: у каждой своя ветка, кому не хватило — подарки под ёлкой */
export function placeToys(list) {
  const taken = new Set(); const toys = []; const rest = [];
  list.forEach((l) => { if (SPOTS[l.spot] && !taken.has(l.spot)) { taken.add(l.spot); toys.push(l); } else rest.push(l); });
  return { toys, gifts: rest.length, taken };
}

const toy = ({ seal, spot, gift }, isNew, plain) => `<g transform="translate(${SPOTS[spot].join(' ')})"><path d="M0-22V-12" stroke="#F2C46B" stroke-width="1.6"/><g class="bx-toy${isNew ? ' is-new' : ''}" style="--i:${spot}"><circle class="bx-halo" r="27" fill="url(#bxAura)"/>${toyArt(seal, plain)}${gift ? bow : ''}</g></g>`;

const GIFTS = [['#8E2A5B', '#FFE7A8', 46, 462, 1], ['#2F6FB8', '#FFF3EC', 24, 474, 0.72], ['#2C8F6B', '#FF8DAD', 68, 476, 0.66]];
const giftsSvg = (n) => GIFTS.slice(0, n).map(([a, b, x, y, k]) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-24-14h48v32h-48z" fill="${a}"/><path d="M-27-22h54v10h-54z" fill="${a}"/><path d="M-27-13h54" stroke="#0004" stroke-width="2"/><path d="M-4-22h8v40h-8z" fill="${b}"/><path d="M0-22c-16-2-16-16-6-14 5 1 6 14 6 14s1-13 6-14c10-2 10 12-6 14z" fill="none" stroke="${b}" stroke-width="4"/></g>`).join('')
  + (n > 3 ? `<text x="46" y="438" text-anchor="middle" font-family="Onest,Manrope,sans-serif" font-weight="700" font-size="15" fill="#FFE7A8">+${n}</text>` : '');

const snowman = () => `<g transform="translate(384 450)">
  <ellipse cy="31" rx="36" ry="7" fill="#070B20" opacity=".4"/>
  <g stroke="#6B4630" stroke-width="3.4" stroke-linecap="round" fill="none"><path d="M-20-12l-13-8M-29-18l-2-8"/><g class="bx-wave"><path d="M20-14l14-17M29-26l-1-9M31-28l8-1"/></g></g>
  <circle cy="7" r="26" fill="#EEF3FF"/><path d="M-22 21a26 26 0 0 0 44 0q-22 10-44 0z" fill="#C3CFEE"/>
  <circle cy="-29" r="19" fill="#fff"/><path d="M-16-18a19 19 0 0 0 32 0q-16 7-32 0z" fill="#D5DEF6"/>
  <path d="M-19-17q19 9 38 0l2 7q-21 10-42 0z" fill="#E33E6D"/><path d="M8-9l11 20-9 3-9-20z" fill="#C42A58"/>
  <circle cx="-6.5" cy="-33" r="2.5" fill="#1B2350"/><circle cx="6.5" cy="-33" r="2.5" fill="#1B2350"/><path d="M0-29l14 4-14 2.5z" fill="#FF9440"/><path d="M-6-23q5 4 9 1" fill="none" stroke="#1B2350" stroke-width="1.8" stroke-linecap="round"/>
  <circle cx="-11" cy="-27" r="3" fill="#FFB9CB" opacity=".8"/><circle cy="4" r="2.3" fill="#1B2350"/><circle cy="14" r="2.3" fill="#1B2350"/>
  <path d="M-15-43q15 6 30 0l-3-21q-12-4-24 0z" fill="#2A3478"/><path d="M-22-44q22 9 44 0" fill="none" stroke="#2A3478" stroke-width="6" stroke-linecap="round"/><path d="M-14-49q14 5 28 0" fill="none" stroke="#F2C46B" stroke-width="4"/></g>`;

/**
 * letters — [{ seal, spot }]; star — горит ли звезда; locked — замок на шкатулке;
 * fresh — ветка только что повешенной игрушки; count — сколько писем внутри.
 */
export function treeSvg(letters = [], { count = letters.length, star = count >= STAR_AT, locked = true, fresh = null, plain = false } = {}) {
  const { toys, gifts } = placeToys(letters);
  // шкатулку вкладываем вложенным svg: рисунок и id у неё свои
  const chest = chestSvg(count, { locked }).replace(/^<svg [^>]*>/, '<svg class="bx-box" x="82" y="278" width="264" height="220" viewBox="0 0 360 300">');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 428 500" width="428" height="500">
  <defs><linearGradient id="bxTree" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2FA57C"/><stop offset="1" stop-color="#0F5A4C"/></linearGradient>
    <radialGradient id="bxAura"><stop offset="0" stop-color="#FFE7A8" stop-opacity=".5"/><stop offset="1" stop-color="#F2C46B" stop-opacity="0"/></radialGradient></defs>
  <ellipse class="bx-aura" cx="214" cy="210" rx="214" ry="210" fill="url(#bxAura)" opacity=".8"/>
  ${TIERS.map((x) => { const d = tier(x); return `<path d="${d}" fill="url(#bxTree)"/><path d="${d}" fill="none" stroke="#0A2A3A" stroke-opacity=".35" stroke-width="2"/>`; }).join('')}
  ${garland()}
  <g transform="translate(214 34)"><path d="${starPath(21)}" fill="#3B6A78" stroke="#7FA9AE" stroke-width="2" stroke-linejoin="round"/>
    <g class="bx-star${star ? ' is-on' : ''}" opacity="${star ? 1 : 0}"><circle r="34" fill="url(#bxAura)"/><path d="${starPath(23)}" fill="#FFE27A" stroke="#F2A93B" stroke-width="2.5" stroke-linejoin="round"/></g></g>
  ${toys.map((l) => toy(l, fresh !== null && l.spot === fresh, plain)).join('')}
  ${chest}${giftsSvg(gifts)}${snowman()}</svg>`;
}
