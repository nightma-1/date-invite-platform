/**
 * © 2026 Senti. Все права защищены (см. LICENSE в корне проекта).
 * Полосы воронки: сколько дошло до шага и сколько осталось от предыдущего.
 */
import { A, num } from './adminUi.jsx';

const t = A;
// Меньше этого числа людей на шаге — проценты показываем серыми:
// 1 из 3 — это не «33%», а шум.
export const LOW_SAMPLE = 20;

/** Шаги воронки: доля от первого шага и от предыдущего. */
export function toBars(steps) {
  const top = Number(steps[0]?.value || 0);
  return steps.map((s, i) => {
    const value = Number(s.value || 0);
    const prevValue = i === 0 ? null : Number(steps[i - 1].value || 0);
    return {
      ...s,
      value,
      ofTop: top ? value / top : 0,
      ofPrev: i === 0 || !prevValue ? null : value / prevValue,
      low: (prevValue ?? value) < LOW_SAMPLE,
    };
  });
}

export function Bars({ rows }) {
  return (
    <div className="space-y-1.5">
      {rows.map((step) => (
        <div key={step.label}>
          <div className="flex items-baseline justify-between text-xs" style={{ fontFamily: t.fontUI, color: t.ink }}>
            <span>{step.label}</span>
            <span style={{ opacity: step.low ? 0.4 : 0.6 }}>
              {num(step.value)}
              {step.ofPrev !== null && (
                <> · {(step.ofPrev * 100).toFixed(0)}% от предыдущего{step.low ? ' (мало данных)' : ''}</>
              )}
            </span>
          </div>
          <div style={{ height: 10, background: `${t.ink}0D`, borderRadius: 5, overflow: 'hidden', marginTop: 3 }}>
            <div
              style={{
                width: `${Math.max(step.ofTop * 100, step.value > 0 ? 1.5 : 0)}%`,
                height: '100%',
                background: step.low ? `${t.berry}66` : t.berry,
                borderRadius: 5,
                transition: 'width .3s ease-out',
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
