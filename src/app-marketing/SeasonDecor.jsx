/** © 2026 Senti. Украшения главной на праздник. Чистая декорация: читалки их не видят. */
import './season.css';

const BULBS = [[18, 10, 0], [56, 20, 1], [96, 24, 2], [136, 20, 3], [174, 10, 4], [210, 10, 1], [248, 20, 3], [288, 24, 0], [328, 20, 4], [366, 10, 2]];
const COLORS = ['#F2C46B', '#FF7FA6', '#7FE0B0', '#8FB6FF', '#FFE7A8'];

function Garland() {
  return (
    <div className="se-garland" aria-hidden="true">
      {Array.from({ length: 8 }, (_, k) => (
        <svg key={k} viewBox="0 0 384 48" width="384" height="48">
          <path d="M0 4Q96 44 192 4Q288 44 384 4" fill="none" stroke="#55609C" strokeWidth="1.6" />
          {BULBS.map(([x, y, c], i) => (
            <g key={x} className="se-bulb" style={{ color: COLORS[c], animationDelay: `${((i * 7 + k * 3) % 10) * -0.32}s` }}>
              <rect x={x - 2.4} y={y - 1} width="4.8" height="5" rx="1.2" fill="#3A4478" />
              <circle cx={x} cy={y + 11} r="11" fill="currentColor" opacity=".2" />
              <path d={`M${x} ${y + 3.5}c5 3 5.500 8.500 0 13.500c-5.500-5-5-10.500 0-13.500z`} fill="currentColor" />
            </g>
          ))}
        </svg>
      ))}
    </div>
  );
}

export function SantaHat() {
  return (
    <svg className="se-hat" viewBox="0 0 44 34" aria-hidden="true">
      <path d="M7 25C9 10 19 2 29 5c5 1.500 8 6 9 12-4-3-7-3-9-1 2 3 3 6 3 9z" fill="#E0305F" /><path d="M29 16c-3-3-7-5-10-5" stroke="#B51E49" strokeWidth="1.500" fill="none" strokeLinecap="round" />
      <rect x="3" y="22.500" width="32" height="9" rx="4.500" fill="#fff" /><circle cx="38" cy="18.500" r="4.800" fill="#fff" />
    </svg>
  );
}

export default function SeasonDecor({ season }) {
  if (season !== 'newyear') return null;
  return <><div className="se-snow" aria-hidden="true"><i /><i /><i /></div><Garland /></>;
}
