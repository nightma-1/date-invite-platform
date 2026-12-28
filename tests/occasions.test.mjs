// Поводы: клиентам открыты день рождения (25 000 сум) и Новый год (бесплатно, только в сезон)
import test from 'node:test';
import assert from 'node:assert/strict';
import { occasionPrice, isPublicOccasion, BIRTHDAY_PRICE } from '../src/lib/occasions.js';

test('день рождения стоит 25 000 и открыт всем', () => {
  assert.equal(BIRTHDAY_PRICE, 25000);
  assert.equal(occasionPrice('bday'), 25000);
  assert.equal(isPublicOccasion('bday'), true);
});

test('Новый год бесплатный, пока идёт сезон, и сам закрывается 8 января', async () => {
  const { isNewYearSeason, isBoxSeason } = await import('../src/lib/newyearSeason.js');
  const { NEWYEAR_PRICE } = await import('../src/lib/occasions.js');
  assert.equal(NEWYEAR_PRICE, 0);
  assert.equal(isNewYearSeason(Date.parse('2026-12-28T12:00:00+05:00')), true);
  assert.equal(isNewYearSeason(Date.parse('2027-01-07T23:59:00+05:00')), true);
  assert.equal(isNewYearSeason(Date.parse('2027-01-08T00:01:00+05:00')), false);
  assert.equal(isPublicOccasion('newyear'), isNewYearSeason());
  assert.equal(occasionPrice('newyear'), isNewYearSeason() ? 0 : null);
  assert.equal(isBoxSeason(Date.parse('2026-12-31T23:59:59+05:00')), true);
  assert.equal(isBoxSeason(Date.parse('2027-01-01T00:00:00+05:00')), false);
});

test('бот: ссылка шкатулки разбирается, чужие — нет', async () => {
  const { parseBoxStart, boxMessage } = await import('../api/_lib/newyearBox.js');
  const key = 'a'.repeat(24);
  assert.deepEqual(parseBoxStart(`box-abcd1234-${key}`), { slug: 'abcd1234', key, device: null });
  // с пропуском браузера; предел Telegram — 64 знака
  assert.deepEqual(parseBoxStart(`box-abcd1234-${key}-${key}`), { slug: 'abcd1234', key, device: key });
  assert.equal(`box-abcd1234-${key}-${key}`.length <= 64, true);
  assert.equal(parseBoxStart(`box-abcd1234-${key}x`), null);
  assert.equal(`box-abcd1234-${key}`.length <= 64, true);
  const m = boxMessage('letter', { slug: 'abcd1234', owner_key: key, name: '<b>', lang: 'ru', letters: 2 });
  assert.match(m.text, /<b>2<\/b>/);
  assert.match(boxMessage('opened', { slug: 'a', owner_key: key, name: '<i>x', lang: 'uz', letters: 1 }).text, /&lt;i&gt;x/);
});

test('ближайшее 1 января считается по Ташкенту', async () => {
  const { nextNewYearDate } = await import('../src/lib/occasions.js');
  assert.equal(nextNewYearDate(new Date('2026-12-11T10:00:00Z')), '2027-01-01');
  // 31 декабря 20:00 UTC — в Ташкенте уже 1 января
  assert.equal(nextNewYearDate(new Date('2026-12-31T20:00:00Z')), '2028-01-01');
});

test('Новый год: язык, роль, голосовое, музыка; открытие только 1 января', async () => {
  const { cleanOccasion } = await import('../api/click/create.js');
  const o = cleanOccasion({
    scn: 'newyear', lang: 'uz', rel: 'dad', to: 'Aziz', from: 'Kamola', age: '30', gift: 'Sovg‘a', wish: 'Yangi yil muborak!',
    openAt: '2027-01-01', voice: { url: 'https://cdn.example/v.webm', type: 'audio/webm', dur: 5 },
    song: { url: 'https://cdn.example/s.mp3', type: 'audio/mpeg', name: 'Trek' },
  });
  assert.equal(o.lang, 'uz');
  assert.equal(o.rel, 'dad');
  assert.equal(o.age, '');
  assert.equal(o.gift, 'Sovg‘a');
  assert.equal(o.openAt, '2027-01-01');
  assert.equal(o.voice.dur, 5);
  assert.equal(o.song.name, 'Trek');
  assert.equal(cleanOccasion({ scn: 'newyear', to: 'A', from: 'B', openAt: '2026-12-25' }).openAt, '');
});

