// O que cada objetivo procura no Atlas. As regras, com a fonte de cada uma, vêm de dados/mapas/estrategias.json, que se atualiza sem versão nova.
// São só dados: aqui está tudo o que uma regra pode pedir, e o que não couber aqui não vale.
import { ICONES, mecanicasDe, type FotoAtlas, type Mecanica, type Vizinhos } from './atlas-rota';

export type GrupoObjetivo = 'progressao' | 'farming' | 'personagem' | 'navegacao';
export const GRUPOS: Record<GrupoObjetivo, string> = { progressao: 'Progressão', farming: 'Farming', personagem: 'Personagem', navegacao: 'Navegação' };
/** Em que ponto do endgame a pessoa está, pelo maior tier que já concluiu. */
export type Etapa = 'inicio' | 'meio' | 'alto' | 'fim';
export const ETAPAS: Record<Etapa, string> = { inicio: 'Até T5', meio: 'T6 a T10', alto: 'T11 a T14', fim: 'T15' };
export type Forca = 'fragil' | 'firme' | 'forte';
export type Investe = '' | 'baixo' | 'moderado' | 'alto' | 'guia';
export const INVESTE: Record<Investe, string> = { '': 'Automático', baixo: 'Baixo', moderado: 'Moderado', alto: 'Alto', guia: 'Personalizado' };
export type Prioriza = 'equilibrado' | 'rapido' | 'economico' | 'lucrativo' | 'seguro' | 'progressao';
export const PRIORIDADES: Record<Prioriza, { nome: string; d: string }> = {
  equilibrado: { nome: 'Equilibrado', d: 'Aceita um desvio curto quando ele traz mais do que o objetivo procura.' },
  rapido: { nome: 'Mais rápido', d: 'O menor número de mapas até o primeiro alvo.' },
  economico: { nome: 'Mais econômico', d: 'Para quando os mapas seguintes deixam de compensar a Waystone. O Atlas não mostra outros custos.' },
  lucrativo: { nome: 'Mais oportunidades', d: 'Dá mais peso ao que aparece junto no caminho. É contagem de oportunidades, não previsão de lucro.' },
  seguro: { nome: 'Mais seguro', d: 'Desvia de chefes e de áreas corrompidas sempre que há outro caminho.' },
  progressao: { nome: 'Maior progressão', d: 'Inclui os mapas de ícone dourado, que dão ponto do Atlas.' },
};
/** O que a pessoa escolheu, guardado por personagem e liga. */
export interface PerfilNav {
  /** vazio: a Forja segue o farm escolhido ou, sem ele, a progressão */ objetivo: string; mecanica: Mecanica | null; investe: Investe; prioridade: Prioriza;
  /** minutos para jogar; zero: sem limite */ tempo: number; /** quantos mapas a rota pode ter */ mapas: number;
  /** vazio: pelo registro do jogo */ etapa: Etapa | ''; atlas: 'falta' | 'cheio' | ''; evitar: Mecanica[]; /** desviar do que vale mais depois */ guardar: boolean;
  /** quando o objetivo foi escolhido, e onde a pessoa estava */ comecou: number;
}
export const PERFIL: PerfilNav = { objetivo: '', mecanica: null, investe: '', prioridade: 'equilibrado', tempo: 0, mapas: 8, etapa: '', atlas: '', evitar: [], guardar: true, comecou: 0 };
export type Visao = 'minima' | 'equilibrada' | 'completa';
export const VISOES: Record<Visao, { nome: string; d: string }> = {
  minima: { nome: 'Minimalista', d: 'Só o próximo mapa.' },
  equilibrada: { nome: 'Equilibrado', d: 'O caminho dos próximos mapas e um quadro pequeno.' },
  completa: { nome: 'Avançado', d: 'A rota inteira, o que vale guardar e o outro caminho.' },
};
/** Como a rota aparece no jogo. Vale para todos os personagens. */
export interface VistaNav { visao: Visao; /** quantos mapas à frente aparecem no modo Equilibrado */ frente: 3 | 4 | 5; mini: boolean; /** a rota usa também o que foi lido antes, fora desta tela */ junta: boolean }
export const VISTA: VistaNav = { visao: 'equilibrada', frente: 4, mini: false, junta: true };

/** O que a Forja sabe da pessoa. Nulo é não saber: a regra que depende disso não vale, e a tela pergunta. */
export interface Situacao { etapa: Etapa | null; tier: number | null; atlas: { tem: number; de: number } | null; falta: boolean | null; build: Forca | null; /** segundos de um mapa ao outro */ porMapa: number | null; missao: { nome: string; texto: string; tier: number } | null }

