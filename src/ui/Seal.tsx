export function Seal({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <path d="M0 0h24l8 8v24H0z" fill="#2A1D17" />
      <path d="M24 0v8h8z" fill="#B01050" />
      <path d="M7 9h3.4v5.2L16 9h4.2l-5.6 6.4L20.6 24h-4.4l-4-6.2-1.8 2V24H7z" fill="#F3C6A5" />
    </svg>
  );
}
