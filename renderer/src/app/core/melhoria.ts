import { computed, effect, inject, Injectable, signal } from '@angular/core';
import type { Marco, ParteAnalise } from '../../../../shared/andamento';
import { ESPACOS, reserva, rotulo } from '../../../../shared/constantes';
import { caiNaTela, casas, medidasDe, sacrifica } from '../../../../shared/objetivos';
import { FILTROS, categoriaDe, lugarDe, REGRAS, temAtributo } from '../../../../shared/otimiza';
import { CLASSES, classe, destaques, melhorOferta, type Classe, type Oferta } from '../../../../shared/recomenda';
import { minimosResist, RESISTENCIAS } from '../../../../shared/veredito';
import type { AnaliseSlot, Comparacao, Conta, EstadoBusca, FiltrosLugar, FiltrosMelhora, Media, Medida, MinimosResist, Objetivo, Regras } from '../../../../shared/tipos';
import { num, pct, sinal } from './formato';
import { Loja } from './loja';

/** Uma peça que dá para comprar: um único com preço médio, ou um anúncio que a pessoa trouxe do site. */
export interface Cand { id: string; slot: string; media: Media | null; c: Comparacao; ganho: number; dano: number; vida: number; divine: number | null; troca: string; velho: boolean }
export interface Feita { chave: string; testados: number; quebram: number; resist: number; semPreco: number; erro: string; a: AnaliseSlot | null }
export type OrdemCand = 'build' | 'preco' | 'dps' | 'pct' | 'vida' | 'equilibrio' | 'barato';
export const ORDENS: [OrdemCand, string][] = [['build', 'Melhor para a build'], ['preco', 'Vale o preço'], ['dps', 'Maior DPS'], ['pct', 'Maior ganho de dano (%)'], ['vida', 'Mais sobrevivência'], ['equilibrio', 'Dano e defesa juntos'], ['barato', 'Menor preço']];
const VAZIA: EstadoBusca = { etapa: '', achados: 0, feitos: 0, repetidos: 0, velhos: 0, fora: [], itens: [], semOrdem: false };
export const dpsDe = (c: Conta): number => c.jogo?.dps ?? c.dps;
/** Nomes curtos, para o alto das colunas. */
export const CURTO: Partial<Record<Medida, string>> = { dps: 'DPS', medio: 'Dano por uso', rajada: 'Rajada', ambush: 'Ambush', continuo: 'Dano contínuo', outras: 'Outras habilidades', velocidade: 'Usos/s', critico: 'Crítico', multcritico: 'Mult. crítico', ehp: 'EHP', golpe: 'Maior golpe', escudo: 'Escudo', bloqueio: 'Bloqueio', fogo: 'Fogo', frio: 'Frio', raio: 'Raio', caos: 'Caos', sustento: 'Mana/s', regenera: 'Vida/s', movimento: 'Movimento', raridade: 'Raridade' };
/** O número que resume a build para quem escolheu este objetivo: o DPS que o jogo mostra ou a medida de maior peso. Build sem dano nenhum aparece pelo EHP. */
export function principalDe(o: Objetivo, c: Conta, dps = 'DPS'): { id: Medida; nome: string; valor: (c: Conta) => string; texto: (c: Conta) => string; dif: (a: Conta, d: Conta) => string } {
  const l = [...medidasDe(o)].sort((a, b) => (o.pesos[b.id] ?? 0) - (o.pesos[a.id] ?? 0)), seca = !(dpsDe(c) > 0), m = l.find((x) => x.id !== 'outras' && !(seca && x.grupo === 'Dano')) ?? medidasDe({ ...o, pesos: { ehp: 1 } })[0];
  const nome = m.id === 'dps' ? dps : CURTO[m.id] ?? m.nome, le = m.id === 'dps' ? dpsDe : m.le, valor = (x: Conta) => (m.id === 'dps' ? num(le(x)) : casas(m, le(x)));
  return { id: m.id, nome, valor, texto: (x) => `${valor(x)} ${nome}`, dif: (a, d) => { const v = le(d) - le(a), z = (m.casas ?? 0) as 0 | 1 | 2; return Math.abs(v) < 0.5 / 10 ** z ? `${nome} igual` : `${sinal(v, z)}${m.unidade ?? ''} ${nome}`; } };
}
/** Peça do conjunto de armas que a habilidade não usa: o Path of Building conta sempre ligado o que ela concede, e no jogo isso depende de trocar de conjunto. */
export const soReserva = (k: Cand): boolean => reserva(k.slot, k.c.antes.conjunto);
/** O que Melhorar uma peça já sabe. Mora fora da tela: sair dela e voltar não perde nada nem calcula de novo. */
@Injectable({ providedIn: 'root' })
export class Melhoria {
  private readonly loja = inject(Loja);
  readonly busca = signal<EstadoBusca>(VAZIA);
  readonly unicos = signal<Record<string, { c: Comparacao; media: Media }[]>>({});
  /** únicos que dariam ganho e sozinhos quebram algo: só o Conselheiro os usa, junto com outra troca */
  private readonly soltos = signal<Record<string, { c: Comparacao; media: Media }[]>>({});
  readonly feitas = signal<Record<string, Feita>>({});
  readonly ordem = signal<OrdemCand>('build');
  /** a última pesquisa aberta no site, para voltar a ela */
  readonly pesquisa = signal<{ slot: string; link: string; porPreco?: boolean } | null>(null);
  /** os anúncios vêm sem a janela do site aparecer */
  readonly direto = computed(() => this.loja.aj().mercadoEm === 'janela' && this.loja.aj().trazSo);
  /** `site`: a busca tradicional, com a janela do mercado à vista. `mais`: os próximos da pesquisa que já está aberta. */
  async abre(p: { slot: string; link: string; porPreco?: boolean }, como: 'busca' | 'mais' | 'site' = 'busca'): Promise<void> {
    const so = this.direto() && como !== 'site';
    this.pesquisa.set(p); this.parou.set(false); this.doSite.set(so);
    if (so) { this.vezes.update((n) => n + 1); this.site.set({ texto: 'Abrindo a pesquisa no site oficial.', de: 0, ate: 0.45 }); }
    const veio = await this.loja.tenta('mercado.abre', { url: p.link, para: 'melhorar', slot: p.slot, ...(p.porPreco ? { porPreco: true } : {}), ...(como === 'busca' ? {} : { mais: true }), ...(como === 'site' ? { vejo: true } : {}) }, so ? 'Buscando as peças no site oficial' : '');
    if (veio === null) { this.parou.set(true); this.doSite.set(false); }
    this.site.set(null);
  }
  readonly filtros = computed((): FiltrosMelhora => this.loja.e().perfil?.filtros ?? FILTROS);
  readonly mexido = computed(() => !!this.loja.e().perfil?.filtros);
  /** o mínimo de cada resistência nesta build */
  readonly resist = computed(() => minimosResist(this.loja.aj().regua, this.filtros().resist));
  /** O caos começa no que a build já tem: quase nenhuma chega aos 75% dele, e o que se quer é não perder. */
  readonly linhasResist = computed(() => { const f = this.loja.conta()?.ficha ?? {}, m = this.resist(); return RESISTENCIAS.map(([k, , id]) => { const tem = Math.round(f[k] ?? 0); return { id, nome: { fire: 'Fogo', cold: 'Frio', lightning: 'Raio', chaos: 'Caos' }[id], tem, min: m[id], sugere: id === 'chaos' ? Math.min(75, tem) : this.loja.aj().regua.res_min }; }); });
  mudaResist(id: keyof MinimosResist, v: number | null): void { this.muda({ resist: { ...this.resist(), [id]: v } }); }
  readonly regras = computed((): Regras => this.filtros().regras ?? REGRAS);
  mudaRegra(p: Partial<Regras>): void { this.muda({ regras: { ...this.regras(), ...p } }); }
  peca(slot: string) { return this.loja.resumo()?.pecas[slot] ?? null; }
  readonly tudoAberto = signal(false);
  /** em que ponto está a análise de agora */
  readonly etapa = signal<({ slot: string } & Marco) | null>(null);
  /** a parte da análise que está sendo feita */
  readonly trecho = signal<{ slot: string; texto: string; parte: ParteAnalise } | null>(null);
  comeca(slot: string, texto: string, parte: ParteAnalise): void { this.etapa.set(null); this.trecho.set({ slot, texto, parte }); }
  /** a busca no site oficial, enquanto a pessoa espera por ela */
  readonly site = signal<Marco | null>(null);
  readonly parou = signal(false);
  readonly vezes = signal(0);
  /** os anúncios em conta vieram de uma busca daqui: ela já encheu parte da barra */
  readonly doSite = signal(false);
  private de = '';