test('остальные поводы клиентам не продаются', () => {
  for (const scn of ['sorry', 'women', 'anniv', 'proud', undefined, '']) {
    assert.equal(occasionPrice(scn), null);
    assert.equal(isPublicOccasion(scn), false);
  }
});

test('сервер чистит черновик повода: белый список полей и длины', async () => {
  const { cleanOccasion } = await import('../api/click/create.js');
  const o = cleanOccasion({
    scn: 'bday', lang: 'uz', rel: 'mom', to: '  Dilnoza  ', from: 'Aziz', age: '999', gift: 'x'.repeat(80),
    wish: 'Onajon!', openAt: '2026-12-25', evil: '<script>', photos: [
      { url: 'https://cdn.example/a.jpg', type: 'image/jpeg' },
      { url: 'javascript:alert(1)' }, { url: 'blob:https://senti.uz/1' },
    ],
  });
  assert.equal(o.to, 'Dilnoza');
  assert.equal(o.lang, 'uz');
  assert.equal(o.rel, 'mom');
  assert.equal(o.age, '');
  assert.equal(o.gift.length, 50);
  assert.equal(o.evil, undefined);
  assert.deepEqual(o.photos, [{ url: 'https://cdn.example/a.jpg', type: 'image/jpeg' }]);
  assert.equal(o.photo, 'https://cdn.example/a.jpg');
  assert.equal(cleanOccasion({ scn: 'bday', to: '', from: 'A' }), null);
  assert.equal(cleanOccasion({ scn: 'hack', to: 'A', from: 'B' }), null);
});

test('голосовое: пропускаем только https-аудио и только у дня рождения', async () => {
  const { cleanOccasion } = await import('../api/click/create.js');
  const ok = cleanOccasion({ scn: 'bday', to: 'A', from: 'B', voice: { url: 'https://cdn.example/v.webm', type: 'audio/webm', dur: 12.4 } });
  assert.deepEqual(ok.voice, { url: 'https://cdn.example/v.webm', type: 'audio/webm', dur: 12 });
  assert.equal(cleanOccasion({ scn: 'bday', to: 'A', from: 'B', voice: { url: 'https://x/v.png', type: 'image/png' } }).voice, undefined);
  assert.equal(cleanOccasion({ scn: 'bday', to: 'A', from: 'B', voice: { url: 'http://x/v.webm', type: 'audio/webm' } }).voice, undefined);
  assert.equal(cleanOccasion({ scn: 'women', to: 'A', from: 'B', voice: { url: 'https://x/v.webm', type: 'audio/webm' } }).voice, undefined);
});

test('фоновая музыка: только https-аудио у дня рождения', async () => {
  const { cleanOccasion } = await import('../api/click/create.js');
  const ok = cleanOccasion({ scn: 'bday', to: 'A', from: 'B', song: { url: 'https://cdn.example/s.mp3', type: 'audio/mpeg', name: 'Трек' } });
  assert.deepEqual(ok.song, { url: 'https://cdn.example/s.mp3', type: 'audio/mpeg', name: 'Трек' });
  assert.equal(cleanOccasion({ scn: 'bday', to: 'A', from: 'B', song: { url: 'https://x/s.mp4', type: 'video/mp4' } }).song, undefined);
  assert.equal(cleanOccasion({ scn: 'sorry', to: 'A', from: 'B', song: { url: 'https://x/s.mp3', type: 'audio/mpeg' } }).song, undefined);
});

