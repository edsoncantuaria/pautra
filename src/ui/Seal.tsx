/** Marca do Pautra: um P de blocos de texto (pauta) e o ponto final da matéria. */
export function Seal({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <rect width="32" height="32" rx="5" fill="#16130E" />
      <path d="M9 8h13a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-9v5H9z M13 12v3h7v-3z" fill="#D99A0A" fillRule="evenodd" />
      <rect x="20" y="22" width="4" height="4" rx="1" fill="#F4F1E8" />
    </svg>
  );
}
