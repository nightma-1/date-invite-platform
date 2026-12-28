/**
 * © 2026 Senti. Все права защищены.
 * Ёлка на странице: рисунок (treeArt.js) и поверх него настоящие кнопки — ветки
 * для выбора места или игрушки, на которые можно нажать.
 */
import { useMemo } from 'react';
import { SCENE, SPOTS, placeToys, treeSvg } from './treeArt.js';

const at = (spot) => ({ left: `${(SPOTS[spot][0] / SCENE[0]) * 100}%`, top: `${(SPOTS[spot][1] / SCENE[1]) * 100}%` });

export default function TreeScene({ letters, locked = true, star, fresh = null, drop, dropKey, pick, onPick, onOpen, known, tags, t, className = '' }) {
  // список приходит заново при каждом обновлении — перерисовываем, только если он правда другой
  const key = JSON.stringify(letters.map((l) => [l.seal, l.spot ?? null, Boolean(l.gift || l.photo || l.voice)]));
  const html = useMemo(() => treeSvg(JSON.parse(key).map(([seal, spot, gift]) => ({ seal, spot, gift })), { locked, star, fresh }), [key, locked, star, fresh]);
  const { toys, taken } = placeToys(letters);
  return (
    <div className={`bx-chest has-tree ${drop ? 'is-hello' : ''} ${className}`}>
      <div className="bx-tree" aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />
      {onPick && SPOTS.map((_, i) => ((!taken.has(i) || i === pick) && (
        <button key={i} type="button" className="bx-spot" style={at(i)} aria-pressed={i === pick} aria-label={t.spot(i + 1)} onClick={() => onPick(i)} />
      )))}
      {onOpen && toys.map((l) => <button key={l.id} type="button" className="bx-hang" style={at(l.spot)} aria-label={l.author && known?.(l) ? `${l.author}. ${t.readIt}` : t.whoHung} onClick={() => onOpen(l.id)} />)}
      {tags && toys.map((l) => tags(l) && <span key={l.spot} className="bx-tag" style={at(l.spot)} aria-hidden="true">{tags(l)}</span>)}
      {drop && <div key={dropKey} className="bx-drop" aria-hidden="true"><span>{drop}</span></div>}
    </div>
  );
}
