/** © 2026 Senti. Пример шкатулки для /box?demo=midnight: имена и письма выдуманы. */
const DATA = {
  ru: ['Мадина', [['Аня', 'heart', 'Спасибо тебе за этот год. Ты всегда рядом, когда трудно.', 'Аня'], ['Тимур', 'snow', 'Помнишь, как мы опоздали на поезд? Лучший день года!', 'Рустам'], ['Мама', 'mandarin', 'Доченька, я тобой горжусь. Пусть всё получится.', 'Мама'], ['Камила', 'own:🐱', 'Желаю тебе смелости и много смеха.', null], ['Дилшод', 'tree', 'Давно хочу сказать: с тобой легко.', 'Дилшод']]],
  uz: ['Madina', [['Anora', 'heart', 'Bu yil uchun rahmat. Qiyin paytda doim yonimda bo‘ldingiz.', 'Anora'], ['Temur', 'snow', 'Poyezdga kechikkanimiz esingizdami? Yilning eng zo‘r kuni edi!', 'Rustam'], ['Onam', 'mandarin', 'Qizim, sen bilan faxrlanaman. Hammasi yaxshi bo‘lsin.', 'Onam'], ['Kamila', 'own:🐱', 'Sizga jasorat va ko‘p kulgi tilayman.', null], ['Dilshod', 'tree', 'Anchadan beri aytmoqchi edim: siz bilan oson.', 'Dilshod']]],
};

export function demoBox(lang) {
  const [name, letters] = DATA[lang] || DATA.ru;
  const items = letters.map(([author, seal, body, guess], i) => ({
    id: i + 1, seal, spot: [0, 2, 3, 7, 6][i], mood: ['thanks', null, 'proud', 'miss', null][i], author, body, guess, initial: author[0], last: author.at(-1), name_len: author.length, words: body.split(/\s+/).length, part: ['night', 'evening', 'morning', 'day', 'evening'][i], longest: i === 0,
  }));
  return { name, lang, items, letters: items.length, telegram: true, opened: false, now: new Date().toISOString(), open_at: new Date(Date.now() + 15000).toISOString() };
}
