// O passo a passo de cada estratégia e onde a pessoa está nele. O texto vem de dados/mapas/passos.json; aqui só há a ordem.
import type { NivelFarm } from './tipos';

/** `antes`: uma vez só. `mapa`: volta a cada mapa. `sessao`: de tempos em tempos, quando a pessoa quiser. */
export type FaseGuia = 'antes' | 'mapa' | 'sessao';
export const FASES: Record<FaseGuia, { nome: string; diz: string }> = {
  antes: { nome: 'Preparação', diz: 'Uma vez só' }, mapa: { nome: 'Em cada mapa', diz: 'Repete a cada mapa' }, sessao: { nome: 'De tempos em tempos', diz: 'Quando fizer sentido parar' },
};
export type IrPara = 'atlas' | 'rota' | 'genesis' | 'templo' | 'navegar' | 'resumo';
export const IR: Record<IrPara, string> = { atlas: 'Abrir o Atlas', rota: 'Abrir a Rota do Atlas', genesis: 'Abrir a Genesis Tree', templo: 'Abrir o Vaal Temple', navegar: 'Abrir a Navegação do Atlas', resumo: 'Abrir a minha build' };
export interface PassoGuia { id: string; fase: FaseGuia; t: string; obj: string; faca: string[]; porque: string; pronto: string; alertas?: string[]; /** item do jogo que ajuda a reconhecer o passo, pelo nome em inglês */ item?: string; ir?: IrPara }
export interface GuiaPassos { dificuldade: 1 | 2 | 3; porque_dificuldade: string; velocidade: string; consistencia: string; sorte: string; passos: PassoGuia[]; ignora: string[]; otimiza: string[]; proximos: { id: string; porque: string }[] }
export interface GuiasPassos { revisao: number; patch: string; revisado: string; /** depois deste dia, ou com outro patch, a tela diz que pode estar desatualizado */ vale_ate: string; guias: Record<string, GuiaPassos> }
export const DIFICULDADE = ['', 'Baixa', 'Média', 'Alta'] as const;

export type AndaJornada = 'indo' | 'pausada' | 'parada';
/** O andamento de um personagem, numa liga, numa estratégia. */
export interface Jornada { farm: string; nivel: NivelFarm; estado: AndaJornada; passo: string; feitos: string[]; /** voltas completas marcadas pela pessoa; entrar numa área não conta */ mapas: number; comecou: number; mexeu: number }
export type AcaoJornada = 'comeca' | 'pausa' | 'retoma' | 'proximo' | 'anterior' | 'vai' | 'desfaz' | 'mapa' | 'recomeca' | 'para';
export const chaveJornada = (personagem: string, liga: string, farm: string): string => [personagem || '-', liga || '-', farm].join('|');
/** O passo guardado pode ter saído do guia numa revisão: vale o primeiro que falta. */
export const passoDe = (j: Jornada, g: GuiaPassos): number => { const i = g.passos.findIndex((p) => p.id === j.passo); return i >= 0 ? i : Math.max(0, g.passos.findIndex((p) => !j.feitos.includes(p.id))); };

/** A jornada depois do que a pessoa fez. Não muda a que recebeu. */
export function anda(j: Jornada | null, g: GuiaPassos, farm: string, nivel: NivelFarm, a: AcaoJornada, agora: number, id = ''): Jornada {
  const ps = g.passos, zero = (): Jornada => ({ farm, nivel, estado: 'indo', passo: ps[0].id, feitos: [], mapas: 0, comecou: agora, mexeu: agora });
  if (!j || a === 'recomeca') return zero();
  const validos = j.feitos.filter((x) => ps.some((p) => p.id === x)), o: Jornada = { ...j, nivel, feitos: validos, mexeu: agora }, i = passoDe(j, g), p = ps[i];
  const doMapa = ps.filter((x) => x.fase === 'mapa').map((x) => x.id);
  // fim de uma volta: os passos do mapa voltam a ficar por fazer, e a preparação continua feita
  const outroMapa = (): Jornada => ({ ...o, estado: 'indo', passo: doMapa[0] ?? ps[0].id, feitos: validos.filter((x) => !doMapa.includes(x)), mapas: o.mapas + 1 });
  switch (a) {
    case 'comeca': case 'retoma': return { ...o, estado: 'indo', passo: p.id };
    case 'pausa': return { ...o, estado: 'pausada' };
    case 'para': return { ...o, estado: 'parada' };
    case 'vai': return ps.some((x) => x.id === id) ? { ...o, estado: 'indo', passo: id } : o;
    case 'anterior': return { ...o, estado: 'indo', passo: ps[Math.max(0, i - 1)].id };
    // repetir: o passo volta a ficar por fazer, e é nele que a pessoa está
    case 'desfaz': { const x = ps.find((q) => q.id === (id || p.id)); return x ? { ...o, estado: 'indo', passo: x.id, feitos: validos.filter((f) => f !== x.id) } : o; }
    case 'mapa': return outroMapa();
    case 'proximo': {
      const alvo = id ? ps.findIndex((x) => x.id === id) : i, k = alvo < 0 ? i : alvo, feito = ps[k], seg = ps[k + 1], feitos = validos.includes(feito.id) ? validos : [...validos, feito.id];
      if (feito.fase === 'mapa' && seg?.fase !== 'mapa') return outroMapa();
      // da última pausa volta para o mapa
      return { ...o, estado: 'indo', feitos: feito.fase === 'sessao' && !seg ? feitos.filter((x) => ps.find((q) => q.id === x)?.fase !== 'sessao') : feitos, passo: seg?.id ?? doMapa[0] ?? ps[0].id };
    }
  }
}
/** Quanto da volta de agora está feito: a preparação, até ela acabar; depois, o mapa. */
export function andamento(j: Jornada, g: GuiaPassos): { n: number; de: number; fase: FaseGuia; feitos: number } {
  const p = g.passos[passoDe(j, g)], l = g.passos.filter((x) => x.fase === p.fase);
  return { n: l.indexOf(p) + 1, de: l.length, fase: p.fase, feitos: l.filter((x) => j.feitos.includes(x.id)).length };
}
/** Só um aviso discreto: o conteúdo continua servindo até alguém revisar. */
export function velho(g: Pick<GuiasPassos, 'patch' | 'vale_ate' | 'revisado'>, hoje: Date, patchDoJogo = ''): string {
  if (patchDoJogo && patchDoJogo !== g.patch) return `Escrito para o patch ${g.patch}. O jogo está no ${patchDoJogo}: algum número pode ter mudado.`;
  return hoje.getTime() > new Date(g.vale_ate + 'T23:59:59').getTime() ? `Última revisão em ${g.revisado.split('-').reverse().join('/')}. Alguma parte pode estar desatualizada.` : '';
}
