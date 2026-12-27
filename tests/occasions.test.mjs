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
  assert.deepEqual(parseBoxStart(`box-abcd1234-${key}`), { slug: 'abcd1234', key });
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
