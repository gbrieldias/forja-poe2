import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { rotulo } from '../../../../shared/constantes';
import type { Nomeia } from '../../../../shared/explica';
import type { Compensa, Montado, Profundidade } from '../../../../shared/tipos';
import { Loja } from './loja';
import { type Cand, Melhoria, soReserva } from './melhoria';

export const FUNDO: Record<Profundidade, { nome: string; diz: string; max: number; completas: number }> = {
  rapida: { nome: 'Rápida', diz: 'Até duas peças juntas e 120 conjuntos calculados.', max: 2, completas: 0 },
  inteligente: { nome: 'Inteligente', diz: 'Até três peças juntas, 400 conjuntos calculados e a análise completa da peça que mais vale trocar.', max: 3, completas: 1 },
  profunda: { nome: 'Profunda', diz: 'Até três peças juntas, 1.500 conjuntos calculados e a análise completa das quatro peças que mais valem trocar. Leva alguns minutos.', max: 3, completas: 4 },
};
const EM = '\u0002';
/** O que o Conselheiro sabe agora. Mora fora da tela para sair e voltar não perder a conta. */
@Injectable({ providedIn: 'root' })
export class Conselheiro {
  private readonly loja = inject(Loja); private readonly m = inject(Melhoria);
  readonly fundo = signal<Profundidade>('inteligente');
  /** espaços em que a pessoa não quer mexer */
  readonly travadas = signal<string[]>([]);
  readonly montado = signal<{ chave: string; r: Montado } | null>(null);
  readonly anda = signal<{ feitas: number; de: number; texto?: string } | null>(null);
  readonly fazendo = signal<'' | 'monta' | 'compensa'>('');
  readonly compensado = signal<{ de: string; r: Compensa } | null>(null);
  private vez = 0;
  /** a conta em andamento, para não começar a mesma duas vezes */ indo = '';
  private readonly dona = computed(() => this.loja.e()?.perfil?.id ?? '');
  constructor() {
    window.forja.ouve('conselho', (e) => this.anda.set(e));
    // o que foi travado ou pedido numa build não vale em outra
    effect(() => { this.dona(); untracked(() => { this.travadas.set([]); this.compensado.set(null); }); });
  }
  trava(slot: string): void { this.travadas.update((l) => (l.includes(slot) ? l.filter((x) => x !== slot) : [...l, slot])); }

  readonly teto = computed(() => { const f = this.m.filtros(); return f.teto > 0 ? this.m.emDivine([f.teto, f.moeda, '']) : 0; });
  /** Tudo que dá para comprar, já calculado: os únicos com preço, os que sozinhos quebram algo, e os anúncios. O anel serve nos dois dedos. */
  readonly opcoes = computed(() => {
    const p = this.loja.resumo()?.pecas ?? {}, fora = new Set(this.travadas()), l: { id: string; slot: string; k: Cand }[] = [];
    for (const k of [...this.m.todos(), ...this.m.presas()]) {
      if (k.velho || soReserva(k) || k.divine == null) continue;
      if (!fora.has(k.slot)) l.push({ id: k.id, slot: k.slot, k });
      const outro = k.slot === 'Ring 1' ? 'Ring 2' : k.slot === 'Ring 2' ? 'Ring 1' : '';
      if (!k.media && outro && p[outro] && !fora.has(outro)) l.push({ id: k.id + EM + outro, slot: outro, k });
    }
    return l.sort((a, b) => b.k.ganho - a.k.ganho).slice(0, 400);
  });
  private readonly por = computed(() => new Map(this.opcoes().map((x) => [x.id, x])));
  cand(id: string): { slot: string; k: Cand } | null { return this.por().get(id) ?? null; }
  readonly nome: Nomeia = (id) => { const x = this.cand(id); return { nome: x ? x.k.c.item.nomePt || x.k.c.item.basePt : 'Peça que saiu da lista', lugar: x ? rotulo(x.slot) : '' }; };
  readonly semPreco = computed(() => this.m.todos().filter((k) => k.divine == null && !k.velho).length);
  /** muda quando qualquer coisa que altera o plano muda */
  chave(base: string): string { return JSON.stringify([base, this.fundo(), this.teto(), this.m.filtros().ganho, this.opcoes().map((x) => x.id)]); }
  async monta(chave: string): Promise<void> {
    const vez = ++this.vez, teto = this.teto(); if (teto == null) return;
    this.indo = chave; this.fazendo.set('monta'); this.anda.set(null);
    try {
      const r = await this.loja.pede('conselho.monta', { opcoes: this.opcoes().map(({ id, slot, k }) => ({ id, slot, peca: k.id, raw: k.c.raw, divine: k.divine })), teto, max: FUNDO[this.fundo()].max, profundidade: this.fundo() });
      if (vez === this.vez) this.montado.set({ chave, r });
    } catch (e) { if (vez === this.vez) { this.montado.set(null); this.falhou.set({ chave, porque: (e as Error).message }); } }
    finally { if (vez === this.vez) { this.fazendo.set(''); this.indo = ''; } }
  }
  /** a conta que deu erro: não recomeça sozinha com os mesmos dados */
  readonly falhou = signal<{ chave: string; porque: string } | null>(null);
  /** O que falta para uma peça entrar, ou onde corrigir um ponto fraco. */
  async compensa(de: string, a: { peca: { slot: string; raw: string } | null; pede: Record<string, number>; lugares: string[] }): Promise<void> {
    const id = this.dona();
    this.fazendo.set('compensa'); this.anda.set(null); this.compensado.set(null);
    try { const r = await this.loja.pede('conselho.compensa', { ...a, lugares: a.lugares.filter((s) => !this.travadas().includes(s)).slice(0, 6), nivel: this.loja.nivel() }); if (id === this.dona()) this.compensado.set({ de, r }); }
    catch (e) { if ((e as Error).message !== 'Parado.') this.loja.diz((e as Error).message, 'perda'); }
    finally { this.fazendo.set(''); }
  }
  para(): void { void this.loja.pede('conselho.para', null); void this.loja.pede('melhora.cancela', null); }
}
