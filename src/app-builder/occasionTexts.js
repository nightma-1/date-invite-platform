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

// Новогодние поздравления: по три на роль, ru и uz. Маме, папе и коллеге — на «siz».
export const WISHES_NY = {
  ru: {
    friend: [
      'С Новым годом! Спасибо, что этот год был с тобой — с тобой даже обычные дни получались весёлыми. Пусть в новом будет ещё больше поводов смеяться вместе.',
      'С Новым годом! Пусть сбудется всё, что мы обещали себе в декабре, и даже то, о чём мы пока не мечтали.',
      'С наступающим! Желаю лёгкого года, смелых планов и людей рядом, с которыми тепло. Один такой у тебя уже есть 😉',
    ],
    love: [
      'С Новым годом, моя радость. Лучшее в этом году — ты. Пусть следующий будет нашим: тёплым, спокойным и полным счастливых дней.',
      'Загадываю одно желание на двоих: встретить вместе ещё много таких ночей. С Новым годом, люблю тебя.',
      'Пусть новый год принесёт тебе всё, о чём ты мечтаешь. А я постараюсь быть рядом в каждом его дне.',
    ],
    mom: [
      'Мама, с Новым годом! Спасибо за твою заботу и тепло весь этот год. Пусть новый будет спокойным, здоровым и счастливым.',
      'С Новым годом, мамочка! Пусть в доме всегда будет уютно, а поводов улыбаться — каждый день. Очень тебя люблю.',
      'Мама, с праздником! Пусть этот год подарит тебе столько же радости, сколько ты даришь нам.',
    ],
    dad: [
      'Папа, с Новым годом! Спасибо, что на тебя всегда можно положиться. Пусть новый год будет щедрым на здоровье и силы.',
      'С Новым годом, пап! Пусть всё задуманное получается, а дома всегда ждут тепло и мы.',
      'Папа, с праздником! Желаю спокойного года, хороших новостей и больше времени на то, что ты любишь.',
    ],
    sibling: [
      'С Новым годом! Мы можем спорить из-за ерунды, но встречать праздник без тебя было бы скучно. Пусть этот год будет классным.',
      'С наступающим! Пусть в новом году всё получается с первого раза, а если нет — я рядом.',
      'С Новым годом! Спасибо, что ты всегда на моей стороне. Пусть год будет таким же крутым, как ты.',
    ],
    colleague: [
      'С Новым годом! Спасибо за этот год — с вами легко работать. Пусть в новом будут интересные задачи и заслуженный отдых.',
      'С наступающим! Желаю успешных проектов, спокойных понедельников и почаще поводов для радости.',
      'С Новым годом! Пусть год принесёт новые победы, хорошую команду рядом и время на себя.',
    ],
    other: [
      'С Новым годом! Пусть этот год будет лёгким и щедрым на всё, что ты любишь.',
      'С наступающим! Желаю тепла, людей рядом, которые тебя ценят, и поводов улыбаться каждый день.',
      'С Новым годом! Пусть сбудется хотя бы одно большое желание и много маленьких.',
    ],
  },
  uz: {
    friend: [
      'Yangi yiling bilan! Bu yil sen bilan o‘tgani uchun rahmat — oddiy kunlar ham quvnoq bo‘ldi. Yangi yilda birga kulish uchun sabablar yanada ko‘p bo‘lsin.',
      'Yangi yil muborak! Dekabrda o‘zimizga bergan va‘dalar ham, hali orzu qilmaganlarimiz ham ro‘yobga chiqsin.',
      'Yangi yiling bilan! Yengil yil, dadil rejalar va yoningda iliq odamlar bo‘lishini tilayman. Shunday odamlardan biri allaqachon bor 😉',
    ],
    love: [
      'Yangi yiling bilan, quvonchim. Bu yilning eng yaxshi narsasi — sen. Keyingi yil bizniki bo‘lsin: iliq, tinch va baxtli kunlarga to‘la.',
      'Ikkimiz uchun bitta tilak qilaman: shunday tunlarni birga yana ko‘p kutib olaylik. Yangi yil muborak, seni sevaman.',
      'Yangi yil senga orzu qilgan hamma narsani olib kelsin. Men esa uning har bir kunida yoningda bo‘lishga harakat qilaman.',
    ],
    mom: [
      'Onajon, Yangi yilingiz bilan! Butun yil davomidagi g‘amxo‘rligingiz va mehringiz uchun rahmat. Yangi yil tinch, sog‘lom va baxtli o‘tsin.',
      'Yangi yilingiz muborak, onajon! Uyimizda doim shinamlik, har kuni esa tabassum uchun sabab bo‘lsin. Sizni juda yaxshi ko‘raman.',
      'Onajon, bayramingiz bilan! Bu yil sizga biz uchun qilgan quvonchingizcha quvonch keltirsin.',
    ],
    dad: [
      'Dadajon, Yangi yilingiz bilan! Doim tayanch bo‘lganingiz uchun rahmat. Yangi yil sog‘lik va kuch-quvvatga boy bo‘lsin.',
      'Yangi yilingiz muborak, dada! Barcha rejalaringiz amalga oshsin, uyda esa doim iliqlik va biz kutib turamiz.',
      'Dadajon, bayramingiz bilan! Tinch yil, xushxabarlar va sevgan ishlaringiz uchun ko‘proq vaqt tilayman.',
    ],
    sibling: [
      'Yangi yiling bilan! Arzimas narsalar uchun tortishamiz, lekin bayramni sensiz kutib olish zerikarli bo‘lardi. Bu yil zo‘r o‘tsin.',
      'Yangi yil muborak! Yangi yilda hamma narsa birinchi urinishda chiqsin, chiqmasa — men yoningdaman.',
      'Yangi yiling bilan! Doim men tomonda bo‘lganing uchun rahmat. Yil o‘zingdek zo‘r bo‘lsin.',
    ],
    colleague: [
      'Yangi yilingiz bilan! Bu yil uchun rahmat — siz bilan ishlash oson. Yangi yilda qiziqarli vazifalar va munosib dam olish bo‘lsin.',
      'Yangi yilingiz muborak! Muvaffaqiyatli loyihalar, tinch dushanbalar va quvonch uchun ko‘proq sabablar tilayman.',
      'Yangi yilingiz bilan! Yil yangi g‘alabalar, yaxshi jamoa va o‘zingiz uchun vaqt olib kelsin.',
    ],
    other: [
      'Yangi yil muborak! Bu yil yengil va sevgan hamma narsangizga saxovatli bo‘lsin.',
      'Yangi yilingiz bilan! Iliqlik, sizni qadrlaydigan odamlar va har kuni tabassum uchun sabablar tilayman.',
      'Yangi yil muborak! Hech bo‘lmasa bitta katta va ko‘plab kichik orzular ushalsin.',
    ],
  },
};

