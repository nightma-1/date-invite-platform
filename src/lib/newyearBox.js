/**
 * © 2026 Senti. Все права защищены.
 *
 * «Новогодняя шкатулка»: письма друзей, которые открываются 1 января в 00:00.
 * Все правила (закрытость писем, лимиты) — в базе, см. миграцию newyear_box.
 * Здесь — ключ хозяина в браузере и вызовы функций.
 */

import { supabase } from './supabaseClient.js';
import { getVisitorId } from './analytics.js';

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

export const boxUrl = (slug) => `${typeof window !== 'undefined' ? window.location.origin : 'https://senti.uz'}/b/${slug}`;
export const boxBotUrl = (slug, key) => `https://t.me/sentiuz_bot?start=box-${slug}-${key}`;

async function call(fn, args) {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    const code = ['empty_name', 'empty_body', 'closed', 'too_many', 'not_found'].find((c) => error.message?.includes(c)) || 'network';
    throw new Error(code);
  }
  return data;
}

export async function createBox({ name, lang, from }) {
  const box = await call('ny_box_create', { p_name: name, p_lang: lang, p_from: from || null, p_visitor: getVisitorId() });
  saveBoxKey(box.slug, box.key);
  return box;
}
export const getBox = (slug) => call('ny_box_get', { p_slug: slug });
export const getOwnerBox = (slug, key) => call('ny_box_owner', { p_slug: slug, p_key: key });
export const writeLetter = (slug, { author, body, seal }) => call('ny_box_write', { p_slug: slug, p_author: author, p_body: body, p_seal: seal, p_visitor: getVisitorId() });
export const hideLetter = (slug, key, id, report) => call('ny_box_hide', { p_slug: slug, p_key: key, p_id: id, p_report: report });
