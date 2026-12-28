/**
 * © 2026 Senti. Все права защищены.
 * Новый пароль после письма «Забыл пароль»: ссылка из письма уже вошла в
 * аккаунт и привела на /dashboard?newpass=1.
 */

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '../lib/supabaseClient.js';
import '../app-builder/auth.css';

export default function NewPassword() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const [password, setPassword] = useState('');
  const [state, setState] = useState(null); // null | busy | done | weak | fail
  if (state === 'done') return <p className="ag-saved" role="status">{t('auth.newPassDone')}</p>;
  if (params.get('newpass') !== '1') return null;
  async function save(e) {
    e.preventDefault();
    if (password.length < 6) { setState('weak'); return; }
    setState('busy');
    const { error } = await supabase.auth.updateUser({ password });
    if (error) { setState('fail'); return; }
    setState('done'); params.delete('newpass'); setParams(params, { replace: true });
  }
  return (
    <div className="ag" style={{ margin: '0 auto 20px' }}>
      <h2>{t('auth.newPassTitle')}</h2>
      <form onSubmit={save}>
        <input type="password" autoComplete="new-password" aria-label={t('auth.newPassTitle')} value={password} onChange={(e) => setPassword(e.target.value)} />
        {(state === 'weak' || state === 'fail') && <p className="ag-err" role="alert">{t(state === 'weak' ? 'auth.weakPassword' : 'auth.genericError')}</p>}
        <button type="submit" className="ag-main" disabled={state === 'busy'}>{t('auth.newPassSave')}</button>
      </form>
    </div>
  );
}