export type PapelRegra = 'principal' | 'ajuda' | 'desempate' | 'evita' | 'guarda';
export interface CondRegra { atlas?: 'falta' | 'cheio'; etapa?: Etapa[]; build?: Forca[]; prioridade?: Prioriza[]; investe?: Investe[] }
export interface SinalRegra { icone?: string[]; mec?: Mecanica[]; estado?: 'aberto' | 'apagado'; /** pelo menos tantos mapas fechados ligados a ele */ abre?: number }
export interface Regra { id: string; vale?: GrupoObjetivo[]; se?: CondRegra; /** vale também quando a Forja não sabe o que a condição pede */ talvez?: boolean; no: SinalRegra; papel: PapelRegra; /** curto, ao lado do mapa */ motivo: string; porque: string; fontes: string[] }
export interface DicaObjetivo { se?: CondRegra; t: string; fontes: string[] }
export interface Objetivo { id: string; grupo: GrupoObjetivo; nome: string; d: string; /** o que ele procura, no singular e no plural */ alvo: [string, string]; farm?: string; mecanica?: Mecanica; /** a mecânica vem do conselho de farm */ conselho?: boolean; escolhe?: 'destino' | 'mecanica'; regras: Regra[]; dicas: DicaObjetivo[] }
export type TipoFonte = 'oficial' | 'medida' | 'especialista' | 'comunidade';
export const TIPO_FONTE: Record<TipoFonte, string> = { oficial: 'Fonte oficial', medida: 'Medido', especialista: 'Opinião de especialista', comunidade: 'Relato da comunidade' };
export interface FonteEstrategia { nome: string; url: string; data: string; patch: string; tipo: TipoFonte }
export interface BaseEstrategias { formato: 1; revisao: number; patch: string; liga: string; pesquisado_em: string; vale_ate: string; fontes: Record<string, FonteEstrategia>; comuns: Regra[]; objetivos: Objetivo[] }

/** A unidade é um mapa feito, que é uma Waystone gasta. Um alvo vale 1; três ajudas pagam um desvio de um mapa; o desempate nunca paga um desvio sozinho. */
const VALE: Record<PapelRegra, number> = { principal: 1, ajuda: 0.35, desempate: 0.05, evita: 0, guarda: 0 };
/** Quantos mapas a mais a pessoa aceitaria andar para não passar por ali. */
const PESA: Record<PapelRegra, number> = { principal: 0, ajuda: 0, desempate: 0, evita: 1.5, guarda: 3 };
/** Abaixo disto a leitura do mapa é duvidosa: ele ainda serve, mas perde para um igual que foi lido com certeza. */
const DUVIDA = 0.7;

export type Classe = 'agora' | 'progressao' | 'prioridade' | 'oportunidade' | 'depois' | 'preparo' | 'baixa';
export const CLASSES: Record<Classe, string> = { agora: 'Recomendado agora', progressao: 'Necessário para a progressão', prioridade: 'Prioridade do objetivo', oportunidade: 'Oportunidade no caminho', depois: 'Interessante para depois', preparo: 'Requer preparação', baixa: 'Baixa prioridade' };
/** O que se pensa de um mapa, para um objetivo. `valor` e `custo` são conta interna, na unidade "um mapa": não vão à tela. */
export interface Juizo { valor: number; custo: number; alvo: boolean; guarda: boolean; regras: Regra[]; classe: Classe }

