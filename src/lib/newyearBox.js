/**
 * © 2026 Senti. Все права защищены.
 *
 * «Новогодняя шкатулка»: письма друзей, которые открываются 1 января в 00:00.
 * Все правила (закрытость писем, лимиты) — в базе, см. миграцию newyear_box.
 * Здесь — ключ хозяина в браузере и вызовы функций.
 */

import { supabase } from './supabaseClient.js';
import { getVisitorId } from './analytics.js';
import { getInitData } from './telegramMiniApp.js';

export { isBoxSeason } from './newyearSeason.js';

const STORE = 'senti_ny_boxes';
const LAST = 'senti_ny_last';
const SLUG_RE = /^[a-z0-9]{8}$/;
const KEY_RE = /^[a-z0-9]{24}$/;
const memory = {}; // запасной вариант, если хранилище браузера закрыто

function readKeys() {
  try { return { ...JSON.parse(window.localStorage.getItem(STORE) || '{}'), ...memory }; } catch { return { ...memory }; }
}

export function saveBoxKey(slug, key) {
  if (!SLUG_RE.test(slug) || !KEY_RE.test(key)) return;
  memory[slug] = key;
  try {
    window.localStorage.setItem(STORE, JSON.stringify({ ...readKeys(), [slug]: key }));
    window.localStorage.setItem(LAST, slug);
  } catch { /* останется в памяти вкладки */ }
}

export const getBoxKey = (slug) => readKeys()[slug] || null;

export function myLastBox() {
  try {
    const last = window.localStorage.getItem(LAST);
    if (last && getBoxKey(last)) return last;
  } catch { /* ниже */ }
  return Object.keys(memory)[0] || null;
}

/**
 * Бот открывает шкатулку ссылкой /b/<slug>?k=<ключ>. Ключ забираем и сразу
 * убираем из адреса — до аналитики и пикселя: иначе он утёк бы в чужие отчёты
 * или в пересланную ссылку. Вызывается при загрузке App.jsx.
 */
export function captureBoxKey() {
  try {
    const url = new URL(window.location.href);
    const m = /^\/b\/([a-z0-9]{8})\/?$/.exec(url.pathname);
    const key = url.searchParams.get('k');
    if (!m || !key) return;
    saveBoxKey(m[1], key);
    url.searchParams.delete('k');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  } catch { /* обычный заход */ }
}

/** Шкатулки больше нет в базе — не предлагаем её снова */
export function forgetBox(slug) {
  delete memory[slug];
  try {
    const keys = readKeys();
    delete keys[slug];
    window.localStorage.setItem(STORE, JSON.stringify(keys));
    if (window.localStorage.getItem(LAST) === slug) window.localStorage.removeItem(LAST);
  } catch { /* нечего чистить */ }
}

async function boxApi(body) {
  const res = await fetch('/api/telegram/connect', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, initData: getInitData() }),
  });
  if (!res.ok) throw new Error(`box api ${res.status}`);
  return res.json();
}

/**
 * Внутри Telegram: привязать шкатулки этого окна к человеку и узнать его
 * главную — одну на телефон и компьютер. Вне Telegram — null.
 */
export async function syncTelegramBox() {
  if (!getInitData()) return null;
  try {
    const boxes = Object.entries(readKeys()).slice(-8).map(([slug, key]) => ({ slug, key }));
    const r = await boxApi({ action: 'box_mine', boxes });
    (r.boxes || (r.box ? [r.box] : [])).slice().reverse().forEach((b) => saveBoxKey(b.slug, b.key)); // главная — последней
    return r;
  } catch (e) {
    console.error('box: telegram sync failed', e);
    return null;
  }
}
export const sendStoryToChat = (slug, key, lang, guess) => boxApi({ action: 'box_story', slug, key, lang, guess });
export const storyImageUrl = (slug, lang, letters, opened, guess) => `${window.location.origin}/api/og/image?box=${slug}&story=1&lang=${lang}&n=${letters}${opened ? '&o=1' : ''}${opened && guess ? `&g=${guess}` : ''}`;

