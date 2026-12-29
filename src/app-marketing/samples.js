/** © 2026 Senti. Образцы поздравлений на главной. Имена выдуманы, картинки в public/samples сняты с этих же данных. */
const ru = {
  newyear: { scn: 'newyear', lang: 'ru', to: 'Мама', from: 'Дилноза', toF: true, fromF: true, rel: 'mom' },
  bday: { scn: 'bday', lang: 'ru', to: 'Камила', from: 'Азиз', toF: true, fromF: false, rel: 'friend', age: '21', gift: 'билеты на концерт' },
  sorry: { scn: 'sorry', lang: 'ru', to: 'Мадина', from: 'Тимур', toF: true, fromF: false, reason: 'за то, что забыл про наш вечер', peace: ['кофе за мной', 'прогулка'] },
};
const uz = {
  newyear: { scn: 'newyear', lang: 'uz', to: 'Onajon', from: 'Dilnoza', rel: 'mom' },
  bday: { scn: 'bday', lang: 'uz', to: 'Kamila', from: 'Aziz', rel: 'friend', age: '21', gift: 'konsertga chipta' },
  sorry: { scn: 'sorry', lang: 'uz', to: 'Madina', from: 'Temur', toF: true, fromF: false, reason: 'oqshomimizni unutib qo‘yganim uchun', peace: ['qahva mendan', 'birga sayr'] },
};
export const SAMPLES = { ru, uz };
