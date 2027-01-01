import { computed, inject, Injectable, signal } from '@angular/core';
import { ciclo, teto } from '../../../../shared/agora';
import { comoFoto, foraDaTela, naFoto, projeta, rumo, type Lugar } from '../../../../shared/atlas-junto';
import { corrige, type Mecanica, type Pedido } from '../../../../shared/atlas-rota';
import { dicasDe, etapaDe, limiteDe, nivelDe, objetivoDe, PERFIL, VISTA, type BaseEstrategias, type Forca, type Objetivo, type PerfilNav, type Situacao, type VistaNav } from '../../../../shared/estrategias';
import { velho } from '../../../../shared/jornada';
import { planejaRota, type Plano, type Rota } from '../../../../shared/navegador';
import { gargalo } from '../../../../shared/farm';
import { LojaAgora } from './agora';
import { LojaFarming } from './farming';
import { Loja } from './loja';
import { LojaMapas } from './mapas';

/** O maior golpe elemental que a build aguenta. Os dois limites são critério da Forja, descritos em docs/ATLAS.md. */
const FRAGIL = 5500, FORTE = 9000;
const rotaNaFoto = (r: Rota, q: Lugar): Rota => ({ ...r, trechos: r.trechos.map((t) => ({ ...t, linha: t.linha.map(([x, y]) => naFoto(q, x, y)) })) });
const planoNaFoto = (p: Plano, q: Lugar): Plano => ({ ...p, rota: rotaNaFoto(p.rota, q), outras: p.outras.map((o) => ({ ...o, rota: rotaNaFoto(o.rota, q) })) });
/** O objetivo da pessoa, o que a Forja sabe dela e o plano para a última leitura: a mesma conta na tela e por cima do jogo. */
@Injectable({ providedIn: 'root' })
export class LojaNav {
  private readonly loja = inject(Loja);
  private readonly m = inject(LojaMapas);
  private readonly ag = inject(LojaAgora);
  readonly fa = inject(LojaFarming);
  readonly base = signal<BaseEstrategias | null>(null);
  readonly falhou = signal('');
  constructor() { this.traz(); }
  traz(): void { this.falhou.set(''); this.loja.pede('mapas.estrategias', null).then((b) => this.base.set(b), (x: Error) => this.falhou.set(x.message)); }
  readonly perfil = computed<PerfilNav>(() => this.fa.e()?.nav ?? PERFIL);
  readonly vista = computed<VistaNav>(() => this.fa.e()?.vistaNav ?? VISTA);
  /** O que o registro do jogo mostra, e a pessoa pode corrigir à mão. Nulo: a Forja não sabe. */
  readonly lido = computed(() => { const m = this.m.e(), t = m?.ligado ? teto(m.lista) : 0, pr = m?.atlas.principal; return { tier: t || null, etapa: etapaDe(t || null), atlas: pr && (m.ligado || pr.tem) ? { tem: Math.min(pr.tem, pr.de), de: pr.de } : null }; });
  readonly situacao = computed<Situacao>(() => {
    const p = this.perfil(), l = this.lido(), m = this.m.e(), b = this.ag.build(), g = m && gargalo(m.lista, b, m.farm.raridade);
    const build: Forca | null = !b ? null : g?.id === 'defesa' || b.golpe.elemental < FRAGIL ? 'fragil' : b.golpe.elemental >= FORTE ? 'forte' : 'firme', par = m?.ligado ? m.rota.paradas.find((x) => x.id === m.rota.proxima && !x.feita) : null;
    return { etapa: p.etapa || l.etapa, tier: l.tier, atlas: l.atlas, falta: p.atlas ? p.atlas === 'falta' : l.atlas ? l.atlas.tem < l.atlas.de : null, build, porMapa: m ? ciclo(m.lista) : null, missao: par ? { nome: par.pt || par.nome, texto: par.texto, tier: par.tier } : null };
  });
  /** O objetivo que a pessoa escolheu, ou o que vale enquanto ela não escolhe. */
  readonly escolhido = computed<Objetivo | null>(() => { const b = this.base(); return b ? objetivoDe(b, this.perfil(), this.loja.pronto() ? this.loja.aj().farm.id : '') : null; });
  /** Em "Farmar currency" quem aponta a mecânica é o conselho de farm; a pessoa pode ficar com outra das sugeridas. */
  readonly sugeridos = computed(() => { const b = this.base(); return b && this.escolhido()?.conselho ? this.fa.conselhos().flatMap((c) => { const o = b.objetivos.find((x) => x.farm === c.farm); return o ? [{ c, o }] : []; }) : []; });
  readonly objetivo = computed<Objetivo | null>(() => { const o = this.escolhido(), s = this.sugeridos(); return o?.conselho ? ((s.find((x) => x.o.mecanica === this.perfil().mecanica) ?? s[0])?.o ?? o) : o; });
  /** com "currency" escolhido e sem conselho ainda, não há o que procurar */
  readonly pronta = computed(() => !!this.base() && !!this.fa.e() && !(this.escolhido()?.conselho && this.fa.espera()));
  readonly nome = computed(() => { const e = this.escolhido(), o = this.objetivo(); return !e || !o ? '' : e.conselho && o !== e ? `${e.nome}: ${o.nome.replace(/^Farmar /, '')}` : e.escolhe === 'mecanica' && this.perfil().mecanica ? e.nome : e.nome; });
  readonly limite = computed(() => limiteDe(this.perfil(), this.situacao()));
  readonly dicas = computed(() => { const o = this.objetivo(); return o ? dicasDe(o, this.situacao(), this.perfil()) : []; });
  readonly nivel = computed(() => nivelDe(this.perfil(), this.situacao(), this.loja.pronto() ? this.loja.aj().farm.nivel : 'barato'));
  /** Mapas que o registro dá por feitos desde que este objetivo foi escolhido. Nulo: sem registro ou sem escolha. */
  readonly feitos = computed(() => { const m = this.m.e(), de = this.perfil().comecou; return m?.ligado && de && this.perfil().objetivo ? m.lista.filter((x) => x.vale && !x.dentro && x.t >= de).length : null; });
  readonly validade = computed(() => { const b = this.base(); return b ? velho({ ...b, revisado: b.pesquisado_em }, new Date()) : ''; });
  /** A leitura com as correções da pessoa e o plano em cima dela. */
  readonly plano = computed(() => {
    const l = this.fa.atlas(), b = this.base(), o = this.objetivo();
    if (!l || !b || !o) return null;
    // a rota é pensada no chão do Atlas, com todas as leituras juntas, e só depois volta para a posição de cada mapa nesta foto
    const chao = corrige(comoFoto(l.junto, l.lugar.l), l.corr), fora = foraDaTela(l.junto, l.lugar, l.quando), inteiro = planejaRota(b, chao, { ...this.perfil(), objetivo: o.id }, this.situacao(), { farm: '', destino: l.pedido.destino, corr: l.corr, longe: fora, soTela: !this.vista().junta });
    const um = inteiro.rota.passos[0], lado = um && fora.has(um.no) ? rumo(l.lugar, chao.nos[um.no].x, chao.nos[um.no].y) : null;
    return { l, chao, inteiro, fora, lado, foto: projeta(chao, l.lugar), p: planoNaFoto(inteiro, l.lugar) };
  });
  muda(p: Partial<PerfilNav>): void { void this.loja.tenta('atlas.perfil', { ...this.perfil(), ...p }); }
  /** Objetivo novo: o destino que valia para o outro sai. */
  async escolhe(id: string, mecanica: Mecanica | null = null): Promise<void> {
    await this.loja.tenta('atlas.perfil', { ...this.perfil(), objetivo: id, mecanica });
    if (id !== 'destino') this.pede({ destino: null });
  }
  mudaVista(v: Partial<VistaNav>): void { void this.loja.tenta('atlas.vista', { ...this.vista(), ...v }); }
  pede(p: Partial<Pedido>): void { const l = this.fa.atlas(); if (l) void this.loja.tenta('atlas.ajusta', { pedido: { ...l.pedido, ...p }, corr: l.corr }); }
}
