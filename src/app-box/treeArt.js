/**
 * © 2026 Senti. Все права защищены.
 * Новогодняя сцена шкатулки: ёлка за ней зажигается от писем, сбоку снеговик.
 * Координаты те же, что у шкатулки (0 0 360 300), просто холст шире и выше.
 */
export const STAR_AT = 10;
// Порядок = порядок писем: первые видны лучше всего, дальше добираем края
const SPOTS = [[180, -88, 9], [142, -34, 10], [221, -38, 10], [180, -14, 9], [98, 28, 11], [264, 24, 11], [205, 12, 8], [152, 14, 8], [42, 98, 12], [318, 95, 12],
  [160, -66, 6], [202, -66, 6], [122, 6, 6], [240, 0, 6], [74, 64, 7], [288, 62, 7], [22, 166, 8], [338, 160, 8], [128, -8, 6], [234, -16, 6]];
const COLORS = ['#FF7A9C', '#FFE27A', '#7FE0C4', '#8FD3FF', '#FFB067'];
const TIERS = [[186, 40, 204], [114, -24, 164], [32, -84, 108], [-42, -150, 62]]; // низ, верх, полуширина

function tier([bottom, top, w]) {
  const n = 6; const step = (w * 2) / n;
  let d = `M180 ${top}Q${180 + w * 0.56} ${top + (bottom - top) * 0.5} ${180 + w} ${bottom}`;
  for (let i = 0; i < n; i += 1) d += `q${-step / 2} ${i % 2 ? 15 : 19} ${-step} 0`;
  return `${d}Q${180 - w * 0.56} ${top + (bottom - top) * 0.5} 180 ${top}Z`;
}
const star = (r) => Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 5; const k = i % 2 ? r * 0.46 : r;
  return `${i ? 'L' : 'M'}${(Math.cos(a) * k).toFixed(1)} ${(Math.sin(a) * k).toFixed(1)}`;
}).join('');

function toy([x, y, r], i, count) {
  const on = i < count; const color = COLORS[i % 5];
  return `<g transform="translate(${x} ${y})"><circle r="${r}" fill="#24446A" stroke="#4B6C96" stroke-width="1.2"/>
    <g class="bx-lit${on ? ' is-on' : ''}${i === count - 1 ? ' is-new' : ''}" style="--i:${i}"><circle r="${r * 2.3}" fill="${color}" opacity=".26"/><circle r="${r}" fill="${color}"/><ellipse cx="${-r * 0.32}" cy="${-r * 0.36}" rx="${r * 0.3}" ry="${r * 0.22}" fill="#fff" opacity=".85"/></g>
    <path d="M-2.4 ${-r - 3}h4.8v4h-4.8z" fill="#F2C46B"/></g>`;
}

const snowman = () => `<g transform="translate(352 252)">
  <ellipse cy="31" rx="38" ry="7" fill="#070B20" opacity=".4"/>
  <g stroke="#6B4630" stroke-width="3.4" stroke-linecap="round" fill="none"><path d="M-20-12l-15-9M-31-19l-2-8"/><g class="bx-wave"><path d="M20-14l16-17M31-26l-1-9M33-28l9-1"/></g></g>
  <circle cy="7" r="26" fill="#EEF3FF"/><path d="M-22 21a26 26 0 0 0 44 0q-22 10-44 0z" fill="#C3CFEE"/>
  <circle cy="-29" r="19" fill="#fff"/><path d="M-16-18a19 19 0 0 0 32 0q-16 7-32 0z" fill="#D5DEF6"/>
  <path d="M-19-17q19 9 38 0l2 7q-21 10-42 0z" fill="#E33E6D"/><path d="M8-9l11 20-9 3-9-20z" fill="#C42A58"/>
  <circle cx="-6.5" cy="-33" r="2.5" fill="#1B2350"/><circle cx="6.5" cy="-33" r="2.5" fill="#1B2350"/><path d="M0-29l14 4-14 2.500z" fill="#FF9440"/><path d="M-6-23q5 4 9 1" fill="none" stroke="#1B2350" stroke-width="1.8" stroke-linecap="round"/>
  <circle cx="-11" cy="-27" r="3" fill="#FFB9CB" opacity=".8"/><circle cy="4" r="2.3" fill="#1B2350"/><circle cy="14" r="2.3" fill="#1B2350"/>
  <path d="M-15-43q15 6 30 0l-3-21q-12-4-24 0z" fill="#2A3478"/><path d="M-22-44q22 9 44 0" fill="none" stroke="#2A3478" stroke-width="6" stroke-linecap="round"/><path d="M-14-49q14 5 28 0" fill="none" stroke="#F2C46B" stroke-width="4"/></g>`;

/** full — вся ёлка горит (после полуночи) */
export function treeSvg(letters = 0, { full = false } = {}) {
  const count = full ? SPOTS.length : Math.max(0, Math.min(SPOTS.length, Number(letters) || 0));
  const light = Math.min(1, count / STAR_AT);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-34 -194 428 494" width="428" height="494">
  <defs>
    <linearGradient id="bxTree" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2FA57C"/><stop offset="1" stop-color="#0F5A4C"/></linearGradient>
    <linearGradient id="bxTreeDim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#29567A"/><stop offset="1" stop-color="#17355A"/></linearGradient>
    <radialGradient id="bxAura"><stop offset="0" stop-color="#FFE7A8" stop-opacity=".5"/><stop offset="1" stop-color="#F2C46B" stop-opacity="0"/></radialGradient>
  </defs>
  <ellipse class="bx-aura" cx="180" cy="0" rx="210" ry="196" fill="url(#bxAura)" opacity="${light.toFixed(2)}"/>
  ${TIERS.map((x) => { const d = tier(x); return `<path d="${d}" fill="url(#bxTreeDim)"/><path class="bx-green" d="${d}" fill="url(#bxTree)" opacity="${(0.25 + light * 0.75).toFixed(2)}"/><path d="${d}" fill="none" stroke="#0A2A3A" stroke-opacity=".35" stroke-width="2"/>`; }).join('')}
  <g fill="none" stroke="#F2C46B" stroke-width="2" stroke-opacity=".55" stroke-linecap="round"><path d="M147-60q34 20 68-3M104 8q74 44 154-6M54 74q30 22 40 20M306 72q-28 22-38 20"/></g>
  ${SPOTS.map((s, i) => toy(s, i, count)).join('')}
  <g transform="translate(180 -158)"><path d="${star(21)}" fill="#24446A" stroke="#4B6C96" stroke-width="2" stroke-linejoin="round"/>
    <g class="bx-lit bx-star${count >= STAR_AT ? ' is-on' : ''}${count === STAR_AT && !full ? ' is-new' : ''}" style="--i:0"><circle r="34" fill="url(#bxAura)"/><path d="${star(22)}" fill="#FFE27A" stroke="#F2A93B" stroke-width="2.5" stroke-linejoin="round"/></g></g>
  ${snowman()}</svg>`;
}
