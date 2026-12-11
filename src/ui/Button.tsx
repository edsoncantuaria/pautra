import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'danger' | 'alert';

interface Common {
  variant?: Variant;
  small?: boolean;
  block?: boolean;
  loading?: boolean;
  children: ReactNode;
}

const classes = ({ variant = 'primary', small, block, loading }: Common, extra = ''): string =>
  ['btn', variant === 'secondary' && 'sec', variant === 'danger' && 'danger', variant === 'alert' && 'sec alert', small && 'sm', block && 'block', loading && 'loading', extra]
    .filter(Boolean)
    .join(' ');

/** Um só botão: cantoneira dobrada igual em todas as variantes. */
export function Button({ variant, small, block, loading, children, className, ...rest }: Common & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...rest} className={classes({ variant, small, block, loading, children }, className)} aria-busy={loading || undefined} disabled={rest.disabled || loading}>
      <span className="lbl">{children}</span>
    </button>
  );
}

export function LinkButton({ variant, small, block, children, className, ...rest }: Omit<Common, 'loading'> & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a {...rest} className={classes({ variant, small, block, children }, className)}>
      <span className="lbl">{children}</span>
    </a>
  );
}