  constructor() {
    window.forja.ouve('melhoria', ({ novo, ...e }) => this.busca.update((v) => {
      const itens = e.itens ?? (novo ? [...v.itens.filter((x) => x.id !== novo.id), novo] : v.itens);
      return { ...v, ...e, itens };
    }));
    window.forja.ouve('analise', (e) => this.etapa.set(e));
    window.forja.ouve('busca', (e) => { if (!this.site()) return; if (!e) { this.parou.set(true); this.doSite.set(false); } this.site.set(e); });
    void this.loja.pede('melhora.estado', null).then((e) => this.busca.set(e)).catch(() => undefined);
    // outra build: nada do que foi calculado serve
    effect(() => { if (!this.loja.pronto()) return; const id = this.loja.e().perfil?.id ?? ''; if (id === this.de) return; this.de = id; this.unicos.set({}); this.soltos.set({}); this.feitas.set({}); this.pesquisa.set(null); });
  }
  lugar(slot: string): FiltrosLugar { return lugarDe(this.filtros(), slot); }
  muda(p: Partial<Omit<FiltrosMelhora, 'lugares'>>): void { void this.loja.tenta('melhora.filtros', { filtros: { ...this.filtros(), ...p } }); }
  mudaLugar(slot: string, p: Partial<FiltrosLugar>): void { const f = this.filtros(); void this.loja.tenta('melhora.filtros', { filtros: { ...f, lugares: { ...f.lugares, [categoriaDe(slot)]: { ...this.lugar(slot), ...p } } } }); }
  /** Tira atributos dos obrigatórios, com o mínimo de cada um. */
  exigeDeMenos(slot: string, ids: string[]): void { const l = this.lugar(slot); this.mudaLugar(slot, { exige: l.exige.filter((x) => !ids.includes(x)), exigeMin: Object.fromEntries(Object.entries(l.exigeMin ?? {}).filter(([k]) => !ids.includes(k))) }); }
  mantem(slot: string): string[] { return this.filtros().mantem?.[slot] ?? []; }
  mudaMantem(slot: string, l: string[]): void { this.muda({ mantem: { ...this.filtros().mantem, [slot]: [...new Set(l)].slice(0, 20) } }); }
  recomendados(): void { void this.loja.tenta('melhora.filtros', { filtros: null }); }

