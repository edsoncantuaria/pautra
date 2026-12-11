export function Seal({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">
      <path d="M0 0h24l8 8v24H0z" fill="#2A1D17" />
      <path d="M24 0v8h8z" fill="#B01050" />
      <path d="M7 9h14v3h-5.4v12h-3.2V12H7z" fill="#FBE5D3" />
    </svg>
  );
}
