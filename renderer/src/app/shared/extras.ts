import { computed, effect, signal, untracked } from '@angular/core';
import type { ExtrasJogo } from '../../../../shared/tipos';
import type { Loja } from '../core/loja';

/** O que o registro não conta, sempre do personagem aberto agora. */
export function pedeExtras(loja: Loja): () => ExtrasJogo | null {
  const s = signal<ExtrasJogo | null>(null), jogo = computed(() => loja.e().perfil?.jogo);
  let vez = 0;
  effect(() => { const j = jogo(), v = ++vez; if (!j) return s.set(null); void untracked(() => loja.pede('jogo.extras', null)).then((x) => { if (v === vez) s.set(x); }, () => undefined); });
  return s;
}
