import { Icon } from './Icon';

/** Chevron de estado: aberto e fechado trocam na hora, sem transição. */
export function StateChevron({ open, className = '' }: { open: boolean; className?: string }) {
  return (
    <span className={`${className} chev-state`.trim()} data-open={open}>
      <Icon name="chevron-down" />
    </span>
  );
}