test('шкатулка в Telegram: картинка и ссылка в чат, чужой ключ не подходит', async () => {
  const { storyMessage, sendStory, myBox } = await import('../api/_lib/newyearBox.js');
  const box = { slug: 'abcd1234', owner_key: 'a'.repeat(24), letters: 3, open_at: '2099-01-01T00:00:00Z' };
  const m = storyMessage(box, 'uz');
  assert.match(m.photo, /box=abcd1234&story=1&lang=uz&n=3$/);
  assert.match(m.caption, /<code>https:\/\/[^<]+\/b\/abcd1234<\/code>/);
  assert.ok(!m.caption.includes(box.owner_key) && !m.photo.includes(box.owner_key));
  const admin = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: box }) }) }) }) };
  assert.equal((await sendStory(admin, 5, { slug: box.slug, key: 'b'.repeat(24) })).status, 404);
  assert.equal((await sendStory(admin, 5, { slug: 'x', key: '' })).status, 400);
  // Привязка: только по верному ключу и только пока шкатулка ничья
  const calls = [];
  const q = { update(v) { calls.push(['update', v]); return q; }, select() { return q; }, order() { return q; }, eq(...a) { calls.push(['eq', ...a]); return q; }, is(...a) { calls.push(['is', ...a]); return Promise.resolve({ error: null }); }, limit: async () => ({ data: [box] }) };
  assert.deepEqual(await myBox({ from: () => q, rpc: async () => ({ data: { joined: 0 }, error: null }) }, 7, [{ slug: 'abcd1234', key: box.owner_key }, { slug: "x'", key: '1' }]), [{ slug: box.slug, key: box.owner_key }]);
  assert.equal(calls.filter((c) => c[0] === 'update').length, 1);
  assert.ok(calls.some((c) => c[0] === 'eq' && c[1] === 'owner_key') && calls.some((c) => c[0] === 'is' && c[1] === 'chat_id'));
});

test('шкатулка: приглашение и карточка ведут внутрь Telegram', async () => {
  const { parseBoxInvite, shareCard } = await import('../api/_lib/newyearBox.js');
  assert.deepEqual(parseBoxInvite('w-abcd1234'), { slug: 'abcd1234' });
  assert.deepEqual(parseBoxInvite('newbox'), { slug: null });
  for (const x of ['w-ABCD1234', 'w-abcd12345', 'box-abcd1234', '', undefined]) assert.equal(parseBoxInvite(x), null);
  const box = { slug: 'abcd1234', owner_key: 'k'.repeat(24), name: '<b>A' };
  const start = shareCard(box, { username: 'bot' }, 'ru');
  assert.equal(start.reply_markup.inline_keyboard[0][0].url, 'https://t.me/bot?start=w-abcd1234');
  assert.match(shareCard(box, { username: 'bot', has_main_web_app: true }, 'uz').reply_markup.inline_keyboard[1][0].url, /startapp=newbox$/);
  assert.ok(start.input_message_content.message_text.includes('&lt;b&gt;A') && !JSON.stringify(start).includes(box.owner_key));
});

test('бот: приветствие про шкатулку до Нового года, потом снова про свидания', async () => {
  process.env.SUPABASE_URL ||= 'http://x'; process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'x';
  const { startMessage } = await import('../api/telegram/webhook.js');
  const before = Date.parse('2026-12-28T12:00:00+05:00'); const after = Date.parse('2027-01-01T00:00:01+05:00');
  assert.match(startMessage('ru', before).text, /шкатулку/); assert.doesNotMatch(startMessage('ru', before).text, /свидани/);
  assert.match(startMessage('uz', before).text, /qutichangizni/);
  assert.match(startMessage('ru', after).text, /свидание/);
  assert.deepEqual(startMessage('ru', after).reply_markup.inline_keyboard.map((r) => new URL(r[0].web_app.url).pathname), ['/date', '/congrats', '/box', '/dashboard']);
  assert.match(startMessage('uz', before).reply_markup.inline_keyboard[0][0].web_app.url, /\/box\?lang=uz&utm_source/);
});

