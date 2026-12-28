/**
 * © 2026 Senti. Все права защищены (см. LICENSE в корне проекта).
 * Несанкционированное копирование или распространение запрещено.
 */

// Возвращает ссылку-deep-link на бота (t.me/<bot>?start=<подписанный код>) для
// авторизованного пользователя. Токен бота и username на фронтенд не попадают.
// Раньше эндпоинт принимал голый ?uid= без авторизации — это позволяло
// привязать чужой аккаунт к своему Telegram.

import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { createLinkCode } from '../_lib/telegramLink.js';
import { deleteBox, linkAuthor, syncDevice, mediaLinks, mediaUpload, myBox, prepareShare, sendStory } from '../_lib/newyearBox.js';
import { rateLimit, clientIp } from '../_lib/rateLimit.js';

let cachedUsername = null;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'method not allowed' });
  }

  // Фото и голос в письмах: Telegram не нужен, права проверяет newyearBox.js
  if (['box_upload', 'box_media'].includes(req.body?.action)) return boxMedia(req, res);

  // Зовётся при каждом открытии, а у мобильного интернета один адрес на многих: предел свой, повыше
  if (['box_sync', 'box_delete'].includes(req.body?.action)) return boxDevice(req, res);

  if (req.body?.action !== 'box_mine' && !rateLimit(`tg-connect:${clientIp(req)}`, { max: 20, windowMs: 60_000 })) {
    return res.status(429).json({ error: 'too many requests' });
  }

  // Вход внутри Mini App (отдельный эндпоинт не заводим: на Vercel Hobby
  // предел 12 функций, и он уже выбран).
  if (req.body?.action === 'miniapp_login') return miniAppLogin(req, res);

  if (['box_mine', 'box_story', 'box_share', 'box_author'].includes(req.body?.action)) return boxAction(req, res);

  const authHeader = req.headers.authorization || '';
  const accessToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  if (!accessToken) {
    return res.status(401).json({ error: 'unauthorized' });
  }

  const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, {
    auth: { persistSession: false },
  });
  const { data: userData, error: userError } = await supabase.auth.getUser(accessToken);
  if (userError || !userData?.user) {
    return res.status(401).json({ error: 'unauthorized' });
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    return res.status(500).json({ error: 'telegram bot is not configured' });
  }

  try {
    if (!cachedUsername) {
      const r = await fetch(`https://api.telegram.org/bot${token}/getMe`);
      const data = await r.json();
      cachedUsername = data?.result?.username || null;
    }
    if (!cachedUsername) {
      return res.status(500).json({ error: 'could not resolve bot username' });
    }
    const code = createLinkCode(userData.user.id);
    return res.status(200).json({ url: `https://t.me/${cachedUsername}?start=${code}` });
  } catch (e) {
    return res.status(500).json({ error: 'telegram lookup failed' });
  }
}

// ── Вход внутри Telegram Mini App ─────────────────────────────────────────
// У окна Mini App своё хранилище: вход из Chrome туда не переносится, и
// человек, который уже пользуется ботом, видел форму входа заново.
// Telegram передаёт в окно initData, подписанные токеном бота
// (https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app).
// Проверяем подпись, ищем аккаунт, привязанный к этому Telegram через бота
// (profiles.telegram_chat_id — в личном чате он равен id пользователя), и
// отдаём одноразовый token_hash; браузер меняет его на сессию через verifyOtp.
// Никаких писем: generateLink ничего не отправляет.

const INIT_DATA_MAX_AGE_S = 24 * 60 * 60;

function verifyInitData(initData, botToken) {
  if (typeof initData !== 'string' || initData.length > 4096) return null;
  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash || !/^[0-9a-f]{64}$/.test(hash)) return null;
  params.delete('hash');
  const checkString = [...params.entries()]
    .map(([k, v]) => `${k}=${v}`)
    .sort()
    .join('\n');
  const secret = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  const expected = crypto.createHmac('sha256', secret).update(checkString).digest('hex');
  if (!crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(hash, 'hex'))) return null;
  const authDate = Number(params.get('auth_date'));
  if (!authDate || Date.now() / 1000 - authDate > INIT_DATA_MAX_AGE_S) return null;
  try {
    const user = JSON.parse(params.get('user') || 'null');
    return Number.isSafeInteger(user?.id) && user.id > 0 ? user : null;
  } catch {
    return null;
  }
}

