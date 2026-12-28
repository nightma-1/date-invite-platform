/**
 * © 2026 Senti. Все права защищены.
 * Своя игрушка (любой эмодзи) и чувство к письму. Файл общий для сайта и бота.
 * Своя игрушка приходит как печать вида «own:😂», своё чувство — «own:слово».
 */
const BAD = /[\p{L}\p{N}<>&"'\s]/u;
const isEmoji = (s) => s.length <= 28 && s !== '🖕' && /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(s) && !BAD.test(s) && !s.includes('🖕');

/** Эмодзи своей игрушки. Проверяем и здесь: строка попадает прямо в рисунок ёлки */
export function ownEmoji(seal) {
  const e = typeof seal === 'string' && seal.startsWith('own:') ? seal.slice(4) : '';
  return e && isEmoji(e) ? e : '';
}
/** Последний эмодзи из того, что человек набрал */
export function pickEmoji(text) {
  const parts = window.Intl?.Segmenter ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map((x) => x.segment) : [text.replace(/[\p{L}\p{N}\s]/gu, '')];
  return parts.filter((x) => x && isEmoji(x)).at(-1) || '';
}

const M = {
  miss: ['🥺', 'скучаю', 'Кто-то по тебе скучает', 'sog‘indim', 'Kimdir sizni sog‘inyapti'],
  hug: ['🤗', 'обнимаю', 'Кто-то тебя обнимает', 'quchoqlayman', 'Kimdir sizni quchoqlayapti'],
  proud: ['🥹', 'горжусь', 'Кто-то тобой гордится', 'faxrlanaman', 'Kimdir siz bilan faxrlanadi'],
  love: ['❤️', 'люблю', 'Кто-то тебя любит', 'yaxshi ko‘raman', 'Kimdir sizni yaxshi ko‘radi'],
  thanks: ['🙏', 'благодарю', 'Кто-то тебе благодарен', 'minnatdorman', 'Kimdir sizdan minnatdor'],
  sorry: ['😔', 'прости', 'Кто-то хочет извиниться', 'uzr', 'Kimdir sizdan uzr so‘ramoqchi'],
};
export const MOODS = Object.keys(M);
/** Своё чувство «own:😭 скучаю» → эмодзи и слово. Эмодзи можно не ставить */
export function splitFeel(value) {
  const raw = value.slice(4); const at = raw.indexOf(' ');
  const head = at < 0 ? raw : raw.slice(0, at);
  return head && isEmoji(head) ? { emoji: head, word: at < 0 ? '' : raw.slice(at + 1) } : { emoji: '', word: raw };
}
// в базе на чувство 24 знака вместе с эмодзи: длинное слово подрезаем сразу, на глазах
export const joinFeel = (emoji, word) => `own:${emoji ? `${emoji} ${[...word].slice(0, 23 - [...emoji].length).join('')}` : word}`;
/** { icon, label: «скучаю», says: «Кто-то по тебе скучает» } или null */
export function mood(value, lang) {
  if (!value) return null;
  const uz = lang === 'uz';
  if (M[value]) return { icon: M[value][0], label: M[value][uz ? 3 : 1], says: M[value][uz ? 4 : 2] };
  if (!value.startsWith('own:')) return null;
  const { emoji, word } = splitFeel(value);
  const w = word.trim();
  if (!emoji && !w) return null;
  if (!w) return { icon: emoji, label: '', says: uz ? 'Kimdir shu tuyg‘u bilan yozdi' : 'Кто-то пишет с таким чувством' };
  return { icon: emoji || '💭', label: w, says: uz ? `Kimdir shu tuyg‘u bilan yozdi: «${w}»` : `Кто-то пишет с чувством: «${w}»` };
}