test('шкатулка: рост и догадки', async () => {
  const { levelOf, lettersToNext, isRightGuess, boxStats } = await import('../src/lib/boxLevels.js');
  assert.deepEqual([0, 1, 2, 3, 5, 10, 19, 20, 500].map(levelOf), [0, 1, 1, 2, 3, 4, 4, 5, 5]);
  assert.deepEqual([0, 1, 5, 20].map(lettersToNext), [1, 2, 5, 0]);
  assert.ok(isRightGuess('аня', 'Аня Ли') && isRightGuess('Timur', 'Тимур') && isRightGuess('Семён ', 'семен') && isRightGuess('O‘tkir', 'Otkir'));
  assert.ok(!isRightGuess('А', 'Аня') && !isRightGuess('', 'Аня') && !isRightGuess('Рустам', 'Тимур') && !isRightGuess('!!!', '❤️'));
  assert.deepEqual(boxStats([{ words: 3, guess: 'Аня', author: 'Аня' }, { words: 2, guess: 'Q', author: 'W' }, { words: 1, author: 'E' }]), { letters: 3, words: 6, tried: 2, right: 1 });
});

test('шкатулка: рисунок каждого уровня и итог на картинке', async () => {
  const { chestSvg } = await import('../src/app-box/boxArt.js');
  const { storyMessage } = await import('../api/_lib/newyearBox.js');
  assert.ok(!chestSvg(1).includes('bx-bulb') && chestSvg(3).includes('bx-bulb') && chestSvg(5).includes('bx-flake'));
  assert.ok(!chestSvg(2, { level: 0 }).includes('undefined') && !chestSvg(25).includes('NaN'));
  const box = { slug: 'abcd1234', letters: 4, open_at: '2020-01-01T00:00:00Z' };
  assert.match(storyMessage(box, 'ru', '2-3-40').photo, /&o=1&g=2-3-40$/); assert.doesNotMatch(storyMessage(box, 'ru', '2-3-4&x=1').photo, /&g=/);
});

test('шкатулки круглый год: даты, тексты, ответы, порядок', async () => {
  const { boxDate, boxTexts, BOX_TEXTS } = await import('../src/app-box/boxTexts.js');
  const { boxMessage, parseReplyStart, sortBoxes, shareCard } = await import('../api/_lib/newyearBox.js');
  const at = '2027-03-04T19:00:00Z';
  assert.equal(boxDate(at, 'ru'), '5 марта'); assert.equal(boxDate(at, 'uz'), '5-mart');
  assert.deepEqual(Object.keys(BOX_TEXTS.ru).sort(), Object.keys(BOX_TEXTS.uz).sort());
  for (const lang of ['ru', 'uz']) for (const kind of ['bday', 'date']) {
    const t = boxTexts(lang, kind, at);
    const all = Object.entries(t).filter(([k]) => ['newTitle', 'newSub', 'storyTitle', 'storySub', 'shareText', 'openedTitle', 'bodyPh', 'opensAt', 'guessNew'].includes(k)).map(([, v]) => v).join(' ') + t.guestSub('X') + t.sentSub('X');
    assert.doesNotMatch(all, /январ|yanvar|Новы[йм] год|новогодн|Yangi yil|undefined/);
  }
  const box = { slug: 'abcd1234', owner_key: 'k'.repeat(24), name: 'A', lang: 'ru', letters: 2, kind: 'bday', open_at: at };
  assert.match(boxMessage('opened', box).text, /с днём рождения/); assert.match(boxMessage('linked', box).text, /5 марта/);
  assert.match(boxMessage('linked', { ...box, kind: 'ny' }).text, /1 января/); assert.match(shareCard(box, { username: 'b' }, 'ru').input_message_content.message_text, /5 марта/);
  assert.deepEqual(parseReplyStart(`r-12-${'a'.repeat(24)}`), { id: 12, key: 'a'.repeat(24) }); assert.equal(parseReplyStart('r-x-1'), null);
  const now = Date.parse('2027-02-01T00:00:00Z');
  assert.deepEqual(sortBoxes([{ slug: 'ny', letters: 9, open_at: '2026-12-31T19:00:00Z' }, { slug: 'b', letters: 0, open_at: at }], now).map((b) => b.slug), ['b', 'ny']);
});

