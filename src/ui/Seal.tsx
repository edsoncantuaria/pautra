/** Marca do Pautra: P serifado num selo ameixa com fio interno. */
export function Seal({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <rect width="32" height="32" rx="4" style={{ fill: 'var(--acento)' }} />
      <rect x="3" y="3" width="26" height="26" fill="none" strokeOpacity=".4" style={{ stroke: 'var(--sobre-acento)' }} />
      <path d="M9.5 8h8.2c3.6 0 5.8 2 5.8 5s-2.2 5-5.8 5H15v4.5l2 .4V24H9.5v-1.1l2-.4v-13l-2-.4zM15 9.6v6.8h2c1.8 0 2.8-1.2 2.8-3.4s-1-3.4-2.8-3.4z" fillRule="evenodd" style={{ fill: 'var(--sobre-acento)' }} />
    </svg>
  );
}
