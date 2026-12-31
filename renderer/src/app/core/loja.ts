import { CENARIOS } from '../../../../shared/constantes';
import { OBJETIVO } from '../../../../shared/objetivos';
import { computed, Injectable, signal } from '@angular/core';
import { diferencas } from '../../../../shared/diferencas';
import { naLuta } from '../../../../shared/tela';
import type { Api, DadosArvore, Estado, ItemCopiado, Nome, Ponte, PrecosCopiados } from '../../../../shared/tipos';

declare global { interface Window { forja: Ponte } }

/** Clicar duas vezes não guarda, veste nem apaga duas vezes. */
const UMA_VEZ = /^(historico\.guarda|build\.(veste|larga|desfaz|apaga|importa|fase|arquivo|liga)|jogo\.(cria|criaMao)|ref\.(usa|importa|apaga))$/;

/** O que o programa informa, em sinais. As telas leem daqui e pedem por aqui. */
@Injectable({ providedIn: 'root' })
export class Loja {
  private readonly tudo = signal<Estado | null>(null);
  /** o programa não respondeu ao abrir: sem isto a janela ficaria vazia */
  readonly semEstado = signal('');
  readonly pronto = computed(() => this.tudo() !== null);
  readonly e = computed(() => this.tudo()!);
  readonly resumo = computed(() => this.tudo()?.resumo ?? null);
  readonly conta = computed(() => this.tudo()?.resumo?.conta ?? null);
  /** O número que a tela do jogo mostra; sem ele, o da conta contra o inimigo escolhido. */
  readonly dps = computed(() => { const c = this.conta(); return c ? (c.jogo ? c.jogo.painel ?? c.jogo.dps : c.dps) : 0; });
  /** O DPS com Ambush e o resto do que a pessoa marcou, que o painel do jogo não conta. null quando é o mesmo número. */
  readonly naLuta = computed(() => naLuta(this.conta()?.jogo));
  /** Habilidade de recarga conta por uso também na luta. */
  readonly unidadeLuta = computed(() => (this.conta()?.modo === 'uso' ? 'por uso' : 'DPS'));
  readonly porQueLuta = computed(() => 'O número em destaque é o do painel do jogo, que não conta Ambush, estado do inimigo nem a velocidade do Crescendo.' + (this.conta()?.jogo?.painelUso && this.conta()?.modo !== 'uso' ? ' Nesta habilidade ele mostra o dano de um uso, e o da luta é por segundo.' : ''));
  /** O número de onde partem as comparações e os cálculos extras: com tudo o que a pessoa marcou. */
  readonly base = computed(() => this.naLuta() ?? this.dps());
  /** Como chamar o DPS das comparações, que é o da `base`. */
  readonly nomeBase = computed(() => (this.naLuta() == null ? 'DPS no jogo' : 'DPS na luta'));
  /** A explosão do Herald of Chayula e a do Engulf in Darkness são dano de uma vez, e não podem passar por DPS. */
  readonly unidade = computed(() => (this.conta()?.estimativa?.tipo === 'herald' || this.skill()?.gema === 'Engulf in Darkness' ? 'por explosão' : this.conta()?.jogo?.painelUso || this.conta()?.modo === 'uso' ? 'por uso' : 'DPS'));
  readonly rage = computed(() => (this.conta()?.dps ? this.resumo()?.estados?.find((x) => x.id === 'rage') : undefined) ?? null);
  /** O DPS que o jogo mostrou para a habilidade da conta, com o que a conta dá, enquanto os dois estão longe demais. */
  readonly naoBate = computed(() => { const g = this.skill()?.gema, t = g ? this.e().perfil?.tela?.[g] : undefined; return t?.longe ? { jogo: t.dps, conta: t.longe } : null; });
  /** A Rage que entrou no DPS no jogo: a que só veio ligada na build fica de fora. */
  readonly rageNoJogo = computed(() => (this.conta()?.jogo?.deLuta?.includes('Rage') ? 0 : (this.rage()?.atual ?? 0)));
  readonly fase = computed(() => this.e().referencia?.fases[this.e().fase] ?? null);
  readonly aj = computed(() => this.e().ajustes);
  readonly simples = computed(() => this.aj().modo === 'simples');
  readonly objetivo = computed(() => this.e().perfil?.objetivo ?? OBJETIVO);
  readonly nivel = computed(() => this.e().registro.nivel ?? this.e().resumo?.nivel ?? 1);
  readonly cenario = computed(() => (this.e().perfil?.cenario === 'build' ? 'o inimigo que está na build' : (CENARIOS.find((c) => c.id === this.e().perfil?.cenario)?.nome ?? '').toLowerCase()));
  readonly skill = computed(() => { const r = this.resumo(); return r?.skills.find((s) => s.id === r.usar) ?? null; });
  readonly dif = computed(() => { const m = this.e().minha, f = this.fase(); return m && f ? diferencas(m, f, this.resumo(), this.nivel()) : null; });
  /** item mandado de outra tela para a de preços */
  readonly paraPreco = signal('');
  /** anúncios da última pesquisa de preço que a pessoa copiou do site */
  readonly copiados = signal<PrecosCopiados | null>(null);
  /** itens copiados no jogo com Ctrl+C, o mais novo primeiro */
  readonly vistos = signal<ItemCopiado[]>([]);
  readonly recado = signal<{ texto: string; tom: 'ganho' | 'perda' | '' } | null>(null);
  /** o que está em andamento: a mais nova aparece, e uma que termina não apaga o aviso da outra */
  private readonly tarefas = signal<{ texto: string }[]>([]);
  readonly ocupado = computed(() => this.tarefas().at(-1)?.texto ?? '');
  /** algo que a pessoa pediu, ou a conta da build, ainda está em andamento */
  readonly trabalhando = computed(() => !!this.ocupado() || !!this.tudo()?.calculando);
  private some = 0;
  private arv: Promise<DadosArvore> | null = null;
  private arvEm = '';

