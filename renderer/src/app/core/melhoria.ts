import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { ESPACOS, reserva, rotulo } from '../../../../shared/constantes';
import { caiNaTela, casas, medidasDe, sacrifica } from '../../../../shared/objetivos';
import { minimosResist } from '../../../../shared/veredito';
import type { Alvo, Comparacao, Conta, EstadoBusca, FiltrosLugar, FiltrosMelhora, Media, Medida, MinimosResist, Objetivo } from '../../../../shared/tipos';
import { num, pct, sinal } from './formato';
import { Loja } from './loja';

/** Uma peça que dá para comprar: um único com preço médio, ou um anúncio que a pessoa trouxe do site. */
export interface Cand { id: string; slot: string; media: Media | null; c: Comparacao; ganho: number; dano: number; vida: number; divine: number | null; troca: string; velho: boolean }
export interface Feita { chave: string; testados: number; quebram: number; resist: number; semPreco: number; erro: string; alvo: Alvo | null }
export type OrdemCand = 'build' | 'preco' | 'dps' | 'pct' | 'vida' | 'equilibrio' | 'barato';
export const ORDENS: [OrdemCand, string][] = [['build', 'Melhor para a build'], ['preco', 'Vale o preço'], ['dps', 'Maior DPS no jogo'], ['pct', 'Maior ganho de dano (%)'], ['vida', 'Mais sobrevivência'], ['equilibrio', 'Dano e defesa juntos'], ['barato', 'Menor preço']];
const LUGAR: FiltrosLugar = { ilvl: 0, semCorrompido: true, exige: [], fora: [] }, FILTROS: FiltrosMelhora = { teto: 0, moeda: 'divine', ganho: 3, lugares: {} };
const VAZIA: EstadoBusca = { etapa: '', achados: 0, feitos: 0, repetidos: 0, velhos: 0, fora: [], itens: [], semOrdem: false };
export const dpsDe = (c: Conta): number => c.jogo?.dps ?? c.dps;
/** Nomes curtos, para o alto das colunas. */
export const CURTO: Partial<Record<Medida, string>> = { dps: 'DPS', medio: 'Dano por uso', rajada: 'Rajada', ambush: 'Ambush', continuo: 'Dano contínuo', outras: 'Outras habilidades', velocidade: 'Usos/s', critico: 'Crítico', multcritico: 'Mult. crítico', ehp: 'EHP', golpe: 'Maior golpe', escudo: 'Escudo', bloqueio: 'Bloqueio', fogo: 'Fogo', frio: 'Frio', raio: 'Raio', caos: 'Caos', sustento: 'Mana/s', regenera: 'Vida/s', movimento: 'Movimento', raridade: 'Raridade' };
/** O número que resume a build para quem escolheu este objetivo: o DPS que o jogo mostra ou a medida de maior peso. Build sem dano nenhum aparece pelo EHP. */
export function principalDe(o: Objetivo, c: Conta): { id: Medida; nome: string; valor: (c: Conta) => string; texto: (c: Conta) => string; dif: (a: Conta, d: Conta) => string } {
  const l = [...medidasDe(o)].sort((a, b) => (o.pesos[b.id] ?? 0) - (o.pesos[a.id] ?? 0)), seca = !(dpsDe(c) > 0), m = l.find((x) => x.id !== 'outras' && !(seca && x.grupo === 'Dano')) ?? medidasDe({ ...o, pesos: { ehp: 1 } })[0];
  const nome = CURTO[m.id] ?? m.nome, le = m.id === 'dps' ? dpsDe : m.le, valor = (x: Conta) => (m.id === 'dps' ? num(le(x)) : casas(m, le(x)));
  return { id: m.id, nome, valor, texto: (x) => `${valor(x)} ${nome}`, dif: (a, d) => { const v = le(d) - le(a), z = (m.casas ?? 0) as 0 | 1 | 2; return Math.abs(v) < 0.5 / 10 ** z ? `${nome} igual` : `${sinal(v, z)}${m.unidade ?? ''} ${nome}`; } };
}
/** Os dois anéis, ou as duas mãos, usam os mesmos filtros. */
export const categoriaDe = (slot: string): string => slot.replace(/ \d.*$/, '');

