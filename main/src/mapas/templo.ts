// O Vaal Temple: as regras das salas (dados/mapas/templo.json) e o tabuleiro que a pessoa marcou, guardado entre uma visita e outra.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { guardaCasas, indice, tabuleiro, Templo, vazio } from '../../../shared/templo';
import type { DadosTemplo, EstadoTemplo, MarcasTemplo } from '../../../shared/tipos';
import { valida } from '../../../shared/validadores';
import { naTela, type TemploLido } from '../game/templo-tela';

export class TemploSalvo {
  private readonly dados: DadosTemplo;
  private readonly arq: string;
  private estado: EstadoTemplo = vazio();
  constructor(dados: string, usuario: string) {
    this.dados = JSON.parse(readFileSync(path.join(dados, 'mapas', 'templo.json'), 'utf8')) as DadosTemplo;
    this.arq = path.join(usuario, 'mapas', 'templo.json');
    try { this.estado = this.limpa(valida('templo.guarda', JSON.parse(readFileSync(this.arq, 'utf8'))) as EstadoTemplo); } catch { /* primeira vez, ou o arquivo se estragou */ }
  }
  /** Sala que saiu dos dados numa versão nova não pode travar a tela. */
  private limpa(e: EstadoTemplo): EstadoTemplo {
    const ok = (s: string): boolean => ['path', 'architect', 'restrita'].includes(s) || /^path\d+$/.test(s) || this.dados.salas.some((x) => x.id === s);
    return { ...e, casas: Object.fromEntries(Object.entries(e.casas).filter(([, c]) => ok(c.s))), cartas: e.cartas.filter(ok) };
  }
  abre(): { dados: DadosTemplo; estado: EstadoTemplo } { return { dados: this.dados, estado: this.estado }; }
  /** O console que a foto mostrou toma o lugar do tabuleiro e das cartas. O que a pessoa escolheu continua, e a recusa de uma casa vale enquanto nada mudou. */
  leu(t: TemploLido): EstadoTemplo {
    const v = this.estado, casas = guardaCasas(tabuleiro({ ...v, casas: t.casas })), cartas = t.cartas.map((c) => c.id).filter(Boolean);
    const igual = JSON.stringify([casas, cartas]) === JSON.stringify([v.casas, v.cartas]);
    this.guarda({ ...v, casas, cartas, nao: igual ? v.nao : [], nivel4: v.nivel4 || Object.values(casas).some((c) => c.n === 4) });
    return this.estado;
  }
  /** Os números para desenhar por cima do console, nas medidas da foto. */
  marcas(t: TemploLido, l: number, a: number): MarcasTemplo {
    const T = new Templo(this.dados), e = this.estado, o = T.objetivo(e.objetivo), mao = t.cartas.filter((c) => c.id), usadas = new Set<number>();
    const p = T.planeja(tabuleiro(e), e.cartas, o, e.nivel4 ? 4 : 3, new Set(e.nao));
    const passos = p.passos.map((q, k) => { const [x, y] = naTela(t.lugar, indice(q.casa)); usadas.add(q.mao); return { n: k + 1, id: q.carta, nome: T.nome(q.carta), casa: q.casa, x, y, carta: mao[q.mao].y, porque: q.porque.join('. ') }; });
    return { l, a, k: t.lugar.k, passos, sobram: mao.filter((_, i) => !usadas.has(i)).map((c) => ({ nome: T.nome(c.id), carta: c.y })), duvidas: t.duvidas, objetivo: o.nome };
  }
  guarda(e: EstadoTemplo): void { this.estado = this.limpa(e); mkdirSync(path.dirname(this.arq), { recursive: true }); writeFileSync(this.arq, JSON.stringify(this.estado)); }
}
