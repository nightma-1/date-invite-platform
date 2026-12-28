/**
 * © 2026 Senti.
 * Личные ссылки на письмо: сохранить, прочитать, удалить.
 *
 * Фото ужимаются и лежат внутри самого письма, а не в публичном бакете:
 * так снимок виден только тому, кто знает адрес письма, и исчезает вместе
 * с ним. Функции базы — в supabase/migrations/20261228190000_galaxy_letters.sql.
 */
import { supabase } from '../../lib/supabaseClient.js';

const MINE_KEY = 'senti-galaxy-letters';

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('blob:')) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('bad_photo'));
    img.src = src;
  });
}

/** Любое фото → JPEG с длинной стороной не больше max. */
export async function shrinkPhoto(src, max) {
  const img = await loadImage(src);
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(img.naturalWidth * k));
  c.height = Math.max(1, Math.round(img.naturalHeight * k));
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.85);
}

export async function createLetter(letter) {
  const data = { ...letter };
  if (data.photoUrl) data.photoUrl = await shrinkPhoto(data.photoUrl, 1200);
  data.memories = await Promise.all((data.memories || []).map(async (m) => ({
    ...m, url: await shrinkPhoto(m.url, 700),
  })));
  const { data: res, error } = await supabase.rpc('create_galaxy_letter', { p_data: data });
  if (error) throw error;
  const item = { ...res, name: letter.recipientName, url: `${window.location.origin}/letter/${res.id}` };
  saveMine([item, ...myLetters()]);
  return item;
}

export async function readLetter(id) {
  const { data, error } = await supabase.rpc('get_galaxy_letter', { p_id: id });
  if (error) throw error;
  return data;
}

export async function deleteLetter(item) {
  const { error } = await supabase.rpc('delete_galaxy_letter', { p_id: item.id, p_key: item.deleteKey });
  if (error) throw error;
  saveMine(myLetters().filter((x) => x.id !== item.id));
}

/** Созданные в этом браузере и ещё не истёкшие. */
export function myLetters() {
  try {
    const list = JSON.parse(localStorage.getItem(MINE_KEY) || '[]');
    return list.filter((x) => new Date(x.expiresAt) > new Date());
  } catch { return []; }
}

function saveMine(list) {
  try { localStorage.setItem(MINE_KEY, JSON.stringify(list)); } catch { /* приватный режим */ }
}
