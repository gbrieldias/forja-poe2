import { computed, inject, Injectable, signal } from '@angular/core';
import type { CasaTemplo, EstadoTemplo } from '../../../../shared/tipos';
import { guardaCasas, tabuleiro, Templo, vazio } from '../../../../shared/templo';
import { Loja } from './loja';

/** O tabuleiro do Vaal Temple e o plano da vez, os mesmos na janela e no painel por cima do jogo. */
@Injectable({ providedIn: 'root' })
export class LojaTemplo {
  private readonly loja = inject(Loja);
  readonly t = signal<Templo | null>(null);
  readonly e = signal<EstadoTemplo>(vazio());
  readonly casas = computed(() => tabuleiro(this.e()));
  readonly teto = computed<3 | 4>(() => (this.e().nivel4 ? 4 : 3));
  readonly objetivo = computed(() => this.t()?.objetivo(this.e().objetivo) ?? null);
  readonly plano = computed(() => { const t = this.t(), o = this.objetivo(); return t && o ? t.planeja(this.casas(), this.e().cartas, o, this.teto(), new Set(this.e().nao)) : null; });
  private readonly antes = signal<EstadoTemplo[]>([]);
  readonly volta = computed(() => this.antes().length > 0);
  private indo = 0;
  constructor() {
    // com uma gravação daqui a caminho, o aviso que chega é de um estado mais velho que o da tela
    window.forja.ouve('templo', (e) => { if (!this.indo) this.e.set(e); });
    void this.loja.pede('templo.abre', null).then((r) => { this.t.set(new Templo(r.dados)); this.e.set(r.estado); }, (x: Error) => this.loja.diz(x.message, 'perda'));
  }
  private poe(e: EstadoTemplo): void { this.e.set(e); this.indo++; void this.loja.tenta('templo.guarda', e).finally(() => this.indo--); }
  muda(a: Partial<EstadoTemplo>): void { this.antes.update((l) => [...l.slice(-29), this.e()]); this.poe({ ...this.e(), ...a }); }
  desfaz(): void { const l = this.antes(), e = l.at(-1); if (e) { this.antes.set(l.slice(0, -1)); this.poe(e); } }
  /** `extra` vai junto na mesma mudança, para um Desfazer só voltar tudo */
  poeCasa(i: number, c: CasaTemplo | null, extra: Partial<EstadoTemplo> = {}): void { const x = [...this.casas()]; x[i] = c; this.muda({ casas: guardaCasas(x), ...extra }); }
  poeCasas(x: readonly (CasaTemplo | null)[], extra: Partial<EstadoTemplo> = {}): void { this.muda({ casas: guardaCasas(x), ...extra }); }
}
