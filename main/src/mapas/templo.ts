// O Vaal Temple: as regras das salas (dados/mapas/templo.json) e o tabuleiro que a pessoa marcou, guardado entre uma visita e outra.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { vazio } from '../../../shared/templo';
import type { DadosTemplo, EstadoTemplo } from '../../../shared/tipos';
import { valida } from '../../../shared/validadores';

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
    const ok = (s: string): boolean => ['path', 'architect', 'restrita'].includes(s) || this.dados.salas.some((x) => x.id === s);
    return { ...e, casas: Object.fromEntries(Object.entries(e.casas).filter(([, c]) => ok(c.s))), cartas: e.cartas.filter(ok) };
  }
  abre(): { dados: DadosTemplo; estado: EstadoTemplo } { return { dados: this.dados, estado: this.estado }; }
  guarda(e: EstadoTemplo): void { this.estado = this.limpa(e); mkdirSync(path.dirname(this.arq), { recursive: true }); writeFileSync(this.arq, JSON.stringify(this.estado)); }
}