async function boxMedia(req, res) {
  const upload = req.body.action === 'box_upload';
  if (!rateLimit(`box-media:${upload}:${clientIp(req)}`, { max: upload ? 20 : 120, windowMs: 60_000 })) return res.status(429).json({ error: 'too many requests' });
  const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  try {
    const r = await (upload ? mediaUpload : mediaLinks)(admin, req.body);
    return r ? res.status(200).json(r) : res.status(404).json({ error: 'not found' });
  } catch (e) {
    console.error('box media failed', req.body.action, e?.message || e);
    return res.status(500).json({ error: 'box media failed' });
  }
}

/** Браузер, который человек подтвердил в боте: те же шкатулки, что в Telegram. И удаление по ключу хозяина. */
async function boxDevice(req, res) {
  const del = req.body.action === 'box_delete';
  if (!rateLimit(`${req.body.action}:${clientIp(req)}`, { max: del ? 20 : 240, windowMs: 60_000 })) return res.status(429).json({ error: 'too many requests' });
  const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  try {
    if (del) { const r = await deleteBox(admin, req.body); return res.status(r.status).json({ ok: r.status === 200 }); }
    const boxes = await syncDevice(admin, req.body);
    return res.status(200).json(boxes ? { linked: true, box: boxes[0] || null, boxes } : { linked: false });
  } catch (e) {
    console.error('box device failed', req.body.action, e?.message || e);
    return res.status(500).json({ error: 'box device failed' });
  }
}

// Новогодняя шкатулка внутри Mini App: найти свою и прислать картинку в чат
async function boxAction(req, res) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) return res.status(500).json({ error: 'telegram bot is not configured' });
  const tgUser = verifyInitData(req.body?.initData, botToken);
  if (!tgUser) return res.status(401).json({ error: 'bad initData' });
  const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  try {
    if (req.body.action === 'box_mine') {
      const boxes = await myBox(admin, tgUser.id, req.body.boxes);
      return res.status(200).json({ box: boxes[0] || null, boxes, name: String(tgUser.first_name || '').slice(0, 30) });
    }
    if (req.body.action === 'box_author') {
      return res.status(200).json({ ok: Boolean(await linkAuthor(admin, req.body, tgUser.id)) });
    }
    if (req.body.action === 'box_share') {
      const id = await prepareShare(admin, tgUser.id, req.body);
      return id ? res.status(200).json({ id }) : res.status(404).json({ error: 'no box' });
    }
    if (!rateLimit(`box-story:${tgUser.id}`, { max: 5, windowMs: 60_000 })) return res.status(429).json({ error: 'too many requests' });
    const r = await sendStory(admin, tgUser.id, req.body);
    return res.status(r.status).json({ ok: r.ok });
  } catch (e) {
    console.error('box action failed', req.body.action, e?.message || e);
    return res.status(500).json({ error: 'box action failed' });
  }
}

async function miniAppLogin(req, res) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  if (!botToken) return res.status(500).json({ error: 'telegram bot is not configured' });

  const tgUser = verifyInitData(req.body?.initData, botToken);
  if (!tgUser) return res.status(401).json({ error: 'bad initData' });

  const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  const { data: profiles, error } = await admin
    .from('profiles').select('id').eq('telegram_chat_id', tgUser.id).limit(5);
  if (error) {
    console.error('miniapp_login: profiles lookup failed', error.message);
    return res.status(500).json({ error: 'lookup failed' });
  }

  // К одному Telegram бывает привязано несколько аккаунтов (тестовые) —
  // берём тот, в который входили последним. Нужен email: magic link без
  // него не выпустить; аккаунты «только Telegram» входят кнопкой, как раньше.
  let best = null;
  for (const p of profiles || []) {
    const { data } = await admin.auth.admin.getUserById(p.id);
    const u = data?.user;
    if (!u?.email || u.banned_until) continue;
    // Аккаунт, к которому привязан вход через Telegram, — главный для этого
    // человека (см. src/lib/telegramAccountLink.js); среди равных — последний.
    const rank = (x) => [x.identities?.some((i) => i.provider === 'custom:telegram') ? 1 : 0, String(x.last_sign_in_at || '')];
    const [ur, ut] = rank(u);
    const [br, bt] = best ? rank(best) : [-1, ''];
    if (!best || ur > br || (ur === br && ut > bt)) best = u;
  }
  if (!best) return res.status(404).json({ error: 'not linked' });

  const { data: link, error: linkError } = await admin.auth.admin.generateLink({
    type: 'magiclink', email: best.email,
  });
  const tokenHash = link?.properties?.hashed_token;
  if (linkError || !tokenHash) {
    console.error('miniapp_login: generateLink failed', linkError?.message);
    return res.status(500).json({ error: 'login failed' });
  }
  return res.status(200).json({ token_hash: tokenHash });
}
