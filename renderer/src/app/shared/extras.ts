import { effect, signal, untracked } from '@angular/core';
import type { ExtrasJogo } from '../../../../shared/tipos';
import type { Loja } from '../core/loja';

/** O que o registro não conta, sempre do personagem aberto agora. */
export function pedeExtras(loja: Loja): () => ExtrasJogo | null {
  const s = signal<ExtrasJogo | null>(null);
  effect(() => { const j = loja.e().perfil?.jogo; if (!j) return s.set(null); void untracked(() => loja.pede('jogo.extras', null)).then((x) => s.set(x), () => undefined); });
  return s;
}
