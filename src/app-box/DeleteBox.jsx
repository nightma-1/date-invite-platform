/**
 * © 2026 Senti. Все права защищены.
 * Удаление шкатулки. Обратно не вернуть, поэтому сначала говорим, что пропадёт.
 */

import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { track } from '../lib/analytics.js';
import { deleteBox } from '../lib/newyearBox.js';

function Ask({ slug, boxKey, box, t, onClose, onDone }) {
  const ref = useRef(null);
  const [state, setState] = useState('ask'); // ask | busy | fail
  useEffect(() => { ref.current?.showModal(); }, []);
  async function remove() {
    setState('busy');
    try { await deleteBox(slug, boxKey); track('box_deleted', { letters: box.letters }); onDone(); } catch (e) { console.error('box: delete failed', e); setState('fail'); }
  }
  return (
    <dialog ref={ref} className="bx-letter bx-del" onClose={onClose} aria-labelledby={`del-${slug}`}>
      <div>
        <h2 id={`del-${slug}`}>{t.delAsk(box.name)}</h2>
        <p>{box.letters ? t.delLetters(t.letters(box.letters)) : t.delEmpty}</p>
        {box.kit && box.kind !== 'ny' && <p>{t.delKit}</p>}
        {box.group && <p>{t.delGroup(box.group.name)}</p>}
        {state === 'fail' && <p className="bx-err" role="alert">{t.delFail}</p>}
        <button type="button" className="bx-btn" disabled={state === 'busy'} onClick={() => ref.current.close()}>{t.delKeep}</button>
        <button type="button" className="bx-del-yes" disabled={state === 'busy'} onClick={remove}>{state === 'busy' ? t.delBusy : t.delYes}</button>
      </div>
    </dialog>
  );
}

/** small — значок в списке; без него — ссылка внизу своей шкатулки */
export function DeleteBox({ slug, boxKey, box, t, small, onDone }) {
  const [ask, setAsk] = useState(false);
  const navigate = useNavigate();
  if (!boxKey || box.host) return null;
  return (
    <>
      <button type="button" className={small ? 'bx-del-icon' : 'bx-link bx-del-link'} aria-label={small ? `${t.del}: ${box.name}` : undefined} onClick={() => setAsk(true)}>{small ? <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg> : t.del}</button>
      {ask && <Ask slug={slug} boxKey={boxKey} box={box} t={t} onClose={() => setAsk(false)} onDone={onDone || (() => navigate('/', { replace: true }))} />}
    </>
  );
}
