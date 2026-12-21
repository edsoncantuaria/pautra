import { ChevronDown } from 'lucide-react';

/** Chevron de estado: o glifo é fixo e a rotação (transform, em CSS) mostra aberto/fechado; parada com reduced-motion. */
export function StateChevron({ open, className }: { open: boolean; className?: string }) {
  return <ChevronDown className={`${className ?? ''} chev-state`} data-open={open} size={14} strokeWidth={2.2} aria-hidden="true" />;
}