export const UI = {
  ru: {
    back: '← Мои приглашения',
    steps: ['Кого поздравляем?', 'Что скажем?', 'Фото и голос', 'Всё верно?'], stepsSorry: ['Кому это?', 'За что извиняешься?', 'Предложение мира', 'Главный вопрос', 'После «Да»', 'Всё верно?'],
    stepOf: (n, of) => `Шаг ${n} из ${of}`, next: 'Дальше', skip: 'Дальше без фото', prev: 'Назад', change: 'Изменить', adminMore: 'Другие поводы, видишь только ты',
    sumNone: 'Не добавлены', sumPhotos: 'Фото', sumVoice: 'голос', sumSong: 'музыка',
    title: 'Поздравление с днём рождения',
    titleNy: 'Поздравление с Новым годом',
    gifPick: 'Выбрать гифку Senti', gifHide: 'Скрыть гифки', gifAll: 'Все', gifLoading: 'Загружаем гифки…', gifRetry: 'Гифки не загрузились. Попробовать ещё раз',
    frameHint: 'Двигай фото, чтобы выбрать кадр', frameZoom: 'Приблизить', frameReset: 'Сбросить', frameDone: 'Готово', frameEdit: 'Настроить кадр', makeCover: 'Сделать обложкой',
    occSorry: 'Попросить прощения',
    sorry: {
      reason: 'За что извиняешься', reasonPh: 'Коротко и честно. Например: за то, что опоздал на час.',
      peace: 'Предложение мира', peaceHint: 'Каждое станет купоном, до 5. Можно не выбирать, тогда этого экрана не будет.', ownPh: 'Свой вариант', ownAdd: 'Добавить', ownFull: 'Можно до 5 купонов. Убери один, чтобы добавить новый.',
      photo: 'Фото или GIF на этом экране', photoAdd: 'Добавить фото или GIF', photoSwap: 'Заменить', title: 'Заголовок на экране', yesBtn: 'Кнопка «Да»', photoHint: 'Можно без фото.',
      yesHint: 'Здесь тебя простили. Получатель сможет ответить реакцией или словами, и ответ придёт тебе.',
      calm: 'Кнопка «Нет» убегает пять раз, потом превращается в «Мне нужно время». Так у человека всегда есть честный ответ.',
    },
    occasion: 'Повод', occBday: 'День рождения', occNy: 'Новый год 🎄',
    midnightNy: 'в полночь 1 января',
    whenHintNy: 'Отправь ссылку заранее: до полуночи 1 января получатель увидит обратный отсчёт, а ровно в 00:00 — салют со своим именем.',
    songHintNy: 'Играет с первой секунды до конца. Затихает только под голосовое. Загружай только музыку, которую можно использовать.',
    adminTitle: 'Новые поводы',
    sub: 'Соберёшь за пару минут. Справа — ровно то, что увидит получатель.',
    adminSub: 'День рождения и Новый год видят все. Остальные поводы — только ты, публикация для тебя бесплатная.',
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
    photosHint: 'Первое — на обложке, остальные — слайдшоу на экране поздравления. Нажми на фото, чтобы сдвинуть или приблизить. Можно без фото.',
    add: '+ Добавить', fileTypes: 'JPG, PNG, GIF, MP4 до 10 МБ', remove: 'Убрать', cover: 'обложка',
    when: 'Когда открыть', now: 'сразу', midnight: 'в 00:00',
    whenHint: 'Ссылку можно отправить заранее: до полуночи по Ташкенту получатель увидит обратный отсчёт.',
    age: 'Сколько исполняется', agePh: 'можно не указывать',
    gift: 'Что в коробке', giftPh: 'пусто — без подарка',
    needTo: 'Напиши, кому', needFrom: 'Напиши, от кого', needDate: 'Выбери день, когда открыть',
    pay: (price) => `Оплатить · ${price} сум`, publishFree: 'Опубликовать бесплатно', saving: 'Сохраняем…',
    preview: 'Так увидит получатель',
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
    photoAgain: 'После входа фото, голосовое и музыка не сохранились — добавь их ещё раз.',
    saveEdit: 'Сохранить изменения', savedEdit: 'Изменения сохранены', editMissing: 'Не нашли это поздравление.',
    song: 'Музыка фоном · MP3 до 10 МБ',
    songHint: 'Играет с первой секунды до конца и заменяет «Happy Birthday». Затихает только под голосовое. Загружай только музыку, которую можно использовать.',
    songPick: '🎵 Выбрать трек', songBad: 'Нужен аудиофайл MP3, M4A, OGG или WAV до 10 МБ.',
  },
  uz: {
    back: '← Mening taklifnomalarim',
    steps: ['Kimni tabriklaymiz?', 'Nima deymiz?', 'Rasm va ovoz', 'Hammasi to‘g‘rimi?'], stepsSorry: ['Kimga?', 'Nima uchun uzr?', 'Yarashish taklifi', 'Asosiy savol', '«Ha»dan keyin', 'Hammasi to‘g‘rimi?'],
    stepOf: (n, of) => `${of} qadamdan ${n}-qadam`, next: 'Davom etish', skip: 'Rasmsiz davom etish', prev: 'Orqaga', change: 'O‘zgartirish', adminMore: 'Boshqa bayramlar, faqat siz ko‘rasiz',
    sumNone: 'Qo‘shilmagan', sumPhotos: 'Rasm', sumVoice: 'ovoz', sumSong: 'musiqa',
    title: 'Tug‘ilgan kun tabrigi',
    titleNy: 'Yangi yil tabrigi',
    gifPick: 'Senti giflaridan tanlash', gifHide: 'Giflarni yopish', gifAll: 'Hammasi', gifLoading: 'Giflar yuklanmoqda…', gifRetry: 'Giflar yuklanmadi. Qayta urinish',
    frameHint: 'Kadrni tanlash uchun rasmni suring', frameZoom: 'Yaqinlashtirish', frameReset: 'Asliga qaytarish', frameDone: 'Tayyor', frameEdit: 'Kadrni sozlash', makeCover: 'Muqova qilish',
    occSorry: 'Kechirim so‘rash',
    sorry: {
      reason: 'Nima uchun uzr so‘raysiz', reasonPh: 'Qisqa va samimiy. Masalan: bir soat kechikkanim uchun.',
      peace: 'Yarashish taklifi', peaceHint: 'Har biri kuponga aylanadi, 5 tagacha. Tanlamasangiz, bu ekran bo‘lmaydi.', ownPh: 'O‘z variantingiz', ownAdd: 'Qo‘shish', ownFull: '5 tagacha kupon mumkin. Yangisini qo‘shish uchun bittasini olib tashlang.',
      photo: 'Shu ekrandagi rasm yoki GIF', photoAdd: 'Rasm yoki GIF qo‘shish', photoSwap: 'Almashtirish', title: 'Ekrandagi sarlavha', yesBtn: '«Ha» tugmasi', photoHint: 'Rasmsiz ham mumkin.',
      yesHint: 'Bu yerda sizni kechirishdi. Qabul qiluvchi belgi yoki so‘z bilan javob beradi, javob sizga keladi.',
      calm: '«Yo‘q» tugmasi besh marta qochadi, keyin «Menga vaqt kerak»ka aylanadi. Shunda insonda doim rostgo‘y javob imkoni qoladi.',
    },
    occasion: 'Sabab', occBday: 'Tug‘ilgan kun', occNy: 'Yangi yil 🎄',
    midnightNy: '1-yanvar yarim tunda',
    whenHintNy: 'Havolani oldindan yuboring: 1-yanvar yarim tunigacha qabul qiluvchi teskari sanoqni, soat 00:00 da esa o‘z ismi bilan salyutni ko‘radi.',
    songHintNy: 'Birinchi soniyadan oxirigacha yangraydi. Faqat ovozli xabar paytida pasayadi. Faqat foydalanish mumkin bo‘lgan musiqani yuklang.',
    adminTitle: 'Yangi bayramlar',
    sub: 'Bir necha daqiqada tayyorlaysiz. O‘ngda — qabul qiluvchi aynan nimani ko‘rishi.',
    adminSub: 'Tug‘ilgan kun va Yangi yil hamma uchun ochiq. Qolganlari faqat sizga ko‘rinadi.',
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
    photosHint: 'Birinchisi muqovada, qolganlari tabrik ekranida slayd-shou bo‘ladi. Surish yoki yaqinlashtirish uchun rasmni bosing. Rasmsiz ham mumkin.',
    add: '+ Qo‘shish', fileTypes: 'JPG, PNG, GIF, MP4, 10 MB gacha', remove: 'Olib tashlash', cover: 'muqova',
    when: 'Qachon ochilsin', now: 'darhol', midnight: 'soat 00:00 da',
    whenHint: 'Havolani oldindan yuborish mumkin: Toshkent vaqti bilan yarim tungacha qabul qiluvchi teskari sanoqni ko‘radi.',
    age: 'Necha yoshga to‘lyapti', agePh: 'ko‘rsatmasa ham bo‘ladi',
    gift: 'Qutida nima bor', giftPh: 'bo‘sh — sovg‘asiz',
    needTo: 'Kimga ekanini yozing', needFrom: 'Kimdan ekanini yozing', needDate: 'Ochiladigan kunni tanlang',
    pay: (price) => `To‘lash · ${price} so‘m`, publishFree: 'Bepul e’lon qilish', saving: 'Saqlanmoqda…',
    preview: 'Qabul qiluvchi shunday ko‘radi',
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
    photoAgain: 'Kirgandan keyin rasm, ovozli xabar va musiqa saqlanmadi — ularni qaytadan qo‘shing.',
    saveEdit: 'O‘zgarishlarni saqlash', savedEdit: 'O‘zgarishlar saqlandi', editMissing: 'Bu tabrik topilmadi.',
    song: 'Fon musiqasi · MP3, 10 MB gacha',
    songHint: 'Birinchi soniyadan oxirigacha yangraydi va «Happy Birthday» o‘rniga chaladi. Faqat ovozli xabar paytida pasayadi. Faqat foydalanish mumkin bo‘lgan musiqani yuklang.',
    songPick: '🎵 Trek tanlash', songBad: 'MP3, M4A, OGG yoki WAV audio fayl kerak, 10 MB gacha.',
  },
};

/** Предложения мира в извинении: порядок в обоих языках одинаковый */
export const PEACE = {
  ru: ['кофе за мной', 'прогулка', 'фильм выбираешь ты', 'молчу весь вечер'],
  uz: ['qahva mendan', 'birga sayr', 'filmni sen tanlaysan', 'butun oqshom jim yuraman'],
};

/** Готовые тексты экранов извинения. Те же строки стоят в SX() в public/occasion.html. */
export const sorryDefaults = (lang, { to, fromF }) => (lang === 'uz' ? {
  cover: `${to}, senga bir gapim bor`, wrong: 'Men nohaq edim.', instead: 'Uzr o‘rniga', q: 'Meni kechirasanmi?', yes: 'Ha, kechiraman ❤️', peace: 'Yarashdik',
} : {
  cover: `${to}, мне нужно кое-что сказать`, wrong: fromF ? 'Я была не права.' : 'Я был не прав.', instead: 'В качестве извинения', q: 'Ты меня простишь?', yes: 'Да, прощаю ❤️', peace: 'Мир',
});
export const SORRY_TEXT_MAX = { cover: 60, wrong: 50, instead: 40, q: 50, yes: 24, peace: 24 };