test('шкатулка: фото и голос только хозяину и только после открытия', async () => {
  const { mediaLinks, mediaUpload, linkAuthor } = await import('../api/_lib/newyearBox.js');
  const key = 'k'.repeat(24); const row = (open) => ({ photo: 'p', voice: null, hidden_at: null, ny_boxes: { owner_key: key, open_at: open } });
  const db = (data) => { const q = { select: () => q, eq: () => q, is: () => q, update: () => q, maybeSingle: async () => ({ data }) }; return { from: () => q, storage: { from: () => ({ createSignedUrl: async (p) => ({ data: { signedUrl: `u/${p}` } }), createSignedUploadUrl: async () => ({ data: { token: 't' } }) }) } }; };
  const past = '2020-01-01T00:00:00Z'; const future = '2099-01-01T00:00:00Z'; const a = { slug: 'abcd1234', key, id: 1 };
  assert.deepEqual(await mediaLinks(db(row(past)), a), { photo: 'u/p' });
  assert.equal(await mediaLinks(db(row(future)), a), null); assert.equal(await mediaLinks(db(row(past)), { ...a, key: 'x'.repeat(24) }), null);
  assert.equal(await mediaLinks(db({ ...row(past), hidden_at: past }), a), null);
  assert.match((await mediaUpload(db({ open_at: future, kind: 'ny' }), { slug: 'abcd1234', type: 'photo' })).path, /^abcd1234\/[a-z0-9-]{36}\.jpg$/);
  assert.equal(await mediaUpload(db({ open_at: past }), { slug: 'abcd1234', type: 'photo' }), null); assert.equal(await mediaUpload(db({ open_at: future, kind: 'ny' }), { slug: 'abcd1234', type: 'constructor' }), null);
  assert.equal(await mediaUpload(db({ open_at: future, kind: 'bday' }), { slug: 'abcd1234', type: 'photo' }), null); assert.ok(await mediaUpload(db({ open_at: future, kind: 'bday', kit_at: past }), { slug: 'abcd1234', type: 'photo' }));
  const letter = { id: 1, reply_key: key, author_chat: 5, reply: 'да', ny_boxes: { slug: 'abcd1234', name: 'A', lang: 'ru' } };
  assert.equal(await linkAuthor(db(letter), { id: 1, key }, 6), null); assert.match((await linkAuthor(db(letter), { id: 1, key }, 5)).text, /«да»/);
  assert.equal(await linkAuthor(db(letter), { id: 1, key: 'z'.repeat(24) }, 5), null);
});

test('платное в шкатулках: заказ проверяет сервер, цена не от клиента', async () => {
  const { parseBoxOrder, isBoxDate, BOX_PRICES } = await import('../src/lib/boxShop.js');
  const now = Date.parse('2026-12-28T18:00:00+05:00'); const ok = { product: 'surprise', name: ' Ка\u200Bмила ', host: 'Аня', date: '2027-03-05', amount: 1, lang: 'xx' };
  const o = parseBoxOrder(ok, now); assert.equal(o.amount, BOX_PRICES.surprise); assert.deepEqual(o.payload, { name: 'Ка мила', host: 'Аня', date: '2027-03-05', lang: 'ru' });
  for (const bad of [{ name: '' }, { host: ' ' }, { date: '2026-12-28' }, { date: '2027-02-30' }, { date: '2029-01-01' }, { date: null }, { product: 'x' }]) assert.equal(parseBoxOrder({ ...ok, ...bad }, now), null, JSON.stringify(bad));
  assert.equal(isBoxDate('2026-12-29', now), true); assert.equal(parseBoxOrder({ product: 'kit', slug: 'abcd1234', key: 'short' }), null);
  assert.equal(parseBoxOrder({ product: 'kit', slug: 'abcd1234', key: 'k'.repeat(24) }).amount, BOX_PRICES.kit);
});
