/**
 * © 2026 Senti. Все права защищены (см. LICENSE в корне проекта).
 * Шкатулки в админке: сколько завели, где теряются люди, кто приводит друзей.
 * Всё считает RPC admin_boxes. Содержимого писем и имён авторов здесь нет.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../lib/supabaseClient.js';
import { A, Badge, Card, DataTable, SectionTitle, Stat, StatGrid, formatDateTime, money, num } from './adminUi.jsx';
import { Bars, toBars } from './Bars.jsx';

/** [текущий период, прошлый такой же, обновить] */
export function useBoxStats(from, to, withPrev = false) {
  const [state, setState] = useState([null, null]);
  const last = useRef(0);
  const load = useCallback(async () => {
    const id = last.current + 1; last.current = id;
    const len = new Date(to) - new Date(from);
    const [cur, prev] = await Promise.all([
      supabase.rpc('admin_boxes', { p_from: from, p_to: to }),
      withPrev ? supabase.rpc('admin_boxes', { p_from: new Date(new Date(from) - len).toISOString(), p_to: from }) : { data: null },
    ]);
    if (cur.error) console.error('admin: boxes failed', cur.error);
    if (last.current === id) setState([cur.data || null, prev.data || null]);
  }, [from, to, withPrev]);
  useEffect(() => { load(); }, [load]);
  return [state[0], state[1], load];
}

const pct = (a, b) => (Number(b) ? `${Math.round((Number(a || 0) / Number(b)) * 100)}%` : '—');
export function change(cur, prev) {
  const c = Number(cur || 0); const p = Number(prev || 0);
  if (prev === undefined || prev === null || (!p && !c)) return null;
  if (!p) return { text: 'новое', good: true };
  const d = Math.round(((c - p) / p) * 100);
  return d === 0 ? { text: '0%', good: null } : { text: `${d > 0 ? '↑' : '↓'}${Math.abs(d)}%`, good: d > 0 };
}

export function BoxCards({ data, prev }) {
  const o = data.owner;
  return (
    <StatGrid>
      <Stat label="Завели шкатулку" value={num(data.boxes)} delta={change(data.boxes, prev?.boxes)} sub={`всего на сайте: ${num(data.boxes_total)}`} />
      <Stat label="Отправили ссылку друзьям" value={num(o.shared)} sub={`${pct(o.shared, o.created)} из тех, кто завёл`} />
      <Stat label="Письма" value={num(data.letters)} delta={change(data.letters, prev?.letters)} sub={`всего на сайте: ${num(data.letters_total)}`} />
      <Stat label="Подключили бота" value={num(data.boxes_bot)} sub={`${pct(data.boxes_bot, data.boxes)} шкатулок узнают о письмах`} />
    </StatGrid>
  );
}

/** Подсказка, где сейчас теряется больше всего людей. Молчит, пока данных мало */
export function boxAdvice(data) {
  const o = data?.owner;
  if (!o || o.created < 10) return null;
  if (o.shared / o.created < 0.6) return `Шкатулку завели ${num(o.created)}, а ссылку отправили только ${num(o.shared)}. Без ссылки письма не придут.`;
  if (o.shared >= 10 && o.letter1 / o.shared < 0.4) return `Ссылкой поделились ${num(o.shared)}, письма пришли только к ${num(o.letter1)}.`;
  return null;
}

