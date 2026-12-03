/**
 * © 2026 Senti. Все права защищены (см. LICENSE в корне проекта).
 *
 * Тексты конструктора дня рождения на русском и узбекском. Конструктор и само
 * поздравление всегда на одном языке: что автор выбрал здесь, то и увидит
 * получатель (поле occasion.lang). Экраны получателя — в public/occasion.html.
 */

export const ROLES = ['friend', 'love', 'mom', 'dad', 'sibling', 'colleague', 'other'];

// Три готовых поздравления под каждую роль. Автор берёт любое и правит.
export const WISHES = {
  ru: {
    friend: [
      'С днём рождения! Спасибо, что ты есть — с тобой даже обычный вторник становится праздником. Пусть этот год будет таким же весёлым, как наши разговоры.',
      'С днём рождения! Пусть в этом году сбудется всё, о чём мы болтали до ночи. Я рядом, как всегда.',
      'Поздравляю! Желаю смелых планов, лёгких дней и людей рядом, с которыми хорошо. Один такой у тебя уже есть 😉',
    ],
    love: [
      'С днём рождения, моя радость. Ты делаешь мои дни теплее, и я хочу, чтобы этот год был таким же светлым, как ты.',
      'Сегодня твой день, но главный подарок — это ты. Спасибо, что ты рядом. Люблю.',
      'Пусть этот год будет полон всего, что заставляет тебя улыбаться. А я постараюсь быть одной из этих причин.',
    ],
    mom: [
      'Мама, с днём рождения! Спасибо за твою заботу, терпение и тепло. Пусть этот год будет спокойным, здоровым и счастливым.',
      'С днём рождения, мамочка! Всё хорошее во мне — от тебя. Очень тебя люблю.',
      'Мама, ты лучшая. Пусть каждый день этого года радует тебя так же, как ты радуешь нас.',
    ],
    dad: [
      'Папа, с днём рождения! Спасибо за поддержку и за то, что на тебя всегда можно положиться. Здоровья и сил.',
      'С днём рождения, пап! Ты мой пример. Пусть этот год будет спокойным и щедрым.',
      'Папа, поздравляю! Пусть всё задуманное получается, а дома всегда ждут тепло и мы.',
    ],
    sibling: [
      'С днём рождения! Мы можем спорить из-за ерунды, но лучше тебя всё равно никого нет. Пусть этот год будет классным.',
      'Поздравляю! Пусть в этом году всё получается с первого раза, а если нет — я рядом.',
      'С днём рождения! Спасибо, что ты всегда на моей стороне. Расти, но не слишком 😄',
    ],
    colleague: [
      'С днём рождения! Пусть работа радует, проекты получаются, а пятница наступает почаще.',
      'Поздравляю! Спасибо, что с тобой легко работать. Успехов, отдыха и хорошего настроения.',
      'С днём рождения! Пусть этот год принесёт интересные задачи, заслуженные победы и время на себя.',
    ],
    other: [
      'Ты человек, рядом с которым любой день становится лучше. Пусть этот год будет таким же тёплым, как ты.',
      'С днём рождения! Желаю тепла, людей рядом, которые тебя ценят, и поводов улыбаться каждый день.',
      'Поздравляю! Пусть этот год будет лёгким, щедрым и полным приятных сюрпризов.',
    ],
  },
  uz: {
    friend: [
      'Tug‘ilgan kuning bilan! Borliging uchun rahmat — sen bilan oddiy kun ham bayramga aylanadi. Bu yil ham suhbatlarimizdek quvnoq o‘tsin.',
      'Tug‘ilgan kuning muborak! Tungacha gaplashgan orzularimiz shu yil ro‘yobga chiqsin. Men har doimgidek yoningdaman.',
      'Tabriklayman! Dadil rejalar, yengil kunlar va yoningda yaxshi odamlar bo‘lishini tilayman. Shunday odamlardan biri allaqachon bor 😉',
    ],
    love: [
      'Tug‘ilgan kuning bilan, quvonchim. Sen kunlarimni iliqroq qilasan. Bu yil ham o‘zingdek yorug‘ bo‘lsin.',
      'Bugun sening kuning, lekin eng katta sovg‘a — bu sensan. Yonimda ekaning uchun rahmat. Seni sevaman.',
      'Bu yil seni kuldiradigan narsalarga to‘la bo‘lsin. Men esa shu sabablardan biri bo‘lishga harakat qilaman.',
    ],
    mom: [
      'Onajon, tug‘ilgan kuningiz bilan! G‘amxo‘rligingiz, sabr-toqatingiz va mehringiz uchun rahmat. Bu yil tinch, sog‘lom va baxtli o‘tsin.',
      'Tug‘ilgan kuningiz muborak, onajon! Mendagi eng yaxshi narsalar — sizdan. Sizni juda yaxshi ko‘raman.',
      'Onajon, siz eng yaxshisiz. Bu yilning har bir kuni siz bizni quvontirganingizdek sizni ham quvontirsin.',
    ],
    dad: [
      'Dadajon, tug‘ilgan kuningiz bilan! Qo‘llab-quvvatlaganingiz va doim tayanch bo‘lganingiz uchun rahmat. Sog‘lik va kuch tilayman.',
      'Tug‘ilgan kuningiz muborak, dada! Siz men uchun namunasiz. Bu yil tinch va barakali o‘tsin.',
      'Dadajon, tabriklayman! Barcha rejalaringiz amalga oshsin, uyda esa doim iliqlik va biz kutib turamiz.',
    ],
    sibling: [
      'Tug‘ilgan kuning bilan! Arzimas narsalar uchun tortishamiz, lekin baribir sendan yaxshisi yo‘q. Bu yil zo‘r o‘tsin.',
      'Tabriklayman! Bu yil hamma narsa birinchi urinishda chiqsin, chiqmasa — men yoningdaman.',
      'Tug‘ilgan kuning bilan! Doim men tomonda bo‘lganing uchun rahmat. Katta bo‘l, lekin juda emas 😄',
    ],
    colleague: [
      'Tug‘ilgan kuningiz bilan! Ish quvontirsin, loyihalar muvaffaqiyatli chiqsin, juma esa tez-tez kelsin.',
      'Tabriklayman! Siz bilan ishlash oson va yoqimli. Omad, dam olish va yaxshi kayfiyat tilayman.',
      'Tug‘ilgan kuningiz bilan! Bu yil qiziqarli vazifalar, munosib g‘alabalar va o‘zingiz uchun vaqt olib kelsin.',
    ],
    other: [
      'Sen bilan har qanday kun yaxshiroq bo‘ladi. Bu yil ham o‘zingdek iliq o‘tsin.',
      'Tug‘ilgan kuning bilan! Iliqlik, seni qadrlaydigan odamlar va har kuni tabassum uchun sabablar tilayman.',
      'Tabriklayman! Bu yil yengil, saxovatli va yoqimli syurprizlarga to‘la bo‘lsin.',
    ],
  },
};

