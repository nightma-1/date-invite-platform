/**
 * © 2026 Senti. Все права защищены.
 * /g/:slug — одна ссылка на класс, семью или работу: у каждого своя шкатулка.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { track } from '../lib/analytics.js';
import { shareToTelegram, telegramFirstName } from '../lib/telegramMiniApp.js';
import { createBox, getBoxKey, getGroup, groupUrl, myLetters, readAuthor, saveAuthor } from '../lib/newyearBox.js';
import { boxDate, boxTexts } from './boxTexts.js';
import { Offer } from './ShopParts.jsx';
import { Chest, Page, copyText, useBoxLang } from './BoxPage.jsx';

export function GroupPage() {
  const { slug } = useParams();
  const [data, setData] = useState({ status: 'loading' });
  const g = data.group;
  const [lang, setLang] = useBoxLang(g?.lang);
  const t = useMemo(() => boxTexts(lang, g?.kind, g?.open_at), [lang, g?.kind, g?.open_at]);
  const [name, setName] = useState(() => readAuthor() || telegramFirstName());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const reload = useCallback(async () => {
    try { const group = await getGroup(slug); setData(group ? { status: 'ok', group } : { status: 'missing' }); } catch (e) { console.error('box: group failed', e); setData((d) => (d.group ? d : { status: 'error' })); }
  }, [slug]);
  useEffect(() => {
    reload();
    const id = setInterval(() => { if (!document.hidden) reload(); }, 20000);
    const onShow = () => { if (!document.hidden) reload(); };
    document.addEventListener('visibilitychange', onShow);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onShow); };
  }, [reload]);
  useEffect(() => { if (data.status === 'ok') track('box_group_view', {}); }, [data.status]);

  async function join(e) {
    e.preventDefault();
    if (!name.trim()) { setError(t.err.empty_name); return; }
    setBusy(true); setError('');
    try { await createBox({ name, lang, group: slug }); saveAuthor(name); track('box_group_join', { lang }); await reload(); } catch (err) { setError(t.err[err.message] || t.err.network); }
    setBusy(false);
  }
  if (data.status !== 'ok') {
    return (
      <Page lang={lang} setLang={setLang}>
        {data.status === 'loading' && <p className="bx-sub" role="status">{t.loading}</p>}
        {data.status === 'error' && <><p className="bx-sub" role="alert">{t.err.network}</p><button type="button" className="bx-btn" onClick={reload}>{t.retry}</button></>}
        {data.status === 'missing' && <><h1>{t.groupMissing}</h1><p className="bx-sub">{t.err.not_found}</p><Chest count={0} /><Link className="bx-btn" to="/box?kind=group">{t.groupNew}</Link></>}
      </Page>
    );
  }
  const mine = g.members.find((m) => getBoxKey(m.slug));
  const others = g.members.filter((m) => m !== mine);
  return (
    <Page lang={lang} setLang={setLang} party={!t.ny}>
      <h1>{g.name}</h1>
      <p className="bx-sub">{g.opened ? t.groupOpened : t.groupOpens(boxDate(g.open_at, lang))}</p>
      <Chest count={Math.min(5, g.members.length)} locked={!g.opened} />
      {mine ? <Link className="bx-btn" to={`/b/${mine.slug}`}>{t.groupMine}</Link> : !g.opened && (
        <form className="bx-card" onSubmit={join}>
          <label className="bx-label" htmlFor="bx-name">{t.yourName}</label>
          <input id="bx-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} placeholder={t.namePh} autoComplete="given-name" />
          {error && <p className="bx-err" role="alert">{error}</p>}
          <button className="bx-btn" disabled={busy}>{busy ? t.creating : t.groupJoin}</button>
        </form>
      )}
      {!g.opened && (
        <div className="bx-row bx-gshare">
          <button type="button" className="bx-btn2" onClick={() => { track('box_group_share', { to: 'telegram' }); shareToTelegram(groupUrl(slug), t.groupShareText(g.name)); }}>{t.groupShare}</button>
          <button type="button" className="bx-btn2" onClick={async () => { track('box_group_share', { to: 'copy' }); setNote((await copyText(groupUrl(slug))) ? t.copied : groupUrl(slug)); }}>{t.copy}</button>
        </div>
      )}
      <p className="bx-note" role="status">{note}</p>
      <section className="bx-members">
        <h2>{g.members.length ? t.groupMembers(g.members.length) : t.groupNobody}</h2>
        <ul>{others.map((m) => (
          <li key={m.slug}><Link to={`/b/${m.slug}`}><span><b>{m.name}</b>{m.empty && !g.opened && <small>{t.groupFirst}</small>}</span>{!g.opened && <em>{myLetters(m.slug).length ? t.groupWritten : t.groupWrite}</em>}</Link></li>))}</ul>
      </section>
      {mine && <Offer kind="date" lang={lang} place="group" />}
    </Page>
  );
}
