import { computed, inject, Injectable, signal } from '@angular/core';
import { agora } from '../../../../shared/agora';
import { avisos } from '../../../../shared/avisos';
import { atributosIncertos, niveisVelhos } from '../../../../shared/completude';
import { ACOES, rotulo } from '../../../../shared/constantes';
import { decisoes, type BuildFarm } from '../../../../shared/farm';
import { quebrado } from '../../../../shared/desliga';
import type { EstadoMoedas } from '../../../../shared/tipos';
import { minimosResist } from '../../../../shared/veredito';
import { Loja } from './loja';
import { LojaMapas } from './mapas';

const RES = [['fire', 'FireResist', 'fogo'], ['cold', 'ColdResist', 'frio'], ['lightning', 'LightningResist', 'raio'], ['chaos', 'ChaosResist', 'caos']] as const;
/** O que fazer agora e o que pede atenção: a mesma conta na tela, no painel e no quadro por cima do jogo. */
@Injectable({ providedIn: 'root' })
export class LojaAgora {
  private readonly loja = inject(Loja);
  private readonly m = inject(LojaMapas);
  private readonly moedas = signal<EstadoMoedas | null>(null);
  constructor() { void this.loja.pede('moedas.estado', null).then((v) => this.moedas.set(v), () => undefined); }
  /** as duas chaves do Arbiter of Divinity, na moeda que se usa para esse valor */
  private readonly entrada = computed(() => {
    const v = this.moedas(), a = v?.itens.find((x) => x.nome === 'Origin Spark'), b = v?.itens.find((x) => x.nome === 'Origin Cradle');
    if (!v || !a || !b) return '';
    const d = a.divine + b.divine, n = (x: number): string => x.toLocaleString('pt-BR', { maximumFractionDigits: x < 10 ? 1 : 0 });
    return d >= 1 ? `${n(d)} Divine Orb` : v.exalted ? `${n(d * v.exalted)} Exalted Orb` : '';
  });
  /** O que falta registrar e muda a resistência da conta. Suporte que falta só muda o dano: não é motivo para calar o aviso. */
  private readonly falta = computed(() => (this.loja.e().falta ?? []).filter((x) => (x.id === 'pecas' || x.id === 'passivas') && (x.estado === 'pendente' || x.estado === 'parcial')).map((x) => x.nome));
  /** As quatro resistências, só quando são mesmo as da pessoa: peça do autor do guia ou personagem pela metade não servem. */
  private readonly resist = computed(() => {
    const e = this.loja.e(), f = this.loja.conta()?.ficha;
    if (!f || !e.perfil || e.perfil.origem.tipo === 'guia' || this.falta().length) return null;
    const min = minimosResist(this.loja.aj().regua, e.perfil.filtros?.resist);
    return RES.flatMap(([k, c, nome]) => (f[c] == null ? [] : [{ nome, tem: f[c], min: min[k] }]));
  });
  /** defesa e raridade, só quando a conta é mesmo a da pessoa */
  private readonly build = computed<BuildFarm | null>(() => {
    const f = this.loja.conta()?.ficha;
    if (!f || !this.resist()) return null;
    const n = (k: string): number => f[k] ?? 0;
    return { raridade: Math.max(0, (n('EffectiveLootRarityMod') || 1) * 100 - 100), caos: n('ChaosResist'), golpe: { fisico: n('PhysicalMaximumHitTaken'), caos: n('ChaosMaximumHitTaken'), elemental: Math.min(n('FireMaximumHitTaken'), n('ColdMaximumHitTaken'), n('LightningMaximumHitTaken')) },
      sobra: RES.slice(0, 3).flatMap(([, c, nome]) => { const x = Math.round(n(c + 'Total') - n(c)); return x >= 10 ? [{ nome, n: x }] : []; }) };
  });
  readonly decisoes = computed(() => { const e = this.m.e(); return e?.ligado && (e.lista.length || e.rota.paradas.some((p) => p.feita)) ? decisoes(e) : []; });
  readonly passos = computed(() => {
    const g = this.loja.dif()?.prioridades[0], resist = this.resist()?.flatMap((x) => (x.min != null && x.tem < x.min ? [{ nome: x.nome, tem: x.tem, min: x.min }] : [])) ?? null;
    return agora({ mapas: this.m.e(), nivel: this.loja.nivel(), resist, entrada: this.entrada(), build: this.build(), guia: g ? g.texto.replace(/ em (Weapon \d(?: Swap)?|Helmet|Body Armour|Gloves|Boots|Belt|Amulet|Ring \d)$/, (_, s: string) => ' em ' + rotulo(s)) : '' });
  });
  readonly avisos = computed(() => {
    const e = this.loja.e(), c = this.loja.conta(), t = this.loja.aj().teclas, minha = !!e.perfil && e.perfil.origem.tipo !== 'guia', certa = minha && !this.falta().length;
    return avisos({
      mapas: this.m.e(), nivel: e.registro.nivel ?? e.resumo?.nivel ?? null, resist: this.resist(), quebrado: certa && c ? quebrado(c) : [], incerto: atributosIncertos(e.falta), reler: niveisVelhos(e.falta), desligada: certa ? (c?.desligada ?? '') : '',
      falta: minha ? this.falta() : [], temBuild: minha, teclas: { melhorar: t.melhorar, ler: t.ler }, teclasRuins: ACOES.filter((a) => e.teclasRuins.includes(a.id) && t[a.id]).map((a) => `${t[a.id]} (${a.nome})`),
    });
  });
}
