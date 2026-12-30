import { type RefObject, useLayoutEffect } from 'react';

const EDGE = 8;

/** Mantém o popover dentro da janela e acima da barra inferior: abre para cima, limita a altura ou desloca. */
export function useFloating(open: boolean, pop: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const el = pop.current;
    const anchor = el?.parentElement?.getBoundingClientRect();
    if (!open || !el || !anchor) return;
    el.classList.remove('up');
    el.style.removeProperty('margin-left');
    el.style.removeProperty('max-height');
    const bar = document.querySelector('.bbar')?.getBoundingClientRect().height ?? 0;
    const below = window.innerHeight - bar - anchor.bottom - EDGE;
    const above = anchor.top - EDGE;
    const up = el.offsetHeight > below && above > below;
    el.classList.toggle('up', up);
    const space = up ? above : below;
    if (el.offsetHeight > space) el.style.setProperty('max-height', `${Math.max(120, space)}px`);
    const box = el.getBoundingClientRect();
    const right = document.documentElement.clientWidth - EDGE;
    const shift = box.left < EDGE ? EDGE - box.left : box.right > right ? right - box.right : 0;
    if (shift) el.style.setProperty('margin-left', `${shift}px`);
  }, [open, pop]);
}
