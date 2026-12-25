import { computed, Injectable, signal } from '@angular/core';
import type { EstadoVersao } from '../../../../shared/tipos';

/** A versão em uso e se há outra mais nova. Quem procura, baixa e troca é o programa. */
@Injectable({ providedIn: 'root' })
export class VersaoNova {
  readonly e = signal<EstadoVersao | null>(null);
  readonly ocupada = computed(() => ['procurando', 'baixando', 'instalando'].includes(this.e()?.etapa ?? ''));
  /** curto, para o pé do menu */
  readonly chamada = computed(() => { const e = this.e(); return !e ? '' : e.etapa === 'tem' ? `Atualizar para ${e.nova}` : e.etapa === 'baixando' ? `Baixando, ${Math.floor(e.progresso * 100)}%` : e.etapa === 'instalando' ? 'Instalando' : `Versão ${e.atual}`; });
  constructor() {
    window.forja.ouve('versao', (e) => this.e.set(e));
    void window.forja.pede('versao.estado', null).then((e) => { if (!this.e()) this.e.set(e); }, () => undefined);
  }
  procura(): void { void window.forja.pede('versao.procura', null).catch(() => undefined); }
  instala(): void { void window.forja.pede('versao.instala', null).catch(() => undefined); }
}
