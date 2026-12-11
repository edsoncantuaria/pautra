export const prefersReducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Tira de rotativa: sobe do rodapé da folha e encaixa no espaço. Só `transform` e `opacity`; com reduced-motion não anima. */
export async function flyStrip(sheet: HTMLElement | null, target: HTMLElement | null, text: string): Promise<void> {
  if (prefersReducedMotion() || !sheet || !target || !target.getBoundingClientRect().width) return;
  let layer = sheet.querySelector<HTMLElement>('.strip-layer');
  if (!layer) {
    layer = document.createElement('div');
    layer.className = 'strip-layer';
    layer.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:30';
    sheet.append(layer);
  }
  const sheetBox = sheet.getBoundingClientRect();
  const box = target.getBoundingClientRect();
  const strip = document.createElement('div');
  strip.className = 'strip';
  strip.textContent = text;
  strip.style.width = `${box.width}px`;
  strip.style.minHeight = `${Math.min(box.height, 96)}px`;
  layer.append(strip);
  const x = box.left - sheetBox.left;
  const end = box.top - sheetBox.top;
  const start = sheetBox.height + 8;
  strip.dataset.flying = 'true';
  await strip.animate(
    [
      { transform: `translate(${x}px,${start}px)`, opacity: 0 },
      { transform: `translate(${x}px,${start - 60}px)`, opacity: 1, offset: 0.2 },
      { transform: `translate(${x}px,${end}px)`, opacity: 1 },
    ],
    { duration: 820, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'forwards' },
  ).finished;
  await strip.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' }).finished;
  strip.remove();
}