export const UI = {
  ru: {
    back: '← Мои приглашения',
    title: 'Поздравление с днём рождения',
    adminTitle: 'Новые поводы',
    sub: 'Соберёшь за пару минут. Справа — ровно то, что увидит получатель.',
    adminSub: 'День рождения видят все. Остальные поводы — только ты, публикация для тебя бесплатная.',
    lang: 'Язык поздравления',
    what: 'Что хочешь сказать?',
    to: 'Кому', toPh: 'Имя', her: 'ей', him: 'ему',
    from: 'От кого', fromPh: 'Твоё имя', he: 'он', she: 'она',
    rel: 'Кто он(а) для тебя',
    roles: { friend: 'подруга / друг', love: 'любимый человек', mom: 'мама', dad: 'папа', sibling: 'брат / сестра', colleague: 'коллега', other: 'другое' },
    wish: 'Поздравление',
    variants: 'Готовые варианты — нажми, чтобы вставить',
    variant: (n) => `Вариант ${n}`,
    photos: 'Фото или GIF · до 5',
    photosHint: 'Первое — на обложке, остальные — слайдшоу на экране поздравления. Можно без фото.',
    add: '+ Добавить', fileTypes: 'JPG, PNG, GIF, MP4 до 10 МБ', remove: 'Убрать', cover: 'обложка',
    when: 'Когда открыть', now: 'сразу', midnight: 'в 00:00',
    whenHint: 'Ссылку можно отправить заранее: до полуночи по Ташкенту получатель увидит обратный отсчёт.',
    age: 'Сколько исполняется', agePh: 'можно не указывать',
    gift: 'Что в коробке', giftPh: 'пусто — без подарка',
    needTo: 'Напиши, кому', needFrom: 'Напиши, от кого', needDate: 'Выбери день, когда открыть',
    pay: (price) => `Оплатить · ${price} сум`, publishFree: 'Опубликовать бесплатно', saving: 'Сохраняем…',
    preview: 'так увидит получатель',
    payTitle: 'Как оплатить?', payClick: 'Оплатить через CLICK', payCard: 'Оплатить картой', payPayme: 'Оплатить через Payme',
    promoHave: 'Есть промокод?', promoPh: 'Промокод', promoApply: 'Применить', promoBad: 'Код не подошёл',
    promoOk: (p) => `Скидка ${p}%`, free: 'Бесплатно', publishPromo: 'Опубликовать бесплатно', cancel: 'Назад', sum: 'сум',
    loginTitle: 'Войди, чтобы оплатить',
    done: 'готово', linkReady: 'Ссылка готова',
    linkHint: 'Отправь её в любой мессенджер. Ответы придут в Telegram-бот и в «Мои приглашения».',
    copy: 'Скопировать', copied: 'Скопировано', openAs: 'Открыть как получатель', myInv: 'Мои приглашения', another: 'Сделать ещё одно',
    failed: 'Не получилось: ', network: 'Нет связи с сервером. Проверь интернет и попробуй ещё раз.',
    voice: 'Голосовое · до 30 секунд',
    voiceHint: 'Получатель услышит твой голос на экране поздравления. Можно без него.',
    record: '🎙 Записать', stop: '■ Стоп', recording: (n) => `Запись… ${n} с`, reRecord: 'Перезаписать',
    micDenied: 'Нет доступа к микрофону. Разреши его в настройках браузера.',
    midnightDemo: '▶ Посмотреть, как откроется в 00:00',
    photoAgain: 'После входа фото и голосовое не сохранились — добавь их ещё раз.',
  },
  uz: {
    back: '← Mening taklifnomalarim',
    title: 'Tug‘ilgan kun tabrigi',
    adminTitle: 'Yangi bayramlar',
    sub: 'Bir necha daqiqada tayyorlaysiz. O‘ngda — qabul qiluvchi aynan nimani ko‘rishi.',
    adminSub: 'Tug‘ilgan kun hamma uchun ochiq. Qolganlari faqat sizga ko‘rinadi.',
    lang: 'Tabrik tili',
    what: 'Nima demoqchisiz?',
    to: 'Kimga', toPh: 'Ism', her: 'ayol', him: 'erkak',
    from: 'Kimdan', fromPh: 'Ismingiz', he: 'erkak', she: 'ayol',
    rel: 'U siz uchun kim',
    roles: { friend: 'dugona / do‘st', love: 'sevimli inson', mom: 'onam', dad: 'dadam', sibling: 'aka-uka / opa-singil', colleague: 'hamkasb', other: 'boshqa' },
    wish: 'Tabrik',
    variants: 'Tayyor variantlar — qo‘yish uchun bosing',
    variant: (n) => `${n}-variant`,
    photos: 'Rasm yoki GIF · 5 tagacha',
    photosHint: 'Birinchisi muqovada, qolganlari tabrik ekranida slayd-shou bo‘ladi. Rasmsiz ham mumkin.',
    add: '+ Qo‘shish', fileTypes: 'JPG, PNG, GIF, MP4, 10 MB gacha', remove: 'Olib tashlash', cover: 'muqova',
    when: 'Qachon ochilsin', now: 'darhol', midnight: 'soat 00:00 da',
    whenHint: 'Havolani oldindan yuborish mumkin: Toshkent vaqti bilan yarim tungacha qabul qiluvchi teskari sanoqni ko‘radi.',
    age: 'Necha yoshga to‘lyapti', agePh: 'ko‘rsatmasa ham bo‘ladi',
    gift: 'Qutida nima bor', giftPh: 'bo‘sh — sovg‘asiz',
    needTo: 'Kimga ekanini yozing', needFrom: 'Kimdan ekanini yozing', needDate: 'Ochiladigan kunni tanlang',
    pay: (price) => `To‘lash · ${price} so‘m`, publishFree: 'Bepul e’lon qilish', saving: 'Saqlanmoqda…',
    preview: 'qabul qiluvchi shunday ko‘radi',
    payTitle: 'Qanday to‘laysiz?', payClick: 'CLICK orqali to‘lash', payCard: 'Karta bilan to‘lash', payPayme: 'Payme orqali to‘lash',
    promoHave: 'Promokodingiz bormi?', promoPh: 'Promokod', promoApply: 'Qo‘llash', promoBad: 'Kod mos kelmadi',
    promoOk: (p) => `${p}% chegirma`, free: 'Bepul', publishPromo: 'Bepul e’lon qilish', cancel: 'Orqaga', sum: 'so‘m',
    loginTitle: 'To‘lash uchun kiring',
    done: 'tayyor', linkReady: 'Havola tayyor',
    linkHint: 'Uni istalgan messenjerga yuboring. Javoblar Telegram-botga va «Mening taklifnomalarim»ga keladi.',
    copy: 'Nusxalash', copied: 'Nusxalandi', openAs: 'Qabul qiluvchi sifatida ochish', myInv: 'Mening taklifnomalarim', another: 'Yana bittasini yaratish',
    failed: 'Xatolik: ', network: 'Server bilan aloqa yo‘q. Internetni tekshirib, qayta urinib ko‘ring.',
    voice: 'Ovozli xabar · 30 soniyagacha',
    voiceHint: 'Qabul qiluvchi ovozingizni tabrik ekranida eshitadi. Ovozsiz ham mumkin.',
    record: '🎙 Yozib olish', stop: '■ To‘xtatish', recording: (n) => `Yozilmoqda… ${n} s`, reRecord: 'Qayta yozish',
    micDenied: 'Mikrofonga ruxsat yo‘q. Brauzer sozlamalarida ruxsat bering.',
    midnightDemo: '▶ Soat 00:00 dagi ochilishni ko‘rish',
    photoAgain: 'Kirgandan keyin rasm va ovozli xabar saqlanmadi — ularni qaytadan qo‘shing.',
  },
};