export const etapaDe = (tier: number | null): Etapa | null => (tier == null ? null : tier >= 15 ? 'fim' : tier >= 11 ? 'alto' : tier >= 6 ? 'meio' : 'inicio');
/** Verdadeiro, falso ou nulo, quando falta saber. */
export function vale(c: CondRegra | undefined, s: Situacao, p: PerfilNav): boolean | null {
  let sei = true;
  const ve = (tem: string | null, quer?: string[]): boolean => { if (!quer) return true; if (tem === null) { sei = false; return true; } return quer.includes(tem); };
  const ok = ve(s.falta === null ? null : s.falta ? 'falta' : 'cheio', c?.atlas && [c.atlas]) && ve(s.etapa, c?.etapa) && ve(s.build, c?.build) && ve(p.prioridade, c?.prioridade) && ve(p.investe, c?.investe);
  return !ok ? false : sei ? true : null;
}
const serve = (r: { se?: CondRegra; talvez?: boolean }, s: Situacao, p: PerfilNav): boolean => { const v = vale(r.se, s, p); return v ?? !!r.talvez; };
export const dicasDe = (o: Objetivo, s: Situacao, p: PerfilNav): DicaObjetivo[] => o.dicas.filter((d) => serve(d, s, p));
/** As regras que valem para este objetivo e esta pessoa. */
export function regrasDe(b: BaseEstrategias, o: Objetivo, s: Situacao, p: PerfilNav): Regra[] {
  const m = o.escolhe === 'mecanica' ? p.mecanica : null;
  const alvo: Regra[] = m ? [{ id: 'escolhida', no: { mec: [m] }, papel: 'principal', motivo: '', porque: 'É a mecânica que você pediu.', fontes: [] }] : [];
  const fora: Regra[] = p.evitar.length ? [{ id: 'evitar', no: { mec: p.evitar }, papel: 'guarda', motivo: 'Você pediu para evitar', porque: 'Tem uma mecânica que você decidiu não fazer.', fontes: [] }] : [];
  return [...fora, ...alvo, ...o.regras, ...b.comuns.filter((r) => r.vale?.includes(o.grupo))].filter((r) => serve(r, s, p));
}
function bate(n: FotoAtlas['nos'][number], sinal: SinalRegra, abre: number): boolean {
  return (!sinal.icone || n.icones.some((i) => sinal.icone!.includes(i.id))) && (!sinal.mec || mecanicasDe(n).some((m) => sinal.mec!.includes(m))) && (!sinal.estado || n.estado === sinal.estado) && (!sinal.abre || abre >= sinal.abre);
}
/** Um juízo por mapa da foto. Alvos do mesmo mapa não se somam: fazer o mapa uma vez cumpre o objetivo uma vez. Ajudas diferentes, sim. */
export function julga(f: FotoAtlas, v: Vizinhos, regras: Regra[], p: PerfilNav): Juizo[] {
  return f.nos.map((n, i) => {
    const j: Juizo = { valor: 0, custo: 0, alvo: false, guarda: false, regras: [], classe: 'baixa' };
    if (n.estado === 'feito' || n.estado === 'desconhecido') return j;
    const abre = v[i].filter((x) => f.nos[x.para].estado === 'apagado').length;
    for (const r of regras) {
      if (!bate(n, r.no, abre)) continue;
      const guarda = r.papel === 'guarda';
      if (guarda && r.id !== 'evitar' && !p.guardar) continue;
      if (r.papel === 'principal' && j.alvo) continue;
      j.regras.push(r);
      if (r.papel === 'principal') { j.alvo = true; j.valor += VALE.principal; }
      else if (r.papel === 'ajuda' || r.papel === 'desempate') j.valor += r.papel === 'ajuda' && p.prioridade === 'lucrativo' ? VALE.ajuda * 2 : r.papel === 'ajuda' && p.prioridade === 'rapido' ? 0 : VALE[r.papel];
      if (guarda) j.guarda = true;
      j.custo = Math.max(j.custo, PESA[r.papel] * (p.prioridade === 'seguro' ? 2 : 1));
    }
    if (n.nota < DUVIDA) j.valor *= 0.8;
    // o que se guarda não é alvo, por mais que sirva: fica para a hora certa
    if (j.guarda) { j.valor = 0; j.alvo = false; }
    const g = j.regras.find((r) => r.papel === 'guarda' || r.papel === 'evita');
    j.classe = j.guarda ? (g?.se?.build ? 'preparo' : 'depois') : j.alvo ? (j.regras.some((r) => r.no.icone?.includes('especial')) ? 'progressao' : 'prioridade') : j.regras.some((r) => r.papel === 'ajuda') ? (j.regras.some((r) => r.no.icone?.includes('especial')) ? 'progressao' : 'oportunidade') : g?.se?.build ? 'preparo' : 'baixa';
    return j;
  });
}
/** A regra que explica o mapa: o que ele tem de melhor ou, não havendo, por que ele é evitado. */
export const principal = (j: Juizo): Regra | null => (['guarda', 'principal', 'ajuda', 'evita'] as PapelRegra[]).map((p) => j.regras.find((r) => r.papel === p)).find((r) => !!r) ?? null;

/** O objetivo em vigor. Sem escolha, o farm que a pessoa já tinha escolhido; sem ele, a progressão, que serve a quem está começando. */
export function objetivoDe(b: BaseEstrategias, p: PerfilNav, farm: string): Objetivo {
  const acha = (id: string): Objetivo | undefined => b.objetivos.find((o) => o.id === id);
  return acha(p.objetivo) ?? b.objetivos.find((o) => !!farm && o.farm === farm) ?? acha('atlas') ?? b.objetivos[0];
}
/** Os mapas que cabem no tempo da pessoa, pelo ritmo dela. Sem ritmo conhecido, vale só o limite de mapas. */
export const limiteDe = (p: PerfilNav, s: Situacao): number => Math.max(1, Math.min(20, p.mapas, p.tempo && s.porMapa ? Math.max(1, Math.floor((p.tempo * 60) / s.porMapa)) : 20));
/** A versão do guia de farm que combina com o investimento. Automático: a barata até o Atlas encher e a build aguentar. */
export function nivelDe(p: PerfilNav, s: Situacao, meu: 'barato' | 'eficiente' | 'melhor'): 'barato' | 'eficiente' | 'melhor' {
  if (p.investe === 'guia') return meu;
  if (p.investe) return p.investe === 'baixo' ? 'barato' : p.investe === 'moderado' ? 'eficiente' : 'melhor';
  return s.falta === false && s.build !== 'fragil' && s.build !== null ? 'eficiente' : 'barato';
}
export const nomeIcone = (id: string): string => ICONES[id]?.nome ?? '';