/** Peça do conjunto de armas que a habilidade não usa: o Path of Building conta sempre ligado o que ela concede, e no jogo isso depende de trocar de conjunto. */
export const soReserva = (k: Cand): boolean => reserva(k.slot, k.c.antes.conjunto);
/** O que Melhorar uma peça já sabe. Mora fora da tela: sair dela e voltar não perde nada nem calcula de novo. */
@Injectable({ providedIn: 'root' })
export class Melhoria {
  private readonly loja = inject(Loja);
  readonly busca = signal<EstadoBusca>(VAZIA);
  readonly unicos = signal<Record<string, { c: Comparacao; media: Media }[]>>({});
  readonly feitas = signal<Record<string, Feita>>({});
  readonly ordem = signal<OrdemCand>('build');
  /** a última pesquisa aberta no site, para voltar a ela */
  readonly pesquisa = signal<{ slot: string; link: string } | null>(null);
  readonly filtros = computed((): FiltrosMelhora => this.loja.e().perfil?.filtros ?? FILTROS);
  readonly mexido = computed(() => !!this.loja.e().perfil?.filtros);
  /** o mínimo de cada resistência nesta build */
  readonly resist = computed(() => minimosResist(this.loja.aj().regua, this.filtros().resist));
  mudaResist(id: keyof MinimosResist, v: number | null): void { this.muda({ resist: { ...this.resist(), [id]: v } }); }
  private de = '';

  constructor() {
    window.forja.ouve('melhoria', ({ novo, ...e }) => this.busca.update((v) => {
      const itens = e.itens ?? (novo ? [...v.itens.filter((x) => x.id !== novo.id), novo] : v.itens);
      return { ...v, ...e, itens };
    }));
    void this.loja.pede('melhora.estado', null).then((e) => this.busca.set(e)).catch(() => undefined);
    // outra build: nada do que foi calculado serve
    effect(() => { if (!this.loja.pronto()) return; const id = this.loja.e().perfil?.id ?? ''; if (id === this.de) return; this.de = id; this.unicos.set({}); this.feitas.set({}); this.pesquisa.set(null); });
  }
  lugar(slot: string): FiltrosLugar { return this.filtros().lugares[categoriaDe(slot)] ?? LUGAR; }
  muda(p: Partial<Omit<FiltrosMelhora, 'lugares'>>): void { void this.loja.tenta('melhora.filtros', { filtros: { ...this.filtros(), ...p } }); }
  mudaLugar(slot: string, p: Partial<FiltrosLugar>): void { const f = this.filtros(); void this.loja.tenta('melhora.filtros', { filtros: { ...f, lugares: { ...f.lugares, [categoriaDe(slot)]: { ...this.lugar(slot), ...p } } } }); }
  mantem(slot: string): string[] { return this.filtros().mantem?.[slot] ?? []; }
  mudaMantem(slot: string, l: string[]): void { this.muda({ mantem: { ...this.filtros().mantem, [slot]: [...new Set(l)].slice(0, 20) } }); }
  recomendados(): void { void this.loja.tenta('melhora.filtros', { filtros: null }); }

