import type { Loja } from '../core/loja';

const LISTA = 'select', TEXTO = 'textarea, input:not([type=checkbox], [type=radio], [type=range], [type=button])';
/**
 * O painel no jogo abre sem o teclado, e assim lista não abre e campo não recebe número. Ao clicar num deles, o teclado vem para o painel;
 * Enter, Esc ou a escolha na lista devolvem para o jogo. Botões e abas não precisam disso, e clicar neles não tira a pessoa do jogo.
 */
export function campos(loja: Loja, onde: 'painel' | 'arvore'): void {
  const devolve = () => { (document.activeElement as HTMLElement | null)?.blur(); void loja.pede('painel.teclado', { onde, o: 'devolve' }).catch(() => undefined); };
  document.addEventListener('mousedown', (e) => {
    const c = (e.target as Element | null)?.closest<HTMLElement>(`${LISTA}, ${TEXTO}`);
    if (!c || document.hasFocus() || e.button !== 0) return;
    // aberta antes de o painel ter o teclado, a lista fecharia na mesma hora
    e.preventDefault();
    void loja.pede('painel.teclado', { onde, o: 'pega' }).then((ok) => {
      if (!ok || !c.isConnected) return;
      c.focus();
      if (c instanceof HTMLSelectElement) { try { c.showPicker(); } catch { /* o próximo clique abre */ } } else if (c instanceof HTMLInputElement || c instanceof HTMLTextAreaElement) c.select();
    }, () => undefined);
  }, true);
  document.addEventListener('change', (e) => { if (e.target instanceof HTMLSelectElement) devolve(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' || (e.key === 'Enter' && e.target instanceof HTMLInputElement)) devolve(); });
  // saiu clicando no jogo: o número digitado vale do mesmo jeito
  window.addEventListener('blur', () => { const a = document.activeElement; if (a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement) a.blur(); });
}
