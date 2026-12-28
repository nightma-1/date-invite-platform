/**
 * © 2026 Senti. Все права защищены.
 *
 * Последний рубеж: вместо белого экрана человек видит понятную страницу.
 * Отдельный случай — сайт обновили, а у человека открыта старая вкладка:
 * её файлов на сервере уже нет, поэтому один раз перезагружаем сами.
 */

import { Component } from 'react';
import { track } from '../../lib/analytics.js';
import StatePage from './StatePage.jsx';

const RELOAD_KEY = 'senti:chunk-reload';
const isChunkError = (e) => /dynamically imported module|importing a module|Loading chunk|preload CSS|module script|MIME type/i.test(String(e?.message || e));

/** true — перезагружаемся, показывать ничего не нужно */
export function reloadOnce() {
  try {
    if (Date.now() - Number(sessionStorage.getItem(RELOAD_KEY) || 0) < 60_000) return false;
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch { return false; }
  window.location.reload();
  return true;
}

export default class ErrorBoundary extends Component {
  state = { kind: null };

  static getDerivedStateFromError(error) { return { kind: isChunkError(error) ? 'offline' : 'crash' }; }

  componentDidCatch(error) {
    if (isChunkError(error) && navigator.onLine !== false && reloadOnce()) return;
    track('page_crash', { message: String(error?.message || error).slice(0, 160), path: window.location.pathname.split('/')[1] || 'home' });
  }

  render() { return this.state.kind ? <StatePage kind={this.state.kind} /> : this.props.children; }
}
