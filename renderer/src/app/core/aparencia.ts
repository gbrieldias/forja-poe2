import { computed, effect, inject } from '@angular/core';
import { Loja } from './loja';

/** Põe na página o que a pessoa escolheu em Aparência. Vale para a janela em que é chamado e muda na hora, sem reabrir nada. */
export function aparencia(qual: 'janela' | 'painel' | ''): void {
  const loja = inject(Loja), h = document.documentElement;
  const a = computed(() => (loja.pronto() ? loja.aj().aparencia : null));
  effect(() => {
    const x = a();
    if (!x) return;
    const t = qual ? x[qual] : 0, fosco = x.vidro && t > 0 && loja.e().vidro;
    h.classList.toggle('fosco', fosco);
    h.classList.toggle('liso', x.efeitos === 0);
    h.classList.toggle('sem-sombra', !x.sombras);
    h.classList.toggle('anima', loja.aj().animar);
    h.style.setProperty('--luz', String(x.efeitos / 100));
    h.style.setProperty('--vidro', String(1 - t / 100));
  });
}