export const prepareShareCard = (slug, key, lang) => boxApi({ action: 'box_share', slug, key, lang });

// Черновик письма: ушёл завести свою шкатулку или закрыл вкладку — текст на месте
const DRAFTS = 'senti_ny_drafts';
const AUTHOR = 'senti_ny_author';
const SENT = 'senti_ny_sent';
const readStore = (store, key) => { try { return JSON.parse(window[store].getItem(key) || '{}'); } catch { return {}; } };
const writeStore = (store, key, value) => { try { window[store].setItem(key, JSON.stringify(value)); } catch { /* без хранилища черновика не будет */ } };
export const readDraft = (slug) => readStore('localStorage', DRAFTS)[slug] || null;
export function saveDraft(slug, draft) {
  const all = readStore('localStorage', DRAFTS);
  if (draft?.body?.trim()) all[slug] = draft; else delete all[slug];
  writeStore('localStorage', DRAFTS, all);
}
export const readAuthor = () => readStore('localStorage', AUTHOR).name || '';
export const saveAuthor = (name) => writeStore('localStorage', AUTHOR, { name: name.trim().slice(0, 30) });
export const wasSent = (slug) => Boolean(readStore('sessionStorage', SENT)[slug]);
export const markSent = (slug) => writeStore('sessionStorage', SENT, { ...readStore('sessionStorage', SENT), [slug]: 1 });

// Что хозяин уже видел: последнее письмо и показанная полночь
const SEEN = 'senti_ny_seen';
export const readSeen = (slug) => readStore('localStorage', SEEN)[slug] || {};
export const saveSeen = (slug, seen) => writeStore('localStorage', SEEN, { ...readStore('localStorage', SEEN), [slug]: { ...readSeen(slug), ...seen } });

// Язык, который человек сам выбрал на странице шкатулки
const LANG = 'senti_ny_lang';
export const readBoxLang = () => readStore('localStorage', LANG).lang || null;
export const saveBoxLang = (lang) => writeStore('localStorage', LANG, { lang });

/** Шкатулка этого человека для главной: сначала из Telegram, иначе из браузера. null — ещё не завёл. */
export async function getMyBox() {
  await syncTelegramBox();
  const slug = myLastBox();
  if (!slug) return null;
  const box = await getOwnerBox(slug, getBoxKey(slug));
  if (!box) { forgetBox(slug); return null; }
  return { slug, name: box.name, count: box.items.length, opened: box.opened, ny: box.kind === 'ny', openAt: box.open_at };
}

/** Mini App открыт кнопкой ?startapp=w-<slug> или newbox — ведём сразу туда */
export function captureStartParam() {
  try {
    const { pathname, search, hash } = window.location;
    const p = new URLSearchParams(search).get('tgWebAppStartParam') || new URLSearchParams(hash.slice(1)).get('tgWebAppStartParam');
    const m = /^w-([a-z0-9]{8})$/.exec(p || '');
    if (pathname !== '/' || !(m || p === 'newbox') || window.sessionStorage.getItem('senti_start') === p) return;
    window.sessionStorage.setItem('senti_start', p); // один раз: с шкатулки можно уйти на главную
    window.history.replaceState(null, '', `${m ? `/b/${m[1]}` : '/box'}${hash}`);
  } catch { /* обычный заход */ }
}

export const boxUrl = (slug) => `${typeof window !== 'undefined' ? window.location.origin : 'https://senti.uz'}/b/${slug}`;
export const boxBotUrl = (slug, key) => `https://t.me/sentiuz_bot?start=box-${slug}-${key}`;

async function call(fn, args) {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    const code = ['empty_name', 'empty_body', 'bad_date', 'bad_media', 'closed', 'too_many', 'not_found'].find((c) => error.message?.includes(c)) || 'network';
    throw new Error(code);
  }
  return data;
}

