/**
 * © 2026 Senti. Все права защищены.
 * «Подпишись на Senti»: Telegram-канал и Instagram. Просим, но ничего не закрываем:
 * письмо уже отправлено или прочитано, шкатулка работает и без подписки.
 */
import { track } from '../../lib/analytics.js';
import { SOCIAL } from '../../lib/social.js';
import './follow.css';

const T = {
  ru: { title: 'Подпишись на Senti', text: 'Там новые поводы, идеи поздравлений и сюрпризы.', tg: 'Telegram', ig: 'Instagram' },
  uz: { title: 'Senti’ga obuna bo‘ling', text: 'U yerda yangi bayramlar, tabrik g‘oyalari va syurprizlar.', tg: 'Telegram', ig: 'Instagram' },
  en: { title: 'Follow Senti', text: 'New occasions, greeting ideas and surprises.', tg: 'Telegram', ig: 'Instagram' },
};
const Tg = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.5 3.6 2.9 10.800c-1 .4-1 1.7.1 2l4.7 1.5 1.8 5.600c.3.9 1.4 1.1 2 .4l2.6-2.7 4.8 3.500c.8.6 1.9.2 2.1-.8l3-15.200c.2-1.1-.9-2-1.9-1.500ZM9.9 15.300l-.6 3.2-1.3-4.4 9.7-6.7-7.8 7.900Z" /></svg>;
const Ig = () => <svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="5.5" /><circle cx="12" cy="12" r="4.2" /></g><circle cx="17.2" cy="6.8" r="1.3" fill="currentColor" /></svg>;

export function FollowLinks({ lang, place }) {
  const t = T[lang] || T.ru;
  const go = (to) => () => track('follow_click', { to, place });
  return (
    <>
      <a href={SOCIAL.telegram} target="_blank" rel="noreferrer" onClick={go('tg')}><Tg />{t.tg}</a>
      <a href={SOCIAL.instagram} target="_blank" rel="noreferrer" onClick={go('ig')}><Ig />{t.ig}</a>
    </>
  );
}

export default function Follow({ lang, place }) {
  const t = T[lang] || T.ru;
  return (
    <section className="fl"><h2>{t.title}</h2><p>{t.text}</p><div><FollowLinks lang={lang} place={place} /></div></section>
  );
}
