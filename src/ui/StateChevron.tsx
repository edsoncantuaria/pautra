import { MorphIcon } from 'morphicons/react';

/** Chevron de estado (fechado/aberto) com morph de mola; respeita o reduced-motion do sistema. */
export function StateChevron({ open, className }: { open: boolean; className?: string }) {
  return (
    <MorphIcon
      className={className}
      icon={open ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'}
      size={14}
      strokeWidth={2.4}
      reducedMotion="user"
      aria-hidden="true"
    />
  );
}