export async function createBox({ name, lang, from, kind = 'ny', date = null, group = null }) {
  const box = await call('ny_box_new', { p_name: name, p_lang: lang, p_kind: kind, p_date: date || null, p_group: group, p_from: from || null, p_visitor: getVisitorId() });
  saveBoxKey(box.slug, box.key);
  return box;
}
export const getBox = (slug) => call('ny_box_get', { p_slug: slug });
export const getOwnerBox = (slug, key) => call('ny_box_owner', { p_slug: slug, p_key: key });
const LETTERS = 'senti_ny_letters';
/** Свои письма в эту шкатулку: по ключу письма виден ответ */
export const myLetters = (slug) => readStore('localStorage', LETTERS)[slug] || [];
export async function writeLetter(slug, { author, body, seal, photo = null, voice = null }) {
  const r = await call('ny_letter_write', { p_slug: slug, p_author: author, p_body: body, p_seal: seal, p_visitor: getVisitorId(), p_photo: photo, p_voice: voice });
  writeStore('localStorage', LETTERS, { ...readStore('localStorage', LETTERS), [slug]: [...myLetters(slug), { id: r.id, key: r.key }].slice(-10) });
  if (getInitData()) boxApi({ action: 'box_author', id: r.id, key: r.key }).catch((e) => console.error('box: reply link failed', e));
  return r;
}
export const letterStatus = ({ id, key }) => call('ny_letter_status', { p_id: id, p_key: key });
export const replyBotUrl = ({ id, key }) => `https://t.me/sentiuz_bot?start=r-${id}-${key}`;
export const replyLetter = (slug, key, id, text) => call('ny_box_reply', { p_slug: slug, p_key: key, p_id: id, p_text: text });

/** Загрузить фото или голос. Возвращает путь для письма. */
export async function uploadMedia(slug, blob, type) {
  const { path, token } = await boxApi({ action: 'box_upload', slug, type });
  const { error } = await supabase.storage.from('box-media').uploadToSignedUrl(path, token, blob, { contentType: { photo: 'image/jpeg', webm: 'audio/webm', m4a: 'audio/mp4' }[type] });
  if (error) throw error;
  return path;
}
export const letterMedia = (slug, key, id) => boxApi({ action: 'box_media', slug, key, id });

export const setBoxTheme = (slug, key, theme) => call('ny_box_theme', { p_slug: slug, p_key: key, p_theme: theme });
export const getSurprise = (slug) => call('ny_surprise_host', { p_slug: slug });
export const mySurprises = () => call('ny_my_surprises', {});
export const createGroup = ({ name, lang, date }) => call('ny_group_new', { p_name: name, p_lang: lang, p_date: date || null, p_visitor: getVisitorId() });
export const getGroup = (slug) => call('ny_group_get', { p_slug: slug });
export const groupUrl = (slug) => `${window.location.origin}/g/${slug}`;
export const otherBoxes = (slug) => Object.keys(readKeys()).filter((s) => s !== slug).slice(-6).reverse();
/** Своя новогодняя шкатулка в этом окне: вторая почти всегда заводится по ошибке. Из нескольких — где больше писем. */
export async function findMyNewYearBox() {
  const mine = await Promise.all(otherBoxes(null).map((s) => getBox(s).then((b) => b?.kind === 'ny' && !b.group && { slug: s, letters: b.letters }).catch(() => null)));
  return mine.filter(Boolean).sort((a, b) => b.letters - a.letters)[0]?.slug || null;
}
export const MY_BOX_IN_BOT = 'https://t.me/sentiuz_bot?start=mybox';
export const guessAuthor = (slug, key, id, guess) => call('ny_box_guess', { p_slug: slug, p_key: key, p_id: id, p_guess: guess });
/** Настоящее число писем на всём сайте; null, пока их меньше тысячи */
export const getLettersTotal = () => call('ny_box_total', {}).catch(() => null);
export const hideLetter = (slug, key, id, report) => call('ny_box_hide', { p_slug: slug, p_key: key, p_id: id, p_report: report });
