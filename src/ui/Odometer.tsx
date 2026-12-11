import type { CSSProperties } from 'react';

const DIGITS = Array.from({ length: 10 }, (_, i) => i);

/** Odômetro da tiragem: cada coluna rola por `transform` até o dígito (transição em CSS, parada com reduced-motion). */
export function Odometer({ value, digits = 3 }: { value: number; digits?: number }) {
  const text = String(Math.max(0, value)).padStart(digits, '0').slice(-digits);
  return (
    <span className="odo" role="img" aria-label={String(value)} data-value={value}>
      {Array.from(text).map((d, i) => (
        <span key={i} className="odo-d" style={{ '--n': d } as CSSProperties}>
          <span>{DIGITS.map((n) => <i key={n}>{n}</i>)}</span>
        </span>
      ))}
    </span>
  );
}