  readonly usados = computed(() => { const p = this.loja.resumo()?.pecas ?? {}; return ESPACOS.filter((s) => p[s]).map((slot) => ({ slot: slot as string, p: p[slot], nome: p[slot].nomePt, rar: p[slot].rar })); });
  /** O que uma troca piora daquilo que a pessoa pediu para melhorar. Escolher um pelo outro é com ela, então nunca vira recomendação. */
  troca(c: Comparacao): string {
    const o = c.op[0], v = o.veredito.medidas, x = this.loja.objetivo(), l = sacrifica(v, x), tela = l.some((m) => m.id === 'dps') ? 0 : caiNaTela(dpsDe(c.antes), dpsDe(o.novo), x);
    return [...l.map((m) => `${m.nome} ${pct(v[m.id] ?? 0)}`), ...(tela ? [`${this.loja.nomeBase()} ${pct(tela)}`] : [])].join(', ');
  }
  emDivine(p: Comparacao['preco']): number | null { const t = p && this.loja.e().mercado?.porDivine[p[1]]; return !p ? null : p[1] === 'divine' ? p[0] : t ? p[0] / t : null; }
  private cand(id: string, slot: string, c: Comparacao, media: Media | null, velho = false): Cand {
    const o = c.op[0], a = dpsDe(c.antes), d = dpsDe(o.novo);
    return { id, slot, c, media, ganho: o.veredito.pontos, dano: a > 0 ? (d / a - 1) * 100 : 0, vida: o.veredito.vida_pct, divine: this.emDivine(c.preco), troca: this.troca(c), velho };
  }
  /** O que a pessoa exige em cada espaço, com o texto do atributo para reconhecê-lo numa peça. */
  private readonly pedidos = computed(() => Object.fromEntries(this.usados().map(({ slot }) => {
    const l = this.lugar(slot), mods = l.exige.length ? this.feitas()[slot]?.a?.mods ?? [] : [];
    return [slot, l.exige.flatMap((h) => { const m = mods.find((x) => x.ids.length === 1 && x.ids[0] === h); return m ? [{ t: m.t, min: l.exigeMin?.[h] }] : []; })];
  })));
  private cumpre(k: Cand): boolean { return (this.pedidos()[k.slot] ?? []).every((x) => temAtributo(k.c.item.linhas, x.t, x.min)); }
  /** quantas peças calculadas ficaram de fora por não terem o que a pessoa exigiu */
  semPedido(slot: string): number { return this.calculadas().filter((k) => k.slot === slot && !this.cumpre(k)).length; }
  /** Só o que tem os atributos exigidos: nem a lista nem os planos oferecem o resto. */
  readonly todos = computed((): Cand[] => this.calculadas().filter((k) => this.cumpre(k)));
  private readonly calculadas = computed((): Cand[] => [
    // só os da build aberta: ao trocar de build a conta de cada lugar recomeça
    ...Object.entries(this.unicos()).filter(([slot]) => this.feitas()[slot]?.chave.includes(this.loja.e().perfil?.id ?? '?')).flatMap(([slot, l]) => l.map((x) => this.cand(`${slot} ${x.c.raw}`, slot, x.c, x.media))),
    ...this.busca().itens.map((x) => this.cand(x.id, x.slot, x.c, null, x.velho)),
  ]);
  guardaUnicos(slot: string, itens: { c: Comparacao; media: Media }[], presas: { c: Comparacao; media: Media }[]): void { this.unicos.update((u) => ({ ...u, [slot]: itens })); this.soltos.update((u) => ({ ...u, [slot]: presas })); }
  readonly presas = computed((): Cand[] => Object.entries(this.soltos()).flatMap(([slot, l]) => l.map((x) => this.cand(`${slot} ${x.c.raw}`, slot, x.c, x.media))).filter((k) => this.cumpre(k)));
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
  oferta(k: Cand): Oferta { const v = k.c.op[0].veredito; return { id: k.id, slot: k.slot, nome: k.c.item.nomePt || k.c.item.basePt, ganho: k.ganho, dano: v.medidas.dps ?? 0, vida: v.vida_pct, divine: k.divine, troca: k.troca, selo: v.selo, quebra: v.quebra, perde: k.c.op[0].perde, reserva: soReserva(k), velho: k.velho, unico: !!k.media }; }
  classe(k: Cand): Classe { return classe(this.oferta(k), this.loja.aj().regua); }
  melhor(l: Cand[]): Cand | null { const b = melhorOferta(l.map((k) => this.oferta(k)), this.loja.aj().regua); return b ? l.find((k) => k.id === b.id)! : null; }
  /** O destaque de cada peça na lista, já em texto. */
  destaques(l: Cand[]): Record<string, string> { return Object.fromEntries(Object.entries(destaques(l.map((k) => this.oferta(k)), this.loja.aj().regua, this.filtros().ganho)).map(([k, c]) => [k, CLASSES[c].nome])); }
  /** A análise deste espaço, quando é da build de agora. */
  analise(slot: string): AnaliseSlot | null { return this.feitas()[slot]?.a ?? null; }
  /** Leva para a conta um texto copiado: a página de anúncios inteira, um anúncio, ou uma ou mais peças copiadas no jogo. */
  async traz(texto: string, slot: string): Promise<void> {
    const r = await this.loja.tenta('melhora.avalia', { texto, slot });
    if (r && !r.novos) this.loja.diz(r.achados === 1 ? 'Essa peça já está na lista.' : `As ${num(r.achados)} peças desse texto já estão na lista.`);
  }
  onde(slot: string): string { return slot ? rotulo(slot) : 'qualquer espaço'; }
}