  constructor() {
    window.forja.ouve('anuncios', (p) => this.copiados.set(p));
    window.forja.ouve('copiados', (p) => this.vistos.set(p));
    void window.forja.pede('item.copiados', null).then((l) => this.vistos.set(l), () => undefined);
    window.forja.ouve('estado', (p) => this.tudo.update((v) => (v ? { ...v, ...p } : v)));
    void window.forja.pede('estado', null).then((v) => this.tudo.set(v), (e: Error) => this.semEstado.set(e.message));
  }
  pede<N extends Nome>(n: N, a: Api[N]['a']): Promise<Api[N]['r']> { return window.forja.pede(n, a); }
  /** Pede e mostra o erro na tela; devolve null quando não deu. */
  async tenta<N extends Nome>(n: N, a: Api[N]['a'], ocupado = '', certo?: (r: Api[N]['r']) => string): Promise<Api[N]['r'] | null> {
    if (!UMA_VEZ.test(n)) return this.faz(n, a, ocupado, certo);
    if (this.andando.has(n)) return null;
    this.andando.add(n);
    try { return await this.faz(n, a, ocupado, certo); } finally { this.andando.delete(n); }
  }
  private readonly andando = new Set<Nome>();
  private async faz<N extends Nome>(n: N, a: Api[N]['a'], ocupado: string, certo?: (r: Api[N]['r']) => string): Promise<Api[N]['r'] | null> {
    const t = { texto: ocupado };
    // o erro anterior já não fala do que a pessoa está fazendo agora
    if (ocupado && this.recado()?.tom === 'perda') this.recado.set(null);
    if (ocupado) this.tarefas.update((l) => [...l, t]);
    try {
      const r = await this.pede(n, a);
      if (certo) this.diz(certo(r), 'ganho');
      return r ?? (true as never);
    } catch (e) { this.diz((e as Error).message, 'perda'); return null; } finally { if (ocupado) this.tarefas.update((l) => l.filter((x) => x !== t)); }
  }
  diz(texto: string, tom: 'ganho' | 'perda' | '' = ''): void {
    if (!texto) return;
    this.recado.set({ texto, tom });
    clearTimeout(this.some);
    this.some = window.setTimeout(() => this.recado.set(null), tom === 'perda' ? 9000 : 4500);
  }
  /** Texto para a tela sem número: calculando, conta que deu erro, ou o motivo de verdade. */
  semConta(motivo: string): string { const e = this.e(); return e.calculando || (e.erro ? 'Não foi possível calcular esta build agora.' : motivo); }
  async copia(texto: string, certo: string): Promise<void> { await this.tenta('copia', { texto }, '', () => certo); }
  arvore(): Promise<DadosArvore> { const em = this.pronto() ? this.aj().itensEm : ''; if (this.arvEm !== em) { this.arv = null; this.arvEm = em; } return (this.arv ??= this.pede('arvore.dados', null).catch((e: Error) => { this.arv = null; throw e; })); }
}
