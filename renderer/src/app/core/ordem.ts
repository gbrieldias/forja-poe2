import { effect, inject, Injectable, signal, untracked } from '@angular/core';
import type { OrdemTroca } from '../../../../shared/tipos';
import { Loja } from './loja';
import { LojaMapas } from './mapas';

/** Espera a build parar de mudar: quem lê as peças uma a uma não paga a conta a cada leitura. */
const CALMA = 3000;
/** O que trocar primeiro, sempre da build de agora. A conta mora no processo principal: a janela e o quadro do jogo recebem a mesma. */
@Injectable({ providedIn: 'root' })
export class LojaOrdem {
  private readonly loja = inject(Loja);
  private readonly mapas = inject(LojaMapas);
  /** pelo momento: é a que vira passo em O que fazer agora */
  readonly o = signal<OrdemTroca | null>(null);
  /** pelo objetivo da build, só quando a pessoa pede na tela */
  readonly fixa = signal<OrdemTroca | null>(null);
  readonly fixo = signal(false);
  readonly fazendo = signal(false);
  readonly erro = signal('');
  private vez = 0;
  private de: string | undefined = '';
  constructor() {
    effect((limpa) => {
      if (!this.loja.pronto()) return;
      const e = this.loja.e(), c = this.loja.conta(), id = e.perfil?.id;
      // o que muda a ordem: a build, o objetivo, os mínimos e um mapa terminado
      void [e.perfil?.objetivo, e.perfil?.filtros, this.mapas.e()?.lista.filter((x) => !x.dentro).length, this.fixo()];
      // a ordem de outra build não serve nem por um instante
      if (id !== this.de) { this.de = id; this.vez++; untracked(() => { this.o.set(null); this.fixa.set(null); this.fazendo.set(false); }); }
      if (!id || !c || e.calculando) return;
      const t = setTimeout(() => void this.pede(), untracked(this.o) && !(this.fixo() && !untracked(this.fixa)) ? CALMA : 600);
      limpa(() => clearTimeout(t));
    });
  }
  async pede(): Promise<void> {
    const vez = ++this.vez, id = this.loja.e().perfil?.id;
    this.fazendo.set(true); this.erro.set('');
    try { for (const fixo of this.fixo() ? [true, false] : [false]) { const r = await this.loja.pede('melhora.ordem', { fixo }); if (vez !== this.vez || id !== this.loja.e().perfil?.id) return; (fixo ? this.fixa : this.o).set(r); } }
    catch (e) { if (vez === this.vez) { this.erro.set((e as Error).message); this.o.set(null); this.fixa.set(null); } }
    finally { if (vez === this.vez) this.fazendo.set(false); }
  }
}
