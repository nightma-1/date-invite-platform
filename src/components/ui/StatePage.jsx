/**
 * © 2026 Senti. Все права защищены.
 *
 * Общая страница состояния: не найдено, срок вышел, ошибка, ждём.
 * Всегда есть логотип, объяснение по-человечески и куда нажать дальше.
 */

import { useTranslation } from 'react-i18next';
import LanguageSwitcher from './LanguageSwitcher.jsx';
import './state.css';

const TEXTS = {
  ru: {
    home: 'На главную', retry: 'Обновить страницу', make: 'Создать своё приглашение',
    lost: ['Здесь ничего нет', 'Возможно, в адресе опечатка или страница переехала.'],
    invite: ['Такого приглашения нет', 'Проверь ссылку: иногда она обрывается, когда её копируют. Или попроси прислать ещё раз.'],
    expired: ['Срок ссылки вышел', 'Приглашение живёт 7 дней. Попроси прислать новое.'],
    offline: ['Не получилось загрузить', 'Похоже, пропал интернет. Проверь связь и обнови страницу.'],
    crash: ['Что-то пошло не так', 'Обнови страницу. Если не поможет, напиши нам в Telegram: @sentiuz_bot.'],
  },
  uz: {
    home: 'Bosh sahifa', retry: 'Sahifani yangilash', make: 'O‘z taklifnomamni yaratish',
    lost: ['Bu yerda hech narsa yo‘q', 'Balki manzilda xato bordir yoki sahifa ko‘chgan.'],
    invite: ['Bunday taklifnoma yo‘q', 'Havolani tekshiring: nusxalashda u uzilib qolishi mumkin. Yoki qayta yuborishni so‘rang.'],
    expired: ['Havola muddati tugagan', 'Taklifnoma 7 kun ishlaydi. Yangisini yuborishni so‘rang.'],
    offline: ['Yuklab bo‘lmadi', 'Internet uzilganga o‘xshaydi. Aloqani tekshirib, sahifani yangilang.'],
    crash: ['Nimadir xato ketdi', 'Sahifani yangilang. Yordam bermasa, Telegram orqali yozing: @sentiuz_bot.'],
  },
  en: {
    home: 'Home', retry: 'Reload the page', make: 'Create your own invitation',
    lost: ['Nothing here', 'There may be a typo in the address, or the page has moved.'],
    invite: ['No such invitation', 'Check the link: it sometimes gets cut off when copied. Or ask for it again.'],
    expired: ['This link has expired', 'An invitation lives for 7 days. Ask for a new one.'],
    offline: ['Could not load', 'You seem to be offline. Check the connection and reload.'],
    crash: ['Something went wrong', 'Reload the page. If that does not help, message us on Telegram: @sentiuz_bot.'],
  },
};

export function LetterArt({ waiting = false }) {
  return (
    <svg className={waiting ? 'st-art st-wait' : 'st-art'} viewBox="0 0 220 170" aria-hidden="true">
      <ellipse cx="110" cy="158" rx="66" ry="7" fill="#B4365F" opacity=".14" />
      <path className="st-trail" d="M8 118C38 150 60 96 86 112" fill="none" stroke="#F3A9C0" strokeWidth="3" strokeLinecap="round" strokeDasharray="2 10" />
      <g className="st-letter">
        <rect x="58" y="42" width="124" height="86" rx="12" fill="#FFF7F4" stroke="#F3BFD0" strokeWidth="2" />
        <path d="M60 122l46-42M180 122l-46-42" stroke="#F3BFD0" strokeWidth="2" fill="none" />
        <path d="M60 50l52 42q8 6 16 0l52-42" fill="#FFE6EE" stroke="#F3BFD0" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="120" cy="93" r="17" fill="#C81E5B" /><path d="M120 102l-8-8a5 5 0 0 1 8-6 5 5 0 0 1 8 6z" fill="#fff" />
      </g>
    </svg>
  );
}

/** kind — готовый текст; title/text — свой; wait — экран ожидания без кнопок */
export default function StatePage({ kind = 'lost', title, text, wait = false, make = false, retry = false, children }) {
  const { i18n } = useTranslation();
  const lang = (i18n.resolvedLanguage || 'ru').slice(0, 2);
  const t = TEXTS[lang] || TEXTS.ru;
  const canRetry = retry || kind === 'offline' || kind === 'crash';
  return (
    <div className="st">
      <header className="st-top"><a href="/" aria-label="Senti"><img src="/logo.png" alt="Senti" /></a><LanguageSwitcher /></header>
      <main role={wait ? 'status' : undefined}>
        <LetterArt waiting={wait} />
        <h1>{title || (wait ? '' : t[kind][0])}</h1>
        <p>{text || (wait ? '' : t[kind][1])}</p>
        {children}
        {!wait && !children && (
          <div className="st-acts">
            {canRetry && <button type="button" onClick={() => window.location.reload()}>{t.retry}</button>}
            {make && <a className="st-main" href="/date">{t.make}</a>}
            <a className={canRetry || make ? '' : 'st-main'} href="/">{t.home}</a>
          </div>
        )}
      </main>
    </div>
  );
}
