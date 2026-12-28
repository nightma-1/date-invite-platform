import test from 'node:test';
import assert from 'node:assert/strict';
import { fillDate, humanDate, shortDate } from '../src/lib/humanDate.js';
import { cleanToName } from '../src/lib/toName.js';

test('дата словами на трёх языках', () => {
  assert.equal(humanDate('2027-01-05', 'ru'), '5 января, вторник');
  assert.equal(humanDate('2027-01-05', 'uz-UZ'), '5-yanvar, seshanba');
  assert.equal(humanDate('2027-01-05', 'en'), 'Tuesday, January 5');
  assert.equal(shortDate('2027-12-31', 'ru'), '31 декабря');
});

test('не дату не портим', () => {
  assert.equal(humanDate('в субботу', 'ru'), 'в субботу');
  assert.equal(humanDate('2027-02-31', 'ru'), '2027-02-31');
  assert.equal(humanDate(null, 'ru'), '');
});

test('{date} и {time} подставляются в текст автора', () => {
  assert.equal(fillDate('Жду {date} в {time}!', { date: '2027-01-05', time: '19:00:00' }, 'ru'), 'Жду 5 января в 19:00!');
  assert.equal(fillDate('Без даты', {}, 'ru'), 'Без даты');
});

test('имя для салюта: буквы любых алфавитов, без мусора', () => {
  assert.equal(cleanToName('  Do‘stlarim '), 'Do‘stlarim ');
  assert.equal(cleanToName('<b>Камила</b>'), 'bКамилаb');
  assert.equal(cleanToName('Очень-очень длинное имя').length, 14);
});