  readonly usados = computed(() => { const p = this.loja.resumo()?.pecas ?? {}; return ESPACOS.filter((s) => p[s]).map((slot) => ({ slot: slot as string, p: p[slot], nome: p[slot].nomePt, rar: p[slot].rar })); });
  /** O que uma troca piora daquilo que a pessoa pediu para melhorar. Escolher um pelo outro é com ela, então nunca vira recomendação. */
  troca(c: Comparacao): string {
    const o = c.op[0], v = o.veredito.medidas, x = this.loja.objetivo(), l = sacrifica(v, x), tela = l.some((m) => m.id === 'dps') ? 0 : caiNaTela(dpsDe(c.antes), dpsDe(o.novo), x);
    return [...l.map((m) => `${m.nome} ${pct(v[m.id] ?? 0)}`), ...(tela ? [`DPS no jogo ${pct(tela)}`] : [])].join(', ');
  }
  emDivine(p: Comparacao['preco']): number | null { const t = p && this.loja.e().mercado?.porDivine[p[1]]; return !p ? null : p[1] === 'divine' ? p[0] : t ? p[0] / t : null; }
  private cand(id: string, slot: string, c: Comparacao, media: Media | null, velho = false): Cand {
    const o = c.op[0], a = dpsDe(c.antes), d = dpsDe(o.novo);
    return { id, slot, c, media, ganho: o.veredito.pontos, dano: a > 0 ? (d / a - 1) * 100 : 0, vida: o.veredito.vida_pct, divine: this.emDivine(c.preco), troca: this.troca(c), velho };
  }
  readonly todos = computed((): Cand[] => [
    // só os da build aberta: ao trocar de build a conta de cada lugar recomeça
    ...Object.entries(this.unicos()).filter(([slot]) => this.feitas()[slot]?.chave.includes(this.loja.e().perfil?.id ?? '?')).flatMap(([slot, l]) => l.map((x) => this.cand(`${slot} ${x.c.raw}`, slot, x.c, x.media))),
    ...this.busca().itens.map((x) => this.cand(x.id, x.slot, x.c, null, x.velho)),
  ]);
  /** O que não funciona, ou fura um mínimo, fica embaixo em qualquer ordem; as trocas e o que fica no conjunto guardado vêm logo antes. */
  ordena(l: Cand[]): Cand[] {
    const nao = (k: Cand) => ({ Incompativel: 4, Minimo: 3 } as Record<string, number>)[k.c.op[0].veredito.selo] ?? (k.troca ? 2 : soReserva(k) ? 1 : 0), fim = (v: number | null) => v ?? Infinity;
    // o peso do preço segue o Path of Building: um pouco a menos a cada vez que ele fica dez vezes maior
    const vale = (k: Cand) => (k.divine ? k.ganho - 10 * Math.log10(Math.max(k.divine, 1e-4)) : -Infinity), por: Record<OrdemCand, (a: Cand, b: Cand) => number> = {
      build: (a, b) => b.ganho - a.ganho, preco: (a, b) => (vale(b) === vale(a) ? 0 : vale(b) - vale(a)), dps: (a, b) => dpsDe(b.c.op[0].novo) - dpsDe(a.c.op[0].novo), pct: (a, b) => b.dano - a.dano,
      vida: (a, b) => b.vida - a.vida, equilibrio: (a, b) => Math.min(b.dano, b.vida) - Math.min(a.dano, a.vida), barato: (a, b) => (fim(a.divine) === fim(b.divine) ? 0 : fim(a.divine) - fim(b.divine)),
    };
    return [...l].sort((a, b) => nao(a) - nao(b) || por[this.ordem()](a, b) || b.ganho - a.ganho);
  }
  /** A que mais melhora e a que mais rende pelo preço, entre as que dá para usar. "Melhora pouco" não basta para mandar alguém gastar. */
  destaques(l: Cand[]): Record<string, string> {
    const b = l.filter((k) => ['Upgrade', 'Significativo', 'Excelente'].includes(k.c.op[0].veredito.selo) && !k.troca && !k.velho && !soReserva(k)), r: Record<string, string> = {}, topo = (f: (k: Cand) => number) => b.reduce<Cand | null>((a, k) => (!a || f(k) > f(a) ? k : a), null);
    const g = topo((k) => k.ganho), d = topo((k) => (k.divine ? k.ganho / k.divine : -1));
    if (d?.divine) r[d.id] = 'Melhor custo';
    if (g) r[g.id] = g === d ? 'Comprar esta' : 'Maior ganho';
    return r;
  }
  /** Leva para a conta um texto copiado: a página de anúncios inteira, um anúncio, ou uma ou mais peças copiadas no jogo. */
  async traz(texto: string, slot: string): Promise<void> {
    const r = await this.loja.tenta('melhora.avalia', { texto, slot });
    if (r && !r.novos) this.loja.diz(r.achados === 1 ? 'Essa peça já está na lista.' : `As ${num(r.achados)} peças desse texto já estão na lista.`);
  }
  onde(slot: string): string { return slot ? rotulo(slot) : 'qualquer espaço'; }
}
