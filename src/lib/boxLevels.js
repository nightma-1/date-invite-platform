/**
 * © 2026 Senti. Все права защищены.
 * Шкатулка: как она растёт от писем и как сверяются догадки «кто написал».
 */
export const LEVELS = [1, 3, 5, 10, 20]; // замок, гирлянда, золотой снег, золото, корона

export const levelOf = (n) => LEVELS.filter((x) => n >= x).length;
export const lettersToNext = (n) => { const next = LEVELS.find((x) => x > n); return next ? next - n : 0; };

const LAT = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ж: 'j', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'x', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sh', ъ: '', ы: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya', ў: 'o', қ: 'q', ғ: 'g', ҳ: 'h' };
const words = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[‘’ʻʼ'`]/g, '')
  .split('').map((c) => LAT[c] ?? c).join('').split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Верно, если совпало имя целиком или хотя бы одно слово: «Аня» = «Аня Ли» = «Anya» */
export function isRightGuess(guess, author) {
  const g = words(guess); const a = words(author);
  if (!g.length || !a.length) return false;
  return g.join('') === a.join('') || g.some((w) => w.length > 1 && a.includes(w));
}

export function boxStats(items) {
  const guessed = items.filter((l) => l.guess);
  return { letters: items.length, words: items.reduce((s, l) => s + (l.words || 0), 0), tried: guessed.length, right: guessed.filter((l) => isRightGuess(l.guess, l.author)).length };
}
