/**
 * © 2026 Senti. Все права защищены (см. LICENSE в корне проекта).
 *
 * Используется и для реально несуществующих путей, и для админки без прав:
 * специально не говорит, что страница существует, но доступ закрыт.
 */

import StatePage from './StatePage.jsx';

export default function NotFound() {
  return <StatePage kind="lost" />;
}