export function Hours({ rows }) {
  if (!rows?.length) return null;
  const max = Math.max(1, ...rows.map((r) => Number(r.visitors)));
  return (
    <Card pad={14}>
      <div role="img" aria-label={`Посетители по часам: ${rows.filter((r) => r.visitors > 0).map((r) => `${r.hour}:00 — ${r.visitors}`).join(', ')}`}
        style={{ display: 'grid', gridTemplateColumns: 'repeat(24, 1fr)', gap: 3, alignItems: 'end', height: 110 }}>
        {rows.map((r) => (
          <div key={r.hour} title={`${r.hour}:00 — ${r.visitors} чел.`} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center', height: '100%', minWidth: 0 }}>
            {Number(r.visitors) > 0 && <span style={{ fontSize: 10.5, color: A.muted, fontVariantNumeric: 'tabular-nums' }}>{r.visitors}</span>}
            <span style={{ width: '100%', height: `${Math.max(2, (Number(r.visitors) / max) * 74)}px`, borderRadius: '4px 4px 0 0', background: Number(r.visitors) ? A.berry : A.line }} />
            <span style={{ marginTop: 3, fontSize: 10, color: A.muted, height: 12 }}>{r.hour % 3 === 0 ? r.hour : ''}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

export function SourcesReport({ rows }) {
  return (
    <DataTable
      defaultSort={{ col: 1, dir: 'desc' }}
      head={['Источник', 'Посетители', 'Шкатулки', 'Письма', 'Конструктор', 'Оплаты', 'Выручка']}
      rows={rows.map((s) => [s.source, ...[s.visitors, s.boxes, s.letters, s.builder, s.paid].map((v) => ({ d: num(v), v: Number(v) })), { d: money(s.revenue), v: Number(s.revenue) }])}
      empty="Пока нет данных о переходах."
    />
  );
}

const CHOICES = {
  follow_tg: 'Подписка → Telegram-канал', follow_ig: 'Подписка → Instagram',
  letters: 'Собрать письма', date: 'Позвать на свидание', congrats: 'Поздравить', mine: 'Мой кабинет', my_box: 'Моя шкатулка',
  congrats_bday: 'Поздравить → день рождения', congrats_newyear: 'Поздравить → Новый год', congrats_sorry: 'Поздравить → прости меня', congrats_surprise: 'Поздравить → сюрприз от всех', congrats_box: 'Поздравить → шкатулка',
};
const KIND = { ny: 'Новый год', bday: 'День рождения', group: 'Компания' };

/** Большой блок в «Аналитике» */
export function BoxesReport({ data, prev }) {
  const o = data.owner; const g = data.guest; const advice = boxAdvice(data);
  const days = (data.daily || []).filter((d) => d.boxes || d.letters || d.guests);
  return (
    <section style={{ marginBottom: 32 }}>
      <SectionTitle hint="Без содержимого писем и имён тех, кто их написал" style={{ margin: '0 0 10px' }}>Шкатулки и письма</SectionTitle>
      <BoxCards data={data} prev={prev} />
      {advice && <Card pad={12} style={{ marginTop: 10, background: A.warnSoft }}><p style={{ margin: 0, fontSize: 13, color: A.warn, fontWeight: 600 }}>{advice}</p></Card>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 24, marginTop: 20 }}>
        <div>
          <SectionTitle hint="Люди, которые завели шкатулку за период" style={{ margin: '0 0 10px' }}>Путь хозяина</SectionTitle>
          <Bars rows={toBars([
            { label: 'Открыли страницу шкатулки', value: o.interested }, { label: 'Завели шкатулку', value: o.created }, { label: 'Отправили ссылку', value: o.shared },
            { label: 'Друг открыл ссылку', value: o.opened }, { label: 'Пришло письмо', value: o.letter1 }, { label: 'Пришло 3 письма и больше', value: o.letter3 },
          ])} />
        </div>
        <div>
          <SectionTitle hint="Люди, которые открыли чужую шкатулку" style={{ margin: '0 0 10px' }}>Путь друга</SectionTitle>
          <Bars rows={toBars([{ label: 'Открыли шкатулку друга', value: g.opened }, { label: 'Написали письмо', value: g.wrote }])} />
          <p style={{ margin: '12px 0 0', fontSize: 12.5, color: A.muted, lineHeight: 1.6 }}>
            Потом завели свою: <b style={{ color: A.ink }}>{num(g.own)}</b> ({pct(g.own, g.opened)}). Это бесплатный рост.<br />
            Письма с фото: {num(data.letter_photo)}, с голосом: {num(data.letter_voice)}.
          </p>
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 24, marginTop: 24 }}>
        <div>
          <SectionTitle style={{ margin: '0 0 10px' }}>Что нажимают</SectionTitle>
          <DataTable head={['Кнопка', 'Людей']} rows={(data.choices || []).map((c) => [CHOICES[c.key] || c.key, { d: num(c.visitors), v: Number(c.visitors) }])} empty="Нажатий пока нет." />
        </div>
        <div>
          <SectionTitle style={{ margin: '0 0 10px' }}>По дням</SectionTitle>
          <DataTable defaultSort={{ col: 0, dir: 'desc' }} head={['День', 'Шкатулки', 'Открыли друзья', 'Письма']}
            rows={days.map((d) => [{ d: d.day.split('-').reverse().slice(0, 2).join('.'), v: d.day }, ...[d.boxes, d.guests, d.letters].map((v) => ({ d: num(v), v: Number(v) }))])} empty="За период шкатулок не было." />
        </div>
      </div>
      <SectionTitle hint="До 20 шкатулок, сверху те, где больше писем" style={{ margin: '24px 0 10px' }}>Шкатулки за период</SectionTitle>
      <DataTable
        head={['Чья', { label: 'Праздник', align: 'left' }, 'Письма', 'Открыли друзья', { label: 'Ссылка', align: 'left' }, { label: 'Бот', align: 'left' }, 'Завёл']}
        rows={(data.top || []).map((b) => [
          b.name, KIND[b.kind] || b.kind, { d: num(b.letters), v: Number(b.letters) }, { d: num(b.guests), v: Number(b.guests) },
          { d: b.shared || b.guests > 0 || b.letters > 0 ? <Badge tone="good">отправил</Badge> : <Badge tone="warn">не отправил</Badge>, v: b.shared || b.guests > 0 || b.letters > 0 ? 1 : 0 },
          { d: b.bot ? 'да' : 'нет', v: b.bot ? 1 : 0 }, { d: formatDateTime(b.created_at), v: b.created_at },
        ])}
        empty="За период шкатулок не было."
      />
    </section>
  );
}
