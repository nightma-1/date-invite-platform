/**
 * © 2026 Senti. Все права защищены.
 *
 * PNG-картинки:
 *   /api/og/image?slug=abc123         — превью ссылки на приглашение (1200×630)
 *   /api/og/image?kind=story&t=cute&a=7 — карточка для сторис получателя
 *                                        (1080×1920), без имён и без slug
 *
 * Имя для превью берём из базы по slug, а не из параметров запроса —
 * иначе любой мог бы рисовать нашим шаблоном картинки с произвольным текстом.
 */

import { ImageResponse } from '@vercel/og';
import { fetchPublicInvitation, fetchBox, fetchGroup } from '../_lib/publicInvitation.js';
import { boxCard, boxStoryCard, loadToyEmoji, inviteCard, museumCard, storyCard, loadOgFonts, hasPalette, occasionText } from '../_lib/ogCards.js';

// Node-рантайм, а не edge: в edge-функциях этого (не Next.js) проекта
// запрещена компиляция WebAssembly, а отрисовка PNG на нём держится.

const LONG_CACHE = 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800';

// Итог полуночи «угадано-догадок-слов»: только небольшие целые числа
function guessStats(params) {
  const m = /^(\d{1,3})-(\d{1,3})-(\d{1,6})$/.exec(params.get('g') || '');
  return m && Number(m[1]) <= Number(m[2]) ? { right: Number(m[1]), tried: Number(m[2]), words: Number(m[3]) } : null;
}

export async function GET(request) {
  const reqUrl = new URL(request.url);
  const params = reqUrl.searchParams;
  const origin = reqUrl.origin;

  try {
    const fonts = await loadOgFonts(origin);

    if (params.get('kind') === 'story') {
      const t = params.get('t');
      const templateKey = hasPalette(t) ? t : 'romantic';
      const a = Math.max(0, Math.min(999, parseInt(params.get('a') || '0', 10) || 0));
      return new ImageResponse(storyCard({ templateKey, attempts: a }), {
        width: 1080, height: 1920, fonts,
        headers: { 'cache-control': LONG_CACHE, 'x-robots-tag': 'noindex' },
      });
    }

    if (params.get('group')) {
      const group = await fetchGroup(params.get('group'));
      if (!group) return Response.redirect(`${origin}/og-default.png`, 302);
      return new ImageResponse(boxCard(group), { width: 1200, height: 630, fonts, headers: { 'cache-control': LONG_CACHE, 'x-robots-tag': 'noindex' } });
    }

    if (params.get('box')) {
      const box = await fetchBox(params.get('box'));
      if (!box) return Response.redirect(`${origin}/og-default.png`, 302);
      if (params.get('story')) {
        // Содержимое меняется с каждым письмом, поэтому кэш короткий, а в ссылке есть n
        return new ImageResponse(boxStoryCard(box, params.get('lang') || box.lang, guessStats(params), await loadToyEmoji(box.toys)), {
          width: 1080, height: 1920, fonts,
          headers: {
            'cache-control': 'public, max-age=60, s-maxage=60', 'x-robots-tag': 'noindex',
            'access-control-allow-origin': 'https://web.telegram.org',
            ...(params.get('dl') ? { 'content-disposition': 'attachment; filename="senti-box.png"' } : {}),
          },
        });
      }
      return new ImageResponse(boxCard(box), {
        width: 1200, height: 630, fonts,
        headers: { 'cache-control': LONG_CACHE, 'x-robots-tag': 'noindex' },
      });
    }

    const inv = await fetchPublicInvitation(params.get('slug') || '');
    if (!inv) {
      return Response.redirect(`${origin}/og-default.png`, 302);
    }
    let card;
    if (inv.kind === 'museum') {
      card = museumCard({ name: inv.recipient_name });
    } else if (inv.kind === 'occasion') {
      const o = occasionText(inv.occasion);
      card = inviteCard({ name: inv.recipient_name, templateKey: o.templateKey, headline: o.headline, sub: o.sub });
    } else {
      card = inviteCard({ name: inv.recipient_name, templateKey: inv.template_key });
    }
    return new ImageResponse(card, {
      width: 1200, height: 630, fonts,
      headers: {
        'cache-control': 'public, max-age=600, s-maxage=86400, stale-while-revalidate=604800',
        'x-robots-tag': 'noindex',
      },
    });
  } catch (e) {
    console.error('og/image failed', e);
    return Response.redirect(`${origin}/og-default.png`, 302);
  }
}
