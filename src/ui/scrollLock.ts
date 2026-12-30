let locks = 0;

/** Trava a rolagem da página e do painel enquanto houver modal aberto; devolve a função que libera. */
export function lockScroll(): () => void {
  locks += 1;
  document.documentElement.classList.add('locked');
  return () => {
    locks -= 1;
    if (locks === 0) document.documentElement.classList.remove('locked');
  };
}
