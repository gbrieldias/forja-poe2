import { inject, Injectable, signal } from '@angular/core';
import type { Marco } from '../../../../shared/andamento';
import type { EstadoTrader, GuardaTrader, ResultadoTrader, ValoresTrader } from '../../../../shared/trader';
import { Loja } from './loja';

/** O que a janela Mercado mostra. Mora fora da tela: sair dela e voltar não perde a pesquisa. */
@Injectable({ providedIn: 'root' })
export class LojaTrader {
  private readonly loja = inject(Loja);
  readonly estado = signal<EstadoTrader | null>(null);
  readonly erro = signal('');
  readonly abrindo = signal(false);
  /** a linha que está sendo pesquisada */
  readonly buscando = signal<number | null>(null);
  readonly marco = signal<Marco | null>(null);
  readonly vezes = signal(0);
  /** a linha com os resultados à vista */
  readonly vista = signal<number | null>(null);
  private vez = 0;

  constructor() { window.forja.ouve('trader', (m) => this.marco.set(m)); }
  async abre(): Promise<void> {
    if (this.buscando() != null) return;
    const vez = ++this.vez; this.abrindo.set(true); this.erro.set('');
    try { const e = await this.loja.pede('trader.abre', null); if (vez === this.vez) this.poe(e); } catch (e) { if (vez === this.vez) { this.estado.set(null); this.erro.set((e as Error).message); } } finally { if (vez === this.vez) this.abrindo.set(false); }
  }
  private poe(e: EstadoTrader): void { this.estado.set(e); if (!e.resultados.some((r) => r.linha === this.vista())) this.vista.set(e.resultados[0]?.linha ?? null); }
  async ajusta(x: Pick<GuardaTrader, 'resist' | 'pesos' | 'venda' | 'paginas' | 'ordem'>): Promise<void> { const e = await this.loja.tenta('trader.ajusta', x, x.pesos && this.estado()?.resultados.length ? 'Calculando com os novos pesos' : ''); if (e) this.poe(e); }
  busca(linha: number, valores: ValoresTrader): Promise<void> { return this.faz(linha, () => this.loja.pede('trader.busca', { linha, valores })); }
  mais(linha: number): Promise<void> { return this.faz(linha, () => this.loja.pede('trader.mais', { linha })); }
  refina(linha: number): Promise<void> { return this.faz(linha, () => this.loja.pede('trader.refina', { linha })); }
  cola(linha: number): Promise<void> { return this.faz(linha, () => this.loja.pede('trader.cola', { linha })); }
  private async faz(linha: number, f: () => Promise<ResultadoTrader>): Promise<void> {
    if (this.buscando() != null) return;
    this.buscando.set(linha); this.vezes.update((n) => n + 1); this.marco.set({ texto: 'Preparando a pesquisa.', de: 0, ate: 0.05 });
    try { await f(); this.vista.set(linha); } catch (e) { const m = (e as Error).message; if (m !== 'Parado.') this.loja.diz(m, 'perda'); }
    this.buscando.set(null); this.marco.set(null);
    // os valores guardados e os resultados voltam juntos
    await this.abre();
  }
  async tira(linha: number): Promise<void> { const e = await this.loja.tenta('trader.tira', { linha }); if (e) this.poe(e); }
  para(): void { void this.loja.tenta('trader.para', null); }
}
